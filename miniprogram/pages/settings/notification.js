const { callFunction } = require('../../utils/request');

Page({
  data: {
    settingsList: [],
    doNotDisturb: false,
    loading: true,
  },

  onLoad() {
    this.loadSettings();
  },

  async loadSettings() {
    try {
      wx.showLoading({ title: '加载中...' });
      const res = await callFunction('getNotificationSettings', {});
      wx.hideLoading();

      if (res && res.success && res.data) {
        const settings = res.data.settings || {};
        const settingsList = [
          {
            type: 'system',
            title: '系统通知',
            desc: '系统更新、维护等重要通知',
            icon: '🔔',
            enabled: settings.system !== false,
          },
          {
            type: 'activity',
            title: '活动通知',
            desc: '限时折扣、新品上架等活动推送',
            icon: '🎉',
            enabled: settings.activity !== false,
          },
          {
            type: 'order',
            title: '订单通知',
            desc: '订单状态变更、发货提醒等',
            icon: '📦',
            enabled: settings.order !== false,
          },
        ];

        this.setData({
          settingsList,
          doNotDisturb: res.data.doNotDisturb || false,
          loading: false,
        });
      } else {
        // 默认设置
        this.setData({
          settingsList: [
            { type: 'system', title: '系统通知', desc: '系统更新、维护等重要通知', icon: '🔔', enabled: true },
            { type: 'activity', title: '活动通知', desc: '限时折扣、新品上架等活动推送', icon: '🎉', enabled: true },
            { type: 'order', title: '订单通知', desc: '订单状态变更、发货提醒等', icon: '📦', enabled: true },
          ],
          doNotDisturb: false,
          loading: false,
        });
      }
    } catch (error) {
      wx.hideLoading();
      console.error('loadSettings error', error);
      wx.showToast({
        title: '加载失败',
        icon: 'none',
      });
      // 使用默认设置
      this.setData({
        settingsList: [
          { type: 'system', title: '系统通知', desc: '系统更新、维护等重要通知', icon: '🔔', enabled: true },
          { type: 'activity', title: '活动通知', desc: '限时折扣、新品上架等活动推送', icon: '🎉', enabled: true },
          { type: 'order', title: '订单通知', desc: '订单状态变更、发货提醒等', icon: '📦', enabled: true },
        ],
        doNotDisturb: false,
        loading: false,
      });
    }
  },

  async onToggleSetting(e) {
    const { type } = e.currentTarget.dataset;
    const enabled = e.detail.value;

    // 立即更新 UI
    const settingsList = this.data.settingsList.map(item => 
      item.type === type ? { ...item, enabled } : item
    );
    this.setData({ settingsList });

    // 保存到云端
    try {
      const settings = {};
      settingsList.forEach(item => {
        settings[item.type] = item.enabled;
      });

      const res = await callFunction('updateNotificationSettings', {
        settings,
        doNotDisturb: this.data.doNotDisturb,
      });

      if (res && res.success) {
        wx.showToast({
          title: '已保存',
          icon: 'success',
          duration: 1500,
        });
      } else {
        // 回滚
        const rollbackList = this.data.settingsList.map(item => 
          item.type === type ? { ...item, enabled: !enabled } : item
        );
        this.setData({ settingsList: rollbackList });
        wx.showToast({
          title: '保存失败',
          icon: 'none',
        });
      }
    } catch (error) {
      console.error('updateNotificationSettings error', error);
      // 回滚
      const rollbackList = this.data.settingsList.map(item => 
        item.type === type ? { ...item, enabled: !enabled } : item
      );
      this.setData({ settingsList: rollbackList });
      wx.showToast({
        title: '保存失败',
        icon: 'none',
      });
    }
  },

  async onToggleDoNotDisturb(e) {
    const enabled = e.detail.value;
    this.setData({ doNotDisturb: enabled });

    try {
      const settings = {};
      this.data.settingsList.forEach(item => {
        settings[item.type] = item.enabled;
      });

      const res = await callFunction('updateNotificationSettings', {
        settings,
        doNotDisturb: enabled,
      });

      if (res && res.success) {
        wx.showToast({
          title: '已保存',
          icon: 'success',
          duration: 1500,
        });
      } else {
        this.setData({ doNotDisturb: !enabled });
        wx.showToast({
          title: '保存失败',
          icon: 'none',
        });
      }
    } catch (error) {
      console.error('updateNotificationSettings error', error);
      this.setData({ doNotDisturb: !enabled });
      wx.showToast({
        title: '保存失败',
        icon: 'none',
      });
    }
  },
});


