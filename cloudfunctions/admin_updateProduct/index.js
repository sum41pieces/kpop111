// cloudfunctions/admin_updateProduct/index.js
// 管理员更新商品

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

function normalizeImages(images = []) {
  if (!Array.isArray(images)) return [];
  const normalized = images
    .filter(img => img && img.fileID)
    .map((img, index) => ({
      fileID: img.fileID,
      type: img.type === 'cover' ? 'cover' : 'detail',
      order: img.order !== undefined ? Number(img.order) : index,
      createdAt: img.createdAt || Date.now(),
    }))
    .sort((a, b) => a.order - b.order);
  return normalized.map((img, idx) => ({ ...img, order: idx }));
}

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
 * admin_updateProduct
 * 更新商品
 * 入参：{
 *   productId: string,           // 必填
 *   productData: {               // 要更新的字段（部分更新）
 *     title?: string,
 *     subtitle?: string,
 *     description?: string,
 *     categories?: string[],
 *     tags?: string[],
 *     price?: number,
 *     cost?: number,
 *     stock?: number,
 *     is_presale?: boolean,
 *     presale_date?: ISODate,
 *     images?: Array,
 *     sku?: Array,
 *     published?: boolean
 *   }
 * }
 * 返回：{
 *   success: boolean,
 *   message: string
 * }
 */
exports.main = async (event) => {
  const requestId = cloud.getWXContext().REQUESTID || '';
  let adminId = '';
  try {
    const admin = requireAdmin();
    adminId = admin.openid || '';

    const { productId, productData = {} } = event || {};

    if (!productId) {
      return {
        success: false,
        message: 'productId 不能为空',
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

    // 构建更新数据
    const updateData = {
      updated_at: new Date(),
    };

    // 只更新提供的字段
    if (productData.title !== undefined) {
      updateData.title = String(productData.title).trim();
    }
    if (productData.subtitle !== undefined) {
      updateData.subtitle = String(productData.subtitle);
    }
    if (productData.description !== undefined) {
      updateData.description = String(productData.description);
    }
    if (productData.categories !== undefined) {
      updateData.categories = Array.isArray(productData.categories) ? productData.categories : [];
    }
    if (productData.tags !== undefined) {
      updateData.tags = Array.isArray(productData.tags) ? productData.tags : [];
    }
    if (productData.price !== undefined) {
      const price = Number(productData.price);
      if (isNaN(price) || price < 0) {
        return {
          success: false,
          message: '商品价格必须为非负数',
          code: 'INVALID_PARAM',
        };
      }
      updateData.price = price;
    }
    if (productData.cost !== undefined) {
      updateData.cost = Number(productData.cost) || 0;
    }
    if (productData.stock !== undefined) {
      updateData.stock = Number(productData.stock) || 0;
    }
    if (productData.is_presale !== undefined) {
      updateData.is_presale = Boolean(productData.is_presale);
    }
    if (productData.presale_date !== undefined) {
      updateData.presale_date = productData.presale_date || null;
    }
    if (productData.images !== undefined) {
      const normalizedImages = normalizeImages(productData.images);
      if (!normalizedImages.find(img => img.type === 'cover')) {
        return {
          success: false,
          code: 400,
          message: '商品必须至少包含一张封面图',
        };
      }
      updateData.images = normalizedImages;
    }
    if (productData.sku !== undefined) {
      updateData.sku = Array.isArray(productData.sku) ? productData.sku : [];
    }
    if (productData.published !== undefined) {
      updateData.published = Boolean(productData.published);
    }

    // 更新商品
    await db.collection('products').doc(productId).update({
      data: updateData,
    });

    const result = {
      success: true,
      message: '商品更新成功',
      requestId,
    };
    
    // 记录成功日志
    await db.collection('admin_logs').add({
      data: {
        action: 'admin_updateProduct',
        adminId,
        input: { productId },
        result: { success: true },
        timestamp: Date.now(),
        requestId,
      },
    }).catch(() => {});
    
    return result;
  } catch (error) {
    console.error('admin_updateProduct error', error);
    
    // 记录错误日志
    await db.collection('admin_logs').add({
      data: {
        action: 'admin_updateProduct',
        adminId,
        input: event || {},
        error: { message: error.message, code: error.code },
        timestamp: Date.now(),
        requestId,
      },
    }).catch(() => {});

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
      message: error.message || '更新商品失败',
      code: 'UPDATE_PRODUCT_ERROR',
    };
  }
};

