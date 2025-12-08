// pages/admin/order-detail-new.js
// 订单详情页

const { callFunction } = require('../../utils/request');
const { checkIsAdmin } = require('../../utils/admin');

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
    loading: true,
    statusOptions: STATUS_OPTIONS,
    statusIndex: 0,
    updating: false,
  },

  onLoad(options = {}) {
    if (!checkIsAdmin()) {
      wx.showToast({
        title: '无权限访问',
        icon: 'none',
      });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/home/home' });
      }, 1500);
      return;
    }

    const { orderId } = options;
    if (!orderId) {
      wx.showToast({ title: '订单ID不能为空', icon: 'none' });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
      return;
    }

    this.setData({ orderId });
    this.loadOrderDetail();
  },

  /**
   * 加载订单详情
   */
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
      const statusIndex = STATUS_OPTIONS.findIndex(opt => opt.value === order.status);

      // 预处理订单数据，格式化价格和时间（WXML不支持直接调用函数）
      // 兼容多种字段名：userId/user_id, productId/product_id, createTime/created_at
      const formattedOrder = {
        ...order,
        userId: order.userId || order.user_id || '-',
        productId: order.productId || order.product_id || '-',
        count: order.count || (order.items && order.items.length > 0 ? order.items[0].qty : 0) || 0,
        price: order.price || (order.items && order.items.length > 0 ? order.items[0].price : 0) || 0,
        totalAmount: order.total || (order.price || 0) * (order.count || 0),
        createTime: order.createTime || order.created_at || Date.now(),
        priceFormatted: this.formatPrice(order.price || (order.items && order.items.length > 0 ? order.items[0].price : 0) || 0),
        totalAmountFormatted: this.formatPrice(order.total || ((order.price || 0) * (order.count || 0))),
        createTimeFormatted: this.formatTime(order.createTime || order.created_at),
        productPriceFormatted: order.product ? this.formatPrice(order.product.price || 0) : '-',
      };

      this.setData({
        order: formattedOrder,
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

  /**
   * 状态选择
   */
  onStatusChange(e) {
    const index = Number(e.detail.value || 0);
    this.setData({ statusIndex: index });
  },

  /**
   * 更新订单状态
   */
  async updateStatus() {
    if (this.data.updating) return;

    const newStatus = STATUS_OPTIONS[this.data.statusIndex].value;
    const oldStatus = this.data.order.status;

    if (newStatus === oldStatus) {
      wx.showToast({ title: '状态未改变', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认更新',
      content: `确定要将订单状态更新为"${STATUS_OPTIONS[this.data.statusIndex].label}"吗？`,
      success: async (modalRes) => {
        if (modalRes.confirm) {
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

            wx.showToast({ title: '更新成功', icon: 'success' });
            this.loadOrderDetail(); // 重新加载
          } catch (error) {
            wx.hideLoading();
            this.setData({ updating: false });
            console.error('updateStatus error', error);
            wx.showToast({ title: error.message || '更新失败', icon: 'none' });
          }
        }
      },
    });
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

