// pages/orders/index.js
const { checkIsAdmin } = require('../../utils/admin');

Page({
  data: {
    orderList: [],
    loading: false,
    orderCount: 0,
    favoriteCount: 0,
    couponCount: 0,
    points: 0,
    deliveringCount: 0,
    isAdmin: false, // 是否是管理员
  },

  onShow() {
    // 更新自定义 tabBar 选中状态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 3,
      });
      this.getTabBar().updateTabList();
    }
    // 检查是否是管理员
    this.setData({
      isAdmin: checkIsAdmin(),
    });
    this.fetchOrders();
    this.fetchStats();
  },

  async fetchOrders() {
    try {
      this.setData({ loading: true });
      const res = await wx.cloud.callFunction({
        name: 'getUserOrders',
        data: {
          page: 1,
          pageSize: 20,
        },
      });
      const list = (res.result && res.result.data) || [];
      this.setData({
        orderList: list,
      });
    } catch (e) {
      console.error('fetchOrders error', e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
      wx.stopPullDownRefresh();
    }
  },

  async fetchStats() {
    try {
      // 获取订单统计
      const orderRes = await wx.cloud.callFunction({
        name: 'getUserOrders',
        data: { page: 1, pageSize: 100 },
      });
      const orders = (orderRes.result && orderRes.result.data) || [];
      const deliveringCount = orders.filter(o => o.status === 'delivering' || o.status === 'shipping').length;
      
      // 获取收藏统计
      let favoriteCount = 0;
      try {
        const favRes = await wx.cloud.callFunction({ name: 'getFavorites' });
        const favorites = (favRes.result && favRes.result.data) || [];
        favoriteCount = favorites.length;
      } catch (e) {
        console.warn('getFavorites error', e);
      }
      
      this.setData({
        orderCount: orders.length,
        favoriteCount,
        couponCount: 0, // 可以后续接入优惠券接口
        points: 0, // 可以后续接入积分接口
        deliveringCount,
      });
    } catch (e) {
      console.warn('fetchStats error', e);
    }
  },

  onPullDownRefresh() {
    this.fetchOrders();
  },

  goOrderDetail(e) {
    const { id } = e.currentTarget.dataset;
    if (!id) return;
    wx.navigateTo({
      url: `/pages/order/detail?id=${id}`,
    });
  },

  goFavorites() {
    wx.navigateTo({
      url: '/pages/favorites/index',
    });
  },

  goCoupons() {
    wx.navigateTo({
      url: '/pages/coupons/index',
    });
  },

  // 跳转到订单列表页，默认查看全部订单
  goOrderList() {
    wx.navigateTo({
      url: '/pages/order/list?tab=all',
    });
  },

  // 进入后台管理
  goToAdmin() {
    wx.navigateTo({
      url: '/pages/admin/dashboard/index',
    });
  },
});
