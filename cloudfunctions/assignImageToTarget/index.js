// cloudfunctions/assignImageToTarget/index.js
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
 * assignImageToTarget
 * 分配图片到不同用途（banners, hot_picks, new_arrivals, product）
 * 入参：{ imageId, target, options }
 */
exports.main = async (event, context) => {
  try {
    // 验证管理员权限
    const adminCheck = requireAdmin();

    const { imageId, target, options = {} } = event || {};

    // 参数校验
    if (!imageId) {
      return {
        success: false,
        message: 'imageId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!target || !['banners', 'hot_picks', 'new_arrivals', 'product'].includes(target)) {
      return {
        success: false,
        message: 'target 必须是 banners, hot_picks, new_arrivals 或 product 之一',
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

    // 根据 target 处理不同的分配逻辑
    let result;

    switch (target) {
      case 'banners':
        // 创建或更新 banner
        const bannerData = {
          imageRef: imageId,
          title: options.title || '',
          redirect: options.redirect || '',
          order: options.order || 0,
          enabled: options.enabled !== undefined ? options.enabled : true,
          createdAt: db.serverDate(),
        };
        result = await db.collection('banners').add({ data: bannerData });
        break;

      case 'hot_picks':
        if (!options.productId) {
          return {
            success: false,
            message: 'hot_picks 需要提供 productId',
            code: 'INVALID_PARAM',
          };
        }
        const hotPickData = {
          productId: options.productId,
          imageRef: imageId,
          order: options.order || 0,
          enabled: options.enabled !== undefined ? options.enabled : true,
          note: options.note || '',
          createdAt: db.serverDate(),
        };
        result = await db.collection('hot_picks').add({ data: hotPickData });
        break;

      case 'new_arrivals':
        if (!options.productId) {
          return {
            success: false,
            message: 'new_arrivals 需要提供 productId',
            code: 'INVALID_PARAM',
          };
        }
        const newArrivalData = {
          productId: options.productId,
          imageRef: imageId,
          order: options.order || 0,
          enabled: options.enabled !== undefined ? options.enabled : true,
          note: options.note || '',
          createdAt: db.serverDate(),
        };
        result = await db.collection('new_arrivals').add({ data: newArrivalData });
        break;

      case 'product':
        if (!options.productId) {
          return {
            success: false,
            message: 'product 需要提供 productId',
            code: 'INVALID_PARAM',
          };
        }
        // 更新产品的 images 数组
        const productRes = await db.collection('products').doc(options.productId).get();
        if (!productRes.data) {
          return {
            success: false,
            message: '产品不存在',
            code: 'PRODUCT_NOT_FOUND',
          };
        }

        const slot = options.slot || 'main'; // main 或 additional
        const currentImages = productRes.data.images || [];

        if (slot === 'main') {
          // 主图：放在数组第一位
          currentImages.unshift(imageId);
        } else {
          // 附图：追加到数组
          currentImages.push(imageId);
        }

        await db.collection('products').doc(options.productId).update({
          data: {
            images: currentImages,
            updatedAt: db.serverDate(),
          },
        });

        result = { _id: options.productId };
        break;

      default:
        return {
          success: false,
          message: '不支持的 target 类型',
          code: 'INVALID_TARGET',
        };
    }

    // 更新 images.used 为 true
    await db.collection('images').doc(imageId).update({
      data: {
        used: true,
      },
    });

    return {
      success: true,
      data: {
        _id: result._id,
        target: target,
      },
      message: '图片分配成功',
    };
  } catch (error) {
    console.error('assignImageToTarget error', error);
    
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
      message: error.message || '分配图片失败',
      code: 'ASSIGN_IMAGE_ERROR',
    };
  }
};

