const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

async function writeAdminLog(data) {
  await db.collection('admin_logs').add({ data }).catch(() => {});
}

exports.main = async (event = {}) => {
  const requestId = cloud.getWXContext().REQUESTID || '';
  let adminId = '';

  try {
    const auth = await requireAdmin();
    adminId = auth.openid || '';

    const { fileId, fileID } = event;
    const realFileId = fileId || fileID;

    if (!realFileId) {
      return { success: false, message: 'fileId is required.', code: 'INVALID_PARAM' };
    }

    const res = await db.collection('media_library').where({ fileID: realFileId }).limit(1).get();
    if (!res.data || !res.data.length) {
      return { success: false, message: 'Image record not found.', code: 'NOT_FOUND' };
    }

    const record = res.data[0];
    if ((record.refCount || 0) > 0) {
      return { success: false, message: 'Image is still in use.', code: 'REF_IN_USE' };
    }

    await cloud.deleteFile({ fileList: [realFileId] }).catch(async (err) => {
      console.error('deleteFile error', err);
      await writeAdminLog({
        action: 'image_delete_file_error',
        adminId,
        input: { fileID: realFileId },
        error: { message: err.message, code: err.code },
        timestamp: Date.now(),
        requestId,
      });
    });

    await db.collection('media_library').doc(record._id).remove();

    await writeAdminLog({
      action: 'image_delete',
      adminId,
      input: { fileID: realFileId },
      result: { success: true },
      timestamp: Date.now(),
      requestId,
    });

    return {
      success: true,
      message: 'Image deleted successfully.',
      requestId,
    };
  } catch (error) {
    console.error('image_delete error', error);

    await writeAdminLog({
      action: 'image_delete',
      adminId,
      input: event || {},
      error: { message: error.message, code: error.code },
      timestamp: Date.now(),
      requestId,
    });

    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return { success: false, message: error.message || 'Unauthorized', code: 'UNAUTHORIZED', statusCode: 401 };
    }

    return {
      success: false,
      message: error.message || 'Delete image failed.',
      code: 'IMAGE_DELETE_ERROR',
      requestId,
    };
  }
};
