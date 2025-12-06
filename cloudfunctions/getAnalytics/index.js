const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

/**
 * getAnalytics
 * 获取数据报表（管理员专用）
 * 入参：{
 *   timeRange: 'today' | 'week' | 'month' | 'custom',
 *   startDate?: string, // ISO 日期字符串，custom 时必填
 *   endDate?: string, // ISO 日期字符串，custom 时必填
 * }
 */
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;

    // 权限检查：只有管理员可以访问
    const adminRes = await db.collection('admins').where({ openid }).get();
    if (adminRes.data.length === 0) {
      return {
        success: false,
        message: '无权限访问',
      };
    }

    const { timeRange = 'today', startDate, endDate } = event || {};

    // 计算时间范围
    const now = new Date();
    let start, end;
    
    switch (timeRange) {
      case 'today':
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        end = now;
        break;
      case 'week':
        const dayOfWeek = now.getDay();
        const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        start = new Date(now);
        start.setDate(now.getDate() - daysToMonday);
        start.setHours(0, 0, 0, 0);
        end = now;
        break;
      case 'month':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = now;
        break;
      case 'custom':
        if (!startDate || !endDate) {
          return {
            success: false,
            message: '自定义时间范围需要提供 startDate 和 endDate',
          };
        }
        start = new Date(startDate);
        end = new Date(endDate);
        break;
      default:
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        end = now;
    }

    // 并行查询各项数据
    const [
      userMetrics,
      salesMetrics,
      hotAlbums,
      notificationMetrics,
    ] = await Promise.all([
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
    return {
      success: false,
      message: error.message || '获取报表失败',
    };
  }
};

// 用户指标
async function getUserMetrics(start, end) {
  const db = cloud.database();
  const _ = db.command;

  // 活跃用户（在指定时间范围内有操作的用户）
  const activeUsersRes = await db.collection('users')
    .where({
      last_active_at: _.gte(start).and(_.lte(end)),
    })
    .count();

  // 新用户（在指定时间范围内注册的用户）
  const newUsersRes = await db.collection('users')
    .where({
      created_at: _.gte(start).and(_.lte(end)),
    })
    .count();

  // 留存率计算（简化版：7天前注册的用户中，在最近7天活跃的比例）
  const sevenDaysAgo = new Date(end);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const registeredBeforeRes = await db.collection('users')
    .where({
      created_at: _.lte(sevenDaysAgo),
    })
    .count();
  const activeInLast7DaysRes = await db.collection('users')
    .where({
      created_at: _.lte(sevenDaysAgo),
      last_active_at: _.gte(sevenDaysAgo).and(_.lte(end)),
    })
    .count();

  const registeredBefore = registeredBeforeRes.total || 0;
  const activeInLast7Days = activeInLast7DaysRes.total || 0;
  const retentionRate = registeredBefore > 0 
    ? Math.round((activeInLast7Days / registeredBefore) * 100) 
    : 0;

  return {
    activeUsers: activeUsersRes.total || 0,
    newUsers: newUsersRes.total || 0,
    retentionRate,
  };
}

// 销售指标
async function getSalesMetrics(start, end) {
  const db = cloud.database();
  const _ = db.command;

  // 订单数
  const ordersRes = await db.collection('orders')
    .where({
      created_at: _.gte(start).and(_.lte(end)),
      status: 'paid',
    })
    .get();

  const orders = ordersRes.data || [];
  const orderCount = orders.length;

  // 总收入
  const totalRevenue = orders.reduce((sum, order) => {
    return sum + (Number(order.total_amount) || 0);
  }, 0);

  // 转化率（简化版：有订单的用户数 / 总用户数）
  const totalUsersRes = await db.collection('users').count();
  const totalUsers = totalUsersRes.total || 0;
  const usersWithOrders = new Set(orders.map(o => o.user_openid || o.openid)).size;
  const conversionRate = totalUsers > 0 
    ? Math.round((usersWithOrders / totalUsers) * 100) 
    : 0;

  return {
    orderCount,
    totalRevenue: totalRevenue.toFixed(2),
    conversionRate,
  };
}

// 热门专辑
async function getHotAlbums(start, end) {
  const db = cloud.database();
  const _ = db.command;

  // 查询指定时间范围内的订单
  const ordersRes = await db.collection('orders')
    .where({
      created_at: _.gte(start).and(_.lte(end)),
      status: 'paid',
    })
    .get();

  const orders = ordersRes.data || [];
  
  // 统计每个专辑的销量
  const salesMap = {};
  orders.forEach(order => {
    (order.items || []).forEach(item => {
      const albumId = item.album_id;
      if (!salesMap[albumId]) {
        salesMap[albumId] = 0;
      }
      salesMap[albumId] += Number(item.quantity || 0);
    });
  });

  // 获取专辑详情
  const albumIds = Object.keys(salesMap);
  if (albumIds.length === 0) {
    return [];
  }

  const albumsRes = await db.collection('albums')
    .where({
      album_id: _.in(albumIds),
    })
    .get();

  const albums = albumsRes.data || [];
  
  // 合并销量数据并排序
  const hotAlbums = albums.map(album => ({
    ...album,
    sales: salesMap[album.album_id] || 0,
  })).sort((a, b) => b.sales - a.sales).slice(0, 10);

  return hotAlbums;
}

// 通知指标
async function getNotificationMetrics(start, end) {
  const db = cloud.database();
  const _ = db.command;

  // 发送总数
  const sentRes = await db.collection('notifications')
    .where({
      created_at: _.gte(start).and(_.lte(end)),
    })
    .count();

  // 已读数量
  const readRes = await db.collection('notifications')
    .where({
      created_at: _.gte(start).and(_.lte(end)),
      is_read: true,
    })
    .count();

  const totalSent = sentRes.total || 0;
  const totalRead = readRes.total || 0;
  const readRate = totalSent > 0 
    ? Math.round((totalRead / totalSent) * 100) 
    : 0;

  return {
    totalSent,
    readRate,
  };
}


