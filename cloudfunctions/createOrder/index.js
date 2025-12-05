const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

/**
 * createOrder
 * 入参：{ items: [{ album_id, quantity }], address?, remark? }
 * 返回：{ order_id }
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { OPENID } = wxContext;

  if (!OPENID) {
    return { success: false, message: '未登录', code: 'UNAUTHORIZED' };
  }

  const { items, address, remark } = event || {};
  if (!Array.isArray(items) || !items.length) {
    return { success: false, message: 'items 不能为空', code: 'INVALID_PARAM' };
  }

  const albumIds = items.map((i) => i.album_id);

  const transaction = await db.startTransaction();

  try {
    const albumsRes = await transaction
      .collection('albums')
      .where({ album_id: _.in(albumIds) })
      .get();
    const albumMap = {};
    (albumsRes.data || []).forEach((a) => {
      albumMap[a.album_id] = a;
    });

    let totalAmount = 0;
    const orderItems = [];

    for (const item of items) {
      const album = albumMap[item.album_id];
      if (!album || album.status !== 'online') {
        throw new Error(`专辑不可购买: ${item.album_id}`);
      }
      const buyQty = Number(item.quantity || 0);
      if (buyQty <= 0) {
        throw new Error('购买数量必须大于 0');
      }
      const stock = typeof album.stock === 'number' ? album.stock : 0;
      if (stock < buyQty) {
        throw new Error(`库存不足: ${album.title || item.album_id}`);
      }

      const price = Number(album.price || 0);
      totalAmount += price * buyQty;
      orderItems.push({
        album_id: item.album_id,
        title: album.title,
        artist: album.artist,
        cover_url: album.cover_url,
        price,
        quantity: buyQty,
      });

      await transaction.collection('albums').where({ album_id: item.album_id }).update({
        data: {
          stock: _.inc(-buyQty),
        },
      });
    }

    const orderDoc = {
      _openid: OPENID,
      items: orderItems,
      total_amount: totalAmount,
      address: address || null,
      remark: remark || '',
      status: 'pending', // pending / paid / cancelled
      created_at: new Date(),
      updated_at: new Date(),
    };

    const addRes = await transaction.collection('orders').add({
      data: orderDoc,
    });

    const orderId = addRes._id;

    await transaction.collection('cart').where({
      _openid: OPENID,
      album_id: _.in(albumIds),
    }).remove();

    await transaction.commit();

    return {
      success: true,
      data: {
        order_id: orderId,
      },
    };
  } catch (error) {
    console.error('createOrder error', error);
    try {
      await transaction.rollback();
    } catch (e) {
      console.error('transaction rollback error', e);
    }
    return {
      success: false,
      message: error.message || '创建订单失败',
      code: 'CREATE_ORDER_ERROR',
    };
  }
};



