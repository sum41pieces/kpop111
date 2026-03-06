const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();
    const { fileID } = event;

    if (!fileID) {
      return {
        success: false,
        message: 'fileID is required.',
        code: 'INVALID_PARAM',
      };
    }

    const imageRes = await db.collection('media_library').where({ fileID }).limit(1).get();
    if (!imageRes.data || imageRes.data.length === 0) {
      return {
        success: false,
        message: 'Image not found.',
        code: 'IMAGE_NOT_FOUND',
      };
    }

    const imageRecord = imageRes.data[0];
    if ((imageRecord.refCount || 0) > 0) {
      return {
        success: false,
        message: `Image is still in use. refCount=${imageRecord.refCount}`,
        code: 'IMAGE_STILL_IN_USE',
        refCount: imageRecord.refCount,
      };
    }

    await cloud.deleteFile({
      fileList: [fileID],
    }).catch((deleteError) => {
      console.warn('delete cloud file error', deleteError);
    });

    await db.collection('media_library').doc(imageRecord._id).remove();

    return {
      success: true,
      message: 'Image deleted successfully.',
    };
  } catch (error) {
    console.error('admin_forceDeleteImage error', error);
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
      message: error.message || 'Force delete failed.',
      code: 'FORCE_DELETE_IMAGE_ERROR',
    };
  }
};
