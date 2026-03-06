const cloud = require('wx-server-sdk');
const { getAdminByOpenId, toAdminProfile } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

exports.main = async (event, context) => {
  try {
    const wxContext = context || cloud.getWXContext();
    const openid = wxContext.OPENID;

    if (!openid) {
      return {
        success: false,
        isAdmin: false,
        openid: null,
        admin: null,
        message: 'Failed to resolve current user.',
      };
    }

    const admin = await getAdminByOpenId(openid);
    const isAdmin = !!admin;

    return {
      success: true,
      isAdmin,
      openid,
      admin: isAdmin ? toAdminProfile(admin, openid) : null,
      message: 'Admin status loaded.',
    };
  } catch (error) {
    console.error('adminCheck error', error);
    return {
      success: false,
      isAdmin: false,
      openid: null,
      admin: null,
      message: error.message || 'Admin check failed.',
    };
  }
};
