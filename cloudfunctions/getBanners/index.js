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
    // 从 banners 集合获取启用的数据，按 sort 排序（兼容 order 字段）
    const res = await db.collection('banners')
      .where({
        enabled: true,
      })
      .orderBy('sort', 'asc') // 使用 sort 字段（新结构）
      .orderBy('createdAt', 'desc')
      .limit(10)
      .get();

    const banners = res.data || [];

    // 分离新旧数据
    const newBanners = banners.filter(b => b.imageUrl); // 新结构：有 imageUrl
    const oldBanners = banners.filter(b => b.imageRef && !b.imageUrl); // 旧结构：有 imageRef 但没有 imageUrl

    // 处理新结构数据（直接使用 imageUrl）
    const newBannersWithImages = newBanners.map((banner) => ({
      ...banner,
      image: banner.imageUrl, // 统一使用 image 字段
      title: banner.title || '',
      link_page: banner.link_page || banner.redirect || '',
      link_params: banner.link_params || banner.linkParams || {},
    }));

    // 处理旧结构数据（从 images 集合查询）
    const oldBannersWithImages = await Promise.all(
      oldBanners.map(async (banner) => {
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
        return null;
      })
    );

    // 合并新旧数据，过滤掉 null 值
    const allBanners = [
      ...newBannersWithImages,
      ...oldBannersWithImages.filter(b => b !== null),
    ];

    return {
      success: true,
      data: allBanners,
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


