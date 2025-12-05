const { callFunction } = require('../../utils/request');

Page({
  data: {
    currentTab: 'all',
    orderList: [],
    page: 1,
    pageSize: 10,
    loading: false,
    loadingMore: false,
    hasMore: true,
  },

  onLoad(options) {
    const { tab } = options || {};
    if (tab) {
      this.setData({ currentTab: tab });
    }
    this.fetchOrders(true);
  },

  onPullDownRefresh() {
    this.fetchOrders(true);
  },

  onReachBottom() {
    if (!this.data.hasMore || this.data.loadingMore) return;
    this.fetchOrders(false, true);
  },

  onTabChange(e) {
    const { tab } = e.currentTarget.dataset;
    this.setData({ currentTab: tab });
    this.fetchOrders(true);
  },

  async fetchOrders(refresh = false, loadMore = false) {
    if (refresh) {
      this.setData({ page: 1, orderList: [], hasMore: true });
    }

    if (this.data.loading && !loadMore) return;
    if (this.data.loadingMore && loadMore) return;

    if (loadMore) {
      this.setData({ loadingMore: true });
    } else {
      this.setData({ loading: true });
    }

    try {
      const page = refresh ? 1 : this.data.page;
      
      // 根据当前标签页确定状态筛选
      let status = undefined;
      if (this.data.currentTab === 'pending') {
        status = 'pending';
      } else if (this.data.currentTab === 'shipping') {
        status = 'paid';
      } else if (this.data.currentTab === 'delivery') {
        status = 'shipped';
      } else if (this.data.currentTab === 'completed') {
        status = 'completed';
      }
      // 'all' 不传 status，获取所有订单

      const res = await callFunction('getUserOrders', {
        page,
        pageSize: this.data.pageSize,
        status,
      });

      if (res && res.success && res.data) {
        const newList = (res.data || []).map(order => {
          // 添加状态文本
          let statusText = '待付款';
          if (order.status === 'paid') statusText = '待发货';
          else if (order.status === 'shipped') statusText = '待收货';
          else if (order.status === 'completed') statusText = '已完成';
          else if (order.status === 'pending') statusText = '待付款';

          return {
            ...order,
            statusText,
          };
        });

        const orderList = refresh ? newList : [...this.data.orderList, ...newList];
        const total = res.total || 0;
        const hasMore = orderList.length < total || newList.length >= this.data.pageSize;

        this.setData({
          orderList,
          hasMore,
          page: refresh ? 2 : this.data.page + 1,
        });
      } else {
        this.setData({ hasMore: false });
      }
    } catch (error) {
      console.error('fetchOrders error', error);
      wx.showToast({
        title: '加载失败',
        icon: 'none',
      });
      this.setData({ hasMore: false });
    } finally {
      this.setData({
        loading: false,
        loadingMore: false,
      });
      wx.stopPullDownRefresh();
    }
  },

  goOrderDetail(e) {
    const { id } = e.currentTarget.dataset;
    if (!id) return;
    wx.navigateTo({
      url: `/pages/order/detail?id=${id}`,
    });
  },
});
