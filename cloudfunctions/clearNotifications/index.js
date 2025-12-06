const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * clearNotifications
 * 清空用户通知历史
 * 入参：无
 */
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;

    if (!openid) {
      return {
        success: false,
        message: '未登录',
      };
    }

    // 删除该用户的所有通知
    const res = await db.collection('notifications')
      .where({ openid })
      .remove();

    return {
      success: true,
      message: '已清空通知历史',
      deleted: res.stats.removed || 0,
    };
  } catch (error) {
    console.error('clearNotifications error', error);
    return {
      success: false,
      message: error.message || '清空失败',
    };
  }
};


