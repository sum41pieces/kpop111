const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');

const STATUS_OPTIONS = [
  { label: '待付款', value: 'pending' },
  { label: '已付款', value: 'paid' },
  { label: '已发货', value: 'shipped' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'canceled' },
];

Page({
  data: {
    orderId: '',
    order: null,
    addressEntries: [],
    loading: true,
    statusOptions: STATUS_OPTIONS,
    statusIndex: 0,
    updating: false,
  },

  async onLoad(options = {}) {
    const auth = await ensureAdmin();
    if (!auth) return;

    const orderId = options.orderId || options.id || '';
    if (!orderId) {
      wx.showToast({ title: '缺少订单 ID', icon: 'none' });
      setTimeout(() => {
        wx.navigateBack({ delta: 1 });
      }, 1500);
      return;
    }

    this.setData({ orderId });
    this.loadOrderDetail();
  },

  async loadOrderDetail() {
    try {
      this.setData({ loading: true });
      wx.showLoading({ title: '加载中', mask: true });

      const res = await callFunction('admin_getOrderDetail', {
        orderId: this.data.orderId,
      });

      wx.hideLoading();

      if (!res.success || !res.order) {
        throw new Error(res.message || '加载失败');
      }

      const order = res.order;
      const statusIndex = STATUS_OPTIONS.findIndex((opt) => opt.value === order.status);
      const items = Array.isArray(order.items) ? order.items : [];
      const itemCount = Number(order.count)
        || items.reduce((sum, item) => sum + (Number(item.qty || item.quantity || 0)), 0)
        || 0;
      const unitPrice = Number(order.price)
        || (items.length > 0 ? Number(items[0].price || 0) : 0)
        || 0;
      const totalAmount = Number(order.total_amount)
        || Number(order.total)
        || items.reduce((sum, item) => {
          const qty = Number(item.qty || item.quantity || 0);
          const price = Number(item.price || 0);
          return sum + (qty * price);
        }, 0)
        || (unitPrice * itemCount);
      const createdAt = order.createTime || order.created_at || Date.now();
      const address = order.address && typeof order.address === 'object' ? order.address : null;
      const addressEntries = address
        ? Object.keys(address).map((key) => ({ key, value: address[key] }))
        : [];

      this.setData({
        order: {
          ...order,
          userId: order.userId || order.user_id || '-',
          productId: order.productId || order.product_id || '-',
          count: itemCount,
          price: unitPrice,
          totalAmount,
          createTime: createdAt,
          statusLabel: this.getStatusLabel(order.status),
          priceFormatted: this.formatPrice(unitPrice),
          totalAmountFormatted: this.formatPrice(totalAmount),
          createTimeFormatted: this.formatTime(createdAt),
          productPriceFormatted: order.product ? this.formatPrice(order.product.price || 0) : '-',
        },
        addressEntries,
        statusIndex: statusIndex >= 0 ? statusIndex : 0,
        loading: false,
      });
    } catch (error) {
      wx.hideLoading();
      console.error('loadOrderDetail error', error);
      wx.showToast({ title: error.message || '加载失败', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  onStatusChange(e) {
    const index = Number(e.detail.value || 0);
    this.setData({ statusIndex: index });
  },

  async updateStatus() {
    if (this.data.updating) return;

    const newStatus = STATUS_OPTIONS[this.data.statusIndex].value;
    const oldStatus = this.data.order.status;

    if (newStatus === oldStatus) {
      wx.showToast({ title: '状态未变化', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认更新',
      content: `确定将订单状态改为“${STATUS_OPTIONS[this.data.statusIndex].label}”吗？`,
      success: async (modalRes) => {
        if (!modalRes.confirm) return;

        try {
          this.setData({ updating: true });
          wx.showLoading({ title: '更新中', mask: true });

          const res = await callFunction('admin_updateOrderStatus', {
            orderId: this.data.orderId,
            status: newStatus,
          });

          wx.hideLoading();
          this.setData({ updating: false });

          if (!res.success) {
            throw new Error(res.message || '更新失败');
          }

          wx.showToast({ title: '已更新', icon: 'success' });
          this.loadOrderDetail();
        } catch (error) {
          wx.hideLoading();
          this.setData({ updating: false });
          console.error('updateStatus error', error);
          wx.showToast({ title: error.message || '更新失败', icon: 'none' });
        }
      },
    });
  },

  formatPrice(price) {
    return (Number(price || 0) / 100).toFixed(2);
  },

  getStatusLabel(status) {
    const map = {
      pending: '待付款',
      paid: '已付款',
      shipped: '已发货',
      completed: '已完成',
      canceled: '已取消',
    };
    return map[status] || status || '-';
  },

  formatTime(timestamp) {
    if (!timestamp) return '-';

    const date = new Date(timestamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  },
});
