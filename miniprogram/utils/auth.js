const ADMIN_TOKEN_KEY = 'ADMIN_TOKEN';
const ADMIN_INFO_KEY = 'ADMIN_INFO';

const setAdminSession = ({ token, admin }) => {
  if (token) {
    wx.setStorageSync(ADMIN_TOKEN_KEY, token);
  }
  if (admin) {
    wx.setStorageSync(ADMIN_INFO_KEY, admin);
  }
};

const getAdminToken = () => wx.getStorageSync(ADMIN_TOKEN_KEY) || '';

const getAdminInfo = () => wx.getStorageSync(ADMIN_INFO_KEY) || null;

const clearAdminSession = () => {
  wx.removeStorageSync(ADMIN_TOKEN_KEY);
  wx.removeStorageSync(ADMIN_INFO_KEY);
};

const isAdminAuthed = () => !!getAdminToken();

module.exports = {
  setAdminSession,
  getAdminToken,
  getAdminInfo,
  clearAdminSession,
  isAdminAuthed,
};


