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

    const { image, type, target, order } = event;

    if (!image) {
      return { success: false, message: 'image is required.', code: 'INVALID_PARAM' };
    }

    if (!type || !['hot', 'new', 'promotion', 'custom'].includes(type)) {
      return { success: false, message: 'Invalid banner type.', code: 'INVALID_PARAM' };
    }

    if (!target || !target.targetType) {
      return { success: false, message: 'target.targetType is required.', code: 'INVALID_PARAM' };
    }

    if (!['product', 'category', 'url', 'none'].includes(target.targetType)) {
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

    const maxOrderRes = await db.collection('banners').orderBy('order', 'desc').limit(1).get();
    const maxOrder = maxOrderRes.data && maxOrderRes.data.length > 0
      ? (maxOrderRes.data[0].order || 0)
      : 0;

    const nowTs = Date.now();
    const normalizedImage = normalizeImage(image, nowTs);
    if (!normalizedImage.fileID) {
      return { success: false, message: 'Invalid image.', code: 'INVALID_PARAM' };
    }

    const res = await db.collection('banners').add({
      data: {
        image: normalizedImage,
        type,
        target: {
          targetType: target.targetType,
          value: target.value || '',
        },
        order: order !== undefined ? Number(order) : maxOrder + 1,
        createTime: nowTs,
      },
    });

    await cloud.callFunction({
      name: 'image_markUsed',
      data: {
        fileId: normalizedImage.fileID,
        type: 'banners',
        id: res._id,
      },
    }).catch((err) => console.warn('image_markUsed warn', err));

    return {
      success: true,
      id: res._id,
      message: 'Banner created successfully.',
    };
  } catch (error) {
    console.error('admin_createBanner error', error);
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
      message: error.message || 'Create banner failed.',
      code: 'CREATE_BANNER_ERROR',
    };
  }
};
