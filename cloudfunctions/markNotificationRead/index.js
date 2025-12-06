const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

/**
 * markNotificationRead
 * 标记通知为已读
 * 入参：{
 *   notificationId?: string, // 单个通知 ID
 *   notificationIds?: string[], // 批量标记
 *   markAll?: boolean, // 标记所有为已读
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

    const { notificationId, notificationIds, markAll } = event || {};

    if (markAll) {
      // 标记所有为已读
      const res = await db.collection('notifications')
        .where({
          openid,
          is_read: false,
        })
        .update({
          data: {
            is_read: true,
            read_at: new Date(),
          },
        });

      return {
        success: true,
        message: '已全部标记为已读',
        updated: res.stats.updated || 0,
      };
    }

    const ids = notificationId ? [notificationId] : (notificationIds || []);
    if (ids.length === 0) {
      return {
        success: false,
        message: '请提供通知ID',
      };
    }

    // 批量更新
    const _ = db.command;
    const res = await db.collection('notifications')
      .where({
        _id: _.in(ids),
        openid, // 确保只能标记自己的通知
      })
      .update({
        data: {
          is_read: true,
          read_at: new Date(),
        },
      });

    return {
      success: true,
      message: '标记成功',
      updated: res.stats.updated || 0,
    };
  } catch (error) {
    console.error('markNotificationRead error', error);
    return {
      success: false,
      message: error.message || '标记失败',
    };
  }
};


