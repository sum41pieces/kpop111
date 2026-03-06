// cloudfunctions/public_createOrder/index.js
// 用户创建订单（公开接口）

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * public_createOrder
 * 创建订单
 * 入参：{
 *   productId: string,
 *   count: number,
 *   price: number,        // 单价（单位：分）
 *   address: Object      // 地址信息
 * }
 * 返回：{
 *   success: boolean,
 *   orderId: string,
 *   orderNo: string,
 *   message: string
 * }
 */
exports.main = async (event) => {
  try {
    const wxContext = cloud.getWXContext();
    const userId = wxContext.OPENID;

    if (!userId) {
      return {
        success: false,
        message: '无法获取用户身份',
        code: 'UNAUTHORIZED',
      };
    }

    const { productId, count, price, address } = event || {};

    if (!productId) {
      return {
        success: false,
        message: 'productId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!count || count <= 0) {
      return {
        success: false,
        message: 'count 必须大于0',
        code: 'INVALID_PARAM',
      };
    }

    if (!price || price <= 0) {
      return {
        success: false,
        message: 'price 必须大于0',
        code: 'INVALID_PARAM',
      };
    }

    // 检查商品是否存在
    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data || !productRes.data.published) {
      return {
        success: false,
        message: '商品不存在或已下架',
        code: 'PRODUCT_NOT_FOUND',
      };
    }

    // 生成订单号
    const orderNo = `ORD${Date.now()}${Math.floor(Math.random() * 1000)}`;

    const orderData = {
      userId: userId,
      productId: productId,
      count: Number(count),
      price: Number(price),
      status: 'pending',
      address: address || {},
      createTime: Date.now(),
    };

    const res = await db.collection('orders').add({
      data: orderData,
    });

    return {
      success: true,
      orderId: res._id,
      orderNo: orderNo,
      message: '订单创建成功',
    };
  } catch (error) {
    console.error('public_createOrder error', error);
    return {
      success: false,
      message: error.message || '创建订单失败',
      code: 'CREATE_ORDER_ERROR',
    };
  }
};



