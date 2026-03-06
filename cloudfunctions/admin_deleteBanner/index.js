const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { bannerId, deleteFromStorage = false } = event;
    if (!bannerId) {
      return { success: false, message: 'bannerId is required.', code: 'INVALID_PARAM' };
    }

    const bannerRes = await db.collection('banners').doc(bannerId).get();
    if (!bannerRes.data) {
      return { success: false, message: 'Banner not found.', code: 'BANNER_NOT_FOUND' };
    }

    const banner = bannerRes.data;
    const imageFileID = banner.image && banner.image.fileID
      ? banner.image.fileID
      : (typeof banner.image === 'string' ? banner.image : '');

    if (imageFileID) {
      await cloud.callFunction({
        name: 'image_removeUsed',
        data: {
          fileId: imageFileID,
          type: 'banners',
          id: bannerId,
        },
      }).catch((err) => console.warn('removeUsed banner warn', err));

      if (deleteFromStorage) {
        await cloud.callFunction({
          name: 'image_delete',
          data: { fileId: imageFileID },
        }).catch((err) => console.warn('image_delete banner warn', err));
      }
    }

    await db.collection('banners').doc(bannerId).remove();

    return {
      success: true,
      message: 'Banner deleted successfully.',
    };
  } catch (error) {
    console.error('admin_deleteBanner error', error);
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
      message: error.message || 'Delete banner failed.',
      code: 'DELETE_BANNER_ERROR',
    };
  }
};
