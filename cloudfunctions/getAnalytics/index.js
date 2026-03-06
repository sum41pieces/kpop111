const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

function resolveDateRange(timeRange, startDate, endDate) {
  const now = new Date();

  switch (timeRange) {
    case 'today':
      return { start: new Date(now.getFullYear(), now.getMonth(), now.getDate()), end: now };
    case 'week': {
      const dayOfWeek = now.getDay();
      const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const start = new Date(now);
      start.setDate(now.getDate() - daysToMonday);
      start.setHours(0, 0, 0, 0);
      return { start, end: now };
    }
    case 'month':
      return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: now };
    case 'custom':
      if (!startDate || !endDate) {
        throw new Error('startDate and endDate are required for custom range.');
      }
      return { start: new Date(startDate), end: new Date(endDate) };
    default:
      return { start: new Date(now.getFullYear(), now.getMonth(), now.getDate()), end: now };
  }
}

async function getUserMetrics(start, end) {
  const [activeUsersRes, newUsersRes] = await Promise.all([
    db.collection('users').where({ last_active_at: _.gte(start).and(_.lte(end)) }).count(),
    db.collection('users').where({ created_at: _.gte(start).and(_.lte(end)) }).count(),
  ]);

  const sevenDaysAgo = new Date(end);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const [registeredBeforeRes, activeInLast7DaysRes] = await Promise.all([
    db.collection('users').where({ created_at: _.lte(sevenDaysAgo) }).count(),
    db.collection('users').where({
      created_at: _.lte(sevenDaysAgo),
      last_active_at: _.gte(sevenDaysAgo).and(_.lte(end)),
    }).count(),
  ]);

  const registeredBefore = registeredBeforeRes.total || 0;
  const activeInLast7Days = activeInLast7DaysRes.total || 0;

  return {
    activeUsers: activeUsersRes.total || 0,
    newUsers: newUsersRes.total || 0,
    retentionRate: registeredBefore > 0 ? Math.round((activeInLast7Days / registeredBefore) * 100) : 0,
  };
}

async function getSalesMetrics(start, end) {
  const ordersRes = await db.collection('orders').where({
    created_at: _.gte(start).and(_.lte(end)),
    status: 'paid',
  }).get();

  const orders = ordersRes.data || [];
  const totalUsersRes = await db.collection('users').count();
  const usersWithOrders = new Set(orders.map((item) => item.user_openid || item.openid).filter(Boolean)).size;

  return {
    orderCount: orders.length,
    totalRevenue: orders.reduce((sum, item) => sum + (Number(item.total_amount) || 0), 0).toFixed(2),
    conversionRate: (totalUsersRes.total || 0) > 0 ? Math.round((usersWithOrders / totalUsersRes.total) * 100) : 0,
  };
}

async function getHotAlbums(start, end) {
  const ordersRes = await db.collection('orders').where({
    created_at: _.gte(start).and(_.lte(end)),
    status: 'paid',
  }).get();

  const salesMap = {};
  (ordersRes.data || []).forEach((order) => {
    (order.items || []).forEach((item) => {
      if (!item.album_id) return;
      salesMap[item.album_id] = (salesMap[item.album_id] || 0) + (Number(item.quantity) || 0);
    });
  });

  const albumIds = Object.keys(salesMap);
  if (!albumIds.length) return [];

  const albumsRes = await db.collection('albums').where({ album_id: _.in(albumIds) }).get();
  return (albumsRes.data || [])
    .map((album) => ({ ...album, sales: salesMap[album.album_id] || 0 }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 10);
}

async function getNotificationMetrics(start, end) {
  const [sentRes, readRes] = await Promise.all([
    db.collection('notifications').where({ created_at: _.gte(start).and(_.lte(end)) }).count(),
    db.collection('notifications').where({
      created_at: _.gte(start).and(_.lte(end)),
      is_read: true,
    }).count(),
  ]);

  const totalSent = sentRes.total || 0;
  const totalRead = readRes.total || 0;

  return {
    totalSent,
    readRate: totalSent > 0 ? Math.round((totalRead / totalSent) * 100) : 0,
  };
}

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { timeRange = 'today', startDate, endDate } = event;
    const { start, end } = resolveDateRange(timeRange, startDate, endDate);

    const [userMetrics, salesMetrics, hotAlbums, notificationMetrics] = await Promise.all([
      getUserMetrics(start, end),
      getSalesMetrics(start, end),
      getHotAlbums(start, end),
      getNotificationMetrics(start, end),
    ]);

    return {
      success: true,
      data: {
        userMetrics,
        salesMetrics,
        hotAlbums,
        notificationMetrics,
        timeRange: {
          start: start.toISOString(),
          end: end.toISOString(),
        },
      },
    };
  } catch (error) {
    console.error('getAnalytics error', error);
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
      message: error.message || 'Get analytics failed.',
      code: 'GET_ANALYTICS_ERROR',
    };
  }
};
