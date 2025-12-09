// cloudfunctions/admin_createBanner/index.js
// 管理员创建Banner

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

/**
 * 验证管理员权限
 */
function requireAdmin() {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  if (!openid || openid !== ADMIN_OPENID) {
    const error = new Error('无权限访问：需要管理员权限');
    error.code = 401;
    error.statusCode = 401;
    throw error;
  }
  return { isAdmin: true, openid };
}

function normalizeImage(image, nowTs) {
  if (!image) return { fileID: '', type: 'cover', order: 0, createdAt: nowTs || Date.now() };
  if (typeof image === 'string') {
    return { fileID: image, type: 'cover', order: 0, createdAt: nowTs || Date.now() };
  }
  return {
    fileID: image.fileID || image.fileId || image.url || '',
    type: 'cover',
    order: 0,
    createdAt: image.createdAt || nowTs || Date.now(),
  };
}

/**
 * admin_createBanner
 * 创建Banner
 * 入参：{
 *   image: string,              // 图片URL（云存储fileID）
 *   type: "hot" | "new" | "promotion" | "custom",
 *   target: {
 *     targetType: "product" | "category" | "url" | "none",
 *     value: string
 *   },
 *   order?: number
 * }
 * 返回：{
 *   success: boolean,
 *   id: string,
 *   message: string
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { image, type, target, order } = event || {};

    if (!image) {
      return {
        success: false,
        message: 'image 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!type || !['hot', 'new', 'promotion', 'custom'].includes(type)) {
      return {
        success: false,
        message: 'type 必须是 "hot"、"new"、"promotion" 或 "custom" 之一',
        code: 'INVALID_PARAM',
      };
    }

    if (!target || !target.targetType) {
      return {
        success: false,
        message: 'target 和 target.targetType 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!['product', 'category', 'url', 'none'].includes(target.targetType)) {
      return {
        success: false,
        message: 'target.targetType 必须是 "product"、"category"、"url" 或 "none" 之一',
        code: 'INVALID_PARAM',
      };
    }

    // 目标校验
    if (target.targetType === 'product' && target.value) {
      const productRes = await db.collection('products').doc(target.value).get().catch(() => null);
      if (!productRes || !productRes.data) {
        return { success: false, message: '商品不存在，无法设置跳转', code: 'INVALID_TARGET' };
      }
    }
    if (target.targetType === 'url' && target.value) {
      const urlPattern = /^(https?:)\/\//i;
      if (!urlPattern.test(target.value)) {
        return { success: false, message: 'URL 格式不正确，应以 http/https 开头', code: 'INVALID_URL' };
      }
    }

    // 获取最大order值
    const maxOrderRes = await db.collection('banners')
      .orderBy('order', 'desc')
      .limit(1)
      .get();
    const maxOrder = maxOrderRes.data && maxOrderRes.data.length > 0
      ? (maxOrderRes.data[0].order || 0)
      : 0;

    const nowTs = Date.now();
    const normalizedImage = normalizeImage(image, nowTs);

    if (!normalizedImage.fileID) {
      return { success: false, message: 'image fileID 无效', code: 'INVALID_PARAM' };
    }

    const bannerData = {
      image: normalizedImage,
      type: type,
      target: {
        targetType: target.targetType,
        value: target.value || '',
      },
      order: order !== undefined ? Number(order) : maxOrder + 1,
      createTime: nowTs,
    };

    const res = await db.collection('banners').add({
      data: bannerData,
    });

    // 标记图片引用
    await cloud.callFunction({
      name: 'image_markUsed',
      data: {
        fileId: normalizedImage.fileID,
        type: 'banners',
        id: res._id,
      },
    });

    return {
      success: true,
      id: res._id,
      message: 'Banner创建成功',
    };
  } catch (error) {
    console.error('admin_createBanner error', error);

    if (error.code === 401) {
      return {
        success: false,
        message: error.message || '无权限访问',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || '创建Banner失败',
      code: 'CREATE_BANNER_ERROR',
    };
  }
};

