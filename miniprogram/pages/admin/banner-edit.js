const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');

const TYPE_OPTIONS = [
  { label: 'Hot', value: 'hot' },
  { label: 'New', value: 'new' },
  { label: 'Promo', value: 'promotion' },
  { label: 'Custom', value: 'custom' },
];

const TARGET_TYPE_OPTIONS = [
  { label: 'None', value: 'none' },
  { label: 'Product', value: 'product' },
  { label: 'Category', value: 'category' },
  { label: 'URL', value: 'url' },
];

Page({
  data: {
    mode: 'create',
    bannerId: '',
    form: {
      image: '',
      type: 'hot',
      target: {
        targetType: 'none',
        value: '',
      },
      order: 0,
    },
    typeOptions: TYPE_OPTIONS,
    typeIndex: 0,
    targetTypeOptions: TARGET_TYPE_OPTIONS,
    targetTypeIndex: 0,
    saving: false,
    coverImages: [],
  },

  async onLoad(options = {}) {
    const auth = await ensureAdmin();
    if (!auth) return;

    const { mode = 'create', bannerId } = options;
    this.setData({
      mode,
      bannerId: bannerId || '',
    });

    if (mode === 'edit' && bannerId) {
      wx.setNavigationBarTitle({ title: 'Edit banner' });
      this.loadBannerDetail(bannerId);
    } else {
      wx.setNavigationBarTitle({ title: 'Create banner' });
    }
  },

  async loadBannerDetail(bannerId) {
    try {
      wx.showLoading({ title: 'Loading', mask: true });
      const res = await callFunction('admin_listBanners', {
        page: 1,
        pageSize: 1000,
      });
      wx.hideLoading();

      if (res.success && res.banners) {
        const banner = res.banners.find((item) => item._id === bannerId);
        if (!banner) return;

        const cover = banner.image
          ? [{
            fileID: banner.image.fileID || banner.image,
            type: 'cover',
            order: 0,
            createdAt: banner.image.createdAt || Date.now(),
          }]
          : [];
        const typeIndex = TYPE_OPTIONS.findIndex((opt) => opt.value === banner.type);
        const targetType = banner.target?.targetType || 'none';
        const targetTypeIndex = TARGET_TYPE_OPTIONS.findIndex((opt) => opt.value === targetType);

        this.setData({
          form: {
            image: banner.image || '',
            type: banner.type || 'hot',
            target: banner.target || { targetType: 'none', value: '' },
            order: banner.order || 0,
          },
          typeIndex: typeIndex >= 0 ? typeIndex : 0,
          targetTypeIndex: targetTypeIndex >= 0 ? targetTypeIndex : 0,
          coverImages: cover,
        });
      }
    } catch (error) {
      wx.hideLoading();
      console.error('loadBannerDetail error', error);
      wx.showToast({ title: 'Load failed', icon: 'none' });
    }
  },

  onCoverChange(e) {
    const { images = [] } = e.detail || {};
    const first = images[0];
    this.setData({
      coverImages: images,
      'form.image': first ? first.fileID : '',
    });
  },

  onCoverOnlyChange(e) {
    const fileID = e.detail;
    if (!fileID) return;

    this.setData({
      coverImages: [{
        fileID,
        type: 'cover',
        order: 0,
        createdAt: Date.now(),
      }],
      'form.image': fileID,
    });
  },

  onTypeChange(e) {
    const index = Number(e.detail.value || 0);
    const type = TYPE_OPTIONS[index].value;
    this.setData({
      typeIndex: index,
      'form.type': type,
    });
  },

  onTargetTypeChange(e) {
    const index = Number(e.detail.value || 0);
    const targetType = TARGET_TYPE_OPTIONS[index].value;
    this.setData({
      targetTypeIndex: index,
      'form.target.targetType': targetType,
      'form.target.value': '',
    });
  },

  onTargetValueInput(e) {
    this.setData({
      'form.target.value': e.detail.value || '',
    });
  },

  onOrderInput(e) {
    this.setData({
      'form.order': Number(e.detail.value || 0),
    });
  },

  validate() {
    if (!this.data.coverImages.length) {
      wx.showToast({ title: 'Upload image first', icon: 'none' });
      return false;
    }

    if (this.data.form.target.targetType !== 'none' && !this.data.form.target.value) {
      wx.showToast({ title: 'Fill target value', icon: 'none' });
      return false;
    }

    return true;
  },

  async submit() {
    if (this.data.saving) return;
    if (!this.validate()) return;

    try {
      this.setData({ saving: true });
      wx.showLoading({ title: 'Saving', mask: true });

      const cover = (this.data.coverImages || [])[0] || null;
      const imagePayload = cover
        ? {
          fileID: cover.fileID,
          type: 'cover',
          order: 0,
          createdAt: cover.createdAt || Date.now(),
        }
        : null;

      let res;
      if (this.data.mode === 'edit' && this.data.bannerId) {
        res = await callFunction('admin_updateBanner', {
          bannerId: this.data.bannerId,
          image: imagePayload,
          type: this.data.form.type,
          target: this.data.form.target,
          order: this.data.form.order,
        });
      } else {
        res = await callFunction('admin_createBanner', {
          image: imagePayload,
          type: this.data.form.type,
          target: this.data.form.target,
          order: this.data.form.order,
        });
      }

      wx.hideLoading();
      this.setData({ saving: false });

      if (!res.success) {
        throw new Error(res.message || 'Save failed');
      }

      wx.showToast({ title: 'Saved', icon: 'success' });
      setTimeout(() => {
        wx.navigateBack({ delta: 1 });
      }, 400);
    } catch (error) {
      wx.hideLoading();
      this.setData({ saving: false });
      console.error('submit error', error);
      wx.showToast({ title: error.message || 'Save failed', icon: 'none' });
    }
  },

  goBack() {
    wx.navigateBack({ delta: 1 });
  },
});
