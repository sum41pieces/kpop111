const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');
const { parseImage } = require('../../utils/image');

Page({
  data: {
    banners: [],
    loading: true,
    filterType: '',
    sortMode: false,
  },

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    this.loadBanners();
  },

  async onShow() {
    const auth = await ensureAdmin({ force: false, showToast: false });
    if (!auth) return;
    this.loadBanners();
  },

  onPullDownRefresh() {
    this.loadBanners(true);
  },

  async loadBanners(isRefresh = false) {
    try {
      if (isRefresh) {
        this.setData({ loading: true });
      }

      const res = await callFunction('admin_listBanners', {
        type: this.data.filterType || undefined,
        page: 1,
        pageSize: 100,
      });

      if (!res.success) {
        throw new Error(res.message || 'Load failed');
      }

      const banners = (res.banners || [])
        .map((banner) => ({
          ...banner,
          imageSrc: parseImage(banner.image || banner.img || banner.imageUrl),
          createTimeFormatted: this.formatTime(banner.createTime || banner.createdAt),
          typeLabel: this.getTypeLabel(banner.type),
          targetDesc: this.getTargetDesc(banner.target),
          order: Number(banner.order) || 0,
        }))
        .sort((a, b) => (a.order || 0) - (b.order || 0));

      this.setData({
        banners,
        loading: false,
      });
    } catch (error) {
      console.error('loadBanners error', error);
      wx.showToast({ title: error.message || 'Load failed', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  onFilterTypeChange(e) {
    const type = e.currentTarget.dataset.type || '';
    this.setData({ filterType: type });
    this.loadBanners(true);
  },

  createBanner() {
    wx.navigateTo({
      url: '/pages/admin/banner-edit?mode=create',
    });
  },

  editBanner(e) {
    const bannerId = e.currentTarget.dataset.id;
    if (!bannerId) return;
    wx.navigateTo({
      url: `/pages/admin/banner-edit?mode=edit&bannerId=${bannerId}`,
    });
  },

  async deleteBanner(e) {
    const bannerId = e.currentTarget.dataset.id;
    if (!bannerId) return;

    wx.showModal({
      title: 'Confirm delete',
      content: 'Delete this banner?',
      success: async (modalRes) => {
        if (!modalRes.confirm) return;

        try {
          wx.showLoading({ title: 'Deleting', mask: true });
          const res = await callFunction('admin_deleteBanner', {
            bannerId,
            deleteFromStorage: false,
          });
          wx.hideLoading();

          if (!res.success) {
            throw new Error(res.message || 'Delete failed');
          }

          wx.showToast({ title: 'Deleted', icon: 'success' });
          this.loadBanners(true);
        } catch (error) {
          wx.hideLoading();
          console.error('deleteBanner error', error);
          wx.showToast({ title: error.message || 'Delete failed', icon: 'none' });
        }
      },
    });
  },

  sortBanners() {
    this.setData({ sortMode: !this.data.sortMode });
  },

  getTypeLabel(type) {
    const map = {
      hot: 'Hot',
      new: 'New',
      promotion: 'Promotion',
      custom: 'Custom',
    };
    return map[type] || type || '-';
  },

  getTargetDesc(target) {
    if (!target || !target.targetType) return 'No target';

    const typeMap = {
      product: 'Product',
      category: 'Category',
      url: 'URL',
      none: 'None',
    };

    return `${typeMap[target.targetType] || target.targetType}${target.value ? `: ${target.value}` : ''}`;
  },

  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '-';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  async onOrderBlur(e) {
    const bannerId = e.currentTarget.dataset.id;
    const order = Number(e.detail.value) || 0;
    await this.updateBannerOrder(bannerId, order);
  },

  async onOrderConfirm(e) {
    const bannerId = e.currentTarget.dataset.id;
    const order = Number(e.detail.value) || 0;
    await this.updateBannerOrder(bannerId, order);
  },

  async updateBannerOrder(bannerId, order) {
    if (!bannerId) return;

    try {
      const res = await callFunction('admin_updateBanner', { bannerId, order });
      if (!res.success) {
        throw new Error(res.message || 'Update failed');
      }

      this.setData({
        banners: this.data.banners.map((item) => (
          item._id === bannerId ? { ...item, order } : item
        )),
      });
    } catch (error) {
      console.error('updateBannerOrder error', error);
      wx.showToast({ title: error.message || 'Update failed', icon: 'none' });
      this.loadBanners(true);
    }
  },

  moveBanner(e) {
    const { id, direction } = e.currentTarget.dataset;
    if (!id || !direction) return;

    const list = [...this.data.banners];
    const index = list.findIndex((item) => item._id === id);
    if (index === -1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;

    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    this.setData({ banners: list });
  },

  async saveSort() {
    const bannerIds = (this.data.banners || []).map((item, index) => {
      item.order = index + 1;
      return item._id;
    });

    try {
      wx.showLoading({ title: 'Saving', mask: true });
      const res = await callFunction('admin_sortBanners', { bannerIds });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || 'Save failed');
      }

      wx.showToast({ title: 'Saved', icon: 'success' });
      this.setData({ sortMode: false });
      this.loadBanners(true);
    } catch (error) {
      wx.hideLoading();
      console.error('saveSort error', error);
      wx.showToast({ title: error.message || 'Save failed', icon: 'none' });
    }
  },
});
