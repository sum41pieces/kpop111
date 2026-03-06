// cloudfunctions/admin_listOrders/index.js
// 管理员获取订单列表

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
 * admin_listOrders
 * 获取订单列表
 * 入参：{
 *   status?: string,           // 筛选状态
 *   page?: number,
 *   pageSize?: number
 * }
 * 返回：{
 *   success: boolean,
 *   orders: Array,
 *   total: number
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { status, page = 1, pageSize = 20 } = event || {};

    // 构建查询条件
    const where = {};
    if (status && ['pending', 'paid', 'shipped', 'completed', 'canceled'].includes(status)) {
      where.status = status;
    }

    // 获取总数
    const countRes = await db.collection('orders').where(where).count();
    const total = countRes.total || 0;

    // 获取列表（按创建时间倒序）
    const res = await db.collection('orders')
      .where(where)
      .orderBy('createTime', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    return {
      success: true,
      orders: res.data || [],
      total: total,
      page: page,
      pageSize: pageSize,
    };
  } catch (error) {
    console.error('admin_listOrders error', error);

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
      message: error.message || '获取订单列表失败',
      code: 'LIST_ORDERS_ERROR',
      orders: [],
      total: 0,
    };
  }
};



