const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * fetchOrders
 * 后台订单列表
 * 入参：{ page = 1, pageSize = 10, status? }
 */
exports.main = async (event = {}) => {
  try {
    const { page = 1, pageSize = 10, status } = event;
    const limit = Number(pageSize) || 10;
    const skip = (Number(page) - 1) * limit;

    const where = {};
    if (status && status !== 'all') {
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
    console.error('fetchOrders error', error);
    return {
      success: false,
      message: error.message || '获取订单失败',
      code: 'FETCH_ORDERS_ERROR',
    };
  }
};


