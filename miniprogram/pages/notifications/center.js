const { callFunction } = require('../../utils/request');

Page({
  data: {
    notifications: [],
    loading: true,
    page: 1,
    pageSize: 20,
    hasMore: true,
  },

  onLoad() {
    this.loadNotifications();
  },

  onShow() {
    // 每次显示时刷新未读数量（通知铃铛组件会自己刷新）
    this.loadNotifications(true);
  },

  async loadNotifications(refresh = false) {
    if (refresh) {
      this.setData({ page: 1, notifications: [], hasMore: true });
    }

    if (this.data.loading) return;

    this.setData({ loading: true });

    try {
      const res = await callFunction('getNotifications', {
        page: this.data.page,
        pageSize: this.data.pageSize,
        onlyUnread: false,
        withCount: false,
      });

      if (res && res.success && res.data) {
        const newList = res.data.map(item => {
          // 将中文 type 转换为英文类名
          let typeClass = 'system';
          if (item.type === '活动' || item.type === 'activity') {
            typeClass = 'activity';
          } else if (item.type === '订单' || item.type === 'order') {
            typeClass = 'order';
          }
          return {
            ...item,
            formattedTime: this.formatTime(item.created_at),
            typeClass: typeClass,
          };
        });

        const notifications = refresh ? newList : [...this.data.notifications, ...newList];
        const hasMore = newList.length >= this.data.pageSize;

        this.setData({
          notifications,
          hasMore,
          loading: false,
        });
      } else {
        this.setData({ loading: false });
      }
    } catch (error) {
      console.error('loadNotifications error', error);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none',
      });
    }
  },

  formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    if (diff < 60000) {
      return '刚刚';
    } else if (diff < 3600000) {
      return `${Math.floor(diff / 60000)}分钟前`;
    } else if (diff < 86400000) {
      return `${Math.floor(diff / 3600000)}小时前`;
    } else if (diff < 604800000) {
      return `${Math.floor(diff / 86400000)}天前`;
    } else {
      const month = date.getMonth() + 1;
      const day = date.getDate();
      return `${month}月${day}日`;
    }
  },

  async onTapNotification(e) {
    const { id, item } = e.currentTarget.dataset;
    if (!id) return;

    // 如果未读，标记为已读
    if (!item.is_read) {
      try {
        await callFunction('markNotificationRead', { notificationId: id });
        // 更新本地状态
        const notifications = this.data.notifications.map(n => 
          n._id === id ? { ...n, is_read: true } : n
        );
        this.setData({ notifications });
        
        // 刷新未读数量（通知铃铛组件）
        const pages = getCurrentPages();
        pages.forEach(page => {
          const bell = page.selectComponent && page.selectComponent('#notifyBell');
          if (bell && bell.refreshUnread) {
            bell.refreshUnread();
          }
        });
      } catch (error) {
        console.error('markNotificationRead error', error);
      }
    }

    // 如果有链接，跳转
    if (item.link_page) {
      let url = item.link_page;
      if (item.link_params) {
        const params = Object.keys(item.link_params)
          .map(key => `${key}=${item.link_params[key]}`)
          .join('&');
        url += `?${params}`;
      }
      wx.navigateTo({ url });
    }
  },

  async onLoadMore() {
    if (!this.data.hasMore || this.data.loading) return;
    this.setData({ page: this.data.page + 1 });
    this.loadNotifications();
  },

  async onClearAll() {
    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有通知历史吗？此操作不可恢复。',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '清空中...' });
            const result = await callFunction('clearNotifications', {});
            wx.hideLoading();
            if (result && result.success) {
              this.setData({ notifications: [], page: 1, hasMore: true });
              wx.showToast({
                title: '已清空',
                icon: 'success',
              });
              // 刷新未读数量
              const pages = getCurrentPages();
              pages.forEach(page => {
                const bell = page.selectComponent && page.selectComponent('#notifyBell');
                if (bell && bell.refreshUnread) {
                  bell.refreshUnread();
                }
              });
            }
          } catch (error) {
            wx.hideLoading();
            console.error('clearNotifications error', error);
            wx.showToast({
              title: '清空失败',
              icon: 'none',
            });
          }
        }
      },
    });
  },

  onGoSettings() {
    wx.navigateTo({
      url: '/pages/settings/notification',
    });
  },
});

