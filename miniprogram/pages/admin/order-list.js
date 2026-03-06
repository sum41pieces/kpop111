const { callFunction } = require('../../utils/request');
const { formatDate } = require('../../utils/common');
const { ensureAdmin } = require('../../utils/admin');

const STATUS_TABS = [
  { label: '全部', value: 'all' },
  { label: '待付款', value: 'pending' },
  { label: '已付款', value: 'paid' },
  { label: '已发货', value: 'shipped' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'canceled' },
];

const STATUS_MAP = {
  pending: '待付款',
  paid: '已付款',
  shipped: '已发货',
  completed: '已完成',
  canceled: '已取消',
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
        throw new Error(res.message || '加载失败');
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
      wx.showToast({ title: error.message || '加载失败', icon: 'none' });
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
      title: '确认更新',
      content: `确定将订单状态更新为“${STATUS_MAP[status] || status}”吗？`,
      success: async (modalRes) => {
        if (!modalRes.confirm) return;

        try {
          wx.showLoading({ title: '更新中', mask: true });
          const res = await callFunction('admin_updateOrderStatus', {
            orderId: id,
            status,
          });
          wx.hideLoading();

          if (!res.success) {
            throw new Error(res.message || '更新失败');
          }

          wx.showToast({ title: '更新成功', icon: 'success' });
          this.fetchOrders(true);
        } catch (error) {
          wx.hideLoading();
          console.error('updateStatus error', error);
          wx.showToast({ title: error.message || '更新失败', icon: 'none' });
        }
      },
    });
  },

  formatPrice(price) {
    return (Number(price || 0) / 100).toFixed(2);
  },
});
