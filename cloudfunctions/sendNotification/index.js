const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

/**
 * sendNotification
 * 发送通知（管理员调用）
 * 入参：{
 *   title: string,
 *   content: string,
 *   type?: 'system' | 'activity' | 'order',
 *   link_page?: string,
 *   link_params?: object,
 *   target_users?: string[], // 可选：指定用户 openid 列表，不传则发送给所有用户
 * }
 */
exports.main = async (event, context) => {
  try {
    const { title, content, type = 'system', link_page, link_params, target_users } = event || {};

    if (!title || !content) {
      return {
        success: false,
        message: '标题和内容不能为空',
      };
    }

    // 权限检查：只有管理员可以发送通知
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;

    // 检查是否为管理员（这里简化处理，实际应该从 admins 集合查询）
    // 可以通过环境变量或数据库配置管理员 openid 列表
    const ADMIN_OPENIDS = process.env.ADMIN_OPENIDS ? process.env.ADMIN_OPENIDS.split(',') : [];
    if (!ADMIN_OPENIDS.includes(openid)) {
      // 也可以从数据库查询
      const adminRes = await db.collection('admins').where({ openid }).get();
      if (adminRes.data.length === 0) {
        return {
          success: false,
          message: '无权限发送通知',
        };
      }
    }

    // 确定接收用户列表
    let userOpenids = [];
    if (target_users && target_users.length > 0) {
      userOpenids = target_users;
    } else {
      // 发送给所有用户（需要先查询用户设置，只发送给开启该类型通知的用户）
      const usersRes = await db.collection('users').field({ _openid: true }).get();
      userOpenids = usersRes.data.map(u => u._openid || u.openid).filter(Boolean);
    }

    // 批量创建通知记录
    const notifications = userOpenids.map(openid => ({
      openid,
      title,
      content,
      type,
      link_page: link_page || '',
      link_params: link_params || {},
      is_read: false,
      created_at: new Date(),
    }));

    if (notifications.length === 0) {
      return {
        success: true,
        message: '没有可发送的用户',
        count: 0,
      };
    }

    // 批量插入（每次最多 500 条）
    const batchSize = 500;
    let insertedCount = 0;
    for (let i = 0; i < notifications.length; i += batchSize) {
      const batch = notifications.slice(i, i + batchSize);
      await db.collection('notifications').add({
        data: batch,
      });
      insertedCount += batch.length;
    }

    return {
      success: true,
      message: '通知发送成功',
      count: insertedCount,
    };
  } catch (error) {
    console.error('sendNotification error', error);
    return {
      success: false,
      message: error.message || '发送通知失败',
    };
  }
};


