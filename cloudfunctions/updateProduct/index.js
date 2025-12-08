// cloudfunctions/updateProduct/index.js
// 更新产品信息（后台管理用）

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

// 管理员权限验证（内联）
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";
function requireAdmin() {
  // 使用 cloud.getWXContext() 获取 openid（正确方式）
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
 * updateProduct
 * 更新产品信息
 * 入参：{ productId, name?, price?, imageUrl?, images?, isActive?, description?, category?, stock?, sales? }
 * 返回：更新结果
 */
exports.main = async (event, context) => {
  try {
    // 验证管理员权限
    requireAdmin();

    const { productId, name, price, imageUrl, images, isActive, description, category, stock, sales } = event || {};

    if (!productId) {
      return {
        success: false,
        message: 'productId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    // 检查产品是否存在
    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return {
        success: false,
        message: '产品不存在',
        code: 'PRODUCT_NOT_FOUND',
      };
    }

    // 构建更新数据
    const updateData = {
      updatedAt: new Date(),
    };

    if (name !== undefined) updateData.name = name;
    if (price !== undefined) updateData.price = Number(price) || 0;
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl;
    if (images !== undefined) updateData.images = Array.isArray(images) ? images : [];
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);
    if (description !== undefined) updateData.description = description;
    if (category !== undefined) updateData.category = category;
    if (stock !== undefined) updateData.stock = Number(stock) || 0;
    if (sales !== undefined) updateData.sales = Number(sales) || 0;

    // 更新产品
    await db.collection('products').doc(productId).update({
      data: updateData,
    });

    return {
      success: true,
      message: '产品更新成功',
      data: {
        productId: productId,
      },
    };
  } catch (error) {
    console.error('updateProduct error', error);
    
    // 如果是权限错误，返回 401
    if (error.code === 401 || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || '无权限访问',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || '更新产品失败',
      code: 'UPDATE_PRODUCT_ERROR',
    };
  }
};
