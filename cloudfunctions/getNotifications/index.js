const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

/**
 * getNotifications
 * 获取通知列表
 * 入参：{
 *   page?: number,
 *   pageSize?: number,
 *   onlyUnread?: boolean,
 *   withCount?: boolean, // 是否返回总数（用于未读角标）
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

    const { page = 1, pageSize = 20, onlyUnread = false, withCount = false } = event || {};
    const limit = Number(pageSize) || 20;
    const skip = (Number(page) - 1) * limit;

    const where = {
      openid,
    };

    if (onlyUnread) {
      where.is_read = false;
    }

    // 查询总数（如果需要）
    let total = 0;
    if (withCount) {
      const countRes = await db.collection('notifications').where(where).count();
      total = countRes.total || 0;
    }

    // 查询列表
    let query = db.collection('notifications').where(where).orderBy('created_at', 'desc');

    if (!onlyUnread) {
      query = query.skip(skip).limit(limit);
    } else {
      query = query.limit(limit);
    }

    const res = await query.get();
    const notifications = res.data || [];

    return {
      success: true,
      data: notifications,
      total: withCount ? total : undefined,
    };
  } catch (error) {
    console.error('getNotifications error', error);
    return {
      success: false,
      message: error.message || '获取通知失败',
    };
  }
};


