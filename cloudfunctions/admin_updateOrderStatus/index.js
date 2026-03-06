// cloudfunctions/admin_updateOrderStatus/index.js
// 管理员更新订单状态

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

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
 * admin_updateOrderStatus
 * 更新订单状态
 * 入参：{
 *   orderId: string,
 *   status: "pending" | "paid" | "shipped" | "completed" | "canceled"
 * }
 * 返回：{
 *   success: boolean,
 *   message: string
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { orderId, status } = event || {};

    if (!orderId) {
      return {
        success: false,
        message: 'orderId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!status || !['pending', 'paid', 'shipped', 'completed', 'canceled'].includes(status)) {
      return {
        success: false,
        message: 'status 必须是 "pending"、"paid"、"shipped"、"completed" 或 "canceled" 之一',
        code: 'INVALID_PARAM',
      };
    }

    // 检查订单是否存在
    const orderRes = await db.collection('orders').doc(orderId).get();
    if (!orderRes.data) {
      return {
        success: false,
        message: '订单不存在',
        code: 'ORDER_NOT_FOUND',
      };
    }

    // 更新订单状态
    await db.collection('orders').doc(orderId).update({
      data: {
        status: status,
      },
    });

    return {
      success: true,
      message: '订单状态更新成功',
    };
  } catch (error) {
    console.error('admin_updateOrderStatus error', error);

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
      message: error.message || '更新订单状态失败',
      code: 'UPDATE_ORDER_STATUS_ERROR',
    };
  }
};



