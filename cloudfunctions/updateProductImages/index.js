// cloudfunctions/updateProductImages/index.js
const cloud = require('wx-server-sdk');

// 内联管理员权限验证（避免跨目录模块引用问题）
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";
function requireAdmin() {
  // 使用 cloud.getWXContext() 获取 openid（正确方式）
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  if (!openid || openid !== ADMIN_OPENID) {
    const error = new Error("Not admin");
    error.code = 401;
    throw error;
  }
  return { isAdmin: true, openid };
}

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * updateProductImages
 * 更新产品图片数组
 * 入参：{ productId, imagesArray }
 */
exports.main = async (event, context) => {
  try {
    // 验证管理员权限
    requireAdmin();

    const { productId, imagesArray } = event || {};

    if (!productId) {
      return {
        success: false,
        message: 'productId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!Array.isArray(imagesArray)) {
      return {
        success: false,
        message: 'imagesArray 必须是数组',
        code: 'INVALID_PARAM',
      };
    }

    // 检查产品是否存在
    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return {
        success: false,
        message: '产品不存在',
        code: 'PRODUCT_NOT_FOUND',
      };
    }

    // 更新产品图片
    await db.collection('products').doc(productId).update({
      data: {
        images: imagesArray,
        updatedAt: db.serverDate(),
      },
    });

    return {
      success: true,
      message: '产品图片更新成功',
    };
  } catch (error) {
    console.error('updateProductImages error', error);
    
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
      message: error.message || '更新产品图片失败',
      code: 'UPDATE_PRODUCT_IMAGES_ERROR',
    };
  }
};

