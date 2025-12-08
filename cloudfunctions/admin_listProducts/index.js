// cloudfunctions/admin_listProducts/index.js
// 管理员获取商品列表（支持筛选、分页、搜索）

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
 * admin_listProducts
 * 管理员获取商品列表
 * 入参：{
 *   page: number,           // 页码，默认1
 *   pageSize: number,        // 每页数量，默认10
 *   filters: {               // 筛选条件
 *     keyword?: string,      // 关键词（搜索title/subtitle/description）
 *     category?: string,     // 分类
 *     tag?: string,          // 标签
 *     published?: boolean,   // 是否发布
 *   }
 * }
 * 返回：{
 *   success: boolean,
 *   total: number,
 *   products: Array
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { page = 1, pageSize = 10, filters = {} } = event || {};

    // 构建查询条件
    const where = {};

    // 关键词搜索（title, subtitle, description）
    if (filters.keyword) {
      const keyword = filters.keyword.trim();
      if (keyword) {
        where.$or = [
          { title: db.RegExp({ regexp: keyword, options: 'i' }) },
          { subtitle: db.RegExp({ regexp: keyword, options: 'i' }) },
          { description: db.RegExp({ regexp: keyword, options: 'i' }) },
        ];
      }
    }

    // 分类筛选
    if (filters.category) {
      where.categories = db.command.in([filters.category]);
    }

    // 标签筛选
    if (filters.tag) {
      where.tags = db.command.in([filters.tag]);
    }

    // 发布状态筛选
    if (filters.published !== undefined) {
      where.published = filters.published;
    }

    // 获取总数
    const countRes = await db.collection('products').where(where).count();
    const total = countRes.total || 0;

    // 获取列表
    const res = await db.collection('products')
      .where(where)
      .orderBy('updated_at', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    return {
      success: true,
      total: total,
      page: page,
      pageSize: pageSize,
      products: res.data || [],
    };
  } catch (error) {
    console.error('admin_listProducts error', error);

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
      message: error.message || '获取商品列表失败',
      code: 'LIST_PRODUCTS_ERROR',
      total: 0,
      products: [],
    };
  }
};

