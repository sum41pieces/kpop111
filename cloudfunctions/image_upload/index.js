// cloudfunctions/image_upload/index.js
// 统一图片上传登记入口（前端先 wx.cloud.uploadFile，再调用本函数写入媒体库）

const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const https = require('https');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

function normalizeType(type = 'system') {
  const map = {
    product: 'product',
    products: 'product',
    banner: 'banner',
    banners: 'banner',
    post: 'post',
    posts: 'post',
    community: 'post',
    user: 'user',
    avatar: 'avatar',
    avatars: 'avatar',
    system: 'system',
    others: 'others',
  };
  return map[type] || 'others';
}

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

function calcRefCount(usedBy) {
  if (!usedBy) return 0;
  return ['products', 'banners', 'posts', 'avatars', 'others']
    .reduce((sum, key) => sum + (Array.isArray(usedBy[key]) ? usedBy[key].length : 0), 0);
}

exports.main = async (event) => {
  try {
    const { openid } = requireAdmin();
    const { fileId, type = 'system', ownerId = null, url = '', fileSize, mimeType, ts } = event || {};

    if (!fileId) {
      return { success: false, message: 'fileId 不能为空', code: 'INVALID_PARAM' };
    }

    const normalizedType = normalizeType(type);
    const allowedTypes = ['product', 'banner', 'user', 'system', 'post', 'avatar', 'others'];
    if (!allowedTypes.includes(normalizedType)) {
      return { success: false, message: 'type 不合法', code: 'INVALID_PARAM' };
    }

    // 文件大小校验（最大10MB）
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    if (fileSize && fileSize > MAX_FILE_SIZE) {
      return { 
        success: false, 
        message: `文件大小超过限制（最大${MAX_FILE_SIZE / 1024 / 1024}MB）`, 
        code: 'FILE_TOO_LARGE' 
      };
    }

    // MIME类型校验
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (mimeType && !allowedMimeTypes.includes(mimeType.toLowerCase())) {
      return { 
        success: false, 
        message: '不支持的文件类型，仅支持 JPG、PNG、GIF、WEBP', 
        code: 'INVALID_MIME_TYPE' 
      };
    }

    // 简单防重放：如传入时间戳则校验 10 分钟窗口
    if (ts) {
      const now = Date.now();
      const diff = Math.abs(now - Number(ts));
      const TEN_MIN = 10 * 60 * 1000;
      if (diff > TEN_MIN) {
        return { success: false, message: '请求已过期，请重试上传', code: 'REQUEST_EXPIRED' };
      }
    }

    // 获取临时链接用于计算 hash
    const tempRes = await cloud.getTempFileURL({ fileList: [fileId] });
    const tempUrl = tempRes.fileList && tempRes.fileList[0] && tempRes.fileList[0].tempFileURL ? tempRes.fileList[0].tempFileURL : '';
    const hash = tempUrl ? await calcHashFromUrl(tempUrl) : '';

    // 去重：已有 hash 直接返回
    if (hash) {
      const exist = await db.collection('media_library').where({ hash }).limit(1).get();
      if (exist.data && exist.data.length) {
        const doc = exist.data[0];
        return { success: true, id: doc._id, data: doc, duplicated: true, message: '已存在相同图片' };
      }
    }

    const now = Date.now();
    const usedBy = blankUsedBy();
    const doc = {
      fileId,
      fileID: fileId,
      url: url || tempUrl || '',
      createdAt: now,
      updatedAt: now,
      lastUsedAt: 0,
      usedBy,
      refCount: 0,
      hash: hash || '',
      uploader: openid,
      status: 'unused',
      type: normalizedType,
      ownerId: ownerId || null,
    };

    const res = await db.collection('media_library').add({ data: doc });

    return {
      success: true,
      id: res._id,
      data: { ...doc, _id: res._id },
      message: '登记成功',
    };
  } catch (error) {
    console.error('image_upload error', error);
    if (error.code === 401) {
      return { success: false, message: error.message || '无权限访问', code: 'UNAUTHORIZED', statusCode: 401 };
    }
    return { success: false, message: error.message || '登记失败', code: 'IMAGE_UPLOAD_ERROR' };
  }
};

