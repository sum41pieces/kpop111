const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * payOrder
 * 模拟支付成功，更新订单状态并记录支付时间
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

    await db.collection('orders').doc(order_id).update({
      data: {
        status: 'paid',
        paid_at: new Date(),
        updated_at: new Date(),
      },
    });

    return {
      success: true,
      message: '付款成功',
    };
  } catch (error) {
    console.error('payOrder error', error);
    return {
      success: false,
      message: error.message || '更新支付状态失败',
      code: 'PAY_ORDER_ERROR',
    };
  }
};



