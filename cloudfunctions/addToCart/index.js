const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * addToCart
 * 入参：{ album_id, quantity }
 * 说明：同一专辑多次加入则累加数量
 */
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const { OPENID } = wxContext;
    const { album_id, quantity = 1 } = event || {};

    if (!OPENID) {
      return { success: false, message: '未登录', code: 'UNAUTHORIZED' };
    }
    if (!album_id) {
      return { success: false, message: 'album_id 不能为空', code: 'INVALID_PARAM' };
    }

    const qty = Number(quantity) || 1;

    const cartCol = db.collection('cart');
    const existRes = await cartCol
      .where({
        _openid: OPENID,
        album_id,
      })
      .limit(1)
      .get();

    if (existRes.data && existRes.data.length) {
      const doc = existRes.data[0];
      await cartCol.doc(doc._id).update({
        data: {
          quantity: db.command.inc(qty),
          updated_at: new Date(),
        },
      });
    } else {
      await cartCol.add({
        data: {
          _openid: OPENID,
          album_id,
          quantity: qty,
          created_at: new Date(),
          updated_at: new Date(),
        },
      });
    }

    return {
      success: true,
      message: '加入购物车成功',
    };
  } catch (error) {
    console.error('addToCart error', error);
    return {
      success: false,
      message: error.message || '加入购物车失败',
      code: 'ADD_TO_CART_ERROR',
    };
  }
};



