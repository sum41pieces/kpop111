const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { imageId, deleteFile = false } = event;
    if (!imageId) {
      return { success: false, message: 'imageId is required.', code: 'INVALID_PARAM' };
    }

    const imageRes = await db.collection('images').doc(imageId).get();
    if (!imageRes.data) {
      return { success: false, message: 'Image not found.', code: 'IMAGE_NOT_FOUND' };
    }

    const imageData = imageRes.data;
    const fileID = imageData.fileID || '';

    await Promise.all([
      db.collection('banners').where({ imageRef: imageId }).update({
        data: {
          imageRef: _.remove(),
          enabled: false,
        },
      }),
      db.collection('hot_picks').where({ imageRef: imageId }).update({
        data: {
          imageRef: _.remove(),
          enabled: false,
        },
      }),
      db.collection('new_arrivals').where({ imageRef: imageId }).update({
        data: {
          imageRef: _.remove(),
          enabled: false,
        },
      }),
    ]);

    const productsRes = await db.collection('products').where({
      images: _.in([imageId]),
    }).get();

    for (const product of productsRes.data || []) {
      await db.collection('products').doc(product._id).update({
        data: {
          images: (product.images || []).filter((item) => item !== imageId),
          updatedAt: db.serverDate(),
        },
      });
    }

    await db.collection('images').doc(imageId).update({
      data: {
        deleted: true,
        deletedAt: db.serverDate(),
        used: false,
      },
    });

    if (deleteFile && fileID) {
      await cloud.deleteFile({ fileList: [fileID] }).catch((error) => {
        console.error('removeImage delete file error', error);
      });
    }

    return {
      success: true,
      message: 'Image removed successfully.',
    };
  } catch (error) {
    console.error('removeImage error', error);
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
      message: error.message || 'Remove image failed.',
      code: 'REMOVE_IMAGE_ERROR',
    };
  }
};
