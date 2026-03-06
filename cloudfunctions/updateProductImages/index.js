const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { productId, imagesArray } = event;
    if (!productId) {
      return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
    }
    if (!Array.isArray(imagesArray)) {
      return { success: false, message: 'imagesArray must be an array.', code: 'INVALID_PARAM' };
    }

    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
    }

    await db.collection('products').doc(productId).update({
      data: {
        images: imagesArray,
        updatedAt: db.serverDate(),
      },
    });

    return {
      success: true,
      message: 'Product images updated.',
    };
  } catch (error) {
    console.error('updateProductImages error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || 'Unauthorized',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || 'Update product images failed.',
      code: 'UPDATE_PRODUCT_IMAGES_ERROR',
    };
  }
};
