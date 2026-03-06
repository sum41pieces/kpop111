// pages/admin/banner-edit.js
// Banner缂傚倸鍊搁崐褰掓偋閻愬灚顐芥い鎰剁祷娴滄粎鐥弶娆炬Ш缂佲偓閸曨垱鐓曢柟鐑樻尵閳藉绱?缂傚倸鍊搁崐褰掓偋閻愬灚顐芥い鎰堕檮閺?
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

  async onLoad(options = {}) {
    const auth = await ensureAdmin();
    if (!auth) return;

    const { mode = 'create', bannerId } = options;
    this.setData({
      mode,
      bannerId: bannerId || '',
    });

    if (mode === 'edit' && bannerId) {
      wx.setNavigationBarTitle({ title: '缂傚倸鍊搁崐褰掓偋閻愬灚顐介柣娑氣挀nner' });
      this.loadBannerDetail(bannerId);
    } else {
      wx.setNavigationBarTitle({ title: '闂備礁鎼崐鐟邦熆濡偐纾介柟璇插劖nner' });
    }
  },

  /**
   * 闂備礁鎲″缁樻叏閹灐褰掑床婵傜湏ner闂佽崵濮村ù鍕⒔閸曨垰纾?
   */
  async loadBannerDetail(bannerId) {
    try {
      wx.showLoading({ title: 'Loading', mask: true });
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
      wx.showToast({ title: 'Load failed', icon: 'none' });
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
   * 缂傚倷绶￠崑澶愵敋瑜旈幃妤呮倻閼恒儳鍔垫繝銏ｆ硾椤戝懘顢?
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
   * 闂佽崵濮撮幖顐︽偪閸ヮ灐褰掑幢濞嗘垵鏆楅柣鐘叉穿鐏忔瑩鍩€椤掑倸鍘撮柡灞芥噺瀵板嫮鈧綆浜舵禒?
   */
  onTargetTypeChange(e) {
    const index = Number(e.detail.value || 0);
    const targetType = TARGET_TYPE_OPTIONS[index].value;
    this.setData({
      targetTypeIndex: index,
      'form.target.targetType': targetType,
      'form.target.value': '', // 婵犵數鍋為幐鎼佸箠閹版澘鐓橀柡澶樻lue
    });
  },

  /**
   * 闂佽崵濮撮幖顐︽偪閸ヮ灐褰掑幢濞戞锛欓梺鑹邦潐婢瑰棛绱欐繝姘厱?   */
  onTargetValueInput(e) {
    this.setData({
      'form.target.value': e.detail.value || '',
    });
  },

  /**
   * 闂備礁婀遍崕銈囨暜閹烘棁濮虫い鎾跺枑缂嶅洭鏌熼幆褍鏆辩€?
   */
  onOrderInput(e) {
    this.setData({
      'form.order': Number(e.detail.value || 0),
    });
  },

  /**
   * 濠德板€楁慨鎾儗娓氣偓閹焦寰勭仦鎯т粧闂侀潧顭堥崕杈╃矆?
   */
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

  /**
   * 濠电儑绲藉ú锔炬崲閸岀偞鍋?
   */
  async submit() {
    if (this.data.saving) return;
    if (!this.validate()) return;

    try {
      this.setData({ saving: true });
      wx.showLoading({ title: 'Saving', mask: true });

      const cover = (this.data.coverImages || [])[0] || null;
      const imagePayload = cover ? { fileID: cover.fileID, type: 'cover', order: 0, createdAt: cover.createdAt || Date.now() } : null;

      let res;
      if (this.data.mode === 'edit' && this.data.bannerId) {
        // 闂備礁鎼ú銈夋偤閵娾晛钃?
        res = await callFunction('admin_updateBanner', {
          bannerId: this.data.bannerId,
          image: imagePayload,
          type: this.data.form.type,
          target: this.data.form.target,
          order: this.data.form.order,
        });
      } else {
        // 闂備礁鎲＄敮妤冪矙閹寸姷纾?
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
        wx.navigateBack();
      }, 400);
    } catch (error) {
      wx.hideLoading();
      this.setData({ saving: false });
      console.error('submit error', error);
      wx.showToast({ title: error.message || 'Save failed', icon: 'none' });
    }
  },
});
