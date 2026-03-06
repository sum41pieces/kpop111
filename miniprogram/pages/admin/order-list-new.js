// pages/admin/order-list-new.js
// 订单列表页（Sprint 2 新版本）

const { callFunction } = require('../../utils/request');
const { checkIsAdmin } = require('../../utils/admin');

const STATUS_OPTIONS = [
  { label: '全部', value: '' },
  { label: '待付款', value: 'pending' },
  { label: '已付款', value: 'paid' },
  { label: '已发货', value: 'shipped' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'canceled' },
];

Page({
  data: {
    orders: [],
    loading: true,
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: true,
    filterStatus: '', // 筛选状态
    statusOptions: STATUS_OPTIONS,
  },

  onLoad() {
    this.checkAdminPermission();
    this.loadOrders(true);
  },

  onShow() {
    this.loadOrders(true);
  },

  onPullDownRefresh() {
    this.loadOrders(true);
  },

  onReachBottom() {
    this.loadOrders(false);
  },

  checkAdminPermission() {
    if (!checkIsAdmin()) {
      wx.showToast({
        title: '无权限访问',
        icon: 'none',
      });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/home/home' });
      }, 1500);
    }
  },

  /**
   * 加载订单列表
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
        throw new Error(res.message || '加载失败');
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
      wx.showToast({ title: error.message || '加载失败', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  /**
   * 筛选状态
   */
  onStatusFilterChange(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({ filterStatus: status });
    this.loadOrders(true);
  },

  /**
   * 查看订单详情
   */
  viewOrderDetail(e) {
    const orderId = e.currentTarget.dataset.id;
    if (!orderId) return;
    wx.navigateTo({
      url: `/pages/admin/order-detail-new?orderId=${orderId}`,
    });
  },

  /**
   * 获取状态标签
   */
  getStatusLabel(status) {
    const map = {
      pending: '待付款',
      paid: '已付款',
      shipped: '已发货',
      completed: '已完成',
      canceled: '已取消',
    };
    return map[status] || status;
  },

  /**
   * 格式化价格
   */
  formatPrice(price) {
    return (price / 100).toFixed(2);
  },

  /**
   * 格式化时间
   */
  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  },
});



