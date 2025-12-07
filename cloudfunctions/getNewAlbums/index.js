const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getNewAlbums
 * 优先从 new_arrivals 集合获取，如果没有则从 albums 集合获取最新上架
 * 入参：{ limit?: number, page?: number }
 */
exports.main = async (event) => {
  try {
    const { limit = 6, page = 1 } = event || {};
    const pageSize = Number(limit) || 6;
    const skip = (Number(page) - 1) * pageSize;

    // 优先从 new_arrivals 集合获取
    try {
      const newArrivalsRes = await db
        .collection('new_arrivals')
        .where({ enabled: true })
        .orderBy('order', 'asc')
        .orderBy('createdAt', 'desc')
        .limit(pageSize * 2) // 多取一些，因为可能有些产品不存在
        .get();

      if (newArrivalsRes.data && newArrivalsRes.data.length > 0) {
        const newArrivals = newArrivalsRes.data;
        const result = [];

        for (const arrival of newArrivals) {
          try {
            // 获取产品信息
            const productRes = await db.collection('products').doc(arrival.productId).get();
            if (!productRes.data || productRes.data.status !== 'published') {
              continue;
            }

            let product = productRes.data;

            // 如果 new_arrivals 有 imageRef，使用它；否则使用产品的默认图片
            if (arrival.imageRef) {
              try {
                const imageRes = await db.collection('images').doc(arrival.imageRef).get();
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
      console.warn('从 new_arrivals 获取失败，回退到 albums:', e);
    }

    // 回退到原来的逻辑：从 albums 集合获取最新上架
    const albumsRes = await db
      .collection('albums')
      .orderBy('created_at', 'desc')
      .limit(50)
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
      const stock = typeof album.stock === 'number' ? album.stock : 0;
      return {
        ...album,
        sales: soldMap[album.album_id] || 0,
        isOutOfStock: stock <= 0,
      };
    });

    enriched.sort((a, b) => {
      if (a.isOutOfStock && !b.isOutOfStock) return 1;
      if (!a.isOutOfStock && b.isOutOfStock) return -1;
      const at = a.created_at || '';
      const bt = b.created_at || '';
      return bt.localeCompare(at);
    });

    // 分页处理
    const paginated = enriched.slice(skip, skip + pageSize);

    return {
      success: true,
      data: paginated,
      total: enriched.length,
    };
  } catch (error) {
    console.error('getNewAlbums error', error);
    return {
      success: false,
      message: error.message || '获取新品失败',
    };
  }
};



