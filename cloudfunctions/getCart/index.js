const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getCart
 * 获取当前用户购物车列表
 */
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const { OPENID } = wxContext;

    if (!OPENID) {
      return { success: false, message: '未登录', code: 'UNAUTHORIZED' };
    }

    const cartRes = await db
      .collection('cart')
      .where({ _openid: OPENID })
      .get();

    const cartItems = cartRes.data || [];
    if (!cartItems.length) {
      return { success: true, data: [] };
    }

    const albumIds = cartItems.map((c) => c.album_id);
    const albumsRes = await db
      .collection('albums')
      .where({
        album_id: db.command.in(albumIds),
      })
      .get();

    const albumMap = {};
    (albumsRes.data || []).forEach((a) => {
      albumMap[a.album_id] = a;
    });

    const merged = cartItems.map((item) => ({
      ...item,
      album: albumMap[item.album_id] || null,
    }));

    return {
      success: true,
      data: merged,
    };
  } catch (error) {
    console.error('getCart error', error);
    return {
      success: false,
      message: error.message || '获取购物车失败',
      code: 'GET_CART_ERROR',
    };
  }
};



