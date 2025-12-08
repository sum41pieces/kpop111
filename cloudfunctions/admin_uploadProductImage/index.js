// cloudfunctions/admin_uploadProductImage/index.js
// 管理员上传商品图片并精准绑定到商品

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

/**
 * 验证管理员权限
 */
function requireAdmin() {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  if (!openid || openid !== ADMIN_OPENID) {
    const error = new Error('无权限访问：需要管理员权限');
    error.code = 401;
    error.statusCode = 401;
    throw error;
  }
  return { isAdmin: true, openid };
}

/**
 * admin_uploadProductImage
 * 上传商品图片并精准绑定
 * 入参：{
 *   productId: string,           // 必填
 *   fileID: string,              // 云存储文件ID（前端已上传）
 *   imageType: "cover" | "detail" // 图片类型
 * }
 * 返回：{
 *   success: boolean,
 *   message: string,
 *   imageData: Object
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { productId, fileID, imageType = 'detail' } = event || {};

    if (!productId) {
      return {
        success: false,
        message: 'productId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!fileID) {
      return {
        success: false,
        message: 'fileID 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!['cover', 'detail'].includes(imageType)) {
      return {
        success: false,
        message: 'imageType 必须是 "cover" 或 "detail"',
        code: 'INVALID_PARAM',
      };
    }

    // 检查商品是否存在
    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return {
        success: false,
        message: '商品不存在',
        code: 'PRODUCT_NOT_FOUND',
      };
    }

    const product = productRes.data;
    let images = product.images || [];

    if (imageType === 'cover') {
      // 封面图：替换或新增
      // 移除旧的 cover 类型图片
      images = images.filter(img => img.type !== 'cover');
      // 添加新的封面图
      images.unshift({
        fileID: fileID,
        type: 'cover',
        order: 0,
      });
    } else {
      // 详情图：追加到末尾
      const maxOrder = images.length > 0
        ? Math.max(...images.filter(img => img.type === 'detail').map(img => img.order || 0))
        : 0;
      images.push({
        fileID: fileID,
        type: 'detail',
        order: maxOrder + 1,
      });
    }

    // 更新商品
    await db.collection('products').doc(productId).update({
      data: {
        images: images,
        updated_at: new Date(),
      },
    });

    // 写入 media_library 记录 + markUsed
    try {
      const now = Date.now();
      const buckets = ['products', 'banners', 'posts', 'avatars', 'others'];
      const mediaRes = await db.collection('media_library').where({ fileID }).limit(1).get();
      if (mediaRes.data && mediaRes.data.length) {
        const existing = mediaRes.data[0];
        const usedBy = {};
        buckets.forEach(k => {
          const arr = existing.usedBy && Array.isArray(existing.usedBy[k]) ? existing.usedBy[k] : [];
          usedBy[k] = k === 'products'
            ? (arr.includes(productId) ? arr : arr.concat([productId]))
            : arr;
        });
        const refCount = buckets.reduce((sum, k) => sum + (Array.isArray(usedBy[k]) ? usedBy[k].length : 0), 0);
        await db.collection('media_library').doc(existing._id).update({
          data: {
            type: 'product',
            ownerId: productId,
            usedBy,
            refCount,
            status: refCount > 0 ? 'active' : 'unused',
            updatedAt: now,
            lastUsedAt: now,
          },
        });
      } else {
        const usedBy = {
          products: [productId],
          banners: [],
          posts: [],
          avatars: [],
          others: [],
        };
        await db.collection('media_library').add({
          data: {
            fileID,
            fileId: fileID,
            type: 'product',
            ownerId: productId,
            usedBy,
            refCount: 1,
            status: 'active',
            createdAt: now,
            updatedAt: now,
            lastUsedAt: now,
          },
        });
      }
    } catch (err) {
      console.warn('media_library upsert warn', err);
    }

    return {
      success: true,
      message: '图片上传成功',
      imageData: {
        fileID: fileID,
        type: imageType,
        order: imageType === 'cover' ? 0 : images.length - 1,
      },
    };
  } catch (error) {
    console.error('admin_uploadProductImage error', error);

    if (error.code === 401) {
      return {
        success: false,
        message: error.message || '无权限访问',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || '上传图片失败',
      code: 'UPLOAD_IMAGE_ERROR',
    };
  }
};

