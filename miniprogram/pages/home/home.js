// pages/home/home.js
Page({
  data: {
    keyword: '',
    banners: [
      { image: '/images/ai_example1.png' },
      { image: '/images/ai_example2.png' },
    ],
    categories: [
      { name: 'K-Pop 专辑', en: 'Album', value: 'K-Pop 专辑' },
      { name: '周边', en: 'Merch', value: '周边' },
      { name: '应援棒', en: 'Lightstick', value: '应援棒' },
      { name: '官方写真', en: 'Photo Book', value: '官方写真' },
      { name: '限量版', en: 'Limited', value: '限量版' },
      { name: '预售', en: 'Pre-Order', value: '预售' },
    ],
    hotList: [],
    newList: [],
    loadingHot: false,
    loadingNew: false,
  },

  onLoad() {
    this.fetchHotAlbums();
    this.fetchNewAlbums();
  },

  onPullDownRefresh() {
    this.fetchHotAlbums(true);
    this.fetchNewAlbums(true);
  },

  async fetchHotAlbums(isRefresh = false) {
    try {
      if (!isRefresh) {
        this.setData({ loadingHot: true });
      }
      const res = await wx.cloud.callFunction({
        name: 'getHotAlbums',
        data: { limit: 6 },
      });
      const list = (res.result && res.result.data) || [];
      this.setData({ hotList: list });
    } catch (e) {
      console.error('fetchHotAlbums error', e);
      wx.showToast({
        title: '获取热门失败',
        icon: 'none',
      });
    } finally {
      this.setData({ loadingHot: false });
      wx.stopPullDownRefresh();
    }
  },

  async fetchNewAlbums(isRefresh = false) {
    try {
      if (!isRefresh) {
        this.setData({ loadingNew: true });
      }
      const res = await wx.cloud.callFunction({
        name: 'getNewAlbums',
        data: { limit: 6 },
      });
      const list = (res.result && res.result.data) || [];
      this.setData({ newList: list });
    } catch (e) {
      console.error('fetchNewAlbums error', e);
      wx.showToast({
        title: '获取新品失败',
        icon: 'none',
      });
    } finally {
      this.setData({ loadingNew: false });
      wx.stopPullDownRefresh();
    }
  },

  onTapProduct(e) {
    const { product } = e.detail || {};
    if (!product || !product.album_id) return;
    wx.navigateTo({
      url: `/pages/detail/index?album_id=${product.album_id}`,
    });
  },

  onTapCategory(e) {
    const { category } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/list/index?category=${encodeURIComponent(category)}`,
    });
  },

  goAllAlbums() {
    wx.navigateTo({
      url: '/pages/list/index',
    });
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value || '' });
  },

  onSearchConfirm() {
    const keyword = (this.data.keyword || '').trim();
    if (!keyword) {
      wx.showToast({
        title: '请输入关键词',
        icon: 'none',
      });
      return;
    }
    wx.navigateTo({
      url: `/pages/list/index?keyword=${encodeURIComponent(keyword)}`,
    });
  },
});

