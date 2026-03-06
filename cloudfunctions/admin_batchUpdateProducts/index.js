const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const { productIds = [], updates = {} } = event;

    if (!Array.isArray(productIds) || productIds.length === 0) {
      return {
        success: false,
        message: 'productIds is required.',
        code: 'INVALID_PARAM',
      };
    }

    if (!updates || Object.keys(updates).length === 0) {
      return {
        success: false,
        message: 'updates is required.',
        code: 'INVALID_PARAM',
      };
    }

    const updateData = {
      updated_at: new Date(),
    };

    if (updates.published !== undefined) {
      updateData.published = Boolean(updates.published);
    }

    if (updates.price !== undefined) {
      const price = Number(updates.price);
      if (Number.isNaN(price) || price < 0) {
        return {
          success: false,
          message: 'price must be a non-negative number.',
          code: 'INVALID_PARAM',
        };
      }
      updateData.price = price;
    }

    if (updates.stock !== undefined) {
      const stock = Number(updates.stock);
      if (Number.isNaN(stock) || stock < 0) {
        return {
          success: false,
          message: 'stock must be a non-negative number.',
          code: 'INVALID_PARAM',
        };
      }
      updateData.stock = stock;
    }

    const results = await Promise.all(
      productIds.map((productId) =>
        db.collection('products').doc(productId).update({
          data: updateData,
        }).then(() => ({ ok: true })).catch((error) => ({ ok: false, error })),
      ),
    );

    const updated = results.filter((item) => item.ok).length;
    const failed = results.length - updated;

    return {
      success: true,
      updated,
      failed,
      total: productIds.length,
      message: `Updated ${updated} products.`,
    };
  } catch (error) {
    console.error('admin_batchUpdateProducts error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || 'Unauthorized',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || 'Batch update failed.',
      code: 'BATCH_UPDATE_ERROR',
      updated: 0,
      failed: 0,
    };
  }
};
