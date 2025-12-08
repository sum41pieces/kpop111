// cloudfunctions/admin_deleteProductImage/index.js
// 管理员删除商品图片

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
 * admin_deleteProductImage
 * 删除商品图片
 * 入参：{
 *   productId: string,           // 必填
 *   fileID: string,              // 要删除的图片fileID
 *   deleteFromStorage: boolean  // 是否同时删除云存储文件（默认false）
 * }
 * 返回：{
 *   success: boolean,
 *   message: string
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { productId, fileID, deleteFromStorage = false } = event || {};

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

    // 移除指定fileID的图片
    const beforeCount = images.length;
    images = images.filter(img => img.fileID !== fileID);

    if (images.length === beforeCount) {
      return {
        success: false,
        message: '图片不存在',
        code: 'IMAGE_NOT_FOUND',
      };
    }

    // 重新排序（保持order连续）
    images = images.map((img, index) => ({
      ...img,
      order: index,
    }));

    // 更新商品
    await db.collection('products').doc(productId).update({
      data: {
        images: images,
        updated_at: new Date(),
      },
    });

    // 同步 media_library 引用移除
    try {
      const mediaRes = await db.collection('media_library').where({ fileID }).limit(1).get();
      if (mediaRes.data && mediaRes.data.length) {
        const record = mediaRes.data[0];
        const buckets = ['products', 'banners', 'posts', 'avatars', 'others'];
        const usedBy = {};
        buckets.forEach(k => {
          const arr = record.usedBy && Array.isArray(record.usedBy[k]) ? record.usedBy[k] : [];
          usedBy[k] = k === 'products' ? arr.filter(x => x !== productId) : arr;
        });
        const refCount = buckets.reduce((sum, k) => sum + (Array.isArray(usedBy[k]) ? usedBy[k].length : 0), 0);
        await db.collection('media_library').doc(record._id).update({
          data: {
            usedBy,
            refCount,
            status: refCount === 0 ? 'unused' : 'active',
            updatedAt: Date.now(),
          },
        });
      }
    } catch (err) {
      console.warn('media_library removeUsed warn', err);
    }

    // 可选：删除云存储文件
    if (deleteFromStorage) {
      try {
        await cloud.deleteFile({
          fileList: [fileID],
        });
      } catch (deleteError) {
        console.warn('删除云存储文件失败', deleteError);
        // 不阻止整个流程
      }
    }

    return {
      success: true,
      message: '图片删除成功',
    };
  } catch (error) {
    console.error('admin_deleteProductImage error', error);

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
      message: error.message || '删除图片失败',
      code: 'DELETE_IMAGE_ERROR',
    };
  }
};

