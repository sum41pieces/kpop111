const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

async function resolveImageRef(imageRef) {
  if (!imageRef) return '';
  try {
    const imageRes = await db.collection('images').doc(imageRef).get();
    return imageRes.data && !imageRes.data.deleted ? (imageRes.data.fileID || '') : '';
  } catch (error) {
    return '';
  }
}

exports.main = async () => {
  try {
    await requireAdmin();

    const res = await db.collection('banners')
      .orderBy('order', 'asc')
      .orderBy('createdAt', 'desc')
      .get();

    const data = await Promise.all(
      (res.data || []).map(async (banner) => {
        if (banner.imageRef && (!banner.image || !banner.image.fileID)) {
          const fileID = await resolveImageRef(banner.imageRef);
          if (fileID) {
            return {
              ...banner,
              image: {
                fileID,
                type: 'cover',
                order: 0,
                createdAt: banner.createdAt || Date.now(),
              },
            };
          }
        }
        return banner;
      }),
    );

    return {
      success: true,
      data,
    };
  } catch (error) {
    console.error('adminGetBanners error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return { success: false, code: 401, message: error.message || 'Unauthorized' };
    }

    return {
      success: false,
      message: error.message || 'Fetch banners failed.',
      code: 'ADMIN_GET_BANNERS_ERROR',
    };
  }
};
