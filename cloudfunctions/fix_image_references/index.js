const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function normalizeProductImages(images = [], nowTs) {
  if (!Array.isArray(images)) return [];
  return images
    .filter((item) => item && item.fileID)
    .map((img, index) => ({
      fileID: img.fileID,
      type: img.type === 'cover' ? 'cover' : 'detail',
      order: img.order !== undefined ? Number(img.order) : index,
      createdAt: img.createdAt || nowTs || Date.now(),
    }))
    .sort((a, b) => a.order - b.order)
    .map((img, index) => ({ ...img, order: index }));
}

function normalizeBannerImage(image, nowTs) {
  if (!image) return null;
  if (typeof image === 'string') return { fileID: image, type: 'cover', order: 0, createdAt: nowTs || Date.now() };
  if (image.fileID) return { fileID: image.fileID, type: 'cover', order: 0, createdAt: image.createdAt || nowTs || Date.now() };
  if (image.img) return { fileID: image.img, type: 'cover', order: 0, createdAt: nowTs || Date.now() };
  if (image.imageUrl) return { fileID: image.imageUrl, type: 'cover', order: 0, createdAt: nowTs || Date.now() };
  return null;
}

async function fetchAll(collection) {
  const batchSize = 100;
  const totalRes = await db.collection(collection).count();
  const total = totalRes.total || 0;
  const list = [];

  for (let i = 0; i < total; i += batchSize) {
    const res = await db.collection(collection).skip(i).limit(batchSize).get();
    if (res.data) list.push(...res.data);
  }

  return list;
}

exports.main = async (event = {}) => {
  const log = [];

  try {
    const auth = await requireAdmin();
    const { dryRun = true, apply = false } = event;
    const shouldApply = !dryRun && !!apply;
    const nowTs = Date.now();

    const products = await fetchAll('products');
    for (const product of products) {
      const normalized = normalizeProductImages(product.images, nowTs);
      if (JSON.stringify(normalized) !== JSON.stringify(product.images || [])) {
        if (shouldApply) {
          await db.collection('products').doc(product._id).update({
            data: {
              images: normalized,
              updated_at: new Date(),
            },
          });
        }
        log.push(`product ${product._id}: normalized images`);
      }
    }

    const banners = await fetchAll('banners');
    for (const banner of banners) {
      const normalized = normalizeBannerImage(banner.image || banner.img || banner.imageUrl, nowTs);
      if (normalized && JSON.stringify(normalized) !== JSON.stringify(banner.image)) {
        if (shouldApply) {
          await db.collection('banners').doc(banner._id).update({
            data: { image: normalized },
          });
        }
        log.push(`banner ${banner._id}: normalized image`);
      }
    }

    const refMap = {};
    const addRef = (fileID, type, id) => {
      if (!fileID) return;
      if (!refMap[fileID]) {
        refMap[fileID] = { products: [], banners: [], posts: [], avatars: [], others: [] };
      }
      if (!refMap[fileID][type].includes(id)) {
        refMap[fileID][type].push(id);
      }
    };

    products.forEach((product) => {
      (product.images || []).forEach((img) => addRef(img.fileID, 'products', product._id));
    });
    banners.forEach((banner) => {
      const normalized = normalizeBannerImage(banner.image || banner.img || banner.imageUrl, nowTs);
      if (normalized) addRef(normalized.fileID, 'banners', banner._id);
    });

    const mediaList = await fetchAll('media_library');
    for (const media of mediaList) {
      const refs = refMap[media.fileID] || { products: [], banners: [], posts: [], avatars: [], others: [] };
      const expectedRefCount = Object.values(refs).reduce((sum, list) => sum + list.length, 0);
      const nextStatus = expectedRefCount > 0 ? 'active' : 'unused';

      const updates = {};
      let changed = false;

      if (JSON.stringify((media.usedBy && media.usedBy.products) || []) !== JSON.stringify(refs.products)) {
        updates['usedBy.products'] = refs.products;
        changed = true;
      }
      if (JSON.stringify((media.usedBy && media.usedBy.banners) || []) !== JSON.stringify(refs.banners)) {
        updates['usedBy.banners'] = refs.banners;
        changed = true;
      }
      if ((media.refCount || 0) !== expectedRefCount) {
        updates.refCount = expectedRefCount;
        changed = true;
      }
      if ((media.status || '') !== nextStatus) {
        updates.status = nextStatus;
        changed = true;
      }
      if (expectedRefCount > 0) {
        updates.lastUsedAt = nowTs;
      }
      if (changed) {
        updates.updatedAt = nowTs;
        if (shouldApply) {
          await db.collection('media_library').doc(media._id).update({ data: updates });
        }
        log.push(`media ${media._id}: synced references`);
      }
    }

    if (shouldApply) {
      await db.collection('fix_logs').add({
        data: {
          executedAt: nowTs,
          executedBy: auth.openid,
          dryRun: false,
          logCount: log.length,
          log: log.slice(0, 100),
        },
      }).catch(() => {});
    }

    return {
      success: true,
      message: shouldApply ? 'Image references fixed.' : 'Dry run completed.',
      dryRun: !shouldApply,
      logCount: log.length,
      log: log.slice(0, 200),
    };
  } catch (error) {
    console.error('fix_image_references error', error);
    return {
      success: false,
      message: error.message || 'Fix image references failed.',
      log,
    };
  }
};
