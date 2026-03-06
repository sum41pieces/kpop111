const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { orderId } = event;
    if (!orderId) {
      return { success: false, message: 'orderId is required.', code: 'INVALID_PARAM' };
    }

    const res = await db.collection('orders').doc(orderId).get();
    if (!res.data) {
      return {
        success: false,
        message: 'Order not found.',
        code: 'ORDER_NOT_FOUND',
        order: null,
      };
    }

    const order = res.data;
    const linkedProductId = order.productId || order.product_id || '';
    let product = null;
    if (linkedProductId) {
      try {
        const productRes = await db.collection('products').doc(linkedProductId).get();
        product = productRes.data || null;
      } catch (error) {
        console.warn('fetch product for order detail failed', error);
      }
    }

    return {
      success: true,
      order: {
        ...order,
        product,
      },
    };
  } catch (error) {
    console.error('admin_getOrderDetail error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || 'Unauthorized',
        code: 'UNAUTHORIZED',
        statusCode: 401,
        order: null,
      };
    }

    return {
      success: false,
      message: error.message || 'Fetch order detail failed.',
      code: 'GET_ORDER_DETAIL_ERROR',
      order: null,
    };
  }
};
