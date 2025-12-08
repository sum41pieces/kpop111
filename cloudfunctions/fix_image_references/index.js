// cloudfunctions/fix_image_references/index.js
// 校准产品/ Banner 图片引用与 media_library 计数

const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

function requireAdmin() {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID || OPENID !== ADMIN_OPENID) {
    const error = new Error('无权限访问：需要管理员权限');
    error.code = 401;
    error.statusCode = 401;
    throw error;
  }
  return OPENID;
}

function normalizeProductImages(images = [], nowTs) {
  if (!Array.isArray(images)) return [];
  return images
    .filter(i => i && i.fileID)
    .map((img, idx) => ({
      fileID: img.fileID,
      type: img.type === 'cover' ? 'cover' : 'detail',
      order: img.order !== undefined ? Number(img.order) : idx,
      createdAt: img.createdAt || nowTs || Date.now(),
    }))
    .sort((a, b) => a.order - b.order);
}

function normalizeBannerImage(image, nowTs) {
  if (!image) return null;
  if (typeof image === 'string') return { fileID: image, type: 'cover', order: 0, createdAt: nowTs || Date.now() };
  if (image.fileID) return { fileID: image.fileID, type: 'cover', order: 0, createdAt: image.createdAt || nowTs || Date.now() };
  if (image.img) return { fileID: image.img, type: 'cover', order: 0, createdAt: nowTs || Date.now() };
  return null;
}

async function fetchAll(collection) {
  const batch = 100;
  const totalRes = await db.collection(collection).count();
  const total = totalRes.total || 0;
  const result = [];
  for (let i = 0; i < total; i += batch) {
    const res = await db.collection(collection).skip(i).limit(batch).get();
    if (res.data) result.push(...res.data);
  }
  return result;
}

exports.main = async (event) => {
  const log = [];
  try {
    requireAdmin();
    const { dryRun = true, apply = false } = event || {};
    const nowTs = Date.now();

    // 1) 归一化 product.images
    const products = await fetchAll('products');
    for (const p of products) {
      const normalized = normalizeProductImages(p.images, nowTs);
      const needUpdate = JSON.stringify(normalized) !== JSON.stringify(p.images || []);
      if (needUpdate) {
        if (!dryRun && apply) {
          await db.collection('products').doc(p._id).update({ data: { images: normalized, updated_at: new Date() } });
        }
        log.push(`product ${p._id}: images normalized (${normalized.length})${dryRun ? ' [DRY-RUN]' : ''}`);
      }
    }

    // 2) 归一化 banner.image
    const banners = await fetchAll('banners');
    for (const b of banners) {
      const normalized = normalizeBannerImage(b.image || b.img, nowTs);
      if (normalized && JSON.stringify(normalized) !== JSON.stringify(b.image)) {
        if (!dryRun && apply) {
          await db.collection('banners').doc(b._id).update({ data: { image: normalized } });
        }
        log.push(`banner ${b._id}: image normalized${dryRun ? ' [DRY-RUN]' : ''}`);
      }
    }

    // 3) 计算真实引用
    const refMap = {}; // fileID -> {products:[], banners:[]}
    const addRef = (fileID, type, id) => {
      if (!fileID) return;
      if (!refMap[fileID]) refMap[fileID] = { products: [], banners: [] };
      if (!refMap[fileID][type].includes(id)) {
        refMap[fileID][type].push(id);
      }
    };

    products.forEach(p => {
      (p.images || []).forEach(img => addRef(img.fileID, 'products', p._id));
    });
    banners.forEach(b => {
      const img = normalizeBannerImage(b.image || b.img, nowTs);
      if (img) addRef(img.fileID, 'banners', b._id);
    });

    // 4) 校正 media_library
    const mediaList = await fetchAll('media_library');
    for (const m of mediaList) {
      const refs = refMap[m.fileID] || { products: [], banners: [] };
      const expectedRefCount = refs.products.length + refs.banners.length;
      const updates = {};
      let needUpdate = false;

      if (!m.usedBy || JSON.stringify(m.usedBy.products || []) !== JSON.stringify(refs.products)) {
        updates['usedBy.products'] = refs.products;
        needUpdate = true;
      }
      if (!m.usedBy || JSON.stringify(m.usedBy.banners || []) !== JSON.stringify(refs.banners)) {
        updates['usedBy.banners'] = refs.banners;
        needUpdate = true;
      }
      if (m.refCount !== expectedRefCount) {
        updates.refCount = expectedRefCount;
        needUpdate = true;
      }
      const status = expectedRefCount > 0 ? 'active' : 'unused';
      if (m.status !== status) {
        updates.status = status;
        needUpdate = true;
      }
      if (expectedRefCount > 0) {
        updates.lastUsedAt = nowTs;
        needUpdate = true;
      }

      if (needUpdate) {
        if (!dryRun && apply) {
          await db.collection('media_library').doc(m._id).update({ data: updates });
        }
        log.push(`media ${m._id}: refCount ${m.refCount} -> ${expectedRefCount}${dryRun ? ' [DRY-RUN]' : ''}`);
      }
    }

    // 记录到 fix_logs
    if (!dryRun && apply) {
      await db.collection('fix_logs').add({
        data: {
          executedAt: nowTs,
          executedBy: requireAdmin(),
          dryRun: false,
          logCount: log.length,
          log: log.slice(0, 100), // 最多保存100条日志
        },
      });
    }

    return {
      success: true,
      message: dryRun ? '修复预览完成（dry-run模式）' : '修复完成',
      dryRun,
      logCount: log.length,
      log: log.slice(0, 200), // 返回最多200条日志
    };
  } catch (error) {
    console.error('fix_image_references error', error);
    return { success: false, message: error.message || '修复失败', log };
  }
};

