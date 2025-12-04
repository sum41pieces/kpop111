const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * updateCartQuantity
 * 入参：{ cart_id, quantity }
 * quantity <= 0 时删除该条
 */
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const { OPENID } = wxContext;
    const { cart_id, quantity } = event || {};

    if (!OPENID) {
      return { success: false, message: '未登录', code: 'UNAUTHORIZED' };
    }
    if (!cart_id) {
      return { success: false, message: 'cart_id 不能为空', code: 'INVALID_PARAM' };
    }

    const cartCol = db.collection('cart');
    if (!quantity || Number(quantity) <= 0) {
      await cartCol.doc(cart_id).remove();
    } else {
      await cartCol.doc(cart_id).update({
        data: {
          quantity: Number(quantity),
          updated_at: new Date(),
        },
      });
    }

    return {
      success: true,
      message: '更新成功',
    };
  } catch (error) {
    console.error('updateCartQuantity error', error);
    return {
      success: false,
      message: error.message || '更新购物车失败',
      code: 'UPDATE_CART_ERROR',
    };
  }
};

const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * updateCartQuantity
 * 更新购物车数量或删除记录
 */
exports.main = async (event) => {
  try {
    const { cart_id, quantity } = event || {};

    if (!cart_id || typeof quantity !== "number") {
      return {
        success: false,
        message: "cart_id 或 quantity 非法",
      };
    }

    if (quantity <= 0) {
      await db.collection("cart").doc(cart_id).remove();
      return {
        success: true,
        message: "已从购物车移除",
      };
    }

    const now = new Date().toISOString();
    await db.collection("cart").doc(cart_id).update({
      data: {
        quantity,
        updated_at: now,
      },
    });

    return {
      success: true,
      message: "购物车数量已更新",
    };
  } catch (err) {
    console.error("updateCartQuantity error:", err);
    return {
      success: false,
      message: err.message || "Internal server error",
    };
  }
};






