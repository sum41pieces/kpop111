// cloudfunctions/image_upload/index.js
// 统一图片上传登记入口（前端先 wx.cloud.uploadFile，再调用本函数写入媒体库）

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
    const { fileID, type = 'system', ownerId = null, usedBy = [] } = event || {};

    if (!fileID) {
      return { success: false, message: 'fileID 不能为空', code: 'INVALID_PARAM' };
    }

    const allowedTypes = ['product', 'banner', 'user', 'system', 'community'];
    if (!allowedTypes.includes(type)) {
      return { success: false, message: 'type 不合法', code: 'INVALID_PARAM' };
    }

    const now = Date.now();
    const doc = {
      fileID,
      type,
      ownerId: ownerId || null,
      usedBy: Array.isArray(usedBy) ? usedBy : [],
      status: 'normal',
      createdAt: now,
      updatedAt: now,
    };

    const res = await db.collection('media_library').add({ data: doc });

    return {
      success: true,
      id: res._id,
      data: doc,
      message: '登记成功',
    };
  } catch (error) {
    console.error('image_upload error', error);
    if (error.code === 401) {
      return { success: false, message: error.message || '无权限访问', code: 'UNAUTHORIZED', statusCode: 401 };
    }
    return { success: false, message: error.message || '登记失败', code: 'IMAGE_UPLOAD_ERROR' };
  }
};

