const cloud = require('wx-server-sdk');
const fs = require('fs');
const path = require('path');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const PRIVATE_ADMIN_FILE = path.join(__dirname, 'admin.private.json');
let privateAdminConfigCache = null;

function createUnauthorizedError(message = 'Admin permission is required.') {
  const error = new Error(message);
  error.code = 'UNAUTHORIZED';
  error.statusCode = 401;
  return error;
}

function getPrivateAdminConfig() {
  if (privateAdminConfigCache) {
    return privateAdminConfigCache;
  }

  try {
    if (!fs.existsSync(PRIVATE_ADMIN_FILE)) {
      privateAdminConfigCache = { openids: [], profiles: {} };
      return privateAdminConfigCache;
    }

    const raw = fs.readFileSync(PRIVATE_ADMIN_FILE, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    privateAdminConfigCache = {
      openids: Array.isArray(parsed.openids) ? parsed.openids.filter(Boolean) : [],
      profiles: parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {},
    };
    return privateAdminConfigCache;
  } catch (error) {
    console.error('load private admin config error', error);
    privateAdminConfigCache = { openids: [], profiles: {} };
    return privateAdminConfigCache;
  }
}

function getPrivateAdminByOpenId(openid) {
  if (!openid) return null;

  const config = getPrivateAdminConfig();
  if (!config.openids.includes(openid)) {
    return null;
  }

  const profile = config.profiles[openid] || {};
  return {
    _id: profile._id || `local-${openid}`,
    openid,
    username: profile.username || 'local_admin',
    role: profile.role || 'admin',
    nickname: profile.nickname || '',
    status: 'active',
    source: 'local_private',
  };
}

async function getAdminByOpenId(openid) {
  if (!openid) return null;

  const res = await db.collection('admins').where({ openid }).limit(1).get();
  const admin = (res.data || [])[0] || null;

  if (!admin) {
    return getPrivateAdminByOpenId(openid);
  }
  if (admin.status && admin.status !== 'active') return null;

  return admin;
}

function toAdminProfile(admin = {}, openid = '') {
  return {
    _id: admin._id || '',
    openid: openid || admin.openid || '',
    username: admin.username || '',
    role: admin.role || 'admin',
    nickname: admin.nickname || '',
    status: admin.status || 'active',
  };
}

async function requireAdmin(options = {}) {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID) {
    throw createUnauthorizedError('Failed to get current user identity.');
  }

  const admin = await getAdminByOpenId(OPENID);
  if (!admin) {
    throw createUnauthorizedError(options.message || 'Current account is not an active admin.');
  }

  if (options.roles && Array.isArray(options.roles) && options.roles.length) {
    const role = admin.role || 'admin';
    if (!options.roles.includes(role)) {
      throw createUnauthorizedError('Current role is not allowed to perform this action.');
    }
  }

  return {
    openid: OPENID,
    adminId: admin._id || '',
    role: admin.role || 'admin',
    admin,
    profile: toAdminProfile(admin, OPENID),
  };
}

module.exports = {
  createUnauthorizedError,
  getAdminByOpenId,
  requireAdmin,
  toAdminProfile,
};
