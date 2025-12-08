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
  const requestId = cloud.getWXContext().REQUESTID || '';
  let adminId = '';
  try {
    const admin = requireAdmin();
    adminId = admin.openid || '';
    const { fileId, fileID } = event || {};
    const realFileId = fileId || fileID;

    if (!realFileId) {
      return { success: false, message: 'fileId 不能为空', code: 'INVALID_PARAM' };
    }

    const res = await db.collection('media_library').where({ fileID: realFileId }).limit(1).get();
    if (!res.data || !res.data.length) {
      return { success: false, message: '媒体记录不存在', code: 'NOT_FOUND' };
    }
    const record = res.data[0];
    if (record.refCount && record.refCount > 0) {
      return { success: false, message: '有引用，禁止删除', code: 'REF_IN_USE' };
    }

    // 删除存储文件（检测文件存在性）
    const requestId = cloud.getWXContext().REQUESTID || '';
    try {
      // 先尝试获取文件信息，确认文件存在
      try {
        await cloud.getTempFileURL({ fileList: [realFileId] });
      } catch (checkError) {
        // 文件可能不存在，记录但继续删除数据库记录
        console.warn('file may not exist', realFileId, checkError);
        await db.collection('admin_logs').add({
          data: {
            action: 'image_delete_file_check',
            adminId: OPENID,
            input: { fileID: realFileId },
            error: { message: checkError.message, code: checkError.code },
            timestamp: Date.now(),
            requestId,
          },
        }).catch(() => {}); // 忽略日志记录失败
      }
      
      await cloud.deleteFile({ fileList: [realFileId] });
    } catch (err) {
      console.error('deleteFile error', err);
      // 记录错误但继续删除数据库记录
      await db.collection('admin_logs').add({
        data: {
          action: 'image_delete_file_error',
          adminId: OPENID,
          input: { fileID: realFileId },
          error: { message: err.message, code: err.code },
          timestamp: Date.now(),
          requestId,
        },
      }).catch(() => {});
    }

    await db.collection('media_library').doc(record._id).remove();

    const result = { success: true, message: '删除成功', requestId };
    
    // 记录成功日志
    await db.collection('admin_logs').add({
      data: {
        action: 'image_delete',
        adminId,
        input: { fileID: realFileId },
        result: { success: true },
        timestamp: Date.now(),
        requestId,
      },
    }).catch(() => {});
    
    return result;
  } catch (error) {
    console.error('image_delete error', error);
    
    // 记录错误日志
    await db.collection('admin_logs').add({
      data: {
        action: 'image_delete',
        adminId,
        input: event || {},
        error: { message: error.message, code: error.code },
        timestamp: Date.now(),
        requestId,
      },
    }).catch(() => {});
    
    if (error.code === 401) {
      return { success: false, message: error.message || '无权限访问', code: 'UNAUTHORIZED', statusCode: 401, requestId };
    }
    return { success: false, message: error.message || '删除失败', code: 'IMAGE_DELETE_ERROR', requestId };
  }
};

