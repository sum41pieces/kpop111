const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event = {}) => {
  try {
    const auth = await requireAdmin();
    const { dryRun = true, daysOld = 30 } = event;

    const now = Date.now();
    const cutoffTime = now - (Number(daysOld) * 24 * 60 * 60 * 1000);

    const res = await db.collection('media_library').where({
      refCount: 0,
      status: 'unused',
      createdAt: _.lt(cutoffTime),
    }).get();

    const candidates = res.data || [];

    if (dryRun) {
      return {
        success: true,
        dryRun: true,
        count: candidates.length,
        candidates: candidates.map((item) => ({
          _id: item._id,
          fileID: item.fileID,
          createdAt: item.createdAt,
          daysOld: Math.floor((now - item.createdAt) / (24 * 60 * 60 * 1000)),
        })),
        message: `Found ${candidates.length} unused images.`,
      };
    }

    const deletedList = [];
    const errorList = [];

    for (const item of candidates) {
      try {
        await cloud.deleteFile({ fileList: [item.fileID] });
        await db.collection('media_library').doc(item._id).remove();
        await db.collection('gc_logs').add({
          data: {
            fileID: item.fileID,
            mediaId: item._id,
            deletedAt: now,
            deletedBy: auth.openid,
            reason: `GC: unused and older than ${daysOld} days`,
          },
        });
        deletedList.push({ _id: item._id, fileID: item.fileID });
      } catch (error) {
        console.error('delete image error', item._id, error);
        errorList.push({
          _id: item._id,
          fileID: item.fileID,
          error: error.message,
        });
      }
    }

    return {
      success: true,
      dryRun: false,
      deleted: deletedList.length,
      errors: errorList.length,
      deletedList,
      errorList,
      message: `Deleted ${deletedList.length} images.`,
    };
  } catch (error) {
    console.error('image_gc error', error);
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
      message: error.message || 'Image garbage collection failed.',
      code: 'IMAGE_GC_ERROR',
    };
  }
};
