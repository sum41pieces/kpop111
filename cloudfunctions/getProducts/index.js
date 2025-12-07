// cloudfunctions/getProducts/index.js
// 获取产品列表（筛选 isActive=true）

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * getProducts
 * 获取产品列表
 * 入参：{ page: number, pageSize: number, category: string }
 * 返回：产品列表
 */
exports.main = async (event) => {
  try {
    const { page = 1, pageSize = 10, category = '' } = event || {};

    // 构建查询条件
    const where = {
      isActive: true, // 只获取上架的产品
    };

    if (category) {
      where.category = category;
    }

    // 获取总数
    const countRes = await db.collection('products').where(where).count();
    const total = countRes.total || 0;

    // 获取列表
    const res = await db.collection('products')
      .where(where)
      .orderBy('updatedAt', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    return {
      success: true,
      data: res.data || [],
      total: total,
      page: page,
      pageSize: pageSize,
    };
  } catch (error) {
    console.error('getProducts error', error);
    
    // 如果集合不存在，返回空数据
    return {
      success: true,
      data: [],
      total: 0,
      page: page || 1,
      pageSize: pageSize || 10,
    };
  }
};

