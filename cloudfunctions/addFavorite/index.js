const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * addFavorite
 * 添加收藏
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

    // 检查是否已收藏
    const existRes = await db.collection('favorites')
      .where({
        openid,
        album_id: albumId,
      })
      .get();

    if (existRes.data.length > 0) {
      return {
        success: true,
        message: '已收藏',
        data: { isFavorite: true },
      };
    }

    // 添加收藏
    await db.collection('favorites').add({
      data: {
        openid,
        album_id: albumId,
        created_at: new Date(),
      },
    });

    return {
      success: true,
      message: '收藏成功',
      data: { isFavorite: true },
    };
  } catch (error) {
    console.error('addFavorite error', error);
    return {
      success: false,
      message: error.message || '收藏失败',
    };
  }
};


