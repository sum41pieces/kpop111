// cloudfunctions/image_markUsed/index.js
// 为媒体库图片增加引用记录

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";
const BUCKETS = ['products', 'banners', 'posts', 'avatars', 'others'];

function requireAdmin() {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID || OPENID !== ADMIN_OPENID) {
    const error = new Error('无权限访问：需要管理员权限');
    error.code = 401;
    error.statusCode = 401;
    throw error;
  }
  return { openid: OPENID };
}

function ensureUsedBy(obj = {}) {
  const base = {};
  BUCKETS.forEach(k => { base[k] = Array.isArray(obj[k]) ? obj[k] : []; });
  return base;
}

function calcRefCount(usedBy) {
  return BUCKETS.reduce((sum, k) => sum + (Array.isArray(usedBy[k]) ? usedBy[k].length : 0), 0);
}

exports.main = async (event) => {
  try {
    requireAdmin();
    const { fileId, fileID, type, id } = event || {};
    const realFileId = fileId || fileID;

    if (!realFileId) {
      return { success: false, message: 'fileId 不能为空', code: 'INVALID_PARAM' };
    }
    if (!type || !BUCKETS.includes(type)) {
      return { success: false, message: 'type 不合法', code: 'INVALID_PARAM' };
    }
    if (!id) {
      return { success: false, message: 'id 不能为空', code: 'INVALID_PARAM' };
    }

    const res = await db.collection('media_library').where({ fileID: realFileId }).limit(1).get();
    if (!res.data || !res.data.length) {
      return { success: false, message: '媒体记录不存在', code: 'NOT_FOUND' };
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

    return { success: true, message: '引用已添加', usedBy, refCount };
  } catch (error) {
    console.error('image_markUsed error', error);
    if (error.code === 401) {
      return { success: false, message: error.message || '无权限访问', code: 'UNAUTHORIZED', statusCode: 401 };
    }
    return { success: false, message: error.message || '添加引用失败', code: 'IMAGE_MARK_USED_ERROR' };
  }
};

