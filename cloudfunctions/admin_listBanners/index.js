const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function normalizeBannerImage(item) {
  const fileID = item.image && item.image.fileID
    ? item.image.fileID
    : (item.image || item.img || item.imageUrl || '');

  return {
    ...item,
    image: {
      fileID,
      type: 'cover',
      order: 0,
      createdAt: item.image && item.image.createdAt ? item.image.createdAt : (item.createTime || Date.now()),
    },
  };
}

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { type, page = 1, pageSize = 100 } = event;
    const safePage = Math.max(1, Number(page) || 1);
    const safePageSize = Math.max(1, Math.min(100, Number(pageSize) || 100));

    const where = {};
    if (type && ['hot', 'new', 'promotion', 'custom'].includes(type)) {
      where.type = type;
    }

    const [countRes, res] = await Promise.all([
      db.collection('banners').where(where).count(),
      db.collection('banners')
        .where(where)
        .orderBy('order', 'asc')
        .orderBy('createTime', 'desc')
        .skip((safePage - 1) * safePageSize)
        .limit(safePageSize)
        .get(),
    ]);

    return {
      success: true,
      banners: (res.data || []).map(normalizeBannerImage),
      total: countRes.total || 0,
      page: safePage,
      pageSize: safePageSize,
    };
  } catch (error) {
    console.error('admin_listBanners error', error);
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
      message: error.message || 'List banners failed.',
      code: 'LIST_BANNERS_ERROR',
      banners: [],
      total: 0,
    };
  }
};
