// pages/admin/index.js
const { ensureAdmin } = require('../../utils/admin');

Page({
  data: {},

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    wx.redirectTo({
      url: '/pages/admin/dashboard',
    });
  },

  async onShow() {
    const auth = await ensureAdmin({ force: false });
    if (!auth) return;
    this.updateTabBar();
    wx.redirectTo({
      url: '/pages/admin/dashboard',
    });
  },

  /**
   * 更新自定义 tabBar 选中状态
   */
  updateTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 4, // 后台是第5个 tab（索引4）
      });
      // 更新 tab 列表（检查管理员权限）
      this.getTabBar().updateTabList();
    }
  },

  /**
   * 跳转到图片管理页面
   */
  goToUpload() {
    wx.navigateTo({
      url: '/pages/admin/image-manager',
    });
  },

  /**
   * 跳转到商品管理页面（占位功能）
   */
  goToProductManage() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
    });
  },

  /**
   * 跳转到订单管理页面（占位功能）
   */
  goToOrderManage() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
    });
  },

  /**
   * 跳转到系统设置页面（占位功能）
   */
  goToSettings() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
    });
  },
});
