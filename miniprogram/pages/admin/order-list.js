const { callFunction } = require('../../utils/request');
const { formatDate } = require('../../utils/common');
const { ensureAdmin } = require('../../utils/admin');

const STATUS_TABS = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Paid', value: 'paid' },
  { label: 'Shipped', value: 'shipped' },
  { label: 'Completed', value: 'completed' },
  { label: 'Canceled', value: 'canceled' },
];

const STATUS_MAP = {
  pending: 'Pending',
  paid: 'Paid',
  shipped: 'Shipped',
  completed: 'Completed',
  canceled: 'Canceled',
};

Page({
  data: {
    loading: true,
    statusTabs: STATUS_TABS,
    statusMap: STATUS_MAP,
    currentStatus: 'all',
    orders: [],
    page: 1,
    pageSize: 10,
    total: 0,
    hasMore: true,
  },

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    this.fetchOrders(true);
  },

  async onShow() {
    const auth = await ensureAdmin({ force: false, showToast: false });
    if (!auth) return;
    if (this.data.orders.length) {
      this.fetchOrders(true);
    }
  },

  onPullDownRefresh() {
    this.fetchOrders(true);
  },

  onReachBottom() {
    this.fetchOrders(false);
  },

  switchStatus(e) {
    const value = e.currentTarget.dataset.value;
    if (!value || value === this.data.currentStatus) return;

    this.setData({
      currentStatus: value,
      page: 1,
      hasMore: true,
    });
    this.fetchOrders(true);
  },

  async fetchOrders(refresh = false) {
    if (!refresh && (!this.data.hasMore || this.data.loading)) return;

    try {
      if (refresh) {
        this.setData({ loading: true, page: 1 });
      } else {
        this.setData({ loading: true });
      }

      const res = await callFunction('fetchOrders', {
        page: refresh ? 1 : this.data.page,
        pageSize: this.data.pageSize,
        status: this.data.currentStatus,
      });

      if (!res.success) {
        throw new Error(res.message || 'Load failed');
      }

      const list = (res.data || []).map((item) => ({
        ...item,
        created_display: item.created_at ? formatDate(item.created_at) : '-',
        total_display: this.formatPrice(item.total_amount || 0),
      }));

      const merged = refresh ? list : this.data.orders.concat(list);
      const total = Number(res.total) || merged.length;

      this.setData({
        orders: merged,
        total,
        hasMore: merged.length < total,
        page: (refresh ? 1 : this.data.page) + 1,
        loading: false,
      });
    } catch (error) {
      console.error('fetchOrders error', error);
      wx.showToast({ title: error.message || 'Load failed', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  loadMore() {
    this.fetchOrders(false);
  },

  viewDetail(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;

    wx.navigateTo({
      url: `/pages/admin/order-detail-new?orderId=${id}`,
    });
  },

  async updateStatus(e) {
    const id = e.currentTarget.dataset.id;
    const status = e.currentTarget.dataset.status;
    if (!id || !status) return;

    wx.showModal({
      title: 'Confirm update',
      content: `Update order status to ${STATUS_MAP[status] || status}?`,
      success: async (modalRes) => {
        if (!modalRes.confirm) return;

        try {
          wx.showLoading({ title: 'Updating', mask: true });
          const res = await callFunction('admin_updateOrderStatus', {
            orderId: id,
            status,
          });
          wx.hideLoading();

          if (!res.success) {
            throw new Error(res.message || 'Update failed');
          }

          wx.showToast({ title: 'Updated', icon: 'success' });
          this.fetchOrders(true);
        } catch (error) {
          wx.hideLoading();
          console.error('updateStatus error', error);
          wx.showToast({ title: error.message || 'Update failed', icon: 'none' });
        }
      },
    });
  },

  formatPrice(price) {
    return (Number(price || 0) / 100).toFixed(2);
  },
});
