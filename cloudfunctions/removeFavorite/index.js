const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * removeFavorite
 * 取消收藏
 * 入参：{ albumId: string }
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

    const { albumId } = event || {};
    if (!albumId) {
      return {
        success: false,
        message: '专辑ID不能为空',
      };
    }

    // 删除收藏
    const res = await db.collection('favorites')
      .where({
        openid,
        album_id: albumId,
      })
      .remove();

    return {
      success: true,
      message: '取消收藏成功',
      data: { isFavorite: false, deleted: res.stats.removed || 0 },
    };
  } catch (error) {
    console.error('removeFavorite error', error);
    return {
      success: false,
      message: error.message || '取消收藏失败',
    };
  }
};


