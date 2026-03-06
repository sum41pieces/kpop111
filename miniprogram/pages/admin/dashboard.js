const { callFunction } = require('../../utils/request');
const { getAdminInfo, clearAdminSession } = require('../../utils/auth');
const { ensureAdmin } = require('../../utils/admin');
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
      
      // 楠炴儼顢戦崝鐘烘祰閹碘偓閺堝鏆熼幑?      const [dashboardRes, ordersRes, productsRes, mediaRes] = await Promise.all([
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
      wx.showToast({ title: '閸掗攱鏌婃径杈Е', icon: 'none' });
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
      pending: 'Pending',
      paid: 'Paid',
      shipped: 'Shipped',
      completed: 'Completed',
      canceled: 'Canceled',
    };
    return map[status] || status;
  },

  navigate(e) {
    const { url } = e.currentTarget.dataset;
    if (!url) {
      wx.showToast({ title: '妞ょ敻娼板鈧崣鎴滆厬', icon: 'none' });
      return;
    }
    wx.navigateTo({ url });
  },

  openChecklist() {
    wx.showModal({
      title: '閸欐垵绔峰〒鍛礋',
      content: 'Open docs/day15_release_checklist.md to review the release checklist.',
      showCancel: false,
    });
  },

  handleLogout() {
    wx.showModal({
      title: 'Exit admin',
      content: 'Clear local admin state and go back home?',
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
    if (orderId) {
      wx.navigateTo({
        url: `/pages/admin/order-detail-new?orderId=${orderId}`,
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
