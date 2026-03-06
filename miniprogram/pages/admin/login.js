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

  async showHelp() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'getOpenId',
        data: {},
      });
      const openid = res.result && res.result.data ? res.result.data.openid : '';

      if (!openid) {
        throw new Error('未获取到 OPENID');
      }

      wx.setClipboardData({
        data: openid,
        success: () => {
          wx.showModal({
            title: '已复制当前 OPENID',
            content: '管理员识别只认用户 OPENID，不认小程序 AppID。当前 OPENID 已复制到剪贴板，可用于 admins 集合或本地私有白名单。',
            showCancel: false,
          });
        },
      });
    } catch (error) {
      console.error('showHelp error', error);
      wx.showToast({
        title: '管理员识别只认用户 OPENID，不认小程序 AppID',
        icon: 'none',
      });
    }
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
