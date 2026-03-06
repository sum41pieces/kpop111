const { callFunction } = require('../../utils/request');
const { getAdminInfo, clearAdminSession } = require('../../utils/auth');
const { ensureAdmin } = require('../../utils/admin');
const { formatDate } = require('../../utils/common');

Page({
  data: {
    loading: true,
    stats: {
      totalAlbums: 0,
      totalOrders: 0,
      totalRevenue: '0.00',
      newOrders: 0,
      lowStockCount: 0,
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

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    this.setData({
      adminInfo: getAdminInfo() || auth.admin || {},
    });
  },

  async onShow() {
    const auth = await ensureAdmin({ force: false, showToast: false });
    if (!auth) return;

    this.setData({
      adminInfo: getAdminInfo() || auth.admin || {},
    });
    this.fetchDashboard();
  },

  onPullDownRefresh() {
    this.fetchDashboard();
  },

  async fetchDashboard() {
    try {
      this.setData({ loading: true });

      const [dashboardRes, ordersRes, productsRes, mediaRes] = await Promise.all([
        callFunction('fetchAdminDashboard', {}, { loading: false }),
        callFunction('admin_listOrders', { page: 1, pageSize: 5 }, { loading: false }),
        callFunction('admin_listProducts', { page: 1, pageSize: 5 }, { loading: false }),
        callFunction('admin_getMediaStats', {}, { loading: false }),
      ]);

      const stats = {
        totalAlbums: dashboardRes.data?.totalAlbums || 0,
        totalOrders: dashboardRes.data?.totalOrders || 0,
        totalRevenue: this.formatPrice(dashboardRes.data?.totalRevenue || 0),
        newOrders: dashboardRes.data?.newOrders || 0,
        lowStockCount: dashboardRes.data?.lowStockCount || 0,
        maxProducts: dashboardRes.data?.maxProducts || 9999,
        productsNearLimit: !!dashboardRes.data?.productsNearLimit,
        productsFull: !!dashboardRes.data?.productsFull,
      };

      const recentOrders = (ordersRes.orders || []).slice(0, 5).map((order) => ({
        ...order,
        createTimeFormatted: this.formatOrderTime(order.createTime || order.created_at),
        statusLabel: this.getOrderStatusLabel(order.status),
        totalAmountFormatted: this.formatPrice(
          order.total_amount
          || order.total
          || ((Number(order.price) || 0) * (Number(order.count) || 0)),
        ),
      }));

      const recentProducts = (productsRes.products || []).slice(0, 5).map((product) => ({
        ...product,
        createdAtFormatted: formatDate(product.created_at || product.updated_at),
      }));

      this.setData({
        stats,
        recentOrders,
        recentProducts,
        mediaStats: mediaRes.stats || { total: 0, unused: 0, orphan: 0 },
        loading: false,
      });
    } catch (error) {
      console.error('fetchDashboard error', error);
      wx.showToast({ title: 'Load dashboard failed', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  formatOrderTime(value) {
    if (!value) return '-';
    return formatDate(value);
  },

  formatPrice(value) {
    return (Number(value || 0) / 100).toFixed(2);
  },

  getOrderStatusLabel(status) {
    const map = {
      pending: 'Pending',
      paid: 'Paid',
      shipped: 'Shipped',
      completed: 'Completed',
      canceled: 'Canceled',
    };
    return map[status] || status || '-';
  },

  navigate(e) {
    const { url } = e.currentTarget.dataset;
    if (!url) {
      wx.showToast({ title: 'Invalid target page', icon: 'none' });
      return;
    }
    wx.navigateTo({ url });
  },

  openChecklist() {
    wx.showModal({
      title: 'Release checklist',
      content: 'Open docs/day15_release_checklist.md to review the checklist.',
      showCancel: false,
    });
  },

  handleLogout() {
    wx.showModal({
      title: 'Exit admin',
      content: 'Clear local admin state and return to the home page?',
      success: (res) => {
        if (res.confirm) {
          clearAdminSession();
          wx.switchTab({
            url: '/pages/home/home',
          });
        }
      },
    });
  },

  viewOrderDetail(e) {
    const orderId = e.currentTarget.dataset.id;
    if (!orderId) return;

    wx.navigateTo({
      url: `/pages/admin/order-detail-new?orderId=${orderId}`,
    });
  },

  viewProductDetail(e) {
    const productId = e.currentTarget.dataset.id;
    if (!productId) return;

    wx.navigateTo({
      url: `/pages/admin/product-edit?productId=${productId}&mode=edit`,
    });
  },
});
