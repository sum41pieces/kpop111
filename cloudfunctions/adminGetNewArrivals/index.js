const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async () => {
  try {
    await requireAdmin();

    const res = await db.collection('new_arrivals')
      .orderBy('order', 'asc')
      .get();

    return {
      success: true,
      data: res.data || [],
    };
  } catch (error) {
    console.error('adminGetNewArrivals error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return { success: false, code: 401, message: error.message || 'Unauthorized' };
    }

    return {
      success: false,
      message: error.message || 'Fetch new arrivals failed.',
      code: 'ADMIN_GET_NEW_ARRIVALS_ERROR',
    };
  }
};
