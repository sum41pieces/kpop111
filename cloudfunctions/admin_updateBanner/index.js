// cloudfunctions/admin_updateBanner/index.js
// 管理员更新Banner

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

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

/**
 * admin_updateBanner
 * 更新Banner
 * 入参：{
 *   bannerId: string,
 *   image?: string,
 *   type?: string,
 *   target?: Object,
 *   order?: number
 * }
 * 返回：{
 *   success: boolean,
 *   message: string
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { bannerId, image, type, target, order } = event || {};

    if (!bannerId) {
      return {
        success: false,
        message: 'bannerId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    // 检查Banner是否存在
    const bannerRes = await db.collection('banners').doc(bannerId).get();
    if (!bannerRes.data) {
      return {
        success: false,
        message: 'Banner不存在',
        code: 'BANNER_NOT_FOUND',
      };
    }
    const oldBanner = bannerRes.data;

    // 构建更新数据
    const updateData = {};

    let newImageObj = null;
    if (image !== undefined) {
      const nowTs = Date.now();
      newImageObj = normalizeImage(image, nowTs);
      if (!newImageObj.fileID) {
        return { success: false, message: 'image fileID 无效', code: 'INVALID_PARAM' };
      }
      updateData.image = newImageObj;
    }

    if (type !== undefined) {
      if (!['hot', 'new', 'promotion', 'custom'].includes(type)) {
        return {
          success: false,
          message: 'type 必须是 "hot"、"new"、"promotion" 或 "custom" 之一',
          code: 'INVALID_PARAM',
        };
      }
      updateData.type = type;
    }

    if (target !== undefined) {
      if (!target.targetType || !['product', 'category', 'url', 'none'].includes(target.targetType)) {
        return {
          success: false,
          message: 'target.targetType 必须是 "product"、"category"、"url" 或 "none" 之一',
          code: 'INVALID_PARAM',
        };
      }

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

      updateData.target = {
        targetType: target.targetType,
        value: target.value || '',
      };
    }

    if (order !== undefined) {
      updateData.order = Number(order);
    }

    // 更新Banner
    await db.collection('banners').doc(bannerId).update({
      data: updateData,
    });

    // 图片引用处理
    if (newImageObj) {
      const oldFileID = (oldBanner.image && oldBanner.image.fileID) ? oldBanner.image.fileID : (typeof oldBanner.image === 'string' ? oldBanner.image : '');
      if (oldFileID && oldFileID !== newImageObj.fileID) {
        await cloud.callFunction({
          name: 'image_removeUsed',
          data: { fileId: oldFileID, type: 'banners', id: bannerId },
        }).catch(err => console.warn('remove old banner image warn', err));
      }
      await cloud.callFunction({
        name: 'image_markUsed',
        data: { fileId: newImageObj.fileID, type: 'banners', id: bannerId },
      });
    }

    return {
      success: true,
      message: 'Banner更新成功',
    };
  } catch (error) {
    console.error('admin_updateBanner error', error);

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
      message: error.message || '更新Banner失败',
      code: 'UPDATE_BANNER_ERROR',
    };
  }
};

