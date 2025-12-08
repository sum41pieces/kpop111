// cloudfunctions/admin_listBanners/index.js
// 管理员获取Banner列表

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

/**
 * 验证管理员权限
 */
function requireAdmin() {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  if (!openid || openid !== ADMIN_OPENID) {
    const error = new Error('无权限访问：需要管理员权限');
    error.code = 401;
    error.statusCode = 401;
    throw error;
  }
  return { isAdmin: true, openid };
}

/**
 * admin_listBanners
 * 获取Banner列表
 * 入参：{
 *   type?: string,              // 筛选类型
 *   page?: number,
 *   pageSize?: number
 * }
 * 返回：{
 *   success: boolean,
 *   banners: Array,
 *   total: number
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { type, page = 1, pageSize = 100 } = event || {};

    // 构建查询条件
    const where = {};
    if (type && ['hot', 'new', 'promotion', 'custom'].includes(type)) {
      where.type = type;
    }

    // 获取总数
    const countRes = await db.collection('banners').where(where).count();
    const total = countRes.total || 0;

    // 获取列表（按order排序）
    const res = await db.collection('banners')
      .where(where)
      .orderBy('order', 'asc')
      .orderBy('createTime', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    const banners = (res.data || []).map(item => {
      const fileID = (item.image && item.image.fileID) ? item.image.fileID : (item.image || item.img || '');
      const image = {
        fileID: fileID,
        type: 'cover',
        order: 0,
        createdAt: item.image && item.image.createdAt ? item.image.createdAt : (item.createTime || Date.now()),
      };
      return { ...item, image };
    });

    return {
      success: true,
      banners,
      total: total,
      page: page,
      pageSize: pageSize,
    };
  } catch (error) {
    console.error('admin_listBanners error', error);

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
      message: error.message || '获取Banner列表失败',
      code: 'LIST_BANNERS_ERROR',
      banners: [],
      total: 0,
    };
  }
};

