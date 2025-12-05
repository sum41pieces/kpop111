const { callFunction } = require('../../utils/request');
const { attachLocalCovers } = require('../../data/albums');

Page({
  data: {
    albumList: [],
    page: 1,
    pageSize: 10,
    loading: false,
    loadingMore: false,
    hasMore: true,
  },

  onLoad() {
    this.fetchList(true);
  },

  onPullDownRefresh() {
    this.fetchList(true);
  },

  onReachBottom() {
    if (!this.data.hasMore || this.data.loadingMore) return;
    this.fetchList(false, true);
  },

  async fetchList(refresh = false, loadMore = false) {
    if (refresh) {
      this.setData({ page: 1, albumList: [], hasMore: true });
    }

    if (this.data.loading && !loadMore) return;
    if (this.data.loadingMore && loadMore) return;

    if (loadMore) {
      this.setData({ loadingMore: true });
    } else {
      this.setData({ loading: true });
    }

    try {
      const res = await callFunction('getNewAlbums', {
        limit: this.data.pageSize,
        page: this.data.page,
      });

      if (res && res.success && res.data) {
        let newList = res.data || [];
        newList = await attachLocalCovers(newList);
        const albumList = refresh ? newList : [...this.data.albumList, ...newList];
        const hasMore = newList.length >= this.data.pageSize && (res.total === undefined || albumList.length < res.total);

        this.setData({
          albumList,
          hasMore,
          page: refresh ? 2 : this.data.page + 1,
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

