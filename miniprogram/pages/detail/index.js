// pages/detail/index.js
const { attachLocalCover } = require('../../data/albums');
const { callFunction } = require('../../utils/request');

Page({
  data: {
    albumId: '',
    album: null,
    defaultCover: '/images/default-goods-image.png',
    loading: false,
    descExpanded: false,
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
      const mapped = await attachLocalCover(data);
      
      // 检查收藏状态
      try {
        const favRes = await callFunction('checkFavorites', {
          albumIds: [this.data.albumId],
        });
        const favorites = (favRes && favRes.data) || [];
        const isFavorite = favorites.some(f => f.album_id === this.data.albumId);
        mapped.isFavorite = isFavorite;
      } catch (e) {
        console.warn('checkFavorites error', e);
        mapped.isFavorite = false;
      }
      
      this.setData({ album: mapped });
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

  async toggleFavorite() {
    const album = this.data.album;
    if (!album || !album.album_id) return;
    
    const isFavorite = album.isFavorite;
    const newAlbum = { ...album, isFavorite: !isFavorite };
    this.setData({ album: newAlbum });
    
    try {
      if (isFavorite) {
        await callFunction('removeFavorite', { albumId: album.album_id });
        wx.showToast({ title: '已取消收藏', icon: 'none' });
      } else {
        await callFunction('addFavorite', { albumId: album.album_id });
        wx.showToast({ title: '已收藏', icon: 'success' });
      }
    } catch (error) {
      console.error('toggleFavorite error', error);
      this.setData({ album });
      wx.showToast({
        title: isFavorite ? '取消收藏失败' : '收藏失败',
        icon: 'none',
      });
    }
  },

  goToCart() {
    wx.switchTab({
      url: '/pages/cart/index',
    });
  },

  shareProduct() {
    wx.showToast({
      title: '分享功能开发中',
      icon: 'none',
    });
  },

  toggleDesc() {
    this.setData({
      descExpanded: !this.data.descExpanded,
    });
  },

  buyNow() {
    const album = this.data.album;
    if (!album || !album.album_id) return;
    if (album.stock <= 0) {
      wx.showToast({ title: '暂时缺货', icon: 'none' });
      return;
    }
    
    // 显示测试支付成功提示
    wx.showModal({
      title: '支付成功',
      content: '支付成功（测试模式）',
      showCancel: false,
      confirmText: '确定',
      success: (res) => {
        if (res.confirm) {
          // 可以跳转到订单页面或返回
          wx.navigateBack();
        }
      },
    });
  },
});
