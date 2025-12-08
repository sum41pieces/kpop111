// cloudfunctions/getHomeData/index.js
// 获取首页数据（banners, hot_picks, new_releases）

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getHomeData
 * 获取首页数据
 * 入参：无
 * 返回：{ banners, hot_picks, new_releases }
 */
exports.main = async (event) => {
  try {
    // 并行获取所有数据
    const [bannersRes, hotPicksRes, newReleasesRes] = await Promise.all([
      // 获取启用的 banners，按 sort 排序
      db.collection('banners')
        .where({ enabled: true })
        .orderBy('sort', 'asc')
        .orderBy('createdAt', 'desc')
        .limit(10)
        .get(),
      
      // 获取启用的 hot_picks，按 sort 排序
      db.collection('hot_picks')
        .where({ enabled: true })
        .orderBy('sort', 'asc')
        .limit(10)
        .get(),
      
      // 获取启用的 new_releases，按 sort 排序
      db.collection('new_releases')
        .where({ enabled: true })
        .orderBy('sort', 'asc')
        .limit(10)
        .get(),
    ]);

    // 获取 hot_picks 和 new_releases 关联的产品信息
    const hotPicks = hotPicksRes.data || [];
    const newReleases = newReleasesRes.data || [];
    
    const productIds = [
      ...hotPicks.map(p => p.productId),
      ...newReleases.map(p => p.productId),
    ].filter((id, index, arr) => arr.indexOf(id) === index); // 去重

    let productsMap = {};
    if (productIds.length > 0) {
      const productsRes = await db.collection('products')
        .where({
          _id: db.command.in(productIds),
          isActive: true,
        })
        .get();
      
      productsRes.data.forEach(product => {
        productsMap[product._id] = product;
      });
    }

    // 组装 hot_picks 数据
    const hotPicksWithProducts = hotPicks.map(pick => {
      const product = productsMap[pick.productId];
      return {
        ...pick,
        product: product || null,
        // 如果 pick 有 imageUrl，使用 pick 的；否则使用 product 的
        imageUrl: pick.imageUrl || (product ? product.imageUrl : ''),
      };
    }).filter(pick => pick.product !== null); // 过滤掉产品不存在的

    // 组装 new_releases 数据
    const newReleasesWithProducts = newReleases.map(release => {
      const product = productsMap[release.productId];
      return {
        ...release,
        product: product || null,
        // 如果 release 有 imageUrl，使用 release 的；否则使用 product 的
        imageUrl: release.imageUrl || (product ? product.imageUrl : ''),
      };
    }).filter(release => release.product !== null); // 过滤掉产品不存在的

    // 确保 banners 数据格式正确
    const banners = (bannersRes.data || []).map(banner => ({
      ...banner,
      imageUrl: banner.imageUrl || banner.image || '', // 确保有 imageUrl 字段
    }));

    console.log('getHomeData banners count:', banners.length);
    console.log('getHomeData banners sample:', banners[0]);

    return {
      success: true,
      data: {
        banners: banners,
        hot_picks: hotPicksWithProducts,
        new_releases: newReleasesWithProducts,
      },
    };
  } catch (error) {
    console.error('getHomeData error', error);
    
    // 如果集合不存在，返回空数据
    return {
      success: true,
      data: {
        banners: [],
        hot_picks: [],
        new_releases: [],
      },
    };
  }
};

