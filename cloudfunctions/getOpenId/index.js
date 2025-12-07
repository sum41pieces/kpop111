const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

/**
 * getOpenId
 * 返回当前用户的 openid
 * 无需入参，自动从云函数上下文获取
 */
exports.main = async (event, context) => {
  try {
    // 从云函数上下文获取用户 openid
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;

    if (!openid) {
      return {
        success: false,
        message: '获取 openid 失败',
        code: 'GET_OPENID_ERROR',
      };
    }

    return {
      success: true,
      data: {
        openid: openid,
      },
    };
  } catch (error) {
    console.error('getOpenId error', error);
    return {
      success: false,
      message: error.message || '获取 openid 失败',
      code: 'GET_OPENID_ERROR',
    };
  }
};

