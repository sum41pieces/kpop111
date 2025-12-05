const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * deleteProduct
 * 入参：{ album_id }
 */
exports.main = async (event) => {
  try {
    const { album_id } = event || {};
    if (!album_id) {
      return {
        success: false,
        message: 'album_id 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    await db.collection('albums').where({ album_id }).remove();

    return {
      success: true,
      message: '删除成功',
    };
  } catch (error) {
    console.error('deleteProduct error', error);
    return {
      success: false,
      message: error.message || '删除商品失败',
      code: 'DELETE_PRODUCT_ERROR',
    };
  }
};



