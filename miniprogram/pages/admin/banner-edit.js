// pages/admin/banner-edit.js
// Banner编辑页（创建/编辑）

const { callFunction } = require('../../utils/request');
const { checkIsAdmin } = require('../../utils/admin');

const TYPE_OPTIONS = [
  { label: '热门', value: 'hot' },
  { label: '新品', value: 'new' },
  { label: '促销', value: 'promotion' },
  { label: '自定义', value: 'custom' },
];

const TARGET_TYPE_OPTIONS = [
  { label: '无跳转', value: 'none' },
  { label: '商品', value: 'product' },
  { label: '分类', value: 'category' },
  { label: '链接', value: 'url' },
];

Page({
  data: {
    mode: 'create', // 'create' | 'edit'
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

  onLoad(options = {}) {
    if (!checkIsAdmin()) {
      wx.showToast({
        title: '无权限访问',
        icon: 'none',
      });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/home/home' });
      }, 1500);
      return;
    }

    const { mode = 'create', bannerId } = options;
    this.setData({
      mode,
      bannerId: bannerId || '',
    });

    if (mode === 'edit' && bannerId) {
      wx.setNavigationBarTitle({ title: '编辑Banner' });
      this.loadBannerDetail(bannerId);
    } else {
      wx.setNavigationBarTitle({ title: '新建Banner' });
    }
  },

  /**
   * 加载Banner详情
   */
  async loadBannerDetail(bannerId) {
    try {
      wx.showLoading({ title: '加载中', mask: true });
      const res = await callFunction('admin_listBanners', {
        page: 1,
        pageSize: 1000,
      });
      wx.hideLoading();

      if (res.success && res.banners) {
        const banner = res.banners.find(b => b._id === bannerId);
        if (banner) {
          const cover = banner.image
            ? [{ fileID: banner.image.fileID || banner.image, type: 'cover', order: 0, createdAt: banner.image.createdAt || Date.now() }]
            : [];
          const typeIndex = TYPE_OPTIONS.findIndex(opt => opt.value === banner.type);
          const targetTypeIndex = TARGET_TYPE_OPTIONS.findIndex(opt => opt.value === (banner.target?.targetType || 'none'));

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
      }
    } catch (error) {
      wx.hideLoading();
      console.error('loadBannerDetail error', error);
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  onCoverChange(e) {
    const { images = [] } = e.detail || {};
    const first = images[0];
    this.setData({ coverImages: images, 'form.image': first ? first.fileID : '' });
  },

  onCoverOnlyChange(e) {
    const fileID = e.detail;
    if (fileID) {
      this.setData({ coverImages: [{ fileID, type: 'cover', order: 0, createdAt: Date.now() }] });
    }
  },

  /**
   * 类型选择
   */
  onTypeChange(e) {
    const index = Number(e.detail.value || 0);
    const type = TYPE_OPTIONS[index].value;
    this.setData({
      typeIndex: index,
      'form.type': type,
    });
  },

  /**
   * 跳转类型选择
   */
  onTargetTypeChange(e) {
    const index = Number(e.detail.value || 0);
    const targetType = TARGET_TYPE_OPTIONS[index].value;
    this.setData({
      targetTypeIndex: index,
      'form.target.targetType': targetType,
      'form.target.value': '', // 清空value
    });
  },

  /**
   * 跳转值输入
   */
  onTargetValueInput(e) {
    this.setData({
      'form.target.value': e.detail.value || '',
    });
  },

  /**
   * 排序输入
   */
  onOrderInput(e) {
    this.setData({
      'form.order': Number(e.detail.value || 0),
    });
  },

  /**
   * 验证表单
   */
  validate() {
    if (!this.data.coverImages.length) {
      wx.showToast({ title: '请上传图片', icon: 'none' });
      return false;
    }
    if (this.data.form.target.targetType !== 'none' && !this.data.form.target.value) {
      wx.showToast({ title: '请填写跳转目标', icon: 'none' });
      return false;
    }
    return true;
  },

  /**
   * 保存
   */
  async submit() {
    if (this.data.saving) return;
    if (!this.validate()) return;

    try {
      this.setData({ saving: true });
      wx.showLoading({ title: '保存中', mask: true });

      const cover = (this.data.coverImages || [])[0] || null;
      const imagePayload = cover ? { fileID: cover.fileID, type: 'cover', order: 0, createdAt: cover.createdAt || Date.now() } : null;

      let res;
      if (this.data.mode === 'edit' && this.data.bannerId) {
        // 更新
        res = await callFunction('admin_updateBanner', {
          bannerId: this.data.bannerId,
          image: imagePayload,
          type: this.data.form.type,
          target: this.data.form.target,
          order: this.data.form.order,
        });
      } else {
        // 创建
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
        throw new Error(res.message || '保存失败');
      }

      wx.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => {
        wx.navigateBack();
      }, 400);
    } catch (error) {
      wx.hideLoading();
      this.setData({ saving: false });
      console.error('submit error', error);
      wx.showToast({ title: error.message || '保存失败', icon: 'none' });
    }
  },
});

