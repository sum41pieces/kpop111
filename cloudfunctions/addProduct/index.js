const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

// 全局商品数量上限
const MAX_PRODUCTS = 9999;
// 达到多少比例开始在后台预警
const WARNING_THRESHOLD = 0.9;

/**
 * addProduct
 * 入参：{
 *   album_id, title, artist, price, stock,
 *   cover_url, description, category
 * }
 */
exports.main = async (event) => {
  try {
    const {
      album_id,
      title,
      artist,
      price = 0,
      stock = 0,
      cover_url = '',
      description = '',
      category = 'K-Pop 专辑',
    } = event || {};

    if (!album_id || !title) {
      return {
        success: false,
        message: 'album_id 和 title 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    // 先查询当前商品总数，做上限控制
    const countRes = await db.collection('albums').count();
    const total = countRes.total || 0;
    if (total >= MAX_PRODUCTS) {
      return {
        success: false,
        message: `商品数量已达上限（${MAX_PRODUCTS}），无法继续新增`,
        code: 'PRODUCT_LIMIT_REACHED',
        maxProducts: MAX_PRODUCTS,
        currentTotal: total,
      };
    }

    const now = new Date();
    const doc = {
      album_id,
      title,
      artist,
      price: Number(price) || 0,
      stock: Number(stock) || 0,
      cover_url,
      description,
      category, // 统一使用 category 字段
      status: 'online',
      views: 0,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };

    await db.collection('albums').add({ data: doc });

    return {
      success: true,
      message: '新增商品成功',
      data: doc,
      maxProducts: MAX_PRODUCTS,
      currentTotal: total + 1,
      productsNearLimit: (total + 1) / MAX_PRODUCTS >= WARNING_THRESHOLD,
    };
  } catch (error) {
    console.error('addProduct error', error);
    return {
      success: false,
      message: error.message || '新增商品失败',
      code: 'ADD_PRODUCT_ERROR',
    };
  }
};



