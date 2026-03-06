const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

async function getLegacyImage(imageId) {
  const res = await db.collection('images').doc(imageId).get().catch(() => null);
  return res && res.data ? res.data : null;
}

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { imageId, target, options = {} } = event;
    if (!imageId) {
      return { success: false, message: 'imageId is required.', code: 'INVALID_PARAM' };
    }
    if (!target || !['banners', 'hot_picks', 'new_arrivals', 'product'].includes(target)) {
      return { success: false, message: 'Invalid target.', code: 'INVALID_PARAM' };
    }

    const imageData = await getLegacyImage(imageId);
    if (!imageData) {
      return { success: false, message: 'Image not found.', code: 'IMAGE_NOT_FOUND' };
    }

    let result;
    switch (target) {
      case 'banners':
        result = await db.collection('banners').add({
          data: {
            imageRef: imageId,
            title: options.title || '',
            redirect: options.redirect || '',
            order: options.order || 0,
            enabled: options.enabled !== false,
            createdAt: db.serverDate(),
          },
        });
        break;

      case 'hot_picks':
        if (!options.productId) {
          return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
        }
        result = await db.collection('hot_picks').add({
          data: {
            productId: options.productId,
            imageRef: imageId,
            order: options.order || 0,
            enabled: options.enabled !== false,
            note: options.note || '',
            createdAt: db.serverDate(),
          },
        });
        break;

      case 'new_arrivals':
        if (!options.productId) {
          return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
        }
        result = await db.collection('new_arrivals').add({
          data: {
            productId: options.productId,
            imageRef: imageId,
            order: options.order || 0,
            enabled: options.enabled !== false,
            note: options.note || '',
            createdAt: db.serverDate(),
          },
        });
        break;

      case 'product': {
        if (!options.productId) {
          return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
        }

        const productRes = await db.collection('products').doc(options.productId).get();
        if (!productRes.data) {
          return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
        }

        const currentImages = Array.isArray(productRes.data.images) ? productRes.data.images.slice() : [];
        const slot = options.slot || 'main';
        const nextImages = slot === 'main'
          ? [imageId, ...currentImages.filter((item) => item !== imageId)]
          : (currentImages.includes(imageId) ? currentImages : currentImages.concat([imageId]));

        await db.collection('products').doc(options.productId).update({
          data: {
            images: nextImages,
            updatedAt: db.serverDate(),
          },
        });

        result = { _id: options.productId };
        break;
      }
      default:
        return { success: false, message: 'Invalid target.', code: 'INVALID_TARGET' };
    }

    await db.collection('images').doc(imageId).update({
      data: {
        used: true,
        updatedAt: db.serverDate(),
      },
    }).catch(() => {});

    return {
      success: true,
      data: {
        _id: result._id,
        target,
        fileID: imageData.fileID || '',
      },
      message: 'Image assigned successfully.',
    };
  } catch (error) {
    console.error('assignImageToTarget error', error);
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
      message: error.message || 'Assign image failed.',
      code: 'ASSIGN_IMAGE_ERROR',
    };
  }
};
