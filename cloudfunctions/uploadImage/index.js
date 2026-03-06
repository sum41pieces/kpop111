const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

async function upsertLegacyImageRecord(fileID, fileName = '') {
  const existing = await db.collection('images').where({ fileID }).limit(1).get().catch(() => ({ data: [] }));
  if (existing.data && existing.data.length) {
    return existing.data[0];
  }

  const now = new Date();
  const addRes = await db.collection('images').add({
    data: {
      fileID,
      fileName,
      used: false,
      deleted: false,
      createdAt: now,
      updatedAt: now,
    },
  });

  return { _id: addRes._id, fileID, fileName };
}

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { fileID, fileName = '', target, options = {} } = event;
    if (!fileID) {
      return { success: false, message: 'fileID is required.', code: 'INVALID_PARAM' };
    }
    if (!target) {
      return { success: false, message: 'target is required.', code: 'INVALID_PARAM' };
    }

    const now = new Date();
    const imageRecord = await upsertLegacyImageRecord(fileID, fileName);

    switch (target) {
      case 'banner': {
        const bannerRes = await db.collection('banners').add({
          data: {
            imageUrl: fileID,
            imageRef: imageRecord._id,
            title: options.title || '',
            sort: options.sort || 0,
            link_page: options.link_page || '',
            link_params: options.link_params || {},
            enabled: options.enabled !== false,
            createdAt: now,
            updatedAt: now,
          },
        });

        return {
          success: true,
          data: { _id: bannerRes._id, fileID, target: 'banner' },
          message: 'Image uploaded to banner.',
        };
      }

      case 'hot_pick': {
        if (!options.productId) {
          return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
        }

        const hotPickRes = await db.collection('hot_picks').add({
          data: {
            productId: options.productId,
            imageUrl: fileID,
            imageRef: imageRecord._id,
            sort: options.sort || 0,
            enabled: options.enabled !== false,
            createdAt: now,
            updatedAt: now,
          },
        });

        return {
          success: true,
          data: { _id: hotPickRes._id, fileID, target: 'hot_pick' },
          message: 'Image uploaded to hot pick.',
        };
      }

      case 'new_release': {
        if (!options.productId) {
          return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
        }

        const newReleaseRes = await db.collection('new_releases').add({
          data: {
            productId: options.productId,
            imageUrl: fileID,
            imageRef: imageRecord._id,
            sort: options.sort || 0,
            enabled: options.enabled !== false,
            createdAt: now,
            updatedAt: now,
          },
        });

        return {
          success: true,
          data: { _id: newReleaseRes._id, fileID, target: 'new_release' },
          message: 'Image uploaded to new release.',
        };
      }

      case 'product': {
        if (!options.productId) {
          return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
        }

        const productRes = await db.collection('products').doc(options.productId).get();
        if (!productRes.data) {
          return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
        }

        const slot = options.slot || 'main';
        const updateData = { updatedAt: now };
        const images = Array.isArray(productRes.data.images) ? productRes.data.images.slice() : [];

        if (slot === 'main') {
          updateData.imageUrl = fileID;
          updateData.images = [fileID, ...images.filter((item) => item !== fileID)];
        } else if (!images.includes(fileID)) {
          updateData.images = [...images, fileID];
        }

        await db.collection('products').doc(options.productId).update({ data: updateData });

        return {
          success: true,
          data: { productId: options.productId, fileID, slot, target: 'product' },
          message: 'Image uploaded to product.',
        };
      }

      default:
        return {
          success: false,
          message: `Unsupported target: ${target}`,
          code: 'INVALID_TARGET',
        };
    }
  } catch (error) {
    console.error('uploadImage error', error);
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
      message: error.message || 'Upload image failed.',
      code: 'UPLOAD_IMAGE_ERROR',
    };
  }
};
