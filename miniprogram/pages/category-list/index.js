const { callFunction } = require('../../utils/request');
const { attachLocalCovers } = require('../../data/albums');

Page({
  data: {
    currentCategory: '',
    albumList: [],
    page: 1,
    pageSize: 10,
    loading: false,
    loadingMore: false,
    hasMore: true,
  },

  onLoad(options) {
    const { category } = options || {};
    if (category) {
      this.setData({
        currentCategory: decodeURIComponent(category),
      });
      wx.setNavigationBarTitle({
        title: decodeURIComponent(category),
      });
    }
    this.fetchList(true);
  },

  onPullDownRefresh() {
    this.fetchList(true);
  },

  onReachBottom() {
    if (!this.data.hasMore || this.data.loadingMore) return;
    this.fetchList(false, true);
  },

  async fetchList(reset = false, loadMore = false) {
    if (this.data.loading && !loadMore) return;
    if (this.data.loadingMore && loadMore) return;

    if (loadMore) {
      this.setData({ loadingMore: true });
    } else {
      this.setData({ loading: true });
    }

    try {
      const page = reset ? 1 : this.data.page;
      const res = await callFunction('getAlbumList', {
        page,
        pageSize: this.data.pageSize,
        category: this.data.currentCategory || undefined,
      });

      if (res && res.success && res.data) {
        let newList = res.data || [];
        
        // 获取实时数据
        if (newList.length > 0) {
          try {
            const rtRes = await callFunction('getAlbumRealtimeData', {
              albumIds: newList.map(i => i.album_id),
            });
            const rtMap = {};
            (rtRes.data || []).forEach(r => {
              rtMap[r.album_id] = r;
            });
            newList.forEach(item => {
              const rt = rtMap[item.album_id] || {};
              item.stock = typeof rt.stock === 'number' ? rt.stock : item.stock;
              item.sales = typeof rt.sales === 'number' ? rt.sales : 0;
              item.isOutOfStock = (typeof rt.stock === 'number' ? rt.stock : (item.stock || 0)) <= 0;
            });
          } catch (e) {
            console.warn('getAlbumRealtimeData error', e);
          }
        }

        newList = await attachLocalCovers(newList);
        const albumList = reset ? newList : [...this.data.albumList, ...newList];
        const total = res.total || 0;
        const hasMore = albumList.length < total || newList.length >= this.data.pageSize;

        this.setData({
          albumList,
          hasMore,
          page: reset ? 2 : this.data.page + 1,
        });
      } else {
        this.setData({ hasMore: false });
      }
    } catch (error) {
      console.error('fetchList error', error);
      wx.showToast({
        title: '加载失败',
        icon: 'none',
      });
      this.setData({ hasMore: false });
    } finally {
      this.setData({
        loading: false,
        loadingMore: false,
      });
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
});

