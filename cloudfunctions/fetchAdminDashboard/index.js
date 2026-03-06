const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const MAX_PRODUCTS = 9999;
const WARNING_THRESHOLD = 0.9;
const LOW_STOCK_THRESHOLD = 5;

exports.main = async () => {
  try {
    await requireAdmin();
    const now = Date.now();
    const last24h = now - 24 * 60 * 60 * 1000;
    const _ = db.command;

    const [productsCountRes, ordersCountRes, paidOrdersRes, newOrdersRes, lowStockRes] = await Promise.all([
      db.collection('products').count(),
      db.collection('orders').count(),
      db.collection('orders').where({ status: 'paid' }).get(),
      db.collection('orders').where({ createTime: _.gte(last24h) }).count(),
      db.collection('products').where({ stock: _.lte(LOW_STOCK_THRESHOLD) }).count(),
    ]);

    const totalAlbums = productsCountRes.total || 0;
    const totalOrders = ordersCountRes.total || 0;
    const paidOrders = paidOrdersRes.data || [];
    const totalRevenue = paidOrders.reduce((sum, item) => sum + (Number(item.total_amount) || 0), 0);

    return {
      success: true,
      data: {
        totalAlbums,
        totalOrders,
        totalRevenue,
        newOrders: newOrdersRes.total || 0,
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
