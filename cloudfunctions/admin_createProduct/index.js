const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function normalizeImages(images = [], nowTs) {
  if (!Array.isArray(images)) return [];
  const normalized = images
    .filter((img) => img && img.fileID)
    .map((img, index) => ({
      fileID: img.fileID,
      type: img.type === 'cover' ? 'cover' : 'detail',
      order: img.order !== undefined ? Number(img.order) : index,
      createdAt: img.createdAt || nowTs || Date.now(),
    }))
    .sort((a, b) => a.order - b.order);

  return normalized.map((img, index) => ({ ...img, order: index }));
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

    const { productData = {} } = event;

    if (!productData.title || !String(productData.title).trim()) {
      return { success: false, message: 'title is required.', code: 'INVALID_PARAM' };
    }

    if (productData.price === undefined || productData.price === null) {
      return { success: false, message: 'price is required.', code: 'INVALID_PARAM' };
    }

    const price = Number(productData.price);
    if (Number.isNaN(price) || price < 0) {
      return { success: false, message: 'price must be a non-negative number.', code: 'INVALID_PARAM' };
    }

    const now = new Date();
    const nowTs = now.getTime();
    const images = normalizeImages(productData.images, nowTs);

    if (!images.find((img) => img.type === 'cover')) {
      return { success: false, message: 'A cover image is required.', code: 'INVALID_PARAM' };
    }

    const product = {
      title: String(productData.title).trim(),
      subtitle: productData.subtitle || '',
      description: productData.description || '',
      categories: Array.isArray(productData.categories) ? productData.categories : [],
      tags: Array.isArray(productData.tags) ? productData.tags : [],
      price,
      cost: productData.cost !== undefined ? Number(productData.cost) || 0 : 0,
      stock: productData.stock !== undefined ? Number(productData.stock) || 0 : 0,
      is_presale: Boolean(productData.is_presale),
      presale_date: productData.presale_date || null,
      images,
      sku: Array.isArray(productData.sku) ? productData.sku : [],
      created_at: now,
      updated_at: now,
      published: Boolean(productData.published),
    };

    const res = await db.collection('products').add({ data: product });

    await writeAdminLog({
      action: 'admin_createProduct',
      adminId,
      input: { productData: { title: product.title } },
      result: { success: true, id: res._id },
      timestamp: Date.now(),
      requestId,
    });

    return {
      success: true,
      id: res._id,
      message: 'Product created successfully.',
      requestId,
    };
  } catch (error) {
    console.error('admin_createProduct error', error);

    await writeAdminLog({
      action: 'admin_createProduct',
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
      message: error.message || 'Create product failed.',
      code: 'CREATE_PRODUCT_ERROR',
    };
  }
};
