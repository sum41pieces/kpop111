// utils/admin.js

// 管理员 openid 配置（需要替换为实际的管理员 openid）
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

/**
 * 判断是否为管理员
 * @param {string} openid - 用户 openid
 * @returns {boolean} 是否为管理员
 */
function isAdmin(openid) {
  return openid === ADMIN_OPENID;
}

/**
 * 获取当前用户的 openid
 * @returns {string|null} 用户 openid
 */
function getCurrentOpenId() {
  return wx.getStorageSync('openid') || null;
}

/**
 * 判断当前用户是否为管理员
 * @returns {boolean} 是否为管理员
 */
function checkIsAdmin() {
  const openid = getCurrentOpenId();
  if (!openid) {
    return false;
  }
  return isAdmin(openid);
}

module.exports = {
  ADMIN_OPENID,
  isAdmin,
  getCurrentOpenId,
  checkIsAdmin,
};

