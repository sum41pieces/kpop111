// cloudfunctions/adminCheck/index.js
// 管理员权限验证云函数（独立云函数，避免模块依赖问题）

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

// 管理员 openid 配置
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

/**
 * adminCheck
 * 验证当前用户是否为管理员
 * 入参：无
 * 返回：{ isAdmin: boolean, openid: string }
 */
exports.main = async (event, context) => {
  try {
    const wxContext = context || {};
    const openid = wxContext.OPENID;

    if (!openid) {
      return {
        success: false,
        isAdmin: false,
        openid: null,
        message: '无法获取用户身份',
      };
    }

    const isAdmin = openid === ADMIN_OPENID;

    return {
      success: true,
      isAdmin: isAdmin,
      openid: openid,
      message: isAdmin ? '管理员验证通过' : '非管理员用户',
    };
  } catch (error) {
    console.error('adminCheck error', error);
    return {
      success: false,
      isAdmin: false,
      openid: null,
      message: error.message || '验证失败',
    };
  }
};

