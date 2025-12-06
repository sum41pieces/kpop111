const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * updateNotificationSettings
 * 更新用户通知设置
 * 入参：{
 *   settings?: {
 *     system?: boolean,
 *     activity?: boolean,
 *     order?: boolean,
 *   },
 *   doNotDisturb?: boolean,
 * }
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

    const { settings, doNotDisturb } = event || {};

    // 查询是否存在
    const existRes = await db.collection('notification_settings')
      .where({ openid })
      .get();

    const data = {
      openid,
      updated_at: new Date(),
    };

    if (settings) {
      data.settings = settings;
    }

    if (typeof doNotDisturb === 'boolean') {
      data.doNotDisturb = doNotDisturb;
    }

    if (existRes.data.length > 0) {
      // 更新
      await db.collection('notification_settings')
        .doc(existRes.data[0]._id)
        .update({ data });
    } else {
      // 创建
      data.created_at = new Date();
      if (!data.settings) {
        data.settings = {
          system: true,
          activity: true,
          order: true,
        };
      }
      await db.collection('notification_settings').add({ data });
    }

    return {
      success: true,
      message: '设置已保存',
    };
  } catch (error) {
    console.error('updateNotificationSettings error', error);
    return {
      success: false,
      message: error.message || '保存设置失败',
    };
  }
};


