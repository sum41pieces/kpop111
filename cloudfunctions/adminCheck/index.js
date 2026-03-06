const cloud = require('wx-server-sdk');
const { getAdminByOpenId, toAdminProfile } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

exports.main = async () => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;

    if (!openid) {
      return {
        success: false,
        isAdmin: false,
        openid: null,
        admin: null,
        message: '未能识别当前用户身份。',
      };
    }

    const admin = await getAdminByOpenId(openid);
    const isAdmin = !!admin;

    return {
      success: true,
      isAdmin,
      openid,
      admin: isAdmin ? toAdminProfile(admin, openid) : null,
      message: '管理员状态获取成功。',
    };
  } catch (error) {
    console.error('adminCheck error', error);
    return {
      success: false,
      isAdmin: false,
      openid: null,
      admin: null,
      message: error.message || '管理员状态校验失败。',
    };
  }
};
