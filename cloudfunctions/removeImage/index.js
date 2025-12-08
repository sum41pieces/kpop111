// cloudfunctions/removeImage/index.js
const cloud = require('wx-server-sdk');

// 内联管理员权限验证（避免跨目录模块引用问题）
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";
function requireAdmin() {
  // 使用 cloud.getWXContext() 获取 openid（正确方式）
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  if (!openid || openid !== ADMIN_OPENID) {
    const error = new Error("Not admin");
    error.code = 401;
    throw error;
  }
  return { isAdmin: true, openid };
}

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * removeImage
 * 删除图片（软删除，标记为已删除，并解除所有引用）
 * 入参：{ imageId, deleteFile: boolean } // deleteFile 为 true 时同时删除云存储文件
 */
exports.main = async (event, context) => {
  try {
    // 验证管理员权限
    requireAdmin();

    const { imageId, deleteFile = false } = event || {};

    if (!imageId) {
      return {
        success: false,
        message: 'imageId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    // 检查图片是否存在
    const imageRes = await db.collection('images').doc(imageId).get();
    if (!imageRes.data) {
      return {
        success: false,
        message: '图片不存在',
        code: 'IMAGE_NOT_FOUND',
      };
    }

    const imageData = imageRes.data;
    const fileID = imageData.fileID;

    // 查找所有引用该图片的集合
    const _ = db.command;

    // 从 banners 中移除引用
    await db.collection('banners')
      .where({ imageRef: imageId })
      .update({
        data: {
          imageRef: _.remove(),
          enabled: false,
        },
      });

    // 从 hot_picks 中移除引用
    await db.collection('hot_picks')
      .where({ imageRef: imageId })
      .update({
        data: {
          imageRef: _.remove(),
          enabled: false,
        },
      });

    // 从 new_arrivals 中移除引用
    await db.collection('new_arrivals')
      .where({ imageRef: imageId })
      .update({
        data: {
          imageRef: _.remove(),
          enabled: false,
        },
      });

    // 从 products 的 images 数组中移除
    const productsRes = await db.collection('products')
      .where({
        images: _.in([imageId]),
      })
      .get();

    for (const product of productsRes.data) {
      const images = (product.images || []).filter(id => id !== imageId);
      await db.collection('products').doc(product._id).update({
        data: {
          images: images,
          updatedAt: db.serverDate(),
        },
      });
    }

    // 软删除：标记图片为已删除
    await db.collection('images').doc(imageId).update({
      data: {
        deleted: true,
        deletedAt: db.serverDate(),
        used: false,
      },
    });

    // 如果要求删除云存储文件
    if (deleteFile && fileID) {
      try {
        await cloud.deleteFile({
          fileList: [fileID],
        });
      } catch (deleteError) {
        console.error('删除云存储文件失败:', deleteError);
        // 不阻止整个操作，只记录错误
      }
    }

    return {
      success: true,
      message: '图片删除成功',
    };
  } catch (error) {
    console.error('removeImage error', error);
    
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
      code: 'REMOVE_IMAGE_ERROR',
    };
  }
};

