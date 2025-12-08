// cloudfunctions/image_removeUsed/index.js
// 移除媒体库引用记录

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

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

exports.main = async (event) => {
  try {
    requireAdmin();
    const { fileID, usedBy } = event || {};

    if (!fileID) {
      return { success: false, message: 'fileID 不能为空', code: 'INVALID_PARAM' };
    }

    const res = await db.collection('media_library').where({ fileID }).get();
    if (!res.data || !res.data.length) {
      return { success: false, message: '媒体记录不存在', code: 'NOT_FOUND' };
    }

    const record = res.data[0];
    let usedList = Array.isArray(record.usedBy) ? record.usedBy : [];

    if (usedBy) {
      usedList = usedList.filter(u => JSON.stringify(u) !== JSON.stringify(usedBy));
    } else {
      usedList = [];
    }

    await db.collection('media_library').doc(record._id).update({
      data: {
        usedBy: usedList,
        updatedAt: Date.now(),
      },
    });

    return { success: true, message: '引用已移除', usedBy: usedList };
  } catch (error) {
    console.error('image_removeUsed error', error);
    if (error.code === 401) {
      return { success: false, message: error.message || '无权限访问', code: 'UNAUTHORIZED', statusCode: 401 };
    }
    return { success: false, message: error.message || '移除引用失败', code: 'IMAGE_REMOVE_USED_ERROR' };
  }
};

