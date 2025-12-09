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
    recentOrders: [],
    recentProducts: [],
    mediaStats: {
      total: 0,
      unused: 0,
      orphan: 0,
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
      
      // 并行加载所有数据
      const [dashboardRes, ordersRes, productsRes, mediaRes] = await Promise.all([
        callFunction('fetchAdminDashboard', {}, { loading: false }),
        callFunction('admin_listOrders', { page: 1, pageSize: 5 }, { loading: false }),
        callFunction('admin_listProducts', { page: 1, pageSize: 5 }, { loading: false }),
        callFunction('admin_getMediaStats', {}, { loading: false }),
      ]);

      const stats = {
        totalAlbums: dashboardRes.data?.totalAlbums || 0,
        totalOrders: dashboardRes.data?.totalOrders || 0,
        totalRevenue: formatPrice(dashboardRes.data?.totalRevenue || 0),
        newOrders: dashboardRes.data?.newOrders || 0,
        lowStockCount: dashboardRes.data?.lowStockCount || 0,
        maxProducts: dashboardRes.data?.maxProducts || 9999,
        productsNearLimit: !!dashboardRes.data?.productsNearLimit,
        productsFull: !!dashboardRes.data?.productsFull,
      };

      const recentOrders = (ordersRes.orders || []).slice(0, 5).map(order => ({
        ...order,
        createTimeFormatted: this.formatTime(order.createTime),
        statusLabel: this.getOrderStatusLabel(order.status),
      }));

      const recentProducts = (productsRes.products || []).slice(0, 5).map(product => ({
        ...product,
        createdAtFormatted: this.formatTime(product.created_at),
      }));

      const mediaStats = mediaRes.stats || { total: 0, unused: 0, orphan: 0 };

      this.setData({
        stats,
        recentOrders,
        recentProducts,
        mediaStats,
        loading: false,
      });
    } catch (error) {
      console.error('fetchDashboard error', error);
      wx.showToast({ title: '刷新失败', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  },

  getOrderStatusLabel(status) {
    const map = {
      pending: '待支付',
      paid: '已支付',
      shipped: '已发货',
      completed: '已完成',
      canceled: '已取消',
    };
    return map[status] || status;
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

  viewOrderDetail(e) {
    const orderId = e.currentTarget.dataset.id;
    if (orderId) {
      wx.navigateTo({
        url: `/pages/admin/order-detail-new?id=${orderId}`,
      });
    }
  },

  viewProductDetail(e) {
    const productId = e.currentTarget.dataset.id;
    if (productId) {
      wx.navigateTo({
        url: `/pages/admin/product-edit?productId=${productId}&mode=edit`,
      });
    }
  },
});
