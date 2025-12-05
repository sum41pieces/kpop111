const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

/**
 * searchAlbums
 * 模糊搜索 title / artist / description
 * 入参：{ keyword }
 */
exports.main = async (event) => {
  try {
    const { keyword } = event || {};
    if (!keyword || !keyword.trim()) {
      return { success: false, message: 'keyword 不能为空' };
    }

    const regexp = db.RegExp({
      regexp: keyword,
      options: 'i',
    });

    const res = await db
      .collection('albums')
      .where(
        _.or([
          { title: regexp },
          { artist: regexp },
          { description: regexp },
        ]),
      )
      .limit(50)
      .get();

    return {
      success: true,
      data: res.data || [],
    };
  } catch (error) {
    console.error('searchAlbums error', error);
    return {
      success: false,
      message: error.message || '搜索失败',
    };
  }
};



