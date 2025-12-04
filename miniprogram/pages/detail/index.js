// pages/detail/index.js
Page({
  data: {
    albumId: '',
    album: null,
    defaultCover: '/images/default-goods-image.png',
    loading: false,
  },

  onLoad(options) {
    const { album_id } = options || {};
    if (!album_id) {
      wx.showToast({ title: '参数错误', icon: 'none' });
      return;
    }
    this.setData({ albumId: album_id });
    this.fetchDetail();
  },

  async fetchDetail() {
    try {
      this.setData({ loading: true });
      const res = await wx.cloud.callFunction({
        name: 'getAlbumDetail',
        data: { album_id: this.data.albumId },
      });
      const data = res.result && res.result.data;
      if (!data) {
        this.setData({ album: null });
        return;
      }
      this.setData({ album: data });
    } catch (e) {
      console.error('fetchDetail error', e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
      wx.stopPullDownRefresh();
    }
  },

  onPullDownRefresh() {
    this.fetchDetail();
  },

  async addToCart() {
    const album = this.data.album;
    if (!album || !album.album_id) return;
    if (album.stock <= 0) {
      wx.showToast({ title: '暂时缺货', icon: 'none' });
      return;
    }
    try {
      wx.showLoading({ title: '加入中', mask: true });
      const res = await wx.cloud.callFunction({
        name: 'addToCart',
        data: {
          album_id: album.album_id,
          quantity: 1,
        },
      });
      const result = res.result || {};
      if (result.success) {
        wx.showToast({ title: '已加入购物车', icon: 'success' });
      } else {
        wx.showToast({
          title: result.message || '加入失败',
          icon: 'none',
        });
      }
    } catch (e) {
      console.error('addToCart error', e);
      wx.showToast({ title: '加入失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  buyNow() {
    const album = this.data.album;
    if (!album || !album.album_id) return;
    if (album.stock <= 0) {
      wx.showToast({ title: '暂时缺货', icon: 'none' });
      return;
    }
    const payload = encodeURIComponent(
      JSON.stringify([
        {
          album_id: album.album_id,
          quantity: 1,
        },
      ]),
    );
    wx.navigateTo({
      url: `/pages/order/confirm?items=${payload}`,
    });
  },
});
