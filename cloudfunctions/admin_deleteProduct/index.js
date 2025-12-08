// cloudfunctions/admin_deleteProduct/index.js
// 删除商品并移除图片引用

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

function requireAdmin() {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID || OPENID !== ADMIN_OPENID) {
    const error = new Error('无权限访问：需要管理员权限');
    error.code = 401;
    error.statusCode = 401;
    throw error;
  }
  return { openid: OPENID };
}

async function removeImageRefs(productId, images = []) {
  const tasks = images.map(img => cloud.callFunction({
    name: 'image_removeUsed',
    data: {
      fileId: img.fileID,
      type: 'products',
      id: productId,
    },
  }).catch(err => console.warn('image_removeUsed warn', err)));
  await Promise.all(tasks);
}

async function cleanupRelatedData(productId) {
  // 预留：如果有 product_logs / order_items 等关联数据，可在此处清理
  // 当前无额外关联表，保持空实现
  return;
}

exports.main = async (event) => {
  try {
    requireAdmin();
    const { productId } = event || {};

    if (!productId) {
      return { success: false, message: 'productId 不能为空', code: 'INVALID_PARAM' };
    }

    const productRes = await db.collection('products').doc(productId).get();
    if (!productRes.data) {
      return { success: false, message: '商品不存在', code: 'PRODUCT_NOT_FOUND' };
    }

    const images = Array.isArray(productRes.data.images) ? productRes.data.images : [];
    await removeImageRefs(productId, images);

    // 二次校验（可扩展更多检查）
    await cleanupRelatedData(productId);

    await db.collection('products').doc(productId).remove();

    return { success: true, message: '商品删除成功' };
  } catch (error) {
    console.error('admin_deleteProduct error', error);
    if (error.code === 401) {
      return { success: false, message: error.message || '无权限访问', code: 'UNAUTHORIZED', statusCode: 401 };
    }
    return { success: false, message: error.message || '删除商品失败', code: 'DELETE_PRODUCT_ERROR' };
  }
};

