const { callFunction } = require('../../utils/request');
const { attachLocalCovers } = require('../../data/albums');

Page({
  data: {
    favoriteList: [],
    page: 1,
    pageSize: 10,
    loading: false,
    loadingMore: false,
    hasMore: true,
  },

  onLoad() {
    this.fetchFavorites(true);
  },

  onPullDownRefresh() {
    this.fetchFavorites(true);
  },

  onReachBottom() {
    if (!this.data.hasMore || this.data.loadingMore) return;
    this.fetchFavorites(false, true);
  },

  async fetchFavorites(refresh = false, loadMore = false) {
    if (refresh) {
      this.setData({ page: 1, favoriteList: [], hasMore: true });
    }

    if (this.data.loading && !loadMore) return;
    if (this.data.loadingMore && loadMore) return;

    if (loadMore) {
      this.setData({ loadingMore: true });
    } else {
      this.setData({ loading: true });
    }

    try {
      const page = refresh ? 1 : this.data.page;
      const res = await callFunction('getFavorites', {
        page,
        pageSize: this.data.pageSize,
      });

      if (res && res.success && res.data) {
        const newList = res.data || [];
        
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
              item.isFavorite = true; // 确保收藏状态
            });
          } catch (e) {
            console.warn('getAlbumRealtimeData error', e);
          }
        }

        const mappedList = await attachLocalCovers(newList);
        const favoriteList = refresh ? mappedList : [...this.data.favoriteList, ...mappedList];
        const total = res.total || 0;
        const hasMore = favoriteList.length < total || newList.length >= this.data.pageSize;

        this.setData({
          favoriteList,
          hasMore,
          page: refresh ? 2 : this.data.page + 1,
        });
      } else {
        this.setData({ hasMore: false });
      }
    } catch (error) {
      console.error('fetchFavorites error', error);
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

  onFavoriteChange(e) {
    const { product, isFavorite } = e.detail || {};
    if (!isFavorite) {
      // 取消收藏，从列表中移除
      const favoriteList = this.data.favoriteList.filter(
        item => item.album_id !== product.album_id
      );
      this.setData({ favoriteList });
    }
  },
});

