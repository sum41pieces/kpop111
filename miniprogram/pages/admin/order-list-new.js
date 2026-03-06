// pages/admin/order-list-new.js
// 鐠併垹宕熼崚妤勩€冩い纰夌礄Sprint 2 閺傛壆澧楅張顒婄礆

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
    filterStatus: '', // 缁涙盯鈧濮搁幀?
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

  /**
   * 閸旂姾娴囩拋銏犲礋閸掓銆?
   */
  async loadOrders(refresh = false) {
    if (refresh) {
      this.setData({ page: 1, hasMore: true });
    }

    if (!this.data.hasMore && !refresh) {
      return;
    }

    try {
      if (refresh) {
        this.setData({ loading: true });
      }

      const res = await callFunction('admin_listOrders', {
        status: this.data.filterStatus || undefined,
        page: this.data.page,
        pageSize: this.data.pageSize,
      });

      if (!res.success) {
        throw new Error(res.message || '閸旂姾娴囨径杈Е');
      }

      const orders = res.orders || [];
      const total = res.total || 0;
      const list = refresh ? orders : this.data.orders.concat(orders);
      const hasMore = list.length < total;

      this.setData({
        orders: list,
        total: total,
        hasMore: hasMore,
        page: refresh ? 2 : this.data.page + 1,
        loading: false,
      });
    } catch (error) {
      console.error('loadOrders error', error);
      wx.showToast({ title: error.message || '閸旂姾娴囨径杈Е', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  /**
   * 缁涙盯鈧濮搁幀?
   */
  onStatusFilterChange(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({ filterStatus: status });
    this.loadOrders(true);
  },

  /**
   * 閺屻儳婀呯拋銏犲礋鐠囷附鍎?
   */
  viewOrderDetail(e) {
    const orderId = e.currentTarget.dataset.id;
    if (!orderId) return;
    wx.navigateTo({
      url: `/pages/admin/order-detail-new?orderId=${orderId}`,
    });
  },

  /**
   * 閼惧嘲褰囬悩鑸碘偓浣圭垼缁?
   */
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

  /**
   * 閺嶇厧绱￠崠鏍︾幆閺?
   */
  formatPrice(price) {
    return (price / 100).toFixed(2);
  },

  /**
   * 閺嶇厧绱￠崠鏍ㄦ闂?
   */
  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  },
});



