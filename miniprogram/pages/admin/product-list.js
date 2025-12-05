const { callFunction } = require('../../utils/request');
const { formatDate } = require('../../utils/common');
const { isAdminAuthed } = require('../../utils/auth');

const CATEGORY_MAP = [
  { label: '韩专', value: 'kr' },
  { label: '日专', value: 'jp' },
  { label: '限定', value: 'limited' },
  { label: '周边', value: 'merch' },
];

Page({
  data: {
    loading: true,
    list: [],
    page: 1,
    pageSize: 10,
    total: 0,
    hasMore: true,
    category: '',
    categories: CATEGORY_MAP,
    keyword: '',
    defaultCover: '/images/default-goods-image.png',
  },

  onLoad() {
    this.ensureAuth();
    this.fetchList(true);
  },

  onShow() {
    if (this.data.list.length) {
      this.fetchList(true);
    }
  },

  onPullDownRefresh() {
    this.fetchList(true);
  },

  onReachBottom() {
    this.fetchList(false);
  },

  ensureAuth() {
    if (!isAdminAuthed()) {
      wx.redirectTo({ url: '/pages/admin/login' });
    }
  },

  onKeywordInput(e) {
    this.setData({
      keyword: e.detail.value || '',
    });
  },

  clearKeyword() {
    this.setData({ keyword: '' });
    this.fetchList(true);
  },

  switchCategory(e) {
    const value = e.currentTarget.dataset.value;
    if (value === this.data.category) return;
    this.setData({ category: value || '' });
    this.fetchList(true);
  },

  async handleSearch() {
    const keyword = (this.data.keyword || '').trim();
    if (!keyword) {
      this.fetchList(true);
      return;
    }
    try {
      wx.showLoading({ title: '搜索中', mask: true });
      const res = await callFunction('searchAlbums', { keyword });
      const data = res.data || [];
      const merged = await this.attachRealtime(data);
      this.setData({
        list: this.decorateList(merged),
        hasMore: false,
        total: data.length,
        loading: false,
      });
    } catch (error) {
      console.error('handleSearch error', error);
      wx.showToast({ title: '搜索失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  async fetchList(refresh = false) {
    if (!this.ensureScroll(refresh)) {
      return;
    }
    try {
      if (refresh) {
        this.setData({ loading: true });
      }
      const res = await callFunction('getAlbumList', {
        page: this.data.page,
        pageSize: this.data.pageSize,
        category: this.data.category || undefined,
      });
      if (!res.success) {
        throw new Error(res.message || '加载失败');
      }
      const data = res.data || [];
      const merged = refresh ? data : this.data.list.concat(data);
      const decorated = await this.attachRealtime(merged);
      const finalList = this.decorateList(decorated);
      const total = res.total || finalList.length;
      const nextPage = this.data.page + 1;
      const hasMore = finalList.length < total;

      this.setData({
        list: finalList,
        total,
        hasMore,
        page: refresh ? 2 : nextPage,
        loading: false,
      });
    } catch (error) {
      console.error('fetchList error', error);
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  ensureScroll(refresh) {
    if (refresh) {
      this.setData({ page: 1, hasMore: true });
      return true;
    }
    if (!this.data.hasMore || this.data.loading) {
      return false;
    }
    return true;
  },

  async attachRealtime(list) {
    const ids = list
      .map((item) => item.album_id || item._id || item.id)
      .filter(Boolean);
    if (!ids.length) {
      return list;
    }
    try {
      const res = await callFunction('getAlbumRealtimeData', {
        albumIds: ids,
      });
      if (!res.success || !Array.isArray(res.data)) {
        return list;
      }
      const map = {};
      res.data.forEach((entry) => {
        map[entry.album_id] = entry;
      });
      return list.map((item) => {
        const id = item.album_id || item._id || item.id;
        return {
          ...item,
          realtime: map[id] || {},
        };
      });
    } catch (error) {
      console.warn('attachRealtime error', error);
      return list;
    }
  },

  decorateList(list) {
    return list.map((item) => ({
      ...item,
      created_display: item.created_at ? formatDate(item.created_at) : '',
    }));
  },

  loadMore() {
    this.fetchList(false);
  },

  handleAdd() {
    wx.navigateTo({
      url: '/pages/admin/product-edit?mode=create',
    });
  },

  openEdit(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({
      url: `/pages/admin/product-edit?albumId=${id}`,
    });
  },

  async viewRealtime(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    try {
      wx.showLoading({ title: '刷新中', mask: true });
      const res = await callFunction('getAlbumRealtimeData', {
        albumIds: [id],
      });
      wx.hideLoading();
      if (!res.success || !res.data || !res.data.length) {
        wx.showToast({ title: '刷新失败', icon: 'none' });
        return;
      }
      const { stock = 0, sales = 0 } = res.data[0];
      wx.showToast({
        title: `库存 ${stock} / 销量 ${sales}`,
        icon: 'none',
      });
      const list = this.data.list.map((item) => {
        if ((item.album_id || item._id) === id) {
          return {
            ...item,
            realtime: { stock, sales },
          };
        }
        return item;
      });
      this.setData({ list });
    } catch (error) {
      wx.hideLoading();
      console.error('viewRealtime error', error);
      wx.showToast({ title: '刷新失败', icon: 'none' });
    }
  },
});


