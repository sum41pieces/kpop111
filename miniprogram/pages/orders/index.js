// pages/orders/index.js
Page({
  data: {
    orderList: [],
    loading: false,
    profileTapCount: 0,
    adminTapTimer: null,
    showAdminInput: false,
    adminCode: '',
    orderCount: 0,
    favoriteCount: 0,
    couponCount: 0,
    points: 0,
    deliveringCount: 0,
  },

  onShow() {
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

  handleProfileTap() {
    let count = this.data.profileTapCount + 1;
    if (this.data.adminTapTimer) {
      clearTimeout(this.data.adminTapTimer);
    }
    const timer = setTimeout(() => {
      this.setData({
        profileTapCount: 0,
        adminTapTimer: null,
      });
    }, 1500);
    if (count >= 5) {
      this.setData({
        showAdminInput: true,
        profileTapCount: 0,
      });
      clearTimeout(timer);
      return;
    }
    this.setData({
      profileTapCount: count,
      adminTapTimer: timer,
    });
  },

  onAdminCodeInput(e) {
    this.setData({
      adminCode: e.detail.value || '',
    });
  },

  closeAdminInput() {
    this.setData({
      showAdminInput: false,
      adminCode: '',
    });
  },

  async submitAdminCode() {
    const code = (this.data.adminCode || '').trim();
    if (!code) {
      wx.showToast({ title: '请输入暗号', icon: 'none' });
      return;
    }
    try {
      wx.showLoading({ title: '验证中', mask: true });
      const res = await wx.cloud.callFunction({
        name: 'verifyAdminCode',
        data: { code },
      });
      const result = res.result || {};
      if (result.valid) {
        wx.setStorageSync('adminMode', true);
        this.closeAdminInput();
        wx.hideLoading();
        wx.navigateTo({
          url: '/pages/admin/login',
        });
      } else {
        wx.hideLoading();
        wx.showToast({
          title: result.message || '暗号无效',
          icon: 'none',
        });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('submitAdminCode error', e);
      wx.showToast({ title: '验证失败', icon: 'none' });
    }
  },
});
