const { callFunction } = require('../../utils/request');
const { setAdminSession, isAdminAuthed } = require('../../utils/auth');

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
      title: '请联系技术负责人重置密码',
      icon: 'none',
    });
  },

  backToUser() {
    wx.switchTab({
      url: '/pages/home/home',
    });
  },

  validate() {
    const { username, password } = this.data;
    if (!username.trim()) {
      this.setData({ errorMessage: '请输入管理员账号' });
      return false;
    }
    if (!password) {
      this.setData({ errorMessage: '请输入密码' });
      return false;
    }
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
          password: this.data.password,
        },
        { loading: true, loadingText: '验证中' },
      );

      if (!result.success || !result.data || !result.data.token) {
        this.setData({
          errorMessage: result.message || '登录失败',
        });
        return;
      }

      setAdminSession({
        token: result.data.token,
        admin: result.data.admin,
      });

      if (this.data.rememberPassword) {
        wx.setStorageSync(CACHE_KEY, {
          username: this.data.username.trim(),
          saved_at: Date.now(),
        });
      } else {
        wx.removeStorageSync(CACHE_KEY);
      }

      wx.showToast({
        title: '验证成功',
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
        errorMessage: '网络异常，请稍后重试',
      });
    } finally {
      this.setData({ submitting: false });
      wx.hideLoading();
    }
  },
});
