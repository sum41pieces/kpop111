const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event) => {
  try {
    await requireAdmin();

    const { page = 1, pageSize = 10, filters = {}, sort = {} } = event || {};
    const currentPage = Math.max(1, Number(page) || 1);
    const limit = Math.max(1, Number(pageSize) || 10);
    const where = {};

    if (filters.keyword) {
      const keyword = String(filters.keyword).trim();
      if (keyword) {
        where.$or = [
          { title: db.RegExp({ regexp: keyword, options: 'i' }) },
          { subtitle: db.RegExp({ regexp: keyword, options: 'i' }) },
          { description: db.RegExp({ regexp: keyword, options: 'i' }) },
        ];
      }
    }

    if (filters.category) {
      where.categories = db.command.in([filters.category]);
    }

    if (filters.tag) {
      where.tags = db.command.in([filters.tag]);
    }

    if (filters.published !== undefined) {
      where.published = !!filters.published;
    }

    if (filters.priceMin !== undefined || filters.priceMax !== undefined) {
      where.price = {};
      if (filters.priceMin !== undefined) {
        where.price = db.command.gte(Number(filters.priceMin) || 0);
      }
      if (filters.priceMax !== undefined) {
        where.price = (where.price || db.command).and(db.command.lte(Number(filters.priceMax) || 0));
      }
    }

    if (filters.stockMin !== undefined || filters.stockMax !== undefined) {
      where.stock = {};
      if (filters.stockMin !== undefined) {
        where.stock = db.command.gte(Number(filters.stockMin) || 0);
      }
      if (filters.stockMax !== undefined) {
        where.stock = (where.stock || db.command).and(db.command.lte(Number(filters.stockMax) || 0));
      }
    }

    if (filters.skuKeyword) {
      where.sku = db.command.elemMatch({
        name: db.RegExp({ regexp: String(filters.skuKeyword).trim(), options: 'i' }),
      });
    }

    const sortField = ['updated_at', 'created_at', 'price', 'stock', 'title'].includes(sort.field)
      ? sort.field
      : 'updated_at';
    const sortOrder = sort.order === 'asc' ? 'asc' : 'desc';

    const countRes = await db.collection('products').where(where).count();
    const res = await db.collection('products')
      .where(where)
      .orderBy(sortField, sortOrder)
      .skip((currentPage - 1) * limit)
      .limit(limit)
      .get();

    return {
      success: true,
      total: countRes.total || 0,
      page: currentPage,
      pageSize: limit,
      products: res.data || [],
    };
  } catch (error) {
    console.error('admin_listProducts error', error);

    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || 'Operation failed',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || '鑾峰彇鍟嗗搧鍒楄〃澶辫触',
      code: 'LIST_PRODUCTS_ERROR',
      total: 0,
      products: [],
    };
  }
};
