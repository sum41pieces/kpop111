const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { productId, fileID, deleteFromStorage = false } = event;

    if (!productId) {
      return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
    }

    if (!fileID) {
      return { success: false, message: 'fileID is required.', code: 'INVALID_PARAM' };
    }

    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
    }

    const product = productRes.data;
    let images = Array.isArray(product.images) ? product.images : [];
    const beforeCount = images.length;

    images = images.filter((img) => img.fileID !== fileID).map((img, index) => ({
      ...img,
      order: index,
    }));

    if (images.length === beforeCount) {
      return { success: false, message: 'Image not found.', code: 'IMAGE_NOT_FOUND' };
    }

    await db.collection('products').doc(productId).update({
      data: {
        images,
        updated_at: new Date(),
      },
    });

    await cloud.callFunction({
      name: 'image_removeUsed',
      data: {
        fileId: fileID,
        type: 'products',
        id: productId,
      },
    }).catch((err) => console.warn('image_removeUsed warn', err));

    if (deleteFromStorage) {
      await cloud.callFunction({
        name: 'image_delete',
        data: { fileId: fileID },
      }).catch((err) => console.warn('image_delete warn', err));
    }

    return {
      success: true,
      message: 'Product image deleted successfully.',
    };
  } catch (error) {
    console.error('admin_deleteProductImage error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || 'Unauthorized',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || 'Delete product image failed.',
      code: 'DELETE_IMAGE_ERROR',
    };
  }
};
