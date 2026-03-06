const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function normalizeImages(images = []) {
  if (!Array.isArray(images)) return [];
  return images
    .filter((img) => img && img.fileID)
    .map((img, index) => ({
      fileID: img.fileID,
      type: img.type === 'cover' ? 'cover' : 'detail',
      order: img.order !== undefined ? Number(img.order) : index,
      createdAt: img.createdAt || Date.now(),
    }))
    .sort((a, b) => a.order - b.order)
    .map((img, index) => ({ ...img, order: index }));
}

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { productId, images } = event;
    if (!productId) {
      return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
    }

    if (!Array.isArray(images)) {
      return { success: false, message: 'images must be an array.', code: 'INVALID_PARAM' };
    }

    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
    }

    await db.collection('products').doc(productId).update({
      data: {
        images: normalizeImages(images),
        updated_at: new Date(),
      },
    });

    return {
      success: true,
      message: 'Product image order updated successfully.',
    };
  } catch (error) {
    console.error('admin_sortProductImages error', error);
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
      message: error.message || 'Sort product images failed.',
      code: 'SORT_IMAGES_ERROR',
    };
  }
};
