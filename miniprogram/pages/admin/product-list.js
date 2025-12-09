const { callFunction } = require('../../utils/request');
const { formatDate } = require('../../utils/common');
const { checkIsAdmin } = require('../../utils/admin');
const { getMockProductsByCategory, getAllMockProducts } = require('../../data/mock-products');
const { parseImage, DEFAULT_IMAGE } = require('../../utils/image');

const MOCK_SYNC_KEY = 'admin_mock_synced';

const CATEGORY_MAP = [
  { label: '全部', value: '' },
  { label: 'K-Pop 专辑', value: 'K-Pop 专辑' },
  { label: '周边', value: '周边' },
  { label: '应援棒', value: '应援棒' },
  { label: '官方写真', value: '官方写真' },
  { label: '限量版', value: '限量版' },
  { label: '预售', value: '预售' },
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
    defaultCover: DEFAULT_IMAGE,
    batchMode: false, // 批量操作模式
    selectedIds: [], // 选中的商品ID数组
    status: '', // '', online, offline
    priceMin: '',
    priceMax: '',
    stockMin: '',
    stockMax: '',
    skuKeyword: '',
    sortField: 'updated_at',
    sortOrder: 'desc',
  },

  onLoad() {
    this.checkAdminPermission();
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

  checkAdminPermission() {
    if (!checkIsAdmin()) {
      wx.showToast({
        title: '无权限访问',
        icon: 'none',
      });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/home/home' });
      }, 1500);
    }
  },

  onKeywordInput(e) {
    this.setData({
      keyword: e.detail.value || '',
    });
  },

  onSkuKeywordInput(e) {
    this.setData({
      skuKeyword: e.detail.value || '',
    });
  },

  onPriceMinInput(e) {
    this.setData({ priceMin: e.detail.value || '' });
  },

  onPriceMaxInput(e) {
    this.setData({ priceMax: e.detail.value || '' });
  },

  onStockMinInput(e) {
    this.setData({ stockMin: e.detail.value || '' });
  },

  onStockMaxInput(e) {
    this.setData({ stockMax: e.detail.value || '' });
  },

  onStatusChange(e) {
    const idx = Number(e.detail.value || 0);
    const status = idx === 0 ? '' : (idx === 1 ? 'online' : 'offline');
    this.setData({ status });
    this.fetchList(true);
  },

  onSortChange(e) {
    const field = e.currentTarget.dataset.field;
    if (!field) return;
    let order = this.data.sortOrder;
    if (field === this.data.sortField) {
      order = order === 'asc' ? 'desc' : 'asc';
    } else {
      order = 'desc';
    }
    this.setData({ sortField: field, sortOrder: order });
    this.fetchList(true);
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
    // 搜索也走 fetchList，通过 filters.keyword 传递
    this.fetchList(true);
  },

  async fetchList(refresh = false, allowSyncMock = true) {
    if (!this.ensureScroll(refresh)) {
      return;
    }
    try {
      if (refresh) {
        this.setData({ loading: true });
      }

      const filters = {};
      if (this.data.keyword) {
        filters.keyword = this.data.keyword.trim();
      }
      if (this.data.category) {
        filters.category = this.data.category;
      }
       if (this.data.status) {
        filters.published = this.data.status === 'online';
      }
      if (this.data.priceMin !== '') {
        filters.priceMin = Math.round(Number(this.data.priceMin || 0) * 100);
      }
      if (this.data.priceMax !== '') {
        filters.priceMax = Math.round(Number(this.data.priceMax || 0) * 100);
      }
      if (this.data.stockMin !== '') {
        filters.stockMin = Number(this.data.stockMin || 0);
      }
      if (this.data.stockMax !== '') {
        filters.stockMax = Number(this.data.stockMax || 0);
      }
      if (this.data.skuKeyword) {
        filters.skuKeyword = this.data.skuKeyword.trim();
      }

      const res = await callFunction('admin_listProducts', {
        page: refresh ? 1 : this.data.page,
        pageSize: this.data.pageSize,
        filters: filters,
        sort: {
          field: this.data.sortField,
          order: this.data.sortOrder,
        },
      });

      if (!res.success) {
        throw new Error(res.message || '加载失败');
      }

      let products = res.products || [];
      let total = res.total || 0;

      // 如果云端缺少示例商品，则自动写入云端后重新拉取（仅首次）
      const normalizedCategory = this.normalizeCategoryValue(this.data.category);
      const mockList = normalizedCategory
        ? getMockProductsByCategory(normalizedCategory)
        : getAllMockProducts();
      const hasSynced = this.hasMockSynced(normalizedCategory);
      if (allowSyncMock && mockList && mockList.length && !hasSynced) {
        const missingMocks = this.findMissingMockProducts(mockList, products);
        if (missingMocks.length) {
          wx.showLoading({ title: '同步商品中', mask: true });
          await this.syncMockProductsToCloud(missingMocks);
          wx.hideLoading();
          this.markMockSynced(normalizedCategory);
          // 同步完成后重新拉取云端数据，避免使用本地 mock
          return this.fetchList(true, false);
        } else {
          this.markMockSynced(normalizedCategory);
        }
      }

      const currentPage = refresh ? 1 : this.data.page;
      const nextPage = currentPage + 1;
      const hasMore = products.length < total;

      const list = refresh ? products : this.data.list.concat(products);
      const decorated = this.decorateList(list);

      this.setData({
        list: decorated,
        total,
        hasMore,
        page: nextPage,
        loading: false,
      });
    } catch (error) {
      console.error('fetchList error', error);
      wx.showToast({ title: error.message || '加载失败', icon: 'none' });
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

  decorateList(list) {
    return list.map((item) => {
      // 获取封面图（优先使用 images[0]）
      const coverImage = item.images && item.images.length > 0
        ? item.images.find(img => img.type === 'cover') || item.images[0]
        : null;
      const coverUrl = parseImage(coverImage) || this.data.defaultCover;

      return {
        ...item,
        cover_url: coverUrl,
        title: item.title || '',
        subtitle: item.subtitle || '',
        price: item.price ? (item.price / 100).toFixed(2) : '0.00', // 价格单位：分转元
        stock: item.stock || 0,
        category: item.categories && item.categories.length > 0 ? item.categories[0] : '',
        status: item.published ? 'online' : 'offline',
        created_display: item.created_at ? formatDate(item.created_at) : '',
      };
    });
  },

  normalizeCategoryValue(category = '') {
    // 兼容“购买”页的分类命名
    const map = {
      'K-pop专辑': 'K-Pop 专辑',
      'K-Pop 专辑': 'K-Pop 专辑',
    };
    return map[category] || category;
  },

  findMissingMockProducts(mockList = [], existing = []) {
    const existingIds = new Set(existing.map(item => item._id || item.album_id));
    return mockList.filter(item => item && !existingIds.has(item.album_id));
  },

  async syncMockProductsToCloud(mockList = []) {
    const todayTs = this.getTodayTimestamp();
    for (const item of mockList) {
      const payload = this.buildProductPayloadFromMock(item, todayTs);
      try {
        await callFunction('admin_createProduct', { productData: payload });
      } catch (err) {
        console.error('sync mock to cloud failed', item, err);
      }
    }
  },

  buildProductPayloadFromMock(item, ts) {
    return {
      title: item.title || '',
      subtitle: item.artist || '',
      description: item.description || '',
      categories: [item.category || ''],
      tags: [],
      price: Math.round((item.price || 0) * 100),
      cost: 0,
      stock: item.stock || 0,
      is_presale: false,
      presale_date: null,
      images: item.cover_url ? [{ fileID: item.cover_url, type: 'cover', order: 0 }] : [],
      sku: [],
      published: item.status !== 'offline',
      created_at: ts,
      updated_at: ts,
    };
  },

  getTodayTimestamp() {
    // 固定为 2025-12-08 00:00:00
    return new Date('2025-12-08').getTime();
  },

  hasMockSynced(category = '') {
    try {
      const cache = wx.getStorageSync(MOCK_SYNC_KEY) || {};
      // '' 代表全部分类；分类过滤时优先用具体分类的标记
      return cache[category || '_all'] === true;
    } catch (e) {
      return false;
    }
  },

  markMockSynced(category = '') {
    try {
      const cache = wx.getStorageSync(MOCK_SYNC_KEY) || {};
      cache[category || '_all'] = true;
      wx.setStorageSync(MOCK_SYNC_KEY, cache);
    } catch (e) {
      // 忽略存储错误，不阻塞流程
    }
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
      url: `/pages/admin/product-edit?productId=${id}`,
    });
  },

  async togglePublished(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;

    const product = this.data.list.find(item => item._id === id || item.album_id === id);
    if (!product) return;

    const newPublished = !product.published;
    try {
      wx.showLoading({ title: '更新中', mask: true });
      const res = await callFunction('admin_updateProduct', {
        productId: id,
        productData: {
          published: newPublished,
        },
      });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || '更新失败');
      }

      wx.showToast({
        title: newPublished ? '已上架' : '已下架',
        icon: 'success',
      });

      // 更新列表
      const list = this.data.list.map((item) => {
        if (item._id === id) {
          return { ...item, published: newPublished, status: newPublished ? 'online' : 'offline' };
        }
        return item;
      });
      this.setData({ list });
    } catch (error) {
      wx.hideLoading();
      console.error('togglePublished error', error);
      wx.showToast({ title: error.message || '更新失败', icon: 'none' });
    }
  },

  // 批量操作相关方法
  toggleBatchMode() {
    const batchMode = !this.data.batchMode;
    this.setData({
      batchMode,
      selectedIds: batchMode ? [] : [],
    });
  },

  toggleSelect(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    const selectedIds = [...this.data.selectedIds];
    const index = selectedIds.indexOf(id);
    if (index > -1) {
      selectedIds.splice(index, 1);
    } else {
      selectedIds.push(id);
    }
    this.setData({ selectedIds });
  },

  selectAll() {
    const allIds = this.data.list.map(item => item._id).filter(id => id);
    this.setData({ selectedIds: allIds });
  },

  clearSelection() {
    this.setData({ selectedIds: [] });
  },

  async batchUpdatePublished(e) {
    const selectedIds = this.data.selectedIds;
    if (selectedIds.length === 0) {
      wx.showToast({ title: '请先选择商品', icon: 'none' });
      return;
    }

    const published = e.currentTarget.dataset.published === 'true' || e.currentTarget.dataset.published === true;

    try {
      wx.showLoading({ title: '批量更新中', mask: true });
      const res = await callFunction('admin_batchUpdateProducts', {
        productIds: selectedIds,
        updates: { published },
      });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || '批量更新失败');
      }

      wx.showToast({
        title: `成功更新 ${res.updated} 个商品`,
        icon: 'success',
      });

      // 刷新列表
      this.fetchList(true);
      this.setData({ selectedIds: [], batchMode: false });
    } catch (error) {
      wx.hideLoading();
      console.error('batchUpdatePublished error', error);
      wx.showToast({ title: error.message || '批量更新失败', icon: 'none' });
    }
  },

  async batchUpdatePrice() {
    const selectedIds = this.data.selectedIds;
    if (selectedIds.length === 0) {
      wx.showToast({ title: '请先选择商品', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '批量修改价格',
      editable: true,
      placeholderText: '请输入新价格（元）',
      success: async (modalRes) => {
        if (modalRes.confirm && modalRes.content) {
          const price = Number(modalRes.content);
          if (isNaN(price) || price < 0) {
            wx.showToast({ title: '价格必须为非负数', icon: 'none' });
            return;
          }

          try {
            wx.showLoading({ title: '批量更新中', mask: true });
            const res = await callFunction('admin_batchUpdateProducts', {
              productIds: selectedIds,
              updates: { price: Math.round(price * 100) }, // 元转分
            });
            wx.hideLoading();

            if (!res.success) {
              throw new Error(res.message || '批量更新失败');
            }

            wx.showToast({
              title: `成功更新 ${res.updated} 个商品`,
              icon: 'success',
            });

            this.fetchList(true);
            this.setData({ selectedIds: [], batchMode: false });
          } catch (error) {
            wx.hideLoading();
            console.error('batchUpdatePrice error', error);
            wx.showToast({ title: error.message || '批量更新失败', icon: 'none' });
          }
        }
      },
    });
  },

  async batchUpdateStock() {
    const selectedIds = this.data.selectedIds;
    if (selectedIds.length === 0) {
      wx.showToast({ title: '请先选择商品', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '批量修改库存',
      editable: true,
      placeholderText: '请输入新库存数量',
      success: async (modalRes) => {
        if (modalRes.confirm && modalRes.content) {
          const stock = Number(modalRes.content);
          if (isNaN(stock) || stock < 0) {
            wx.showToast({ title: '库存必须为非负数', icon: 'none' });
            return;
          }

          try {
            wx.showLoading({ title: '批量更新中', mask: true });
            const res = await callFunction('admin_batchUpdateProducts', {
              productIds: selectedIds,
              updates: { stock },
            });
            wx.hideLoading();

            if (!res.success) {
              throw new Error(res.message || '批量更新失败');
            }

            wx.showToast({
              title: `成功更新 ${res.updated} 个商品`,
              icon: 'success',
            });

            this.fetchList(true);
            this.setData({ selectedIds: [], batchMode: false });
          } catch (error) {
            wx.hideLoading();
            console.error('batchUpdateStock error', error);
            wx.showToast({ title: error.message || '批量更新失败', icon: 'none' });
          }
        }
      },
    });
  },
});


