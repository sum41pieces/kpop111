const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

async function removeImageRefs(productId, images = []) {
  await Promise.all(
    images
      .filter((img) => img && img.fileID)
      .map((img) =>
        cloud.callFunction({
          name: 'image_removeUsed',
          data: {
            fileId: img.fileID,
            type: 'products',
            id: productId,
          },
        }).catch((err) => console.warn('image_removeUsed warn', err)),
      ),
  );
}

exports.main = async (event = {}) => {
  try {
    await requireAdmin();
    const { productId } = event;

    if (!productId) {
      return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
    }

    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
    }

    const images = Array.isArray(productRes.data.images) ? productRes.data.images : [];
    await removeImageRefs(productId, images);
    await db.collection('products').doc(productId).remove();

    return { success: true, message: 'Product deleted successfully.' };
  } catch (error) {
    console.error('admin_deleteProduct error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return { success: false, message: error.message || 'Unauthorized', code: 'UNAUTHORIZED', statusCode: 401 };
    }

    return {
      success: false,
      message: error.message || 'Delete product failed.',
      code: 'DELETE_PRODUCT_ERROR',
    };
  }
};
