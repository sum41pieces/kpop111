const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');

const STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'Paid', value: 'paid' },
  { label: 'Shipped', value: 'shipped' },
  { label: 'Completed', value: 'completed' },
  { label: 'Canceled', value: 'canceled' },
];

Page({
  data: {
    orders: [],
    loading: true,
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: true,
    filterStatus: '',
    statusOptions: STATUS_OPTIONS,
  },

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    this.loadOrders(true);
  },

  async onShow() {
    const auth = await ensureAdmin({ force: false, showToast: false });
    if (!auth) return;
    this.loadOrders(true);
  },

  onPullDownRefresh() {
    this.loadOrders(true);
  },

  onReachBottom() {
    this.loadOrders(false);
  },

  async loadOrders(refresh = false) {
    const isRefresh = typeof refresh === 'boolean' ? refresh : false;

    if (isRefresh) {
      this.setData({ page: 1, hasMore: true });
    }

    if (!this.data.hasMore && !isRefresh) {
      return;
    }

    try {
      if (isRefresh) {
        this.setData({ loading: true });
      }

      const res = await callFunction('admin_listOrders', {
        status: this.data.filterStatus || undefined,
        page: this.data.page,
        pageSize: this.data.pageSize,
      });

      if (!res.success) {
        throw new Error(res.message || 'Load failed');
      }

      const orders = (res.orders || []).map((order) => this.normalizeOrder(order));
      const total = res.total || 0;
      const list = isRefresh ? orders : this.data.orders.concat(orders);
      const hasMore = list.length < total;

      this.setData({
        orders: list,
        total,
        hasMore,
        page: isRefresh ? 2 : this.data.page + 1,
        loading: false,
      });
    } catch (error) {
      console.error('loadOrders error', error);
      wx.showToast({ title: error.message || 'Load failed', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  loadMore() {
    this.loadOrders(false);
  },

  onStatusFilterChange(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({ filterStatus: status });
    this.loadOrders(true);
  },

  viewOrderDetail(e) {
    const orderId = e.currentTarget.dataset.id;
    if (!orderId) return;

    wx.navigateTo({
      url: `/pages/admin/order-detail-new?orderId=${orderId}`,
    });
  },

  getStatusLabel(status) {
    const map = {
      pending: 'Pending',
      paid: 'Paid',
      shipped: 'Shipped',
      completed: 'Completed',
      canceled: 'Canceled',
    };
    return map[status] || status;
  },

  formatPrice(price) {
    return (Number(price || 0) / 100).toFixed(2);
  },

  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  },

  normalizeOrder(order = {}) {
    const items = Array.isArray(order.items) ? order.items : [];
    const count = Number(order.count)
      || items.reduce((sum, item) => sum + Number(item.qty || item.quantity || 0), 0)
      || 0;
    const amount = Number(order.total_amount)
      || Number(order.total)
      || items.reduce((sum, item) => {
        const qty = Number(item.qty || item.quantity || 0);
        const price = Number(item.price || 0);
        return sum + (qty * price);
      }, 0)
      || ((Number(order.price) || 0) * count);
    const createdAt = order.createTime || order.created_at || null;

    return {
      ...order,
      productIdDisplay: order.productId || order.product_id || '-',
      countDisplay: count,
      amountDisplay: amount,
      amountFormatted: this.formatPrice(amount),
      createdTimeDisplay: this.formatTime(createdAt),
    };
  },
});
