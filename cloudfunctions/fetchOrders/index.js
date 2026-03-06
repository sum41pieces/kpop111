const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { page = 1, pageSize = 10, status } = event;
    const limit = Math.max(1, Math.min(100, Number(pageSize) || 10));
    const currentPage = Math.max(1, Number(page) || 1);
    const skip = (currentPage - 1) * limit;

    const where = {};
    if (status && status !== 'all') {
      where.status = status;
    }

    const [countRes, listRes] = await Promise.all([
      db.collection('orders').where(where).count(),
      db.collection('orders')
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
      page: currentPage,
      pageSize: limit,
    };
  } catch (error) {
    console.error('fetchOrders error', error);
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
      message: error.message || 'Fetch orders failed.',
      code: 'FETCH_ORDERS_ERROR',
    };
  }
};
