const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const limit = Math.max(1, Math.min(500, Number(event.limit) || 100));
    const res = await db.collection('media_library').limit(limit).get();

    const mediaList = res.data || [];
    const orphans = [];

    for (const item of mediaList) {
      if (!item.fileID) continue;

      try {
        await cloud.getTempFileURL({
          fileList: [item.fileID],
        });
      } catch (error) {
        orphans.push({
          _id: item._id,
          fileID: item.fileID,
          refCount: item.refCount || 0,
          status: item.status || '',
          createdAt: item.createdAt || null,
          createdAtFormatted: item.createdAt ? new Date(item.createdAt).toLocaleString('zh-CN') : '-',
          message: 'File missing from cloud storage.',
        });
      }
    }

    return {
      success: true,
      orphans,
      count: orphans.length,
      totalChecked: mediaList.length,
      message: `Checked ${mediaList.length} records.`,
    };
  } catch (error) {
    console.error('admin_listOrphans error', error);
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
      message: error.message || 'List orphan files failed.',
      code: 'LIST_ORPHANS_ERROR',
      orphans: [],
    };
  }
};
