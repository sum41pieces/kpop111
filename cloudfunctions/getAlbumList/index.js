const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

/**
 * getAlbumList
 * 入参：{ page?, pageSize?, category? }
 * 说明：
 *  - 支持按 category 精确筛选
 *  - 默认按 created_at 倒序
 */
exports.main = async (event) => {
  try {
    const { page = 1, pageSize = 10, category } = event || {};
    const limit = Number(pageSize) || 10;
    const skip = (Number(page) - 1) * limit;

    const where = {
      status: 'online',
    };

    if (category) {
      where.category = category;
    }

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
    console.error('getAlbumList error', error);
    return {
      success: false,
      message: error.message || '获取专辑列表失败',
      code: 'GET_ALBUM_LIST_ERROR',
    };
  }
};



