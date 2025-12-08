// cloudfunctions/admin_createProduct/index.js
// 管理员创建商品

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

function normalizeImages(images = [], nowTs) {
  if (!Array.isArray(images)) return [];
  const normalized = images
    .filter(img => img && img.fileID)
    .map((img, index) => ({
      fileID: img.fileID,
      type: img.type === 'cover' ? 'cover' : 'detail',
      order: img.order !== undefined ? Number(img.order) : index,
      createdAt: img.createdAt || nowTs || Date.now(),
    }))
    .sort((a, b) => a.order - b.order);
  // 重新连续排序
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
 * admin_createProduct
 * 创建商品
 * 入参：{
 *   productData: {
 *     title: string,              // 必填
 *     subtitle?: string,
 *     description?: string,
 *     categories?: string[],
 *     tags?: string[],
 *     price: number,              // 必填（单位：分）
 *     cost?: number,              // 单位：分
 *     stock?: number,             // 默认0
 *     is_presale?: boolean,       // 默认false
 *     presale_date?: ISODate,
 *     images?: Array<{fileID, type, order}>,
 *     sku?: Array,
 *     published?: boolean         // 默认false
 *   }
 * }
 * 返回：{
 *   success: boolean,
 *   id: string,                  // 商品ID
 *   message: string
 * }
 */
exports.main = async (event) => {
  const requestId = cloud.getWXContext().REQUESTID || '';
  let adminId = '';
  try {
    const admin = requireAdmin();
    adminId = admin.openid || '';

    const { productData = {} } = event || {};

    // 参数校验
    if (!productData.title || !productData.title.trim()) {
      return {
        success: false,
        message: '商品标题不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (productData.price === undefined || productData.price === null) {
      return {
        success: false,
        message: '商品价格不能为空',
        code: 'INVALID_PARAM',
      };
    }

    const price = Number(productData.price);
    if (isNaN(price) || price < 0) {
      return {
        success: false,
        message: '商品价格必须为非负数',
        code: 'INVALID_PARAM',
      };
    }

    // 构建商品数据
    const now = new Date();
    const nowTs = now.getTime();
    const normalizedImages = normalizeImages(productData.images, nowTs);
    if (!normalizedImages.find(img => img.type === 'cover')) {
      return {
        success: false,
        code: 400,
        message: '商品必须至少包含一张封面图',
      };
    }

    const product = {
      title: productData.title.trim(),
      subtitle: productData.subtitle || '',
      description: productData.description || '',
      categories: Array.isArray(productData.categories) ? productData.categories : [],
      tags: Array.isArray(productData.tags) ? productData.tags : [],
      price: price,
      cost: productData.cost !== undefined ? Number(productData.cost) || 0 : 0,
      stock: productData.stock !== undefined ? Number(productData.stock) || 0 : 0,
      is_presale: Boolean(productData.is_presale),
      presale_date: productData.presale_date || null,
      images: normalizedImages,
      sku: Array.isArray(productData.sku) ? productData.sku : [],
      created_at: now,
      updated_at: now,
      published: Boolean(productData.published),
    };

    // 插入数据库
    const res = await db.collection('products').add({
      data: product,
    });

    const result = {
      success: true,
      id: res._id,
      message: '商品创建成功',
      requestId,
    };
    
    // 记录成功日志
    await db.collection('admin_logs').add({
      data: {
        action: 'admin_createProduct',
        adminId,
        input: { productData: { title: productData.title } }, // 只记录标题
        result: { success: true, id: res._id },
        timestamp: Date.now(),
        requestId,
      },
    }).catch(() => {});
    
    return result;
  } catch (error) {
    console.error('admin_createProduct error', error);
    
    // 记录错误日志
    await db.collection('admin_logs').add({
      data: {
        action: 'admin_createProduct',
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
      message: error.message || '创建商品失败',
      code: 'CREATE_PRODUCT_ERROR',
    };
  }
};

