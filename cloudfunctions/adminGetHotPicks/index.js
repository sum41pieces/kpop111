const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async () => {
  try {
    await requireAdmin();

    const res = await db.collection('hot_picks')
      .orderBy('order', 'asc')
      .get();

    return {
      success: true,
      data: res.data || [],
    };
  } catch (error) {
    console.error('adminGetHotPicks error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return { success: false, code: 401, message: error.message || 'Unauthorized' };
    }

    return {
      success: false,
      message: error.message || 'Fetch hot picks failed.',
      code: 'ADMIN_GET_HOT_PICKS_ERROR',
    };
  }
};
