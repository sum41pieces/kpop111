// app.js

// 管理员 openid 配置（需要替换为实际的管理员 openid）
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

/**
 * 判断是否为管理员
 * @param {string} openid - 用户 openid
 * @returns {boolean} 是否为管理员
 */
function isAdmin(openid) {
  return openid === ADMIN_OPENID;
}

App({
  onLaunch: function () {
    this.globalData = {
      // env 参数说明：
      //   env 参数决定接下来小程序发起的云开发调用（wx.cloud.xxx）会默认请求到哪个云环境的资源
      //   此处请填入环境 ID, 环境 ID 可打开云控制台查看
      //   如不填则使用默认环境（第一个创建的环境）
      env: "cloud1-6gvr2dwv8adcc4b4"
    };
    if (!wx.cloud) {
      console.error("请使用 2.2.3 或以上的基础库以使用云能力");
    } else {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true,
      });
    }

    // 启动时自动获取 openid
    this.getOpenId();
  },

  /**
   * 获取用户 openid 并存储到本地
   */
  async getOpenId() {
    try {
      // 先检查本地是否已有 openid
      const cachedOpenid = wx.getStorageSync('openid');
      if (cachedOpenid) {
        console.log('使用缓存的 openid:', cachedOpenid);
        return cachedOpenid;
      }

      // 调用云函数获取 openid
      const res = await wx.cloud.callFunction({
        name: 'getOpenId',
        data: {},
      });

      if (res.result && res.result.success && res.result.data && res.result.data.openid) {
        const openid = res.result.data.openid;
        // 存储到本地
        wx.setStorageSync('openid', openid);
        console.log('获取 openid 成功:', openid);
        return openid;
      } else {
        console.error('获取 openid 失败:', res.result);
        return null;
      }
    } catch (error) {
      console.error('getOpenId error', error);
      return null;
    }
  },

  /**
   * 判断当前用户是否为管理员
   * @returns {boolean} 是否为管理员
   */
  checkIsAdmin() {
    const openid = wx.getStorageSync('openid');
    if (!openid) {
      return false;
    }
    return isAdmin(openid);
  },
});
