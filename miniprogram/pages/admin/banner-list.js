// pages/admin/banner-list.js
// Banner闂備礁鎲＄敮妤呫€冩径鎰ラ柛鎰ㄦ杺娴?
const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');
const { parseImage } = require('../../utils/image');

Page({
  data: {
    banners: [],
    loading: true,
    filterType: '', // 'hot' | 'new' | 'promotion' | 'custom' | ''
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

  /**
   * 闂備礁鎲″缁樻叏閹灐褰掑床婵傜湏ner闂備礁鎲＄敮妤呫€冩径鎰?
   */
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

      // 闂備礁鎼粔鍫曞储瑜忓Σ鎰版晸閻樿尙顦遍梺鍝勭Р閸斿秴鈻撻崼鏇熺厵?      const banners = (res.banners || []).map(banner => {
        return {
          ...banner,
          image: parseImage(banner.image || banner.img),
          createTimeFormatted: banner.createTime
            ? this.formatTime(banner.createTime)
            : '-',
          typeLabel: this.getTypeLabel(banner.type),
          targetDesc: this.getTargetDesc(banner.target),
          order: banner.order || 0, // 缂備胶铏庨崣搴ㄥ窗閺囩姵宕叉慨婵堟畽der闂佽瀛╃粙鎺椼€冮崱娑辨晩鐎光偓閳ь剟鍩€椤掍胶鈯曢柨姘節閳?
        };
      }).sort((a, b) => (a.order || 0) - (b.order || 0));

      this.setData({
        banners: banners,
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

  /**
   * 缂傚倷鐒︾粙鎺楁儎椤栫偛鐒垫い鎺嗗亾妞わ箒浜幃顕€顢曢敃鈧崹?   */
  onFilterTypeChange(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ filterType: type });
    this.loadBanners(true);
  },

  /**
   * 闂備礁鎲＄敮妤冪矙閹寸姷纾介柟璇插劖nner
   */
  createBanner() {
    wx.navigateTo({
      url: '/pages/admin/banner-edit?mode=create',
    });
  },

  /**
   * 缂傚倸鍊搁崐褰掓偋閻愬灚顐介柣娑氣挀nner
   */
  editBanner(e) {
    const bannerId = e.currentTarget.dataset.id;
    if (!bannerId) return;
    wx.navigateTo({
      url: `/pages/admin/banner-edit?mode=edit&bannerId=${bannerId}`,
    });
  },

  /**
   * 闂備礁鎲＄敮鐐寸箾閳ь剚绻涢崨顓炲蒋anner
   */
  async deleteBanner(e) {
    const bannerId = e.currentTarget.dataset.id;
    if (!bannerId) return;

    wx.showModal({
      title: 'Confirm delete',
      content: 'Delete this banner?',
      success: async (modalRes) => {
        if (modalRes.confirm) {
          try {
            wx.showLoading({ title: 'Deleting', mask: true });
            const res = await callFunction('admin_deleteBanner', {
              bannerId: bannerId,
              deleteFromStorage: false,
            });
            wx.hideLoading();

            if (res.success) {
              wx.showToast({ title: 'Deleted', icon: 'success' });
              this.loadBanners(true);
            } else {
              throw new Error(res.message || 'Delete failed');
            }
          } catch (error) {
            wx.hideLoading();
            console.error('deleteBanner error', error);
            wx.showToast({ title: error.message || 'Delete failed', icon: 'none' });
          }
        }
      },
    });
  },

  /**
   * 闂備礁婀遍崕銈囨暜閹烘棁濮抽柣鐔虹nner
   */
  sortBanners() {
    this.setData({ sortMode: !this.data.sortMode });
  },

  /**
   * 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉㈡櫇鐏忕敻鎮归崶顏勭毢闁逞屽墰閸忔ê顕ｆ禒瀣倞闁冲搫锕ゆ慨?
   */
  getTypeLabel(type) {
    const map = {
      hot: 'Hot',
      new: 'New',
      promotion: 'Promo',
      custom: 'Custom',
    };
    return map[type] || type;
  },

  /**
   * 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉㈡櫆瀹曞鎮楅崷顓炐ｇ紒渚囧櫍閺岋綁鍩℃繝鍌涚亶闂佺粯鐗紞渚€鐛幘鍦杸婵﹩鍓涙晶?
   */
  getTargetDesc(target) {
    if (!target || !target.targetType) return 'None';
    const { targetType, value } = target;
    const typeMap = {
      product: 'Product',
      category: 'Category',
      url: 'URL',
      none: 'None',
    };
    return `${typeMap[targetType] || targetType}${value ? `: ${value}` : ''}`;
  },

  /**
   * 闂備礁鎼粔鍫曞储瑜忓Σ鎰版晸閻樿尙顦遍梺鍝勭Р閸斿秹藝瑜斿?   */
  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  /**
   * 闂備礁婀遍崕銈囨暜閹烘棁濮虫い鎾卞灩绾惧綊鏌ょ憴鍕棆缂傚牆顭烽弻娑滅疀鐎ｎ亜濮庨梺闈涙处閸ㄥ潡骞?   */
  async onOrderBlur(e) {
    const bannerId = e.currentTarget.dataset.id;
    const newOrder = Number(e.detail.value) || 0;
    await this.updateBannerOrder(bannerId, newOrder);
  },

  /**
   * 闂備礁婀遍崕銈囨暜閹烘棁濮虫い鎾卞灩绾惧綊鏌ゅù瀣澒闁逞屽墯椤洭骞?   */
  async onOrderConfirm(e) {
    const bannerId = e.currentTarget.dataset.id;
    const newOrder = Number(e.detail.value) || 0;
    await this.updateBannerOrder(bannerId, newOrder);
  },

  /**
   * 闂備礁鎼ú銈夋偤閵娾晛钃熷鍓佺nner闂備礁婀遍崕銈囨暜閹烘棁濮?
   */
  async updateBannerOrder(bannerId, order) {
    try {
      const res = await callFunction('admin_updateBanner', {
        bannerId,
        order,
      });
      if (res.success) {
        // 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鐘叉搐鐎氬銇勯幒鍡椾壕濠电姭鍋撻柟缁㈠枛閺嬩線鏌ｅΔ鈧悧鍡欑矈?
        const banners = this.data.banners.map(b => 
          b._id === bannerId ? { ...b, order } : b
        );
        this.setData({ banners });
      } else {
        wx.showToast({ title: res.message || 'Update failed', icon: 'none' });
        this.loadBanners(true); // 闂傚倷鐒﹁ぐ鍐矓閻㈢钃熷┑鐘叉搐缁€澶愭煟濡厧鍔嬬紒?
      }
    } catch (error) {
      console.error('updateBannerOrder error', error);
      wx.showToast({ title: 'Update failed', icon: 'none' });
      this.loadBanners(true);
    }
  },

  moveBanner(e) {
    const { id, direction } = e.currentTarget.dataset;
    if (!id || !direction) return;
    const list = [...this.data.banners];
    const idx = list.findIndex(b => b._id === id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const temp = list[idx];
    list[idx] = list[targetIdx];
    list[targetIdx] = temp;
    this.setData({ banners: list });
  },

  async saveSort() {
    const ids = (this.data.banners || []).map((b, index) => {
      b.order = index + 1;
      return b._id;
    });
    try {
      wx.showLoading({ title: 'Saving sort', mask: true });
      const res = await callFunction('admin_sortBanners', { bannerIds: ids });
      wx.hideLoading();
      if (!res.success) {
        throw new Error(res.message || 'Save failed');
      }
      wx.showToast({ title: 'Sort saved', icon: 'success' });
      this.setData({ sortMode: false });
      this.loadBanners(true);
    } catch (err) {
      wx.hideLoading();
      console.error('saveSort error', err);
      wx.showToast({ title: err.message || 'Save failed', icon: 'none' });
    }
  },
});
