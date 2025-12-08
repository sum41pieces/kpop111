// cloudfunctions/adminGetNewArrivals/index.js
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
 * adminGetNewArrivals
 * 管理员获取所有 New Arrivals 数据（包括未启用的）
 * 入参：无
 * 返回：new_arrivals 列表
 */
exports.main = async (event, context) => {
  try {
    // 验证管理员权限
    requireAdmin();

    // 获取所有 new_arrivals（管理员可以看到所有，包括未启用的）
    const res = await db.collection('new_arrivals')
      .orderBy('order', 'asc')
      .get();

    return {
      success: true,
      data: res.data || [],
    };
  } catch (error) {
    console.error('adminGetNewArrivals error', error);
    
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
      message: error.message || '获取 New Arrivals 失败',
      code: 'ADMIN_GET_NEW_ARRIVALS_ERROR',
    };
  }
};

