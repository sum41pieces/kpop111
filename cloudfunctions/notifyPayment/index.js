const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * notifyPayment
 * （预留给真实支付回调使用，目前简单记录一条日志）
 * 入参：{ order_id, payload? }
 */
exports.main = async (event) => {
  try {
    const { order_id, payload } = event || {};
    if (!order_id) {
      return {
        success: false,
        message: 'order_id 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    await db.collection('payment_logs').add({
      data: {
        order_id,
        payload: payload || null,
        created_at: new Date(),
      },
    });

    return {
      success: true,
      message: '回调记录成功',
    };
  } catch (error) {
    console.error('notifyPayment error', error);
    return {
      success: false,
      message: error.message || '记录支付回调失败',
      code: 'NOTIFY_PAYMENT_ERROR',
    };
  }
};



