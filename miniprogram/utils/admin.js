const ADMIN_CACHE_KEY = 'ADMIN_PROFILE_CACHE';
const ADMIN_CACHE_TTL = 5 * 60 * 1000;
let privateAdminConfig = {};

try {
  privateAdminConfig = require('./admin.private');
} catch (error) {
  privateAdminConfig = {};
}

const ADMIN_OPENIDS = [
  privateAdminConfig.ADMIN_OPENID,
  ...(Array.isArray(privateAdminConfig.ADMIN_OPENIDS) ? privateAdminConfig.ADMIN_OPENIDS : []),
].filter(Boolean);

function getCurrentOpenId() {
  return wx.getStorageSync('openid') || null;
}

function getAdminCache() {
  return wx.getStorageSync(ADMIN_CACHE_KEY) || null;
}

function setAdminCache(payload) {
  wx.setStorageSync(ADMIN_CACHE_KEY, {
    ...(payload || {}),
    cachedAt: Date.now(),
  });
}

function clearAdminCache() {
  wx.removeStorageSync(ADMIN_CACHE_KEY);
}

function getAdminInfo() {
  const cache = getAdminCache();
  return cache && cache.admin ? cache.admin : null;
}

function isStaticAdmin(openid) {
  return !!openid && ADMIN_OPENIDS.includes(openid);
}

function checkIsAdmin() {
  const openid = getCurrentOpenId();
  if (isStaticAdmin(openid)) {
    return true;
  }

  const cache = getAdminCache();
  return !!(cache && cache.isAdmin);
}

async function refreshAdminStatus(options = {}) {
  const { force = false } = options;
  const cache = getAdminCache();
  const now = Date.now();
  const currentOpenId = getCurrentOpenId();

  if (isStaticAdmin(currentOpenId)) {
    const payload = {
      isAdmin: true,
      openid: currentOpenId,
      admin: (cache && cache.admin) || {
        openid: currentOpenId,
        username: 'local_admin',
        role: 'admin',
        nickname: '',
        status: 'active',
      },
    };
    setAdminCache(payload);
    return getAdminCache();
  }

  if (!force && cache && cache.cachedAt && now - cache.cachedAt < ADMIN_CACHE_TTL) {
    return cache;
  }

  const res = await wx.cloud.callFunction({
    name: 'adminCheck',
    data: {},
  });

  const result = res.result || {};
  if (result.success === false) {
    if (cache && cache.isAdmin) {
      return cache;
    }
    throw new Error(result.message || '管理员状态校验失败');
  }

  const payload = {
    isAdmin: !!result.isAdmin,
    openid: result.openid || getCurrentOpenId(),
    admin: result.admin || null,
  };

  setAdminCache(payload);
  return getAdminCache();
}

async function ensureAdmin(options = {}) {
  const { redirect = true, showToast = true, force = true } = options;

  try {
    const result = await refreshAdminStatus({ force });
    if (result && result.isAdmin) {
      return result;
    }
  } catch (error) {
    console.error('ensureAdmin error', error);
  }

  clearAdminCache();

  if (showToast) {
    wx.showToast({
      title: '当前账号没有后台权限',
      icon: 'none',
      duration: 1800,
    });
  }

  if (redirect) {
    setTimeout(() => {
      wx.switchTab({
        url: '/pages/home/home',
      });
    }, 400);
  }

  return null;
}

module.exports = {
  ADMIN_OPENIDS,
  getCurrentOpenId,
  getAdminInfo,
  getAdminCache,
  setAdminCache,
  clearAdminCache,
  refreshAdminStatus,
  checkIsAdmin,
  isStaticAdmin,
  ensureAdmin,
};
