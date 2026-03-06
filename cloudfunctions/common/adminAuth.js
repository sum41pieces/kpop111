const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function createUnauthorizedError(message = 'Admin permission is required.') {
  const error = new Error(message);
  error.code = 'UNAUTHORIZED';
  error.statusCode = 401;
  return error;
}

async function getAdminByOpenId(openid) {
  if (!openid) return null;

  const res = await db.collection('admins').where({ openid }).limit(1).get();
  const admin = (res.data || [])[0] || null;

  if (!admin) return null;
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
