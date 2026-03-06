const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const BUCKETS = ['products', 'banners', 'posts', 'avatars', 'others'];

function ensureUsedBy(usedBy = {}) {
  const result = {};
  BUCKETS.forEach((key) => {
    result[key] = Array.isArray(usedBy[key]) ? usedBy[key] : [];
  });
  return result;
}

function calcRefCount(usedBy) {
  return BUCKETS.reduce((sum, key) => sum + usedBy[key].length, 0);
}

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { fileId, fileID, type, id } = event;
    const realFileId = fileId || fileID;

    if (!realFileId) {
      return { success: false, message: 'fileId is required.', code: 'INVALID_PARAM' };
    }
    if (!type || !BUCKETS.includes(type)) {
      return { success: false, message: 'Invalid type.', code: 'INVALID_PARAM' };
    }
    if (!id) {
      return { success: false, message: 'id is required.', code: 'INVALID_PARAM' };
    }

    const res = await db.collection('media_library').where({ fileID: realFileId }).limit(1).get();
    if (!res.data || !res.data.length) {
      return { success: false, message: 'Media record not found.', code: 'NOT_FOUND' };
    }

    const record = res.data[0];
    const usedBy = ensureUsedBy(record.usedBy);
    if (!usedBy[type].includes(id)) {
      usedBy[type].push(id);
    }

    const refCount = calcRefCount(usedBy);
    await db.collection('media_library').doc(record._id).update({
      data: {
        usedBy,
        refCount,
        lastUsedAt: Date.now(),
        updatedAt: Date.now(),
        status: refCount > 0 ? 'active' : 'unused',
      },
    });

    return { success: true, message: 'Image reference updated.' };
  } catch (error) {
    console.error('image_markUsed error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return { success: false, message: error.message || 'Unauthorized', code: 'UNAUTHORIZED', statusCode: 401 };
    }

    return {
      success: false,
      message: error.message || 'Mark image as used failed.',
      code: 'IMAGE_MARK_USED_ERROR',
    };
  }
};
