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

  updateTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 4,
      });
      this.getTabBar().updateTabList();
    }
  },

  goToUpload() {
    wx.navigateTo({
      url: '/pages/admin/image-manager',
    });
  },

  goToProductManage() {
    wx.navigateTo({
      url: '/pages/admin/product-list',
    });
  },

  goToOrderManage() {
    wx.navigateTo({
      url: '/pages/admin/order-list-new',
    });
  },

  goToSettings() {
    wx.navigateTo({
      url: '/pages/admin/data',
    });
  },
});
