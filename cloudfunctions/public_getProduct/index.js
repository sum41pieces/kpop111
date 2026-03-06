// cloudfunctions/public_getProduct/index.js
// 公开获取商品详情（前端调用）

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * public_getProduct
 * 获取商品详情（公开接口，无需管理员权限）
 * 入参：{
 *   productId: string           // 必填
 * }
 * 返回：{
 *   success: boolean,
 *   product: Object|null
 * }
 */
exports.main = async (event) => {
  try {
    const { productId } = event || {};

    if (!productId) {
      return {
        success: false,
        message: 'productId 不能为空',
        code: 'INVALID_PARAM',
        product: null,
      };
    }

    // 获取商品详情（只返回已发布的商品）
    const res = await db.collection('products')
      .doc(productId)
      .get();

    const product = res.data || null;

    // 如果商品不存在或未发布，返回null（不暴露未发布商品）
    if (!product || !product.published) {
      return {
        success: true,
        product: null,
        message: '商品不存在或已下架',
      };
    }

    return {
      success: true,
      product: product,
    };
  } catch (error) {
    console.error('public_getProduct error', error);
    return {
      success: false,
      message: error.message || '获取商品详情失败',
      code: 'GET_PRODUCT_ERROR',
      product: null,
    };
  }
};



