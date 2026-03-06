const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { bannerIds } = event;
    if (!Array.isArray(bannerIds) || bannerIds.length === 0) {
      return {
        success: false,
        message: 'bannerIds is required.',
        code: 'INVALID_PARAM',
      };
    }

    await Promise.all(
      bannerIds.map((bannerId, index) =>
        db.collection('banners').doc(bannerId).update({
          data: {
            order: index + 1,
          },
        }),
      ),
    );

    return {
      success: true,
      message: 'Banner order updated successfully.',
    };
  } catch (error) {
    console.error('admin_sortBanners error', error);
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
      message: error.message || 'Sort banners failed.',
      code: 'SORT_BANNERS_ERROR',
    };
  }
};
