const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getHotAlbums
 * 优先从 hot_picks 集合获取，如果没有则从 albums 集合计算热度
 * 入参：{ limit?: number, page?: number, alpha?: number, beta?: number }
 */
exports.main = async (event) => {
  try {
    const { limit = 6, page = 1, alpha = 1, beta = 3 } = event || {};
    const pageSize = Number(limit) || 6;
    const skip = (Number(page) - 1) * pageSize;

    // 优先从 hot_picks 集合获取
    try {
      const hotPicksRes = await db
        .collection('hot_picks')
        .where({ enabled: true })
        .orderBy('order', 'asc')
        .orderBy('createdAt', 'desc')
        .limit(pageSize * 2) // 多取一些，因为可能有些产品不存在
        .get();

      if (hotPicksRes.data && hotPicksRes.data.length > 0) {
        const hotPicks = hotPicksRes.data;
        const result = [];

        for (const pick of hotPicks) {
          try {
            // 获取产品信息
            const productRes = await db.collection('products').doc(pick.productId).get();
            if (!productRes.data || productRes.data.status !== 'published') {
              continue;
            }

            let product = productRes.data;

            // 如果 hot_picks 有 imageRef，使用它；否则使用产品的默认图片
            if (pick.imageRef) {
              try {
                const imageRes = await db.collection('images').doc(pick.imageRef).get();
                if (imageRes.data && !imageRes.data.deleted) {
                  product.cover_url = imageRes.data.fileID;
                  product.cover = imageRes.data.fileID;
                }
              } catch (e) {
                console.error('获取图片失败:', e);
              }
            }

            // 兼容 albums 集合的字段名
            if (!product.album_id) {
              product.album_id = product._id;
            }

            result.push(product);
            if (result.length >= pageSize) break;
          } catch (e) {
            console.error('获取产品失败:', e);
            continue;
          }
        }

        if (result.length > 0) {
          return {
            success: true,
            data: result,
            total: result.length,
          };
        }
      }
    } catch (e) {
      console.warn('从 hot_picks 获取失败，回退到 albums:', e);
    }

    // 回退到原来的逻辑：从 albums 集合计算热度
    const albumsRes = await db
      .collection('albums')
      .limit(100)
      .get();

    const albums = albumsRes.data || [];
    if (!albums.length) {
      return { success: true, data: [] };
    }

    const albumIds = albums.map((item) => item.album_id);

    const ordersRes = await db
      .collection('orders')
      .where({ status: 'paid' })
      .get();

    const soldMap = {};
    albumIds.forEach((id) => {
      soldMap[id] = 0;
    });

    (ordersRes.data || []).forEach((order) => {
      (order.items || []).forEach((item) => {
        if (soldMap[item.album_id] !== undefined) {
          soldMap[item.album_id] += Number(item.quantity || 0);
        }
      });
    });

    const enriched = albums.map((album) => {
      const views = Number(album.views || 0);
      const sales = soldMap[album.album_id] || 0;
      const hotScore = views * alpha + sales * beta;
      return {
        ...album,
        views,
        sales,
        hot_score: hotScore,
      };
    });

    enriched.sort((a, b) => b.hot_score - a.hot_score);

    // 分页处理
    const paginated = enriched.slice(skip, skip + pageSize);

    return {
      success: true,
      data: paginated,
      total: enriched.length,
    };
  } catch (error) {
    console.error('getHotAlbums error', error);
    return {
      success: false,
      message: error.message || '获取热门专辑失败',
    };
  }
};



