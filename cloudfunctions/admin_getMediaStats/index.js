const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async () => {
  try {
    await requireAdmin();

    const [unusedRes, orphanRes, totalRes] = await Promise.all([
      db.collection('media_library').where({ refCount: 0, status: 'unused' }).count(),
      db.collection('media_library').where({ status: 'orphan' }).count(),
      db.collection('media_library').count(),
    ]);

    return {
      success: true,
      stats: {
        total: totalRes.total || 0,
        unused: unusedRes.total || 0,
        orphan: orphanRes.total || 0,
      },
    };
  } catch (error) {
    console.error('admin_getMediaStats error', error);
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
      message: error.message || 'Fetch media stats failed.',
      code: 'GET_MEDIA_STATS_ERROR',
      stats: { total: 0, unused: 0, orphan: 0 },
    };
  }
};
