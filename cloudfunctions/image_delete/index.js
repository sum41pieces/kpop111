// cloudfunctions/image_delete/index.js
// 删除图片并移除媒体库记录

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
    const { fileID } = event || {};

    if (!fileID) {
      return { success: false, message: 'fileID 不能为空', code: 'INVALID_PARAM' };
    }

    // 删除存储文件（忽略失败）
    try {
      await cloud.deleteFile({ fileList: [fileID] });
    } catch (err) {
      console.warn('deleteFile warn', err);
    }

    // 删除媒体库记录
    await db.collection('media_library').where({ fileID }).remove();

    return { success: true, message: '删除成功' };
  } catch (error) {
    console.error('image_delete error', error);
    if (error.code === 401) {
      return { success: false, message: error.message || '无权限访问', code: 'UNAUTHORIZED', statusCode: 401 };
    }
    return { success: false, message: error.message || '删除失败', code: 'IMAGE_DELETE_ERROR' };
  }
};

