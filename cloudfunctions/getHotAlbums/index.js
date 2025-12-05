const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getHotAlbums
 * 计算热度：hot_score = views * α + sales * β
 * 入参：{ limit?: number, page?: number, alpha?: number, beta?: number }
 */
exports.main = async (event) => {
  try {
    const { limit = 6, page = 1, alpha = 1, beta = 3 } = event || {};
    const pageSize = Number(limit) || 6;
    const skip = (Number(page) - 1) * pageSize;

    const albumsRes = await db
      .collection('albums')
      .limit(100)
      .get();

    const albums = albumsRes.data || [];
    if (!albums.length) {
      return { success: true, data: [] };
    }

    const albumIds = albums.map((item) => item.album_id);

    const ordersRes = await db
      .collection('orders')
      .where({ status: 'paid' })
      .get();

    const soldMap = {};
    albumIds.forEach((id) => {
      soldMap[id] = 0;
    });

    (ordersRes.data || []).forEach((order) => {
      (order.items || []).forEach((item) => {
        if (soldMap[item.album_id] !== undefined) {
          soldMap[item.album_id] += Number(item.quantity || 0);
        }
      });
    });

    const enriched = albums.map((album) => {
      const views = Number(album.views || 0);
      const sales = soldMap[album.album_id] || 0;
      const hotScore = views * alpha + sales * beta;
      return {
        ...album,
        views,
        sales,
        hot_score: hotScore,
      };
    });

    enriched.sort((a, b) => b.hot_score - a.hot_score);

    // 分页处理
    const paginated = enriched.slice(skip, skip + pageSize);

    return {
      success: true,
      data: paginated,
      total: enriched.length,
    };
  } catch (error) {
    console.error('getHotAlbums error', error);
    return {
      success: false,
      message: error.message || '获取热门专辑失败',
    };
  }
};



