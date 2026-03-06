const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');

Page({
  data: {
    loading: true,
    stats: {
      totalProducts: 0,
      totalOrders: 0,
      totalRevenue: '0.00',
      lowStockCount: 0,
    },
  },

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    this.loadData();
  },

  onPullDownRefresh() {
    this.loadData();
  },

  async loadData() {
    try {
      this.setData({ loading: true });
      const [dashboardRes, productsRes] = await Promise.all([
        callFunction('fetchAdminDashboard'),
        callFunction('admin_listProducts', {
          page: 1,
          pageSize: 100,
        }),
      ]);

      const products = productsRes.products || [];
      const lowStockCount = products.filter((item) => Number(item.stock || 0) <= 20).length;

      this.setData({
        loading: false,
        stats: {
          totalProducts: dashboardRes.data?.totalAlbums || productsRes.total || 0,
          totalOrders: dashboardRes.data?.totalOrders || 0,
          totalRevenue: (Number(dashboardRes.data?.totalRevenue || 0) / 100).toFixed(2),
          lowStockCount,
        },
      });
    } catch (error) {
      console.error('admin data loadData error', error);
      this.setData({ loading: false });
      wx.showToast({
        title: 'Load failed',
        icon: 'none',
      });
    } finally {
      wx.stopPullDownRefresh();
    }
  },
});
