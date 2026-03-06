const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');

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

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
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
      wx.showLoading({ title: '閸旂姾娴囨稉?..' });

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
          title: res.message || '閸旂姾娴囨径杈Е',
          icon: 'none',
        });
      }
    } catch (error) {
      wx.hideLoading();
      console.error('loadReports error', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '閸旂姾娴囨径杈Е',
        icon: 'none',
      });
    }
  },

  async onExportCsv() {
    try {
      wx.showLoading({ title: '鐎电厧鍤稉?..' });
      const timeRange = this.data.timeRange;
      const res = await callFunction('exportAnalyticsCsv', { timeRange });

      wx.hideLoading();

      if (res && res.success && res.csvData) {
        // 閸︺劌鐨粙瀣碍娑擃叏绱滳SV 閺佺増宓侀棁鈧憰渚€鈧俺绻冮崗鏈电铂閺傜懓绱℃径鍕倞閿涘牆顩ф径宥呭煑閸掓澘澹€鐠愬瓨婢橀幋鏍ㄦ▔缁€鐚寸礆
        // 鏉╂瑩鍣风粻鈧崠鏍ь槱閻炲棴绱濈€圭偤妾惔鏃囶嚉鐠嬪啰鏁ら弬鍥︽缁崵绮?API
        wx.setClipboardData({
          data: res.csvData,
          success: () => {
            wx.showToast({
              title: 'Copied to clipboard',
              icon: 'success',
            });
          },
        });
      } else {
        wx.showToast({
          title: res.message || '鐎电厧鍤径杈Е',
          icon: 'none',
        });
      }
    } catch (error) {
      wx.hideLoading();
      console.error('onExportCsv error', error);
      wx.showToast({
        title: '鐎电厧鍤径杈Е',
        icon: 'none',
      });
    }
  },
});


