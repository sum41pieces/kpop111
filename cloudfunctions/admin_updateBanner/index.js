const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function normalizeImage(image, nowTs) {
  if (!image) {
    return { fileID: '', type: 'cover', order: 0, createdAt: nowTs || Date.now() };
  }
  if (typeof image === 'string') {
    return { fileID: image, type: 'cover', order: 0, createdAt: nowTs || Date.now() };
  }
  return {
    fileID: image.fileID || image.fileId || image.url || '',
    type: 'cover',
    order: 0,
    createdAt: image.createdAt || nowTs || Date.now(),
  };
}

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { bannerId, image, type, target, order } = event;
    if (!bannerId) {
      return { success: false, message: 'bannerId is required.', code: 'INVALID_PARAM' };
    }

    const bannerRes = await db.collection('banners').doc(bannerId).get();
    if (!bannerRes.data) {
      return { success: false, message: 'Banner not found.', code: 'BANNER_NOT_FOUND' };
    }

    const oldBanner = bannerRes.data;
    const updateData = {};
    let newImageObj = null;

    if (image !== undefined) {
      newImageObj = normalizeImage(image, Date.now());
      if (!newImageObj.fileID) {
        return { success: false, message: 'Invalid image.', code: 'INVALID_PARAM' };
      }
      updateData.image = newImageObj;
    }

    if (type !== undefined) {
      if (!['hot', 'new', 'promotion', 'custom'].includes(type)) {
        return { success: false, message: 'Invalid banner type.', code: 'INVALID_PARAM' };
      }
      updateData.type = type;
    }

    if (target !== undefined) {
      if (!target.targetType || !['product', 'category', 'url', 'none'].includes(target.targetType)) {
        return { success: false, message: 'Invalid target type.', code: 'INVALID_PARAM' };
      }

      if (target.targetType === 'product' && target.value) {
        const productRes = await db.collection('products').doc(target.value).get().catch(() => null);
        if (!productRes || !productRes.data) {
          return { success: false, message: 'Target product not found.', code: 'INVALID_TARGET' };
        }
      }

      if (target.targetType === 'url' && target.value) {
        const urlPattern = /^(https?:)\/\//i;
        if (!urlPattern.test(target.value)) {
          return { success: false, message: 'Invalid URL.', code: 'INVALID_URL' };
        }
      }

      updateData.target = {
        targetType: target.targetType,
        value: target.value || '',
      };
    }

    if (order !== undefined) {
      updateData.order = Number(order);
    }

    await db.collection('banners').doc(bannerId).update({
      data: updateData,
    });

    if (newImageObj) {
      const oldFileID = oldBanner.image && oldBanner.image.fileID
        ? oldBanner.image.fileID
        : (typeof oldBanner.image === 'string' ? oldBanner.image : '');

      if (oldFileID && oldFileID !== newImageObj.fileID) {
        await cloud.callFunction({
          name: 'image_removeUsed',
          data: { fileId: oldFileID, type: 'banners', id: bannerId },
        }).catch((err) => console.warn('remove old banner image warn', err));
      }

      await cloud.callFunction({
        name: 'image_markUsed',
        data: { fileId: newImageObj.fileID, type: 'banners', id: bannerId },
      }).catch((err) => console.warn('mark new banner image warn', err));
    }

    return {
      success: true,
      message: 'Banner updated successfully.',
    };
  } catch (error) {
    console.error('admin_updateBanner error', error);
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
      message: error.message || 'Update banner failed.',
      code: 'UPDATE_BANNER_ERROR',
    };
  }
};
