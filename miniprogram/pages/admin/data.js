const { callFunction } = require('../../utils/request');
const { formatDate } = require('../../utils/common');
const { isAdminAuthed } = require('../../utils/auth');

const formatAlbums = (list = []) =>
  list.map((item) => ({
    ...item,
    created_display: item.created_at ? formatDate(item.created_at) : '',
  }));

Page({
  data: {
    loading: true,
    stats: {
      todayOrders: 0,
      yesterdayOrders: 0,
      todayAmount: '0.00',
      totalRevenue: '0.00',
      lowStock: 0,
    },
    hotAlbums: [],
    newAlbums: [],
    defaultCover: '/images/default-goods-image.png',
  },

  onLoad() {
    if (!isAdminAuthed()) {
      wx.redirectTo({ url: '/pages/admin/login' });
      return;
    }
    this.loadData();
  },

  onPullDownRefresh() {
    this.loadData();
  },

  async loadData() {
    try {
      this.setData({ loading: true });
      const [dashboardRes, ordersRes, hotRes, newRes, listRes] = await Promise.all([
        callFunction('fetchAdminDashboard'),
        callFunction('fetchOrders', { page: 1, pageSize: 50, status: 'all' }),
        callFunction('getHotAlbums', { limit: 5 }),
        callFunction('getNewAlbums', { limit: 5 }),
        callFunction('getAlbumList', { page: 1, pageSize: 50 }),
      ]);

      const stats = this.buildStats(dashboardRes, ordersRes, listRes);
      const hotAlbums = formatAlbums(hotRes.data || []);
      const newAlbums = formatAlbums(newRes.data || []);

      this.setData({
        stats,
        hotAlbums,
        newAlbums,
        loading: false,
      });
    } catch (error) {
      console.error('loadData error', error);
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  buildStats(dashboardRes, ordersRes, listRes) {
    const stats = {
      todayOrders: 0,
      yesterdayOrders: 0,
      todayAmount: '0.00',
      totalRevenue: '0.00',
      lowStock: 0,
    };

    if (dashboardRes && dashboardRes.success && dashboardRes.data) {
      stats.totalRevenue = Number(dashboardRes.data.totalRevenue || 0).toFixed(2);
    }

    const today = new Date();
    const todayStr = today.toDateString();
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayStr = yesterday.toDateString();

    if (ordersRes && ordersRes.success && Array.isArray(ordersRes.data)) {
      let todayAmount = 0;
      ordersRes.data.forEach((order) => {
        const created = order.created_at ? new Date(order.created_at) : null;
        if (!created) return;
        if (created.toDateString() === todayStr) {
          stats.todayOrders += 1;
          if (order.status === 'paid') {
            todayAmount += Number(order.total_amount || 0);
          }
        } else if (created.toDateString() === yesterdayStr) {
          stats.yesterdayOrders += 1;
        }
      });
      stats.todayAmount = todayAmount.toFixed(2);
    }

    if (listRes && listRes.success && Array.isArray(listRes.data)) {
      stats.lowStock = listRes.data.filter(
        (item) => typeof item.stock === 'number' && item.stock <= 20,
      ).length;
    }

    return stats;
  },

  openProduct(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({
      url: `/pages/admin/product-edit?albumId=${id}`,
    });
  },
});

// pages/admin/data.js
Page({

  /**
   * 页面的初始数据
   */
  data: {

  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {

  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {

  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {

  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {

  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {

  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {

  }
})