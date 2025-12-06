const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getBanners
 * 获取首页轮播图数据
 * 入参：无
 * 返回：轮播图列表，包含 image, title, link_page, link_params
 */
exports.main = async (event) => {
  try {
    // 从 banners 集合获取数据
    const res = await db.collection('banners')
      .where({
        status: 'active',
      })
      .orderBy('sort', 'asc')
      .orderBy('created_at', 'desc')
      .limit(10)
      .get();

    const banners = res.data || [];

    // 如果数据库中没有数据，返回空数组，前端会使用默认数据
    return {
      success: true,
      data: banners,
    };
  } catch (error) {
    console.error('getBanners error', error);
    // 如果集合不存在或其他错误，返回空数组
    return {
      success: true,
      data: [],
    };
  }
};


