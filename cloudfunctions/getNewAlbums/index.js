const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getNewAlbums
 * 获取最新上架专辑，缺货自动下沉或标记
 * 入参：{ limit?: number }
 */
exports.main = async (event) => {
  try {
    const { limit = 6 } = event || {};

    const albumsRes = await db
      .collection('albums')
      .orderBy('created_at', 'desc')
      .limit(50)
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
      const stock = typeof album.stock === 'number' ? album.stock : 0;
      return {
        ...album,
        sales: soldMap[album.album_id] || 0,
        isOutOfStock: stock <= 0,
      };
    });

    enriched.sort((a, b) => {
      if (a.isOutOfStock && !b.isOutOfStock) return 1;
      if (!a.isOutOfStock && b.isOutOfStock) return -1;
      const at = a.created_at || '';
      const bt = b.created_at || '';
      return bt.localeCompare(at);
    });

    return {
      success: true,
      data: enriched.slice(0, Number(limit) || 6),
    };
  } catch (error) {
    console.error('getNewAlbums error', error);
    return {
      success: false,
      message: error.message || '获取新品失败',
    };
  }
};


