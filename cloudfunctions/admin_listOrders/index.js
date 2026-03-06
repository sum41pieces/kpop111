const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { status, page = 1, pageSize = 20 } = event;
    const safePage = Math.max(1, Number(page) || 1);
    const safePageSize = Math.max(1, Math.min(100, Number(pageSize) || 20));

    const where = {};
    if (status && ['pending', 'paid', 'shipped', 'completed', 'canceled'].includes(status)) {
      where.status = status;
    }

    const countRes = await db.collection('orders').where(where).count();
    const res = await db.collection('orders')
      .where(where)
      .orderBy('createTime', 'desc')
      .skip((safePage - 1) * safePageSize)
      .limit(safePageSize)
      .get();

    return {
      success: true,
      orders: res.data || [],
      total: countRes.total || 0,
      page: safePage,
      pageSize: safePageSize,
    };
  } catch (error) {
    console.error('admin_listOrders error', error);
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
      message: error.message || 'List orders failed.',
      code: 'LIST_ORDERS_ERROR',
      orders: [],
      total: 0,
    };
  }
};
