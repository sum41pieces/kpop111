// cloudfunctions/admin_getMediaStats/index.js
// 获取媒体库统计信息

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
  return OPENID;
}

exports.main = async () => {
  try {
    requireAdmin();

    // 统计未使用图片（refCount === 0）
    const unusedRes = await db.collection('media_library')
      .where({
        refCount: 0,
        status: 'unused',
      })
      .count();

    // 统计孤儿图片（status === 'orphan'）
    const orphanRes = await db.collection('media_library')
      .where({
        status: 'orphan',
      })
      .count();

    // 统计总数
    const totalRes = await db.collection('media_library').count();

    return {
      success: true,
      stats: {
        total: totalRes.total || 0,
        unused: unusedRes.total || 0,
        orphan: orphanRes.total || 0,
      },
    };
  } catch (error) {
    console.error('admin_getMediaStats error', error);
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
      message: error.message || '获取媒体库统计失败',
      code: 'GET_MEDIA_STATS_ERROR',
      stats: { total: 0, unused: 0, orphan: 0 },
    };
  }
};



