const { callFunction } = require('../../utils/request');
const { formatDate } = require('../../utils/common');
const { ensureAdmin } = require('../../utils/admin');
const { parseImage, DEFAULT_IMAGE } = require('../../utils/image');

const DEFAULT_CATEGORIES = [
  { label: 'All', value: '' },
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
    categories: DEFAULT_CATEGORIES,
    keyword: '',
    defaultCover: DEFAULT_IMAGE,
    batchMode: false,
    selectedIds: [],
    status: '',
    priceMin: '',
    priceMax: '',
    stockMin: '',
    stockMax: '',
    skuKeyword: '',
    sortField: 'updated_at',
    sortOrder: 'desc',
  },

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    this.fetchList(true);
  },

  async onShow() {
    const auth = await ensureAdmin({ force: false, showToast: false });
    if (!auth) return;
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

  onKeywordInput(e) {
    this.setData({ keyword: e.detail.value || '' });
  },

  onSkuKeywordInput(e) {
    this.setData({ skuKeyword: e.detail.value || '' });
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

    this.setData({
      sortField: field,
      sortOrder: order,
    });
    this.fetchList(true);
  },

  clearKeyword() {
    this.setData({ keyword: '' });
    this.fetchList(true);
  },

  switchCategory(e) {
    const value = e.currentTarget.dataset.value || '';
    if (value === this.data.category) return;
    this.setData({ category: value });
    this.fetchList(true);
  },

  handleSearch() {
    this.fetchList(true);
  },

  async fetchList(refresh = false) {
    if (!this.ensureScroll(refresh)) return;

    try {
      if (refresh) {
        this.setData({ loading: true });
      }

      const filters = this.buildFilters();
      const res = await callFunction('admin_listProducts', {
        page: refresh ? 1 : this.data.page,
        pageSize: this.data.pageSize,
        filters,
        sort: {
          field: this.data.sortField,
          order: this.data.sortOrder,
        },
      });

      if (!res.success) {
        throw new Error(res.message || 'Load failed');
      }

      const products = res.products || [];
      const total = res.total || 0;
      const list = refresh ? products : this.data.list.concat(products);
      const decorated = this.decorateList(list);

      this.setData({
        list: decorated,
        total,
        hasMore: decorated.length < total,
        page: (refresh ? 1 : this.data.page) + 1,
        loading: false,
        categories: this.buildCategories(decorated),
      });
    } catch (error) {
      console.error('fetchList error', error);
      wx.showToast({ title: error.message || 'Load failed', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  buildFilters() {
    const filters = {};

    if (this.data.keyword.trim()) {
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
    if (this.data.skuKeyword.trim()) {
      filters.skuKeyword = this.data.skuKeyword.trim();
    }

    return filters;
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
      const images = Array.isArray(item.images) ? item.images : [];
      const coverImage = images.find((img) => img && img.type === 'cover') || images[0] || item.imageUrl;

      return {
        ...item,
        cover_url: parseImage(coverImage) || this.data.defaultCover,
        title: item.title || item.name || '',
        subtitle: item.subtitle || '',
        price: ((Number(item.price) || 0) / 100).toFixed(2),
        stock: Number(item.stock) || 0,
        category: Array.isArray(item.categories) && item.categories.length ? item.categories[0] : (item.category || ''),
        status: item.published ? 'online' : 'offline',
        created_display: item.created_at ? formatDate(item.created_at) : '',
      };
    });
  },

  buildCategories(list = []) {
    const values = new Set();
    list.forEach((item) => {
      if (item.category) values.add(item.category);
    });

    const categories = [{ label: 'All', value: '' }].concat(
      Array.from(values).sort().map((value) => ({
        label: value,
        value,
      })),
    );

    if (this.data.category && !categories.find((item) => item.value === this.data.category)) {
      categories.push({
        label: this.data.category,
        value: this.data.category,
      });
    }

    return categories;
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

    const product = this.data.list.find((item) => item._id === id || item.album_id === id);
    if (!product) return;

    const newPublished = !product.published;

    try {
      wx.showLoading({ title: 'Updating', mask: true });
      const res = await callFunction('admin_updateProduct', {
        productId: id,
        productData: {
          published: newPublished,
        },
      });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || 'Update failed');
      }

      wx.showToast({
        title: newPublished ? 'Published' : 'Unpublished',
        icon: 'success',
      });

      this.setData({
        list: this.data.list.map((item) => (
          item._id === id
            ? { ...item, published: newPublished, status: newPublished ? 'online' : 'offline' }
            : item
        )),
      });
    } catch (error) {
      wx.hideLoading();
      console.error('togglePublished error', error);
      wx.showToast({ title: error.message || 'Update failed', icon: 'none' });
    }
  },

  toggleBatchMode() {
    this.setData({
      batchMode: !this.data.batchMode,
      selectedIds: [],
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
    this.setData({
      selectedIds: this.data.list.map((item) => item._id).filter(Boolean),
    });
  },

  clearSelection() {
    this.setData({ selectedIds: [] });
  },

  async batchUpdatePublished(e) {
    const selectedIds = this.data.selectedIds;
    if (!selectedIds.length) {
      wx.showToast({ title: 'Select products first', icon: 'none' });
      return;
    }

    const published = e.currentTarget.dataset.published === 'true' || e.currentTarget.dataset.published === true;

    try {
      wx.showLoading({ title: 'Batch updating', mask: true });
      const res = await callFunction('admin_batchUpdateProducts', {
        productIds: selectedIds,
        updates: { published },
      });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || 'Batch update failed');
      }

      wx.showToast({
        title: `Updated ${res.updated || selectedIds.length} products`,
        icon: 'success',
      });

      this.setData({ selectedIds: [], batchMode: false });
      this.fetchList(true);
    } catch (error) {
      wx.hideLoading();
      console.error('batchUpdatePublished error', error);
      wx.showToast({ title: error.message || 'Batch update failed', icon: 'none' });
    }
  },

  async batchUpdatePrice() {
    const selectedIds = this.data.selectedIds;
    if (!selectedIds.length) {
      wx.showToast({ title: 'Select products first', icon: 'none' });
      return;
    }

    wx.showModal({
      title: 'Batch update price',
      editable: true,
      placeholderText: 'Enter new price in yuan',
      success: async (modalRes) => {
        if (!modalRes.confirm || !modalRes.content) return;

        const price = Number(modalRes.content);
        if (Number.isNaN(price) || price < 0) {
          wx.showToast({ title: 'Price must be non-negative', icon: 'none' });
          return;
        }

        try {
          wx.showLoading({ title: 'Batch updating', mask: true });
          const res = await callFunction('admin_batchUpdateProducts', {
            productIds: selectedIds,
            updates: { price: Math.round(price * 100) },
          });
          wx.hideLoading();

          if (!res.success) {
            throw new Error(res.message || 'Batch update failed');
          }

          wx.showToast({
            title: `Updated ${res.updated || selectedIds.length} products`,
            icon: 'success',
          });

          this.setData({ selectedIds: [], batchMode: false });
          this.fetchList(true);
        } catch (error) {
          wx.hideLoading();
          console.error('batchUpdatePrice error', error);
          wx.showToast({ title: error.message || 'Batch update failed', icon: 'none' });
        }
      },
    });
  },

  async batchUpdateStock() {
    const selectedIds = this.data.selectedIds;
    if (!selectedIds.length) {
      wx.showToast({ title: 'Select products first', icon: 'none' });
      return;
    }

    wx.showModal({
      title: 'Batch update stock',
      editable: true,
      placeholderText: 'Enter new stock quantity',
      success: async (modalRes) => {
        if (!modalRes.confirm || !modalRes.content) return;

        const stock = Number(modalRes.content);
        if (Number.isNaN(stock) || stock < 0) {
          wx.showToast({ title: 'Stock must be non-negative', icon: 'none' });
          return;
        }

        try {
          wx.showLoading({ title: 'Batch updating', mask: true });
          const res = await callFunction('admin_batchUpdateProducts', {
            productIds: selectedIds,
            updates: { stock },
          });
          wx.hideLoading();

          if (!res.success) {
            throw new Error(res.message || 'Batch update failed');
          }

          wx.showToast({
            title: `Updated ${res.updated || selectedIds.length} products`,
            icon: 'success',
          });

          this.setData({ selectedIds: [], batchMode: false });
          this.fetchList(true);
        } catch (error) {
          wx.hideLoading();
          console.error('batchUpdateStock error', error);
          wx.showToast({ title: error.message || 'Batch update failed', icon: 'none' });
        }
      },
    });
  },
});
