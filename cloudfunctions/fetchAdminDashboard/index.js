const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const MAX_PRODUCTS = 9999;
const WARNING_THRESHOLD = 0.9;
const LOW_STOCK_THRESHOLD = 5;
const BATCH_SIZE = 100;

async function listAll(collectionName, where = {}, orderByField = null) {
  const countRes = await db.collection(collectionName).where(where).count();
  const total = countRes.total || 0;
  if (!total) return [];

  const all = [];
  for (let skip = 0; skip < total; skip += BATCH_SIZE) {
    let query = db.collection(collectionName).where(where);
    if (orderByField) {
      query = query.orderBy(orderByField, 'desc');
    }

    const res = await query.skip(skip).limit(BATCH_SIZE).get();
    all.push(...(res.data || []));
  }

  return all;
}

exports.main = async () => {
  try {
    await requireAdmin();

    const now = Date.now();
    const last24h = now - 24 * 60 * 60 * 1000;
    const _ = db.command;

    const [productsCountRes, ordersCountRes, lowStockRes, paidOrders, recentByCreateTime, recentByCreatedAt] = await Promise.all([
      db.collection('products').count(),
      db.collection('orders').count(),
      db.collection('products').where({ stock: _.lte(LOW_STOCK_THRESHOLD) }).count(),
      listAll('orders', { status: 'paid' }, 'createTime'),
      listAll('orders', { createTime: _.gte(last24h) }, 'createTime'),
      listAll('orders', { created_at: _.gte(last24h) }, 'created_at'),
    ]);

    const totalAlbums = productsCountRes.total || 0;
    const totalOrders = ordersCountRes.total || 0;
    const totalRevenue = paidOrders.reduce(
      (sum, item) => sum + (Number(item.total_amount) || Number(item.total) || 0),
      0,
    );

    const recentOrderMap = new Map();
    recentByCreateTime.concat(recentByCreatedAt).forEach((item) => {
      if (item && item._id) {
        recentOrderMap.set(item._id, item);
      }
    });

    return {
      success: true,
      data: {
        totalAlbums,
        totalOrders,
        totalRevenue,
        newOrders: recentOrderMap.size,
        lowStockCount: lowStockRes.total || 0,
        maxProducts: MAX_PRODUCTS,
        productsNearLimit: totalAlbums / MAX_PRODUCTS >= WARNING_THRESHOLD,
        productsFull: totalAlbums >= MAX_PRODUCTS,
      },
    };
  } catch (error) {
    console.error('fetchAdminDashboard error', error);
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
      message: error.message || 'Fetch admin dashboard failed.',
      code: 'FETCH_ADMIN_DASHBOARD_ERROR',
    };
  }
};
