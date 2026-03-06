// cloudfunctions/admin_forceDeleteImage/index.js
// 强制删除图片（仅当 refCount === 0）

const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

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
  return OPENID;
}

exports.main = async (event) => {
  try {
    requireAdmin();
    const { fileID } = event || {};

    if (!fileID) {
      return {
        success: false,
        message: 'fileID 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    // 查找图片记录
    const imageRes = await db.collection('media_library')
      .where({ fileID })
      .limit(1)
      .get();

    if (!imageRes.data || imageRes.data.length === 0) {
      return {
        success: false,
        message: '图片记录不存在',
        code: 'IMAGE_NOT_FOUND',
      };
    }

    const imageRecord = imageRes.data[0];

    // 检查 refCount
    if (imageRecord.refCount > 0) {
      return {
        success: false,
        message: `图片仍在被引用（refCount=${imageRecord.refCount}），无法删除`,
        code: 'IMAGE_STILL_IN_USE',
        refCount: imageRecord.refCount,
      };
    }

    // 删除云存储文件
    try {
      await cloud.deleteFile({
        fileList: [fileID],
      });
    } catch (deleteError) {
      console.warn('delete cloud file error', deleteError);
      // 继续删除数据库记录
    }

    // 删除数据库记录
    await db.collection('media_library').doc(imageRecord._id).remove();

    return {
      success: true,
      message: '图片删除成功',
    };
  } catch (error) {
    console.error('admin_forceDeleteImage error', error);
    if (error.code === 401) {
      return {
        success: false,
        message: error.message || '无权限访问',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }
    return {
      success: false,
      message: error.message || '删除图片失败',
      code: 'FORCE_DELETE_IMAGE_ERROR',
    };
  }
};



