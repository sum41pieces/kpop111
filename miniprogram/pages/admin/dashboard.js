const { callFunction } = require('../../utils/request');
const { getAdminInfo, clearAdminSession, isAdminAuthed } = require('../../utils/auth');
const { formatPrice } = require('../../utils/common');

Page({
  data: {
    loading: true,
    stats: {
      totalAlbums: 0,
      totalOrders: 0,
      totalRevenue: '0.00',
      maxProducts: 9999,
      productsNearLimit: false,
      productsFull: false,
    },
    adminInfo: {},
  },

  onLoad() {
    this.ensureAuth();
  },

  onShow() {
    if (isAdminAuthed()) {
      this.setData({
        adminInfo: getAdminInfo() || {},
      });
      this.fetchDashboard();
    }
  },

  onPullDownRefresh() {
    this.fetchDashboard();
  },

  ensureAuth() {
    if (!isAdminAuthed()) {
      wx.redirectTo({
        url: '/pages/admin/login',
      });
      return;
    }
    this.setData({
      adminInfo: getAdminInfo() || {},
    });
  },

  async fetchDashboard() {
    try {
      this.setData({ loading: true });
      const res = await callFunction(
        'fetchAdminDashboard',
        {},
        { loading: true, loadingText: '刷新中' },
      );
      if (!res.success || !res.data) {
        throw new Error(res.message || '获取失败');
      }
      const stats = {
        totalAlbums: res.data.totalAlbums || 0,
        totalOrders: res.data.totalOrders || 0,
        totalRevenue: formatPrice(res.data.totalRevenue || 0),
        maxProducts: res.data.maxProducts || 9999,
        productsNearLimit: !!res.data.productsNearLimit,
        productsFull: !!res.data.productsFull,
      };
      this.setData({ stats, loading: false });
    } catch (error) {
      console.error('fetchDashboard error', error);
      wx.showToast({ title: '刷新失败', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  navigate(e) {
    const { url } = e.currentTarget.dataset;
    if (!url) {
      wx.showToast({ title: '页面开发中', icon: 'none' });
      return;
    }
    wx.navigateTo({ url });
  },

  openChecklist() {
    wx.showModal({
      title: '发布清单',
      content: '请在 docs/day15_release_checklist.md 中查看 20+ 项检查列表。',
      showCancel: false,
    });
  },

  handleLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确认退出当前管理员登录状态？',
      success: (res) => {
        if (res.confirm) {
          clearAdminSession();
          wx.redirectTo({
            url: '/pages/admin/login',
          });
        }
      },
    });
  },
});
