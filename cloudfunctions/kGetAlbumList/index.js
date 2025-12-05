// 预留给 HTTP 或第三方使用的专辑列表接口（与 getAlbumList 类似）
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event) => {
  try {
    const { page = 1, pageSize = 10 } = event || {};
    const limit = Number(pageSize) || 10;
    const skip = (Number(page) - 1) * limit;

    const where = {
      status: 'online',
    };

    const [countRes, listRes] = await Promise.all([
      db.collection('albums').where(where).count(),
      db
        .collection('albums')
        .where(where)
        .orderBy('created_at', 'desc')
        .skip(skip)
        .limit(limit)
        .get(),
    ]);

    return {
      success: true,
      data: listRes.data || [],
      total: countRes.total || 0,
      page: Number(page),
      pageSize: limit,
    };
  } catch (error) {
    console.error('kGetAlbumList error', error);
    return {
      success: false,
      message: error.message || '获取专辑列表失败',
      code: 'K_GET_ALBUM_LIST_ERROR',
    };
  }
};



