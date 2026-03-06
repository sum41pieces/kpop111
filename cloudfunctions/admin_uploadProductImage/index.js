const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { productId, fileID, imageType = 'detail' } = event;
    if (!productId) {
      return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
    }
    if (!fileID) {
      return { success: false, message: 'fileID is required.', code: 'INVALID_PARAM' };
    }
    if (!['cover', 'detail'].includes(imageType)) {
      return { success: false, message: 'imageType must be cover or detail.', code: 'INVALID_PARAM' };
    }

    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
    }

    const product = productRes.data;
    let images = Array.isArray(product.images) ? product.images.slice() : [];

    if (imageType === 'cover') {
      images = images.filter((img) => img.type !== 'cover');
      images.unshift({
        fileID,
        type: 'cover',
        order: 0,
        createdAt: Date.now(),
      });
    } else {
      const detailOrders = images.filter((img) => img.type === 'detail').map((img) => Number(img.order) || 0);
      const maxOrder = detailOrders.length ? Math.max(...detailOrders) : 0;
      images.push({
        fileID,
        type: 'detail',
        order: maxOrder + 1,
        createdAt: Date.now(),
      });
    }

    images = images.map((img, index) => ({
      ...img,
      order: index,
    }));

    await db.collection('products').doc(productId).update({
      data: {
        images,
        updated_at: new Date(),
      },
    });

    await cloud.callFunction({
      name: 'image_markUsed',
      data: {
        fileId: fileID,
        type: 'products',
        id: productId,
      },
    }).catch((err) => console.warn('image_markUsed warn', err));

    return {
      success: true,
      message: 'Product image uploaded successfully.',
      imageData: {
        fileID,
        type: imageType,
      },
    };
  } catch (error) {
    console.error('admin_uploadProductImage error', error);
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
      message: error.message || 'Upload product image failed.',
      code: 'UPLOAD_IMAGE_ERROR',
    };
  }
};
