const { callFunction } = require('../../utils/request');

Component({
  properties: {},

  data: {
    unreadCount: 0,
  },

  lifetimes: {
    attached() {
      this.refreshUnread();
    },
  },

  methods: {
    async refreshUnread() {
      try {
        const res = await callFunction('getNotifications', {
          page: 1,
          pageSize: 1,
          onlyUnread: true,
          withCount: true,
        });
        const total = (res && res.total) || 0;
        this.setData({ unreadCount: total });
      } catch (e) {
        console.warn('notify-bell refreshUnread error', e);
      }
    },

    onTap() {
      wx.navigateTo({
        url: '/pages/notifications/center',
      });
    },
  },
});




