// cloudfunctions/admin_listOrphans/index.js
// 列出可能的孤儿图片（media_library 在 DB 但云存储文件 missing）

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

    const { limit = 100 } = event || {};

    // 获取所有 media_library 记录
    const res = await db.collection('media_library')
      .limit(limit)
      .get();

    const mediaList = res.data || [];
    const orphans = [];

    // 检查每个文件是否存在（通过尝试获取文件信息）
    for (const item of mediaList) {
      if (!item.fileID) continue;

      try {
        // 尝试获取文件信息，如果失败则可能是孤儿文件
        await cloud.getTempFileURL({
          fileList: [item.fileID],
        });
      } catch (error) {
        // 如果获取失败，可能是文件不存在
        orphans.push({
          _id: item._id,
          fileID: item.fileID,
          refCount: item.refCount,
          status: item.status,
          createdAt: item.createdAt,
          createdAtFormatted: item.createdAt ? new Date(item.createdAt).toLocaleString('zh-CN') : '-',
          error: error.message || '文件可能不存在',
        });
      }
    }

    return {
      success: true,
      orphans,
      count: orphans.length,
      totalChecked: mediaList.length,
      message: `检查了 ${mediaList.length} 条记录，发现 ${orphans.length} 条可能的孤儿文件`,
    };
  } catch (error) {
    console.error('admin_listOrphans error', error);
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
      message: error.message || '列出孤儿文件失败',
      code: 'LIST_ORPHANS_ERROR',
      orphans: [],
    };
  }
};



