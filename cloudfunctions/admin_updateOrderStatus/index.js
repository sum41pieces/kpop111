const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { orderId, status } = event;
    if (!orderId) {
      return { success: false, message: 'orderId is required.', code: 'INVALID_PARAM' };
    }

    if (!status || !['pending', 'paid', 'shipped', 'completed', 'canceled'].includes(status)) {
      return { success: false, message: 'Invalid status.', code: 'INVALID_PARAM' };
    }

    const orderRes = await db.collection('orders').doc(orderId).get();
    if (!orderRes.data) {
      return { success: false, message: 'Order not found.', code: 'ORDER_NOT_FOUND' };
    }

    await db.collection('orders').doc(orderId).update({
      data: {
        status,
      },
    });

    return {
      success: true,
      message: 'Order status updated successfully.',
    };
  } catch (error) {
    console.error('admin_updateOrderStatus error', error);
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
      message: error.message || 'Update order status failed.',
      code: 'UPDATE_ORDER_STATUS_ERROR',
    };
  }
};
