const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * updateProduct
 * 入参：{
 *   album_id,
 *   title?, artist?, price?, stock?,
 *   cover_url?, description?, category?, status?
 * }
 */
exports.main = async (event) => {
  try {
    const {
      album_id,
      title,
      artist,
      price,
      stock,
      cover_url,
      description,
      category,
      status,
    } = event || {};

    if (!album_id) {
      return {
        success: false,
        message: 'album_id 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    const data = {
      updated_at: new Date().toISOString(),
    };
    if (typeof title === 'string') data.title = title;
    if (typeof artist === 'string') data.artist = artist;
    if (typeof price !== 'undefined') data.price = Number(price) || 0;
    if (typeof stock !== 'undefined') data.stock = Number(stock) || 0;
    if (typeof cover_url === 'string') data.cover_url = cover_url;
    if (typeof description === 'string') data.description = description;
    if (typeof category === 'string') data.category = category;
    if (typeof status === 'string') data.status = status;

    await db.collection('albums').where({ album_id }).update({
      data,
    });

    return {
      success: true,
      message: '更新成功',
    };
  } catch (error) {
    console.error('updateProduct error', error);
    return {
      success: false,
      message: error.message || '更新商品失败',
      code: 'UPDATE_PRODUCT_ERROR',
    };
  }
};



