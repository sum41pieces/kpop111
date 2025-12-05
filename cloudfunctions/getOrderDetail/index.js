const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getOrderDetail
 * 入参：{ order_id }
 */
exports.main = async (event) => {
  try {
    const { order_id } = event || {};
    if (!order_id) {
      return {
        success: false,
        message: 'order_id 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    const res = await db.collection('orders').doc(order_id).get();

    if (!res.data) {
      return {
        success: false,
        message: '订单不存在',
        code: 'NOT_FOUND',
      };
    }

    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error('getOrderDetail error', error);
    return {
      success: false,
      message: error.message || '获取订单详情失败',
      code: 'GET_ORDER_DETAIL_ERROR',
    };
  }
};



