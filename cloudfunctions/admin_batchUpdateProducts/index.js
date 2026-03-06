// cloudfunctions/admin_batchUpdateProducts/index.js
// 批量更新商品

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
 * admin_batchUpdateProducts
 * 批量更新商品
 * 入参：{
 *   productIds: Array<string>,  // 商品ID数组
 *   updates: {                    // 要更新的字段
 *     published?: boolean,        // 上架状态
 *     price?: number,             // 价格（分）
 *     stock?: number,             // 库存
 *   }
 * }
 * 返回：{
 *   success: boolean,
 *   updated: number,              // 成功更新的数量
 *   failed: number,               // 失败的数量
 *   message: string
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { productIds = [], updates = {} } = event || {};

    if (!Array.isArray(productIds) || productIds.length === 0) {
      return {
        success: false,
        message: 'productIds 必须是非空数组',
        code: 'INVALID_PARAM',
      };
    }

    if (Object.keys(updates).length === 0) {
      return {
        success: false,
        message: 'updates 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    // 构建更新数据
    const updateData = {
      updated_at: new Date(),
    };

    if (updates.published !== undefined) {
      updateData.published = Boolean(updates.published);
    }

    if (updates.price !== undefined) {
      const price = Number(updates.price);
      if (isNaN(price) || price < 0) {
        return {
          success: false,
          message: '价格必须为非负数',
          code: 'INVALID_PARAM',
        };
      }
      updateData.price = price;
    }

    if (updates.stock !== undefined) {
      const stock = Number(updates.stock);
      if (isNaN(stock) || stock < 0) {
        return {
          success: false,
          message: '库存必须为非负数',
          code: 'INVALID_PARAM',
        };
      }
      updateData.stock = stock;
    }

    // 批量更新
    const updatePromises = productIds.map(productId => {
      return db.collection('products').doc(productId).update({
        data: updateData,
      }).catch(err => {
        console.error(`Failed to update product ${productId}:`, err);
        return { error: err };
      });
    });

    const results = await Promise.all(updatePromises);
    const successCount = results.filter(r => !r.error).length;
    const failCount = results.filter(r => r.error).length;

    return {
      success: true,
      updated: successCount,
      failed: failCount,
      total: productIds.length,
      message: `成功更新 ${successCount} 个商品，失败 ${failCount} 个`,
    };
  } catch (error) {
    console.error('admin_batchUpdateProducts error', error);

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
      message: error.message || '批量更新失败',
      code: 'BATCH_UPDATE_ERROR',
      updated: 0,
      failed: 0,
    };
  }
};


