// pages/admin/index.js
const { checkIsAdmin } = require('../../utils/admin');

Page({
  data: {},

  onLoad(options) {
    // 进入页面时检查是否为管理员
    this.checkAdminPermission();
    // 直接跳转到新的Dashboard
    wx.redirectTo({
      url: '/pages/admin/dashboard/index',
    });
  },

  onShow() {
    // 每次显示页面时重新检查管理员权限
    this.checkAdminPermission();
    // 更新自定义 tabBar 选中状态
    this.updateTabBar();
    // 直接跳转到新的Dashboard
    wx.redirectTo({
      url: '/pages/admin/dashboard/index',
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
   * 检查管理员权限
   * 如果不是管理员，强制跳转到首页
   */
  checkAdminPermission() {
    const isAdmin = checkIsAdmin();
    if (!isAdmin) {
      wx.showToast({
        title: '无权限访问',
        icon: 'none',
        duration: 2000,
      });
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/home/home',
        });
      }, 2000);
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

