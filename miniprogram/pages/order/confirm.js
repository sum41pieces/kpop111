const app = getApp();

Page({
  data: {
    loading: true,
    items: [],
    remark: '',
    totalPrice: '0.00',
    address: {
      name: '默认联系人',
      phone: '188****0000',
      detail: '请在“我的-地址簿”中完善收货地址',
    },
    orderId: '',
    creating: false,
    paying: false,
    userId: '',
    defaultCover: '/images/default-album.png',
  },

  onLoad(options) {
    const payload = this.parseItemsFromOptions(options);
    const userId = this.resolveUserId();
    this.setData({ userId });
    this.prepareItems(payload);
  },

  onPullDownRefresh() {
    const cache = wx.getStorageSync('checkoutItems') || [];
    if (!cache.length) {
      wx.stopPullDownRefresh();
      return;
    }
    this.setData({ loading: true });
    this.prepareItems(cache);
  },

  parseItemsFromOptions(options = {}) {
    if (options.items) {
      try {
        const decoded = decodeURIComponent(options.items);
        const parsed = JSON.parse(decoded);
        if (Array.isArray(parsed)) {
          wx.setStorageSync('checkoutItems', parsed);
          return parsed;
        }
      } catch (e) {
        console.error('parseItems error', e);
      }
    }
    const cache = wx.getStorageSync('checkoutItems') || [];
    return Array.isArray(cache) ? cache : [];
  },

  resolveUserId() {
    const id =
      (app.globalData && app.globalData.userId) ||
      wx.getStorageSync('userId') ||
      wx.getStorageSync('openid') ||
      '';
    return id;
  },

  async prepareItems(list) {
    if (!Array.isArray(list) || !list.length) {
      this.setData({ loading: false, items: [], totalPrice: '0.00' });
      wx.showToast({ title: '暂无待结算商品', icon: 'none' });
      wx.stopPullDownRefresh();
      return;
    }
    try {
      const tasks = list.map(async (entry) => {
        const album = await this.fetchAlbumDetail(entry.album_id || entry._id || entry.id);
        if (!album) return null;
        return {
          album,
          quantity: Number(entry.quantity) > 0 ? Number(entry.quantity) : 1,
        };
      });
      const result = await Promise.all(tasks);
      const filtered = result.filter(Boolean);
      this.setData(
        {
          items: filtered,
          loading: false,
        },
        () => {
          this.calculateTotal();
        },
      );
    } catch (err) {
      console.error('prepareItems error', err);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  async fetchAlbumDetail(albumId) {
    if (!albumId) return null;
    try {
      const res = await wx.cloud.callFunction({
        name: 'getAlbumDetail',
        data: {
          album_id: albumId,
          albumId,
        },
      });
      const payload = res.result || {};
      return payload.data || payload.album || payload;
    } catch (err) {
      console.error('fetchAlbumDetail error', err);
      return null;
    }
  },

  calculateTotal() {
    const total = this.data.items.reduce((sum, item) => {
      const price = Number(item.album.price || 0);
      const qty = Number(item.quantity || 0);
      return sum + price * qty;
    }, 0);
    this.setData({
      totalPrice: total.toFixed(2),
    });
  },

  onRemarkInput(e) {
    this.setData({
      remark: e.detail.value || '',
    });
  },

  async submitOrder() {
    if (!this.data.items.length) {
      wx.showToast({ title: '暂无商品', icon: 'none' });
      return;
    }
    if (this.data.creating) return;
    try {
      this.setData({ creating: true });
      wx.showLoading({ title: '提交中', mask: true });
      const orderItems = this.data.items.map((item) => ({
        album_id: item.album._id || item.album.album_id || item.albumId,
        quantity: Number(item.quantity) || 1,
        price: Number(item.album.price) || 0,
      }));
      const res = await wx.cloud.callFunction({
        name: 'createOrder',
        data: {
          items: orderItems,
          remark: this.data.remark,
        },
      });
      wx.hideLoading();
      const result = res.result || {};
      if (result.success) {
        wx.showToast({ title: '订单创建成功', icon: 'success' });
        this.setData({
          orderId: result.order_id || (result.data && result.data.order_id) || '',
        });
        wx.setStorageSync('checkoutItems', []);
      } else {
        wx.showToast({ title: result.message || '下单失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      console.error('submitOrder error', err);
      wx.showToast({ title: '下单失败', icon: 'none' });
    } finally {
      this.setData({ creating: false });
    }
  },

  async handlePay() {
    if (!this.data.items.length) {
      wx.showToast({ title: '暂无商品', icon: 'none' });
      return;
    }
    if (this.data.paying) return;
    if (!this.data.orderId) {
      await this.submitOrder();
      if (!this.data.orderId) return;
    }
    await this.invokePayment(this.data.orderId);
  },

  async invokePayment(orderId) {
    if (!orderId) return;
    try {
      this.setData({ paying: true });
      wx.showLoading({ title: '请求支付', mask: true });
      const res = await wx.cloud.callFunction({
        name: 'payOrder',
        data: {
          order_id: orderId,
          user_id: this.data.userId || undefined,
        },
      });
      wx.hideLoading();
      const result = res.result || {};
      if (!result.success) {
        wx.showToast({ title: result.message || '支付失败', icon: 'none' });
        return;
      }
      const params = result.paymentParams || result.payment || {};
      if (params.timeStamp) {
        await this.requestPayment(params);
      } else {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      wx.showToast({ title: '支付成功', icon: 'success' });
      setTimeout(() => {
        wx.redirectTo({
          url: `/pages/order/detail?id=${orderId}`,
        });
      }, 400);
    } catch (err) {
      wx.hideLoading();
      console.error('invokePayment error', err);
      if (err && err.errMsg && err.errMsg.includes('cancel')) {
        wx.showToast({ title: '支付已取消', icon: 'none' });
      } else {
        wx.showToast({ title: '支付失败', icon: 'none' });
      }
    } finally {
      this.setData({ paying: false });
    }
  },

  requestPayment(params) {
    return new Promise((resolve, reject) => {
      wx.requestPayment({
        ...params,
        success: resolve,
        fail: reject,
      });
    });
  },
});
