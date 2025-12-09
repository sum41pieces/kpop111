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
 *     priceMin?: number,     // 最低价格（分）
 *     priceMax?: number,     // 最高价格（分）
 *     stockMin?: number,     // 最低库存
 *     stockMax?: number,     // 最高库存
 *     skuKeyword?: string,   // SKU 名称/ID 关键词
 *   }
 *   sort?: {
 *     field?: "updated_at"|"created_at"|"price"|"stock",
 *     order?: "asc"|"desc"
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

    const { page = 1, pageSize = 10, filters = {}, sort = {} } = event || {};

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

    // 价格区间筛选（分）
    if (filters.priceMin !== undefined || filters.priceMax !== undefined) {
      const priceRange = {};
      if (filters.priceMin !== undefined && !isNaN(Number(filters.priceMin))) {
        priceRange.$gte = Number(filters.priceMin);
      }
      if (filters.priceMax !== undefined && !isNaN(Number(filters.priceMax))) {
        priceRange.$lte = Number(filters.priceMax);
      }
      if (Object.keys(priceRange).length) {
        where.price = priceRange;
      }
    }

    // 库存区间筛选
    if (filters.stockMin !== undefined || filters.stockMax !== undefined) {
      const stockRange = {};
      if (filters.stockMin !== undefined && !isNaN(Number(filters.stockMin))) {
        stockRange.$gte = Number(filters.stockMin);
      }
      if (filters.stockMax !== undefined && !isNaN(Number(filters.stockMax))) {
        stockRange.$lte = Number(filters.stockMax);
      }
      if (Object.keys(stockRange).length) {
        where.stock = stockRange;
      }
    }

    // SKU 关键词筛选（匹配 sku.name 或 sku_id）
    if (filters.skuKeyword) {
      const kw = filters.skuKeyword.trim();
      if (kw) {
        where.sku = db.command.elemMatch(db.command.or([
          { name: db.RegExp({ regexp: kw, options: 'i' }) },
          { sku_id: db.RegExp({ regexp: kw, options: 'i' }) },
        ]));
      }
    }

    // 排序字段与方向
    const allowedSortFields = new Set(['updated_at', 'created_at', 'price', 'stock']);
    const sortField = allowedSortFields.has(sort.field) ? sort.field : 'updated_at';
    const sortOrder = sort.order === 'asc' ? 'asc' : 'desc';

    // 获取总数
    const countRes = await db.collection('products').where(where).count();
    const total = countRes.total || 0;

    // 获取列表
    const res = await db.collection('products')
      .where(where)
      .orderBy(sortField, sortOrder)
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



