// pages/admin/dashboard/index.js
// 后台Dashboard首页

const { callFunction } = require('../../../utils/request');
const { checkIsAdmin } = require('../../../utils/admin');

Page({
  data: {
    loading: true,
    recentOrders: [], // 最近5笔订单
    todayProducts: [], // 今日新增商品
    stats: {
      orderCount: 0,
      productCount: 0,
    },
  },

  onLoad() {
    this.checkAdminPermission();
    this.loadDashboardData();
  },

  onShow() {
    this.loadDashboardData();
  },

  onPullDownRefresh() {
    this.loadDashboardData(true);
  },

  /**
   * 检查管理员权限
   */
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
   * 加载Dashboard数据
   */
  async loadDashboardData(isRefresh = false) {
    try {
      if (isRefresh) {
        this.setData({ loading: true });
      }

      // 并行加载最近订单和今日商品
      const [ordersRes, productsRes] = await Promise.all([
        this.loadRecentOrders(),
        this.loadTodayProducts(),
      ]);

      this.setData({
        recentOrders: ordersRes || [],
        todayProducts: productsRes || [],
        stats: {
          orderCount: ordersRes ? ordersRes.length : 0,
          productCount: productsRes ? productsRes.length : 0,
        },
        loading: false,
      });
    } catch (error) {
      console.error('loadDashboardData error', error);
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  /**
   * 加载最近5笔订单
   */
  async loadRecentOrders() {
    try {
      const res = await callFunction('admin_listOrders', {
        page: 1,
        pageSize: 5,
      });

      if (res.success && res.orders) {
        return res.orders.slice(0, 5);
      }
      return [];
    } catch (error) {
      console.error('loadRecentOrders error', error);
      return [];
    }
  },

  /**
   * 加载今日新增商品
   */
  async loadTodayProducts() {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayTimestamp = today.getTime();

      const res = await callFunction('admin_listProducts', {
        page: 1,
        pageSize: 100, // 获取足够多的数据，然后在前端筛选
        filters: {},
      });

      if (res.success && res.products) {
        // 筛选今日创建的商品
        const todayProducts = res.products.filter(product => {
          if (!product.created_at) return false;
          const createdTime = new Date(product.created_at).getTime();
          return createdTime >= todayTimestamp;
        });
        return todayProducts.slice(0, 5); // 最多显示5个
      }
      return [];
    } catch (error) {
      console.error('loadTodayProducts error', error);
      return [];
    }
  },

  /**
   * 格式化价格（分转元）
   */
  formatPrice(price) {
    if (!price) return '0.00';
    return (price / 100).toFixed(2);
  },

  /**
   * 格式化时间
   */
  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${month}-${day} ${hours}:${minutes}`;
  },

  /**
   * 获取订单状态标签
   */
  getOrderStatusLabel(status) {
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
   * 查看商品详情
   */
  viewProductDetail(e) {
    const productId = e.currentTarget.dataset.id;
    if (!productId) return;
    wx.navigateTo({
      url: `/pages/admin/product-edit?productId=${productId}`,
    });
  },

  /**
   * 显示功能开发中提示
   */
  showComingSoon() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
    });
  },
});

