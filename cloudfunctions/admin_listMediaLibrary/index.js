// cloudfunctions/admin_listMediaLibrary/index.js
// 管理员获取媒体库列表

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

function requireAdmin() {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID || OPENID !== ADMIN_OPENID) {
    const error = new Error('无权限访问：需要管理员权限');
    error.code = 401;
    error.statusCode = 401;
    throw error;
  }
  return OPENID;
}

exports.main = async (event) => {
  try {
    requireAdmin();

    const {
      page = 1,
      pageSize = 20,
      refCount,
      status,
      type, // 'products' | 'banners' | 'posts' | 'avatars' | 'comments'
    } = event || {};

    const typeMap = {
      products: 'product',
      banners: 'banner',
      posts: 'post',
      avatars: 'avatar',
      comments: 'comment',
      community: 'post',
    };

    // 构建查询条件
    const where = {};
    if (refCount !== undefined) {
      where.refCount = refCount;
    }
    if (status && ['active', 'unused', 'orphan'].includes(status)) {
      where.status = status;
    }
    if (type) {
      const orConds = [
        { [`usedBy.${type}`]: _.exists(true).and(_.neq([])) },
      ];
      const mapped = typeMap[type];
      if (mapped) {
        orConds.push({ type: mapped });
      }
      where._or = orConds;
    }

    // 获取总数
    const countRes = await db.collection('media_library').where(where).count();
    const total = countRes.total || 0;

    // 获取列表
    const res = await db.collection('media_library')
      .where(where)
      .orderBy('createdAt', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    const mediaList = (res.data || []).map(item => {
      const usedBySummary = [];
      if (item.usedBy) {
        if (item.usedBy.products && item.usedBy.products.length > 0) {
          usedBySummary.push(`商品(${item.usedBy.products.length})`);
        }
        if (item.usedBy.banners && item.usedBy.banners.length > 0) {
          usedBySummary.push(`Banner(${item.usedBy.banners.length})`);
        }
        if (item.usedBy.posts && item.usedBy.posts.length > 0) {
          usedBySummary.push(`帖子(${item.usedBy.posts.length})`);
        }
        if (item.usedBy.avatars && item.usedBy.avatars.length > 0) {
          usedBySummary.push(`头像(${item.usedBy.avatars.length})`);
        }
        if (item.usedBy.comments && item.usedBy.comments.length > 0) {
          usedBySummary.push(`评论(${item.usedBy.comments.length})`);
        }
        if (item.usedBy.others && item.usedBy.others.length > 0) {
          usedBySummary.push(`其他(${item.usedBy.others.length})`);
        }
      }

      return {
        ...item,
        usedBySummary: usedBySummary.join(', ') || '未使用',
        createdAtFormatted: item.createdAt ? new Date(item.createdAt).toLocaleString('zh-CN') : '-',
        lastUsedAtFormatted: item.lastUsedAt ? new Date(item.lastUsedAt).toLocaleString('zh-CN') : '-',
      };
    });

    return {
      success: true,
      mediaList,
      total,
      page,
      pageSize,
    };
  } catch (error) {
    console.error('admin_listMediaLibrary error', error);
    const errCode = error && (error.errCode || error.code);
    // 如果集合不存在，返回空列表而不是报错，避免前端崩溃
    if (errCode === -502005 || (error.message || '').includes('collection not exists')) {
      return {
        success: true,
        mediaList: [],
        total: 0,
        page: 1,
        pageSize: 20,
        message: 'media_library 集合不存在，请先在云数据库创建该集合',
        code: 'COLLECTION_NOT_FOUND',
      };
    }
    if (error.code === 401) {
      return {
        success: false,
        message: error.message || '无权限访问',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }
    return {
      success: false,
      message: error.message || '获取媒体库列表失败',
      code: 'LIST_MEDIA_LIBRARY_ERROR',
      mediaList: [],
      total: 0,
    };
  }
};



