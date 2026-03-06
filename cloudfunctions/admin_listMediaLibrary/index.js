const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event) => {
  try {
    await requireAdmin();

    const {
      page = 1,
      pageSize = 20,
      refCount,
      status,
      type,
    } = event || {};

    const currentPage = Math.max(1, Number(page) || 1);
    const limit = Math.max(1, Number(pageSize) || 20);
    const where = {};

    if (refCount !== undefined) {
      where.refCount = Number(refCount) || 0;
    }
    if (status && ['active', 'unused', 'orphan'].includes(status)) {
      where.status = status;
    }
    if (type) {
      where[`usedBy.${type}`] = _.exists(true).and(_.neq([]));
    }

    const countRes = await db.collection('media_library').where(where).count();
    const res = await db.collection('media_library')
      .where(where)
      .orderBy('createdAt', 'desc')
      .skip((currentPage - 1) * limit)
      .limit(limit)
      .get();

    const mediaList = (res.data || []).map((item) => {
      const usedBySummary = [];
      const usedBy = item.usedBy || {};
      ['products', 'banners', 'posts', 'avatars', 'comments', 'others'].forEach((key) => {
        const list = usedBy[key];
        if (Array.isArray(list) && list.length) {
          usedBySummary.push(`${key}(${list.length})`);
        }
      });

      return {
        ...item,
        usedBySummary: usedBySummary.join(', ') || 'Unused',
      };
    });

    return {
      success: true,
      mediaList,
      total: countRes.total || 0,
      page: currentPage,
      pageSize: limit,
    };
  } catch (error) {
    console.error('admin_listMediaLibrary error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || 'Operation failed',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    if (String(error.message || '').includes('collection does not exist')) {
      return {
        success: false,
        message: 'Operation failed',
        code: 'COLLECTION_NOT_FOUND',
        mediaList: [],
        total: 0,
      };
    }

    return {
      success: false,
      message: error.message || 'Operation failed',
      code: 'LIST_MEDIA_LIBRARY_ERROR',
      mediaList: [],
      total: 0,
    };
  }
};
