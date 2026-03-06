const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { productId, status } = event;
    if (!productId) {
      return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
    }
    if (!status || !['published', 'draft', 'offline'].includes(status)) {
      return { success: false, message: 'Invalid status.', code: 'INVALID_PARAM' };
    }

    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
    }

    await db.collection('products').doc(productId).update({
      data: {
        status,
        updatedAt: db.serverDate(),
      },
    });

    return {
      success: true,
      message: 'Product status updated.',
      data: { productId, status },
    };
  } catch (error) {
    console.error('toggleProductStatus error', error);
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
      message: error.message || 'Toggle product status failed.',
      code: 'TOGGLE_PRODUCT_STATUS_ERROR',
    };
  }
};
