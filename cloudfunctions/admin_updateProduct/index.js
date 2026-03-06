const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function normalizeImages(images = []) {
  if (!Array.isArray(images)) return [];
  return images
    .filter((img) => img && img.fileID)
    .map((img, index) => ({
      fileID: img.fileID,
      type: img.type === 'cover' ? 'cover' : 'detail',
      order: img.order !== undefined ? Number(img.order) : index,
      createdAt: img.createdAt || Date.now(),
    }))
    .sort((a, b) => a.order - b.order)
    .map((img, index) => ({ ...img, order: index }));
}

async function writeAdminLog(data) {
  await db.collection('admin_logs').add({ data }).catch(() => {});
}

exports.main = async (event = {}) => {
  const requestId = cloud.getWXContext().REQUESTID || '';
  let adminId = '';

  try {
    const auth = await requireAdmin();
    adminId = auth.openid || '';

    const { productId, productData = {} } = event;
    if (!productId) {
      return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
    }

    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
    }

    const updateData = {
      updated_at: new Date(),
    };

    if (productData.title !== undefined) {
      updateData.title = String(productData.title).trim();
    }
    if (productData.subtitle !== undefined) {
      updateData.subtitle = String(productData.subtitle);
    }
    if (productData.description !== undefined) {
      updateData.description = String(productData.description);
    }
    if (productData.categories !== undefined) {
      updateData.categories = Array.isArray(productData.categories) ? productData.categories : [];
    }
    if (productData.tags !== undefined) {
      updateData.tags = Array.isArray(productData.tags) ? productData.tags : [];
    }
    if (productData.price !== undefined) {
      const price = Number(productData.price);
      if (Number.isNaN(price) || price < 0) {
        return { success: false, message: 'price must be a non-negative number.', code: 'INVALID_PARAM' };
      }
      updateData.price = price;
    }
    if (productData.cost !== undefined) {
      updateData.cost = Number(productData.cost) || 0;
    }
    if (productData.stock !== undefined) {
      updateData.stock = Number(productData.stock) || 0;
    }
    if (productData.is_presale !== undefined) {
      updateData.is_presale = Boolean(productData.is_presale);
    }
    if (productData.presale_date !== undefined) {
      updateData.presale_date = productData.presale_date || null;
    }
    if (productData.images !== undefined) {
      const images = normalizeImages(productData.images);
      if (!images.find((img) => img.type === 'cover')) {
        return { success: false, message: 'A cover image is required.', code: 'INVALID_PARAM' };
      }
      updateData.images = images;
    }
    if (productData.sku !== undefined) {
      updateData.sku = Array.isArray(productData.sku) ? productData.sku : [];
    }
    if (productData.published !== undefined) {
      updateData.published = Boolean(productData.published);
    }

    await db.collection('products').doc(productId).update({
      data: updateData,
    });

    await writeAdminLog({
      action: 'admin_updateProduct',
      adminId,
      input: { productId },
      result: { success: true },
      timestamp: Date.now(),
      requestId,
    });

    return {
      success: true,
      message: 'Product updated successfully.',
      requestId,
    };
  } catch (error) {
    console.error('admin_updateProduct error', error);

    await writeAdminLog({
      action: 'admin_updateProduct',
      adminId,
      input: event || {},
      error: { message: error.message, code: error.code },
      timestamp: Date.now(),
      requestId,
    });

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
      message: error.message || 'Update product failed.',
      code: 'UPDATE_PRODUCT_ERROR',
    };
  }
};
