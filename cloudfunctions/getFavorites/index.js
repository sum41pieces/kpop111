const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getFavorites
 * 获取收藏列表
 * 入参：{ page?: number, pageSize?: number }
 */
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;

    if (!openid) {
      return {
        success: false,
        message: '未登录',
      };
    }

    const { page = 1, pageSize = 10 } = event || {};
    const limit = Number(pageSize) || 10;
    const skip = (Number(page) - 1) * limit;

    // 查询收藏记录
    const favoritesRes = await db.collection('favorites')
      .where({ openid })
      .orderBy('created_at', 'desc')
      .skip(skip)
      .limit(limit)
      .get();

    const favorites = favoritesRes.data || [];
    const albumIds = favorites.map(f => f.album_id);

    if (albumIds.length === 0) {
      return {
        success: true,
        data: [],
        total: 0,
      };
    }

    // 查询专辑详情
    const albumsRes = await db.collection('albums')
      .where({
        album_id: db.command.in(albumIds),
      })
      .get();

    const albums = albumsRes.data || [];
    const albumMap = {};
    albums.forEach(album => {
      albumMap[album.album_id] = album;
    });

    // 合并数据，保持收藏顺序
    const result = favorites.map(fav => {
      const album = albumMap[fav.album_id];
      if (!album) return null;
      return {
        ...album,
        isFavorite: true,
        favorite_id: fav._id,
        favorited_at: fav.created_at,
      };
    }).filter(Boolean);

    // 获取总数
    const countRes = await db.collection('favorites')
      .where({ openid })
      .count();

    return {
      success: true,
      data: result,
      total: countRes.total || 0,
    };
  } catch (error) {
    console.error('getFavorites error', error);
    return {
      success: false,
      message: error.message || '获取收藏列表失败',
    };
  }
};


