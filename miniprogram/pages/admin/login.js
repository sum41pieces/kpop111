const { callFunction } = require('../../utils/request');
const { setAdminSession, isAdminAuthed } = require('../../utils/auth');
const { refreshAdminStatus } = require('../../utils/admin');

const CACHE_KEY = 'ADMIN_LOGIN_CACHE';

Page({
  data: {
    username: '',
    password: '',
    rememberPassword: true,
    submitting: false,
    errorMessage: '',
  },

  onLoad() {
    this.restoreCache();
  },

  onShow() {
    if (isAdminAuthed()) {
      wx.redirectTo({ url: '/pages/admin/dashboard' });
    }
  },

  restoreCache() {
    try {
      const cache = wx.getStorageSync(CACHE_KEY);
      if (cache && cache.username) {
        this.setData({
          username: cache.username,
          rememberPassword: true,
        });
      }
    } catch (error) {
      console.warn('restoreCache error', error);
    }
  },

  onInput(e) {
    const { field } = e.currentTarget.dataset;
    if (!field) return;
    this.setData({
      [field]: e.detail.value || '',
      errorMessage: '',
    });
  },

  toggleRemember() {
    this.setData({
      rememberPassword: !this.data.rememberPassword,
    });
  },

  showHelp() {
    wx.showToast({
      title: '请先确认当前微信账号已加入 admins 集合',
      icon: 'none',
    });
  },

  backToUser() {
    wx.switchTab({
      url: '/pages/home/home',
    });
  },

  validate() {
    return true;
  },

  async submitForm() {
    if (this.data.submitting) return;
    if (!this.validate()) return;

    try {
      this.setData({ submitting: true });
      const result = await callFunction(
        'adminLogin',
        {
          username: this.data.username.trim(),
        },
        { loading: true, loadingText: '校验权限中' },
      );

      if (!result.success || !result.data || !result.data.admin) {
        this.setData({
          errorMessage: result.message || '当前微信账号没有后台权限',
        });
        return;
      }

      setAdminSession({
        admin: result.data.admin,
      });
      await refreshAdminStatus({ force: true });

      if (this.data.rememberPassword) {
        wx.setStorageSync(CACHE_KEY, {
          username: this.data.username.trim(),
          saved_at: Date.now(),
        });
      } else {
        wx.removeStorageSync(CACHE_KEY);
      }

      wx.showToast({
        title: '已进入后台',
        icon: 'success',
      });

      setTimeout(() => {
        wx.redirectTo({
          url: '/pages/admin/dashboard',
        });
      }, 400);
    } catch (error) {
      console.error('submitForm error', error);
      this.setData({
        errorMessage: '权限校验失败，请稍后再试',
      });
    } finally {
      this.setData({ submitting: false });
      wx.hideLoading();
    }
  },
});
