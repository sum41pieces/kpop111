const { callFunction } = require('../../utils/request');
const { formatDate } = require('../../utils/common');
const { ensureAdmin } = require('../../utils/admin');

const STATUS_TABS = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Paid', value: 'paid' },
  { label: 'Canceled', value: 'cancelled' },
];

const STATUS_MAP = {
  pending: 'Pending',
  paid: 'Paid',
  cancelled: 'Canceled',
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

  onPullDownRefresh() {
    this.fetchOrders(true);
  },

  onReachBottom() {
    this.fetchOrders(false);
  },

  switchStatus(e) {
    const value = e.currentTarget.dataset.value;
    if (value === this.data.currentStatus) return;
    this.setData(
      {
        currentStatus: value,
        page: 1,
        hasMore: true,
      },
      () => {
        this.fetchOrders(true);
      },
    );
  },

  async fetchOrders(refresh = false) {
    if (!refresh && (!this.data.hasMore || this.data.loading)) return;
    try {
      if (refresh) {
        this.setData({ loading: true });
      }
      const res = await callFunction('fetchOrders', {
        page: this.data.page,
        pageSize: this.data.pageSize,
        status: this.data.currentStatus,
      });
      if (!res.success) {
        throw new Error(res.message || 'Load failed');
      }
      const data = (res.data || []).map((item) => ({
        ...item,
        created_display: item.created_at ? formatDate(item.created_at) : '-',
      }));
      const merged = refresh ? data : this.data.orders.concat(data);
      const total = res.total || merged.length;
      const hasMore = merged.length < total;

      this.setData({
        orders: merged,
        total,
        hasMore,
        page: refresh ? 2 : this.data.page + 1,
        loading: false,
      });
    } catch (error) {
      console.error('fetchOrders error', error);
      wx.showToast({ title: 'Load failed', icon: 'none' });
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
      url: `/pages/order/detail?id=${id}`,
    });
  },

  async markPaid(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.showModal({
      title: 'Mark as paid',
      content: 'Mark this order as paid?',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          wx.showLoading({ title: 'Updating', mask: true });
          const result = await callFunction('payOrder', {
            order_id: id,
          });
          wx.hideLoading();
          if (!result.success) {
            wx.showToast({ title: result.message || 'Update failed', icon: 'none' });
            return;
          }
          wx.showToast({ title: 'Updated', icon: 'success' });
          this.setData({ page: 1, hasMore: true }, () => {
            this.fetchOrders(true);
          });
        } catch (err) {
          wx.hideLoading();
          console.error('markPaid error', err);
          wx.showToast({ title: 'Update failed', icon: 'none' });
        }
      },
    });
  },
});


