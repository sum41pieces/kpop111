const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getUserOrders
 * 入参：{ page?, pageSize?, status? }
 * 只查当前用户自己的订单
 * status: 'pending' | 'paid' | 'shipped' | 'completed' | undefined (全部)
 */
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const { OPENID } = wxContext;
    if (!OPENID) {
      return { success: false, message: '未登录', code: 'UNAUTHORIZED' };
    }

    const { page = 1, pageSize = 10, status } = event || {};
    const limit = Number(pageSize) || 10;
    const skip = (Number(page) - 1) * limit;

    const where = { _openid: OPENID };
    
    // 如果指定了状态，添加状态筛选
    if (status) {
      where.status = status;
    }

    const [countRes, listRes] = await Promise.all([
      db.collection('orders').where(where).count(),
      db
        .collection('orders')
        .where(where)
        .orderBy('created_at', 'desc')
        .skip(skip)
        .limit(limit)
        .get(),
    ]);

    return {
      success: true,
      data: listRes.data || [],
      total: countRes.total || 0,
      page: Number(page),
      pageSize: limit,
    };
  } catch (error) {
    console.error('getUserOrders error', error);
    return {
      success: false,
      message: error.message || '获取订单列表失败',
      code: 'GET_USER_ORDERS_ERROR',
    };
  }
};



