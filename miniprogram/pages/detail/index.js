// pages/detail/index.js
const { attachLocalCover } = require('../../data/albums');
const { callFunction } = require('../../utils/request');
const { getAllMockProducts } = require('../../data/mock-products');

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
      let data = null;
      
      // 先尝试从云数据库获取
      try {
        const res = await wx.cloud.callFunction({
          name: 'getAlbumDetail',
          data: { album_id: this.data.albumId },
        });
        const result = res.result || {};
        if (result.success && result.data) {
          data = result.data;
        }
      } catch (e) {
        console.warn('getAlbumDetail cloud function error', e);
      }
      
      // 如果云数据库没有，尝试从mock数据中查找
      if (!data) {
        const allMockProducts = getAllMockProducts();
        const mockProduct = allMockProducts.find(p => p.album_id === this.data.albumId);
        if (mockProduct) {
          data = { ...mockProduct };
          // 获取实时库存和销量（如果有）
          try {
            const rtRes = await callFunction('getAlbumRealtimeData', {
              albumIds: [this.data.albumId],
            });
            if (rtRes && rtRes.data && rtRes.data.length > 0) {
              const rt = rtRes.data[0];
              data.stock = typeof rt.stock === 'number' ? rt.stock : data.stock;
              data.sales = typeof rt.sales === 'number' ? rt.sales : (data.sales || 0);
              data.isOutOfStock = data.stock <= 0;
            } else {
              data.stock = data.stock || 0;
              data.sales = data.sales || 0;
              data.isOutOfStock = data.stock <= 0;
            }
          } catch (e) {
            console.warn('getAlbumRealtimeData error', e);
            data.stock = data.stock || 0;
            data.sales = data.sales || 0;
            data.isOutOfStock = data.stock <= 0;
          }
        }
      }
      
      if (!data) {
        this.setData({ album: null });
        return;
      }
      
      const mapped = await attachLocalCover(data);
      
      // 如果没有描述，自动生成简介
      if (!mapped.description || mapped.description.trim() === '') {
        mapped.description = this.generateDescription(mapped);
      }
      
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

  generateDescription(album) {
    // 根据产品信息自动生成简介
    const { title, artist, category } = album;
    let desc = '';
    
    if (category === 'K-Pop 专辑' || category === 'K-Pop专辑') {
      desc = `${artist || ''} ${title || ''} 官方正版专辑，包含精美包装、CD、写真卡等丰富内容。适合收藏和聆听，是K-POP粉丝的必备之选。`;
    } else if (category === '应援棒') {
      desc = `${artist || ''} 官方应援棒，支持官方APP控制，可在演唱会现场与其他粉丝同步应援。设计精美，质量保证，是粉丝应援的必备装备。`;
    } else if (category === '限量版') {
      desc = `${artist || ''} ${title || ''} 限量版，数量有限，包含独家内容和特别设计。具有极高的收藏价值，是粉丝珍藏的首选。`;
    } else if (category === '官方写真') {
      desc = `${artist || ''} 官方写真集，收录精美照片和独家内容。高质量印刷，精美装帧，是粉丝收藏的珍贵资料。`;
    } else if (category === '周边') {
      desc = `${artist || ''} 官方周边产品，设计精美，质量保证。适合日常使用和收藏，是粉丝表达喜爱的最佳方式。`;
    } else {
      desc = `${artist || ''} ${title || ''} 官方正版产品，质量保证，适合收藏和使用。`;
    }
    
    return desc.trim();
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
