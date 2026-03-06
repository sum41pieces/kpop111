// cloudfunctions/image_gc/index.js
// 图片垃圾回收：清理未使用的图片

const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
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

    const {
      dryRun = true, // 默认 dry-run 模式
      daysOld = 30, // 默认清理30天前的未使用图片
    } = event || {};

    const now = Date.now();
    const cutoffTime = now - (daysOld * 24 * 60 * 60 * 1000);

    // 查找符合条件的图片：refCount === 0 && status === 'unused' && createdAt < cutoffTime
    const query = db.collection('media_library').where({
      refCount: 0,
      status: 'unused',
      createdAt: _.lt(cutoffTime),
    });

    const res = await query.get();
    const candidates = res.data || [];

    if (dryRun) {
      // Dry-run 模式：只返回将要删除的记录
      return {
        success: true,
        dryRun: true,
        candidates: candidates.map(item => ({
          _id: item._id,
          fileID: item.fileID,
          createdAt: item.createdAt,
          createdAtFormatted: new Date(item.createdAt).toLocaleString('zh-CN'),
          daysOld: Math.floor((now - item.createdAt) / (24 * 60 * 60 * 1000)),
        })),
        count: candidates.length,
        message: `找到 ${candidates.length} 条可清理记录（dry-run模式）`,
      };
    }

    // 执行删除
    const deleted = [];
    const errors = [];

    for (const item of candidates) {
      try {
        // 删除云存储文件
        await cloud.deleteFile({
          fileList: [item.fileID],
        });

        // 删除数据库记录
        await db.collection('media_library').doc(item._id).remove();

        // 记录到 gc_logs
        await db.collection('gc_logs').add({
          data: {
            fileID: item.fileID,
            mediaId: item._id,
            deletedAt: now,
            deletedBy: OPENID,
            reason: 'GC: unused and older than ' + daysOld + ' days',
          },
        });

        deleted.push({
          _id: item._id,
          fileID: item.fileID,
        });
      } catch (error) {
        console.error('delete image error', item._id, error);
        errors.push({
          _id: item._id,
          fileID: item.fileID,
          error: error.message,
        });
      }
    }

    return {
      success: true,
      dryRun: false,
      deleted: deleted.length,
      errors: errors.length,
      deletedList: deleted,
      errorList: errors,
      message: `成功删除 ${deleted.length} 条记录，失败 ${errors.length} 条`,
    };
  } catch (error) {
    console.error('image_gc error', error);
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
      message: error.message || '图片垃圾回收失败',
      code: 'IMAGE_GC_ERROR',
    };
  }
};



