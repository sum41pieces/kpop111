// cloudfunctions/updateProductImages/index.js
const cloud = require('wx-server-sdk');
const requireAdmin = require('../common/adminCheck').requireAdmin;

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
    requireAdmin(context);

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

