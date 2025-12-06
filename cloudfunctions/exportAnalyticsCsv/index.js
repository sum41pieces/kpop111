const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

/**
 * exportAnalyticsCsv
 * 导出数据报表为 CSV（管理员专用）
 * 入参：{
 *   timeRange: 'today' | 'week' | 'month' | 'custom',
 *   startDate?: string,
 *   endDate?: string,
 * }
 */
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;

    // 权限检查
    const adminRes = await db.collection('admins').where({ openid }).get();
    if (adminRes.data.length === 0) {
      return {
        success: false,
        message: '无权限访问',
      };
    }

    const { timeRange = 'today', startDate, endDate } = event || {};

    // 计算时间范围（复用 getAnalytics 的逻辑）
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

    // 获取数据（复用 getAnalytics 的逻辑）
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

    // 生成 CSV
    const csvLines = [];
    
    // 标题
    csvLines.push('K-POP 商城数据报表');
    csvLines.push(`时间范围: ${start.toISOString().split('T')[0]} 至 ${end.toISOString().split('T')[0]}`);
    csvLines.push('');

    // 用户数据
    csvLines.push('用户数据');
    csvLines.push('指标,数值');
    csvLines.push(`活跃用户,${userMetrics.activeUsers}`);
    csvLines.push(`新用户,${userMetrics.newUsers}`);
    csvLines.push(`留存率,${userMetrics.retentionRate}%`);
    csvLines.push('');

    // 销售数据
    csvLines.push('销售数据');
    csvLines.push('指标,数值');
    csvLines.push(`订单数,${salesMetrics.orderCount}`);
    csvLines.push(`总收入,¥${salesMetrics.totalRevenue}`);
    csvLines.push(`转化率,${salesMetrics.conversionRate}%`);
    csvLines.push('');

    // 热门专辑
    csvLines.push('热门专辑 TOP 10');
    csvLines.push('排名,专辑ID,标题,艺术家,销量');
    hotAlbums.forEach((album, index) => {
      csvLines.push(`${index + 1},${album.album_id},"${album.title}","${album.artist || ''}",${album.sales || 0}`);
    });
    csvLines.push('');

    // 通知统计
    csvLines.push('通知统计');
    csvLines.push('指标,数值');
    csvLines.push(`发送总数,${notificationMetrics.totalSent}`);
    csvLines.push(`已读率,${notificationMetrics.readRate}%`);

    const csvData = csvLines.join('\n');

    return {
      success: true,
      csvData,
      message: '导出成功',
    };
  } catch (error) {
    console.error('exportAnalyticsCsv error', error);
    return {
      success: false,
      message: error.message || '导出失败',
    };
  }
};

// 复用 getAnalytics 中的辅助函数
async function getUserMetrics(start, end) {
  const db = cloud.database();
  const _ = db.command;
  const activeUsersRes = await db.collection('users')
    .where({
      last_active_at: _.gte(start).and(_.lte(end)),
    })
    .count();
  const newUsersRes = await db.collection('users')
    .where({
      created_at: _.gte(start).and(_.lte(end)),
    })
    .count();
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

async function getSalesMetrics(start, end) {
  const db = cloud.database();
  const _ = db.command;
  const ordersRes = await db.collection('orders')
    .where({
      created_at: _.gte(start).and(_.lte(end)),
      status: 'paid',
    })
    .get();
  const orders = ordersRes.data || [];
  const orderCount = orders.length;
  const totalRevenue = orders.reduce((sum, order) => {
    return sum + (Number(order.total_amount) || 0);
  }, 0);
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

async function getHotAlbums(start, end) {
  const db = cloud.database();
  const _ = db.command;
  const ordersRes = await db.collection('orders')
    .where({
      created_at: _.gte(start).and(_.lte(end)),
      status: 'paid',
    })
    .get();
  const orders = ordersRes.data || [];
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
  const hotAlbums = albums.map(album => ({
    ...album,
    sales: salesMap[album.album_id] || 0,
  })).sort((a, b) => b.sales - a.sales).slice(0, 10);
  return hotAlbums;
}

async function getNotificationMetrics(start, end) {
  const db = cloud.database();
  const _ = db.command;
  const sentRes = await db.collection('notifications')
    .where({
      created_at: _.gte(start).and(_.lte(end)),
    })
    .count();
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


