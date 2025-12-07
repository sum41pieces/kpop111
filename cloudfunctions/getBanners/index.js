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
    // 从 banners 集合获取启用的数据，按 order 排序
    const res = await db.collection('banners')
      .where({
        enabled: true,
      })
      .orderBy('order', 'asc')
      .orderBy('createdAt', 'desc')
      .limit(10)
      .get();

    const banners = res.data || [];

    // 获取图片的 fileID
    const bannersWithImages = await Promise.all(
      banners.map(async (banner) => {
        if (banner.imageRef) {
          try {
            const imageRes = await db.collection('images').doc(banner.imageRef).get();
            if (imageRes.data && !imageRes.data.deleted) {
              return {
                ...banner,
                image: imageRes.data.fileID,
                title: banner.title || '',
                link_page: banner.redirect || '',
                link_params: banner.linkParams || {},
              };
            }
          } catch (e) {
            console.error('获取图片失败:', e);
          }
        }
        return null;
      })
    );

    // 过滤掉 null 值
    const validBanners = bannersWithImages.filter(b => b !== null);

    return {
      success: true,
      data: validBanners,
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


