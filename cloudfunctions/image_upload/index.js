const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const https = require('https');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function calcHashFromUrl(url) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5');
    https.get(url, (res) => {
      res.on('data', (chunk) => hash.update(chunk));
      res.on('end', () => resolve(hash.digest('hex')));
    }).on('error', reject);
  });
}

function blankUsedBy() {
  return {
    products: [],
    banners: [],
    posts: [],
    avatars: [],
    others: [],
  };
}

exports.main = async (event) => {
  try {
    const auth = await requireAdmin();
    const { fileId, type = 'system', ownerId = null, url = '' } = event || {};

    if (!fileId) {
      return { success: false, message: 'fileId 涓嶈兘涓虹┖', code: 'INVALID_PARAM' };
    }

    const allowedTypes = ['product', 'banner', 'user', 'system', 'community', 'post', 'avatar', 'others'];
    if (!allowedTypes.includes(type)) {
      return { success: false, message: 'Invalid parameter', code: 'INVALID_PARAM' };
    }

    const tempRes = await cloud.getTempFileURL({ fileList: [fileId] });
    const tempUrl = tempRes.fileList?.[0]?.tempFileURL || '';
    const hash = tempUrl ? await calcHashFromUrl(tempUrl) : '';

    if (hash) {
      const exist = await db.collection('media_library').where({ hash }).limit(1).get();
      if (exist.data?.length) {
        const doc = exist.data[0];
        return {
          success: true,
          id: doc._id,
          data: doc,
          duplicated: true,
          message: 'Operation failed',
        };
      }
    }

    const now = Date.now();
    const doc = {
      fileId,
      fileID: fileId,
      url: url || tempUrl,
      createdAt: now,
      updatedAt: now,
      lastUsedAt: 0,
      usedBy: blankUsedBy(),
      refCount: 0,
      hash,
      uploader: auth.openid,
      status: 'unused',
      type,
      ownerId: ownerId || null,
    };

    const res = await db.collection('media_library').add({ data: doc });

    return {
      success: true,
      id: res._id,
      data: { ...doc, _id: res._id },
      message: '鐧昏鎴愬姛',
    };
  } catch (error) {
    console.error('image_upload error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || 'Operation failed',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || '鐧昏澶辫触',
      code: 'IMAGE_UPLOAD_ERROR',
    };
  }
};
