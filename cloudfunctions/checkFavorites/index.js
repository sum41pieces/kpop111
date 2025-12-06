const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * checkFavorites
 * 批量检查收藏状态
 * 入参：{ albumIds: string[] }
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

    const { albumIds } = event || {};
    if (!albumIds || !Array.isArray(albumIds) || albumIds.length === 0) {
      return {
        success: true,
        data: {},
      };
    }

    // 查询收藏记录
    const favoritesRes = await db.collection('favorites')
      .where({
        openid,
        album_id: db.command.in(albumIds),
      })
      .get();

    const favorites = favoritesRes.data || [];
    const favoriteMap = {};
    favorites.forEach(fav => {
      favoriteMap[fav.album_id] = true;
    });

    return {
      success: true,
      data: favoriteMap,
    };
  } catch (error) {
    console.error('checkFavorites error', error);
    return {
      success: false,
      message: error.message || '检查收藏状态失败',
    };
  }
};


