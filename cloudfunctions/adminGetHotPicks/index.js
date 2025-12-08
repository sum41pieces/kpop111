// cloudfunctions/adminGetHotPicks/index.js
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

// 管理员权限验证（内联，避免模块引用问题）
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";
function requireAdmin() {
  // 使用 cloud.getWXContext() 获取 openid（正确方式）
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  if (!openid || openid !== ADMIN_OPENID) {
    const error = new Error('无权限访问：需要管理员权限');
    error.code = 401;
    error.statusCode = 401;
    throw error;
  }
  return { isAdmin: true, openid };
}

/**
 * adminGetHotPicks
 * 管理员获取所有 Hot Picks 数据（包括未启用的）
 * 入参：无
 * 返回：hot_picks 列表
 */
exports.main = async (event, context) => {
  try {
    // 验证管理员权限
    requireAdmin();

    // 获取所有 hot_picks（管理员可以看到所有，包括未启用的）
    const res = await db.collection('hot_picks')
      .orderBy('order', 'asc')
      .get();

    return {
      success: true,
      data: res.data || [],
    };
  } catch (error) {
    console.error('adminGetHotPicks error', error);
    
    // 如果是权限错误，返回 401
    if (error.code === 401 || error.statusCode === 401) {
      return {
        success: false,
        code: 401,
        message: '无权限访问：需要管理员权限',
      };
    }

    return {
      success: false,
      message: error.message || '获取 Hot Picks 失败',
      code: 'ADMIN_GET_HOT_PICKS_ERROR',
    };
  }
};

