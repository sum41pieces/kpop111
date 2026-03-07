const { refreshAdminStatus } = require('./utils/admin');

App({
  onLaunch() {
    this.globalData = {
      env: 'cloud1-6gvr2dwv8adcc4b4',
    };

    if (!wx.cloud) {
      console.error('Please use base library 2.2.3 or above to enable cloud capability.');
    } else {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true,
      });
    }

    this.bootstrapAdminStatus();
  },

  async bootstrapAdminStatus() {
    try {
      await this.getOpenId();
      await refreshAdminStatus({ force: true });
    } catch (error) {
      console.warn('bootstrapAdminStatus error', error);
    }
  },

  async getOpenId() {
    try {
      const cachedOpenid = wx.getStorageSync('openid');
      if (cachedOpenid) {
        return cachedOpenid;
      }

      const res = await wx.cloud.callFunction({
        name: 'getOpenId',
        data: {},
      });

      if (res.result && res.result.success && res.result.data && res.result.data.openid) {
        const openid = res.result.data.openid;
        wx.setStorageSync('openid', openid);
        return openid;
      }

      console.error('Failed to fetch openid:', res.result);
      return null;
    } catch (error) {
      console.error('getOpenId error', error);
      return null;
    }
  },
});
