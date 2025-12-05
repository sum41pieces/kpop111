const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getAlbumDetail
 * 入参：{ album_id }
 */
exports.main = async (event) => {
  try {
    const { album_id } = event || {};
    if (!album_id) {
      return {
        success: false,
        message: 'album_id 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    const res = await db
      .collection('albums')
      .where({ album_id })
      .limit(1)
      .get();

    if (!res.data || !res.data.length) {
      return {
        success: false,
        message: '专辑不存在',
        code: 'NOT_FOUND',
      };
    }

    // 自增浏览量
    await db.collection('albums').where({ album_id }).update({
      data: {
        views: db.command.inc(1),
      },
    });

    return {
      success: true,
      data: res.data[0],
    };
  } catch (error) {
    console.error('getAlbumDetail error', error);
    return {
      success: false,
      message: error.message || '获取专辑详情失败',
      code: 'GET_ALBUM_DETAIL_ERROR',
    };
  }
};



