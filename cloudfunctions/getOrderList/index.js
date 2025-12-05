const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getOrderList（后台用）
 * 入参：{ page?, pageSize?, status? }
 */
exports.main = async (event) => {
  try {
    const { page = 1, pageSize = 20, status } = event || {};
    const limit = Number(pageSize) || 20;
    const skip = (Number(page) - 1) * limit;

    const where = {};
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
    console.error('getOrderList error', error);
    return {
      success: false,
      message: error.message || '获取订单列表失败',
      code: 'GET_ORDER_LIST_ERROR',
    };
  }
};



