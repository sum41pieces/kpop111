const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event = {}) => {
  try {
    await requireAdmin();

    const {
      productId,
      name,
      price,
      imageUrl,
      images,
      isActive,
      description,
      category,
      stock,
      sales,
    } = event;

    if (!productId) {
      return { success: false, message: 'productId is required.', code: 'INVALID_PARAM' };
    }

    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return { success: false, message: 'Product not found.', code: 'PRODUCT_NOT_FOUND' };
    }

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

    await db.collection('products').doc(productId).update({
      data: updateData,
    });

    return {
      success: true,
      message: 'Product updated.',
      data: { productId },
    };
  } catch (error) {
    console.error('updateProduct error', error);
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
