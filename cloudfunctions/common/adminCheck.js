// cloudfunctions/common/adminCheck.js
// 管理员权限验证公共模块

const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

/**
 * 验证当前用户是否为管理员
 * @param {object} context - 云函数上下文
 * @throws {Error} 如果不是管理员
 */
module.exports = function adminCheck(context) {
  // 兼容两种获取 openid 的方式
  const openid = context.OPENID || (context.userInfo && context.userInfo.openId);
  
  if (!openid || openid !== ADMIN_OPENID) {
    throw new Error("Not admin");
  }
  
  return { isAdmin: true, openid };
};

/**
 * requireAdmin - 验证管理员权限，如果不是管理员则抛出错误
 * @param {object} context - 云函数上下文
 * @returns {object} { isAdmin: true, openid: string }
 * @throws {Error} 如果不是管理员
 */
module.exports.requireAdmin = function requireAdmin(context) {
  return module.exports(context);
};
