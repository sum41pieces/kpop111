// cloudfunctions/admin_sortProductImages/index.js
// 管理员排序商品图片

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

function normalizeImages(images = []) {
  if (!Array.isArray(images)) return [];
  return images
    .filter(img => img && img.fileID)
    .map((img, index) => ({
      fileID: img.fileID,
      type: img.type === 'cover' ? 'cover' : 'detail',
      order: img.order !== undefined ? Number(img.order) : index,
      createdAt: img.createdAt || Date.now(),
    }))
    .sort((a, b) => a.order - b.order);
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
 * admin_sortProductImages
 * 排序商品图片
 * 入参：{
 *   productId: string,           // 必填
 *   images: Array<{fileID, type, order}> // 排序后的图片数组
 * }
 * 返回：{
 *   success: boolean,
 *   message: string
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { productId, images } = event || {};

    if (!productId) {
      return {
        success: false,
        message: 'productId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!Array.isArray(images)) {
      return {
        success: false,
        message: 'images 必须是数组',
        code: 'INVALID_PARAM',
      };
    }

    // 检查商品是否存在
    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return {
        success: false,
        message: '商品不存在',
        code: 'PRODUCT_NOT_FOUND',
      };
    }

    // 验证图片数组格式
    const validImages = normalizeImages(images);

    // 更新商品图片
    await db.collection('products').doc(productId).update({
      data: {
        images: validImages,
        updated_at: new Date(),
      },
    });

    return {
      success: true,
      message: '图片排序成功',
    };
  } catch (error) {
    console.error('admin_sortProductImages error', error);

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
      message: error.message || '排序图片失败',
      code: 'SORT_IMAGES_ERROR',
    };
  }
};

