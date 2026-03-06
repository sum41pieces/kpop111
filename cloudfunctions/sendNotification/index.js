const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const {
      title,
      content,
      type = 'system',
      link_page = '',
      link_params = {},
      target_users = [],
    } = event;

    if (!title || !content) {
      return {
        success: false,
        message: 'title and content are required.',
        code: 'INVALID_PARAM',
      };
    }

    let userOpenids = [];
    if (Array.isArray(target_users) && target_users.length) {
      userOpenids = target_users.filter(Boolean);
    } else {
      const usersRes = await db.collection('users').field({ _openid: true, openid: true }).get();
      userOpenids = (usersRes.data || [])
        .map((user) => user._openid || user.openid)
        .filter(Boolean);
    }

    if (!userOpenids.length) {
      return {
        success: true,
        message: 'No target users found.',
        count: 0,
      };
    }

    const batchSize = 200;
    let insertedCount = 0;

    for (let i = 0; i < userOpenids.length; i += batchSize) {
      const batch = userOpenids.slice(i, i + batchSize);
      await Promise.all(
        batch.map((openid) =>
          db.collection('notifications').add({
            data: {
              openid,
              title,
              content,
              type,
              link_page,
              link_params,
              is_read: false,
              created_at: new Date(),
            },
          }),
        ),
      );
      insertedCount += batch.length;
    }

    return {
      success: true,
      message: 'Notification sent successfully.',
      count: insertedCount,
    };
  } catch (error) {
    console.error('sendNotification error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || 'Unauthorized',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || 'Send notification failed.',
      code: 'SEND_NOTIFICATION_ERROR',
    };
  }
};
