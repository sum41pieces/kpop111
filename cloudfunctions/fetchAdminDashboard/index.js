const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

// 预警阈值
const MAX_PRODUCTS = 9999;
const WARNING_THRESHOLD = 0.9;
const LOW_STOCK_THRESHOLD = 5;

/**
 * fetchAdminDashboard
 * 后台仪表盘统计
 */
exports.main = async () => {
  try {
    const now = Date.now();
    const last24h = now - 24 * 60 * 60 * 1000;

    const [
      productsCountRes,
      ordersCountRes,
      paidOrdersRes,
      newOrdersRes,
      lowStockRes,
    ] = await Promise.all([
      db.collection('products').count(),
      db.collection('orders').count(),
      db.collection('orders').where({ status: 'paid' }).get(),
      db.collection('orders').where({ createTime: db.command.gte(last24h) }).count(),
      db.collection('products').where({ stock: db.command.lte(LOW_STOCK_THRESHOLD) }).count(),
    ]);

    const totalAlbums = productsCountRes.total || 0;
    const totalOrders = ordersCountRes.total || 0;
    const paidOrders = paidOrdersRes.data || [];
    const newOrders = newOrdersRes.total || 0;
    const lowStockCount = lowStockRes.total || 0;

    let totalRevenue = 0;
    paidOrders.forEach((o) => {
      totalRevenue += Number(o.total_amount || 0);
    });

    const productsNearLimit = totalAlbums / MAX_PRODUCTS >= WARNING_THRESHOLD;
    const productsFull = totalAlbums >= MAX_PRODUCTS;

    return {
      success: true,
      data: {
        totalAlbums,
        totalOrders,
        totalRevenue,
        newOrders,
        lowStockCount,
        maxProducts: MAX_PRODUCTS,
        productsNearLimit,
        productsFull,
      },
    };
  } catch (error) {
    console.error('fetchAdminDashboard error', error);
    return {
      success: false,
      message: error.message || '获取后台统计失败',
      code: 'FETCH_ADMIN_DASHBOARD_ERROR',
    };
  }
};



