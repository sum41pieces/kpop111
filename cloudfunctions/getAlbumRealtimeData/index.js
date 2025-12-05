const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getAlbumRealtimeData
 * 入参：{ albumIds: string[] }
 * 返回：每个 album_id 的 { stock, sales }
 */
exports.main = async (event) => {
  try {
    const { albumIds } = event || {};
    if (!Array.isArray(albumIds) || !albumIds.length) {
      return {
        success: false,
        message: 'albumIds 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    const albumsRes = await db
      .collection('albums')
      .where({
        album_id: db.command.in(albumIds),
      })
      .get();

    const stockMap = {};
    (albumsRes.data || []).forEach((a) => {
      stockMap[a.album_id] = typeof a.stock === 'number' ? a.stock : 0;
    });

    const ordersRes = await db
      .collection('orders')
      .where({
        status: 'paid',
      })
      .get();

    const salesMap = {};
    albumIds.forEach((id) => {
      salesMap[id] = 0;
    });

    (ordersRes.data || []).forEach((order) => {
      (order.items || []).forEach((item) => {
        if (salesMap[item.album_id] !== undefined) {
          salesMap[item.album_id] += Number(item.quantity || 0);
        }
      });
    });

    const result = albumIds.map((id) => ({
      album_id: id,
      stock: stockMap[id] || 0,
      sales: salesMap[id] || 0,
    }));

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    console.error('getAlbumRealtimeData error', error);
    return {
      success: false,
      message: error.message || '获取实时数据失败',
      code: 'GET_ALBUM_REALTIME_ERROR',
    };
  }
};



