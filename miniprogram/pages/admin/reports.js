const { callFunction } = require('../../utils/request');
const { isAdminAuthed } = require('../../utils/auth');

Page({
  data: {
    loading: true,
    timeRange: 'today', // today, week, month, custom
    reports: {
      userMetrics: {
        activeUsers: 0,
        newUsers: 0,
        retentionRate: 0,
      },
      salesMetrics: {
        orderCount: 0,
        totalRevenue: '0.00',
        conversionRate: 0,
      },
      hotAlbums: [],
      notificationMetrics: {
        totalSent: 0,
        readRate: 0,
      },
    },
    defaultCover: '/images/default-goods-image.png',
  },

  onLoad() {
    if (!isAdminAuthed()) {
      wx.redirectTo({ url: '/pages/admin/login' });
      return;
    }
    this.loadReports();
  },

  onPullDownRefresh() {
    this.loadReports();
  },

  onSelectTimeRange(e) {
    const { range } = e.currentTarget.dataset;
    this.setData({ timeRange: range });
    this.loadReports();
  },

  async loadReports() {
    try {
      this.setData({ loading: true });
      wx.showLoading({ title: '加载中...' });

      const timeRange = this.data.timeRange;
      const res = await callFunction('getAnalytics', { timeRange });

      wx.hideLoading();

      if (res && res.success && res.data) {
        this.setData({
          reports: res.data,
          loading: false,
        });
      } else {
        this.setData({ loading: false });
        wx.showToast({
          title: res.message || '加载失败',
          icon: 'none',
        });
      }
    } catch (error) {
      wx.hideLoading();
      console.error('loadReports error', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none',
      });
    }
  },

  async onExportCsv() {
    try {
      wx.showLoading({ title: '导出中...' });
      const timeRange = this.data.timeRange;
      const res = await callFunction('exportAnalyticsCsv', { timeRange });

      wx.hideLoading();

      if (res && res.success && res.csvData) {
        // 在小程序中，CSV 数据需要通过其他方式处理（如复制到剪贴板或显示）
        // 这里简化处理，实际应该调用文件系统 API
        wx.setClipboardData({
          data: res.csvData,
          success: () => {
            wx.showToast({
              title: '已复制到剪贴板',
              icon: 'success',
            });
          },
        });
      } else {
        wx.showToast({
          title: res.message || '导出失败',
          icon: 'none',
        });
      }
    } catch (error) {
      wx.hideLoading();
      console.error('onExportCsv error', error);
      wx.showToast({
        title: '导出失败',
        icon: 'none',
      });
    }
  },
});


