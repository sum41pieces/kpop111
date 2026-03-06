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
        throw new Error(res.message || '加载失败');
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
      wx.showToast({ title: error.message || '加载失败', icon: 'none' });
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
      title: '确认删除',
      content: '确定删除这个 Banner 吗？',
      success: async (modalRes) => {
        if (!modalRes.confirm) return;

        try {
          wx.showLoading({ title: '删除中', mask: true });
          const res = await callFunction('admin_deleteBanner', {
            bannerId,
            deleteFromStorage: false,
          });
          wx.hideLoading();

          if (!res.success) {
            throw new Error(res.message || '删除失败');
          }

          wx.showToast({ title: '已删除', icon: 'success' });
          this.loadBanners(true);
        } catch (error) {
          wx.hideLoading();
          console.error('deleteBanner error', error);
          wx.showToast({ title: error.message || '删除失败', icon: 'none' });
        }
      },
    });
  },

  sortBanners() {
    this.setData({ sortMode: !this.data.sortMode });
  },

  getTypeLabel(type) {
    const map = {
      hot: '热销',
      new: '新品',
      promotion: '活动',
      custom: '自定义',
    };
    return map[type] || type || '-';
  },

  getTargetDesc(target) {
    if (!target || !target.targetType) return '无跳转';

    const typeMap = {
      product: '商品',
      category: '分类',
      url: '链接',
      none: '无',
    };

    return `${typeMap[target.targetType] || target.targetType}${target.value ? `：${target.value}` : ''}`;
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
        throw new Error(res.message || '更新失败');
      }

      this.setData({
        banners: this.data.banners.map((item) => (
          item._id === bannerId ? { ...item, order } : item
        )),
      });
    } catch (error) {
      console.error('updateBannerOrder error', error);
      wx.showToast({ title: error.message || '更新失败', icon: 'none' });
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
      wx.showLoading({ title: '保存中', mask: true });
      const res = await callFunction('admin_sortBanners', { bannerIds });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || '保存失败');
      }

      wx.showToast({ title: '已保存', icon: 'success' });
      this.setData({ sortMode: false });
      this.loadBanners(true);
    } catch (error) {
      wx.hideLoading();
      console.error('saveSort error', error);
      wx.showToast({ title: error.message || '保存失败', icon: 'none' });
    }
  },
});
