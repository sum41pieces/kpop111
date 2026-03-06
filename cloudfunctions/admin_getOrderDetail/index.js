// cloudfunctions/admin_getOrderDetail/index.js
// 管理员获取订单详情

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
 * admin_getOrderDetail
 * 获取订单详情
 * 入参：{
 *   orderId: string
 * }
 * 返回：{
 *   success: boolean,
 *   order: Object
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { orderId } = event || {};

    if (!orderId) {
      return {
        success: false,
        message: 'orderId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    // 获取订单详情
    const res = await db.collection('orders').doc(orderId).get();

    if (!res.data) {
      return {
        success: false,
        message: '订单不存在',
        code: 'ORDER_NOT_FOUND',
        order: null,
      };
    }

    // 获取商品信息
    const order = res.data;
    let product = null;
    if (order.productId) {
      try {
        const productRes = await db.collection('products').doc(order.productId).get();
        product = productRes.data || null;
      } catch (error) {
        console.warn('获取商品信息失败', error);
      }
    }

    return {
      success: true,
      order: {
        ...order,
        product: product,
      },
    };
  } catch (error) {
    console.error('admin_getOrderDetail error', error);

    if (error.code === 401) {
      return {
        success: false,
        message: error.message || '无权限访问',
        code: 'UNAUTHORIZED',
        statusCode: 401,
        order: null,
      };
    }

    return {
      success: false,
      message: error.message || '获取订单详情失败',
      code: 'GET_ORDER_DETAIL_ERROR',
      order: null,
    };
  }
};



