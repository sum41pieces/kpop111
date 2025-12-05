const { callFunction } = require('../../utils/request');
const { formatDate } = require('../../utils/common');
const { isAdminAuthed } = require('../../utils/auth');

const STATUS_TABS = [
  { label: '全部', value: 'all' },
  { label: '待支付', value: 'pending' },
  { label: '已付款', value: 'paid' },
  { label: '已取消', value: 'cancelled' },
];

const STATUS_MAP = {
  pending: '待支付',
  paid: '已付款',
  cancelled: '已取消',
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

  onLoad() {
    if (!isAdminAuthed()) {
      wx.redirectTo({ url: '/pages/admin/login' });
      return;
    }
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
        throw new Error(res.message || '加载失败');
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
      wx.showToast({ title: '加载失败', icon: 'none' });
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
      title: '标记支付',
      content: '确认将该订单标记为已付款？',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          wx.showLoading({ title: '更新中', mask: true });
          const result = await callFunction('payOrder', {
            order_id: id,
          });
          wx.hideLoading();
          if (!result.success) {
            wx.showToast({ title: result.message || '更新失败', icon: 'none' });
            return;
          }
          wx.showToast({ title: '已更新', icon: 'success' });
          this.setData({ page: 1, hasMore: true }, () => {
            this.fetchOrders(true);
          });
        } catch (err) {
          wx.hideLoading();
          console.error('markPaid error', err);
          wx.showToast({ title: '更新失败', icon: 'none' });
        }
      },
    });
  },
});


