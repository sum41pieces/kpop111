// cloudfunctions/uploadImage/index.js
// 上传图片并保存到数据库（按用途分类）

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

// 管理员权限验证（内联）
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";
function requireAdmin() {
  // 使用 cloud.getWXContext() 获取 openid（正确方式）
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
 * uploadImage
 * 上传图片并保存到数据库（按用途分类）
 * 入参：{ fileID, fileName, target, options }
 * target: 'banner' | 'hot_pick' | 'new_release' | 'product'
 * options: 根据 target 不同而不同
 */
exports.main = async (event, context) => {
  try {
    // 验证管理员权限
    requireAdmin();

    const { fileID, fileName, target, options = {} } = event || {};

    // 参数校验
    if (!fileID) {
      return {
        success: false,
        message: 'fileID 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!target) {
      return {
        success: false,
        message: 'target 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    const now = new Date();

    // 根据 target 保存到不同的集合
    switch (target) {
      case 'banner': {
        // 保存到 banners 集合
        const bannerData = {
          imageUrl: fileID,
          title: options.title || '',
          sort: options.sort || 0,
          link_page: options.link_page || '',
          link_params: options.link_params || {},
          enabled: options.enabled !== false, // 默认启用
          createdAt: now,
          updatedAt: now,
        };
        const bannerRes = await db.collection('banners').add({ data: bannerData });
        return {
          success: true,
          data: {
            _id: bannerRes._id,
            fileID: fileID,
            target: 'banner',
          },
          message: 'Banner 上传成功',
        };
      }

      case 'hot_pick': {
        // 保存到 hot_picks 集合
        if (!options.productId) {
          return {
            success: false,
            message: 'hot_pick 需要提供 productId',
            code: 'INVALID_PARAM',
          };
        }
        const hotPickData = {
          productId: options.productId,
          imageUrl: fileID,
          sort: options.sort || 0,
          enabled: options.enabled !== false,
          createdAt: now,
          updatedAt: now,
        };
        const hotPickRes = await db.collection('hot_picks').add({ data: hotPickData });
        return {
          success: true,
          data: {
            _id: hotPickRes._id,
            fileID: fileID,
            target: 'hot_pick',
          },
          message: 'Hot Pick 上传成功',
        };
      }

      case 'new_release': {
        // 保存到 new_releases 集合
        if (!options.productId) {
          return {
            success: false,
            message: 'new_release 需要提供 productId',
            code: 'INVALID_PARAM',
          };
        }
        const newReleaseData = {
          productId: options.productId,
          imageUrl: fileID,
          sort: options.sort || 0,
          enabled: options.enabled !== false,
          createdAt: now,
          updatedAt: now,
        };
        const newReleaseRes = await db.collection('new_releases').add({ data: newReleaseData });
        return {
          success: true,
          data: {
            _id: newReleaseRes._id,
            fileID: fileID,
            target: 'new_release',
          },
          message: 'New Release 上传成功',
        };
      }

      case 'product': {
        // 更新 products 集合
        if (!options.productId) {
          return {
            success: false,
            message: 'product 需要提供 productId',
            code: 'INVALID_PARAM',
          };
        }
        const slot = options.slot || 'main'; // 'main' 或 'detail'
        
        // 获取产品信息
        const productRes = await db.collection('products').doc(options.productId).get();
        if (!productRes.data) {
          return {
            success: false,
            message: '产品不存在',
            code: 'PRODUCT_NOT_FOUND',
          };
        }

        const updateData = {
          updatedAt: now,
        };

        if (slot === 'main') {
          // 更新主图
          updateData.imageUrl = fileID;
          // 如果 images 数组为空，将主图也加入数组
          const images = productRes.data.images || [];
          if (images.length === 0) {
            updateData.images = [fileID];
          } else {
            // 将主图放在第一位
            updateData.images = [fileID, ...images.filter(img => img !== fileID)];
          }
        } else {
          // 添加详情图
          const images = productRes.data.images || [];
          if (!images.includes(fileID)) {
            updateData.images = [...images, fileID];
          }
        }

        await db.collection('products').doc(options.productId).update({
          data: updateData,
        });

        return {
          success: true,
          data: {
            productId: options.productId,
            fileID: fileID,
            slot: slot,
            target: 'product',
          },
          message: '产品图片更新成功',
        };
      }

      default:
        return {
          success: false,
          message: `不支持的 target: ${target}`,
          code: 'INVALID_TARGET',
        };
    }
  } catch (error) {
    console.error('uploadImage error', error);
    
    // 如果是权限错误，返回 401
    if (error.code === 401 || error.statusCode === 401) {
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
