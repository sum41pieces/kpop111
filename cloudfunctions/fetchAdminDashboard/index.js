const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

// 与 addProduct 中保持一致
const MAX_PRODUCTS = 9999;
const WARNING_THRESHOLD = 0.9;

/**
 * fetchAdminDashboard
 * 后台仪表盘统计
 */
exports.main = async () => {
  try {
    const [albumsCountRes, ordersCountRes, paidOrdersRes] = await Promise.all([
      db.collection('albums').count(),
      db.collection('orders').count(),
      db
        .collection('orders')
        .where({ status: 'paid' })
        .get(),
    ]);

    const totalAlbums = albumsCountRes.total || 0;
    const totalOrders = ordersCountRes.total || 0;
    const paidOrders = paidOrdersRes.data || [];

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



