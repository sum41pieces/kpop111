const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getNotificationSettings
 * 获取用户通知设置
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

    // 查询用户设置
    const res = await db.collection('notification_settings')
      .where({ openid })
      .get();

    if (res.data.length > 0) {
      const settings = res.data[0];
      return {
        success: true,
        data: {
          settings: settings.settings || {
            system: true,
            activity: true,
            order: true,
          },
          doNotDisturb: settings.doNotDisturb || false,
        },
      };
    }

    // 默认设置
    return {
      success: true,
      data: {
        settings: {
          system: true,
          activity: true,
          order: true,
        },
        doNotDisturb: false,
      },
    };
  } catch (error) {
    console.error('getNotificationSettings error', error);
    return {
      success: false,
      message: error.message || '获取设置失败',
    };
  }
};


