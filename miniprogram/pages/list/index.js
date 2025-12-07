// pages/list/index.js
const { attachLocalCovers } = require('../../data/albums');
const mockProductsModule = require('../../data/mock-products');
const { mergeMockProducts, getAllMockProducts } = mockProductsModule;
Page({
  data: {
    keyword: '',
    currentCategory: '',
    categories: [
      { name: 'K-Pop 专辑', en: 'Album', value: 'K-Pop 专辑', icon: '💿', hot: true },
      { name: '周边', en: 'Merch', value: '周边', icon: '🛍️', hot: true },
      { name: '应援棒', en: 'Lightstick', value: '应援棒', icon: '⭐', hot: false },
      { name: '官方写真', en: 'Photo Book', value: '官方写真', icon: '📷', hot: false },
      { name: '限量版', en: 'Limited', value: '限量版', icon: '✨', hot: true },
      { name: '预售', en: 'Pre-Order', value: '预售', icon: '📅', hot: false },
    ],
    albumList: [],
    page: 1,
    pageSize: 10,
    total: 0,
    loading: false,
    loadingMore: false,
    hasMore: true,
    isSearchMode: false,
  },

  onLoad(options) {
    const { category, keyword } = options || {};
    if (category) {
      this.setData({
        currentCategory: decodeURIComponent(category),
      });
    }
    if (keyword) {
      this.setData({
        keyword: decodeURIComponent(keyword),
        isSearchMode: true,
      });
      this.fetchBySearch(true);
    } else {
      this.fetchList(true);
    }
  },

  onShow() {
    // 更新自定义 tabBar 选中状态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 1,
      });
      this.getTabBar().updateTabList();
    }
    // 检查是否有默认分类（从首页轮播图跳转过来）
    const defaultCategory = wx.getStorageSync('defaultCategory');
    if (defaultCategory) {
      wx.removeStorageSync('defaultCategory');
      this.setData({
        currentCategory: defaultCategory,
        isSearchMode: false,
        keyword: '',
      });
      this.fetchList(true);
      return;
    }
    
    // 如果没有选中分类，默认选中第一个分类
    if (!this.data.currentCategory && !this.data.isSearchMode && this.data.albumList.length === 0) {
      const firstCategory = this.data.categories[0]?.value;
      if (firstCategory) {
        this.setData({
          currentCategory: firstCategory,
        });
        this.fetchList(true);
      }
    }
  },

  onPullDownRefresh() {
    if (this.data.isSearchMode) {
      this.fetchBySearch(true);
    } else {
      this.fetchList(true);
    }
  },

  onReachBottom() {
    if (!this.data.hasMore || this.data.loadingMore) return;
    if (this.data.isSearchMode) {
      // 搜索模式下不做分页，直接返回
      return;
    }
    this.fetchList(false, true);
  },

  async fetchList(reset = false, loadMore = false) {
    try {
      if (this.data.loading || this.data.loadingMore) return;
      const page = reset ? 1 : this.data.page + (loadMore ? 1 : 0);
      this.setData({
        loading: reset,
        loadingMore: loadMore,
      });
      const res = await wx.cloud.callFunction({
        name: 'getAlbumList',
        data: {
          page,
          pageSize: this.data.pageSize,
          category: this.data.currentCategory || undefined,
        },
      });
      const result = res.result || {};
      let list = result.data || [];

      // 调用实时数据，合并库存和销量
      if (list.length) {
        try {
          const rtRes = await wx.cloud.callFunction({
            name: 'getAlbumRealtimeData',
            data: {
              albumIds: list.map((i) => i.album_id),
            },
          });
          const rtMap = {};
          (rtRes.result && rtRes.result.data || []).forEach((r) => {
            rtMap[r.album_id] = r;
          });
          list = list.map((item) => {
            const rt = rtMap[item.album_id] || {};
            return {
              ...item,
              stock: typeof rt.stock === 'number' ? rt.stock : item.stock,
              sales: typeof rt.sales === 'number' ? rt.sales : 0,
              isOutOfStock:
                typeof rt.stock === 'number'
                  ? rt.stock <= 0
                  : (item.stock || 0) <= 0,
            };
          });
        } catch (e) {
          console.warn('getAlbumRealtimeData error', e);
        }
      }

      list = await attachLocalCovers(list);
      
      // 合并mock产品数据
      const mergedList = mergeMockProducts(list, this.data.currentCategory || '');

      const newList = reset ? mergedList : this.data.albumList.concat(mergedList);
      const total = result.total || 0;
      const hasMore = newList.length < total || mergedList.length >= this.data.pageSize;

      this.setData({
        albumList: newList,
        page,
        total,
        hasMore,
      });
    } catch (e) {
      console.error('fetchList error', e);
      wx.showToast({
        title: '加载失败',
        icon: 'none',
      });
    } finally {
      this.setData({
        loading: false,
        loadingMore: false,
      });
      wx.stopPullDownRefresh();
    }
  },

  async fetchBySearch(reset = false) {
    try {
      const keyword = (this.data.keyword || '').trim();
      if (!keyword) {
        wx.showToast({
          title: '请输入关键词',
          icon: 'none',
        });
        return;
      }
      this.setData({
        loading: true,
      });
      // 搜索所有产品，不限制分类
      const res = await wx.cloud.callFunction({
        name: 'searchAlbums',
        data: { keyword },
      });
      let list = (res.result && res.result.data) || [];
      
      // 合并mock产品数据（搜索时也包含mock产品）
      const allMockProducts = getAllMockProducts();
      const keywordLower = keyword.toLowerCase();
      const matchedMockProducts = allMockProducts.filter(item => {
        const title = (item.title || '').toLowerCase();
        const artist = (item.artist || '').toLowerCase();
        const category = (item.category || '').toLowerCase();
        return title.includes(keywordLower) || artist.includes(keywordLower) || category.includes(keywordLower);
      });
      
      // 合并搜索结果和mock产品，去重
      const existingIds = new Set(list.map(item => item.album_id));
      const uniqueMockProducts = matchedMockProducts.filter(item => !existingIds.has(item.album_id));
      list = [...list, ...uniqueMockProducts];

      if (list.length) {
        try {
          const rtRes = await wx.cloud.callFunction({
            name: 'getAlbumRealtimeData',
            data: {
              albumIds: list.map((i) => i.album_id),
            },
          });
          const rtMap = {};
          (rtRes.result && rtRes.result.data || []).forEach((r) => {
            rtMap[r.album_id] = r;
          });
          list = list.map((item) => {
            const rt = rtMap[item.album_id] || {};
            return {
              ...item,
              stock: typeof rt.stock === 'number' ? rt.stock : item.stock,
              sales: typeof rt.sales === 'number' ? rt.sales : 0,
              isOutOfStock:
                typeof rt.stock === 'number'
                  ? rt.stock <= 0
                  : (item.stock || 0) <= 0,
            };
          });
        } catch (e) {
          console.warn('getAlbumRealtimeData error', e);
        }
      }

      list = await attachLocalCovers(list);

      this.setData({
        albumList: list,
        page: 1,
        total: list.length,
        hasMore: false,
        isSearchMode: true,
      });
    } catch (e) {
      console.error('fetchBySearch error', e);
      wx.showToast({
        title: '搜索失败',
        icon: 'none',
      });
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

  onSearchInput(e) {
    this.setData({
      keyword: e.detail.value || '',
    });
  },

  onSearchConfirm() {
    this.fetchBySearch(true);
  },

  clearCategory() {
    this.setData(
      {
        currentCategory: '',
      },
      () => {
        this.fetchList(true);
      },
    );
  },

  onTapCategory(e) {
    const { category } = e.currentTarget.dataset;
    this.setData({
      currentCategory: category,
      keyword: '',
      isSearchMode: false,
    });
    this.fetchList(true);
  },

});
