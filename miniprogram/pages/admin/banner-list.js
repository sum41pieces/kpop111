// pages/admin/banner-list.js
// Banner列表页

const { callFunction } = require('../../utils/request');
const { checkIsAdmin } = require('../../utils/admin');
const { parseImage } = require('../../utils/image');

Page({
  data: {
    banners: [],
    loading: true,
    filterType: '', // 'hot' | 'new' | 'promotion' | 'custom' | ''
    sortMode: false,
  },

  onLoad() {
    this.checkAdminPermission();
    this.loadBanners();
  },

  onShow() {
    this.loadBanners();
  },

  onPullDownRefresh() {
    this.loadBanners(true);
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

  /**
   * 加载Banner列表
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
        throw new Error(res.message || '加载失败');
      }

      // 格式化数据
      const banners = (res.banners || []).map(banner => {
        return {
          ...banner,
          image: parseImage(banner.image || banner.img),
          createTimeFormatted: banner.createTime
            ? this.formatTime(banner.createTime)
            : '-',
          typeLabel: this.getTypeLabel(banner.type),
          targetDesc: this.getTargetDesc(banner.target),
          order: banner.order || 0, // 确保order字段存在
        };
      }).sort((a, b) => (a.order || 0) - (b.order || 0));

      this.setData({
        banners: banners,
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

  /**
   * 筛选类型
   */
  onFilterTypeChange(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ filterType: type });
    this.loadBanners(true);
  },

  /**
   * 创建Banner
   */
  createBanner() {
    wx.navigateTo({
      url: '/pages/admin/banner-edit?mode=create',
    });
  },

  /**
   * 编辑Banner
   */
  editBanner(e) {
    const bannerId = e.currentTarget.dataset.id;
    if (!bannerId) return;
    wx.navigateTo({
      url: `/pages/admin/banner-edit?mode=edit&bannerId=${bannerId}`,
    });
  },

  /**
   * 删除Banner
   */
  async deleteBanner(e) {
    const bannerId = e.currentTarget.dataset.id;
    if (!bannerId) return;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这个Banner吗？',
      success: async (modalRes) => {
        if (modalRes.confirm) {
          try {
            wx.showLoading({ title: '删除中', mask: true });
            const res = await callFunction('admin_deleteBanner', {
              bannerId: bannerId,
              deleteFromStorage: false,
            });
            wx.hideLoading();

            if (res.success) {
              wx.showToast({ title: '删除成功', icon: 'success' });
              this.loadBanners(true);
            } else {
              throw new Error(res.message || '删除失败');
            }
          } catch (error) {
            wx.hideLoading();
            console.error('deleteBanner error', error);
            wx.showToast({ title: error.message || '删除失败', icon: 'none' });
          }
        }
      },
    });
  },

  /**
   * 排序Banner
   */
  sortBanners() {
    this.setData({ sortMode: !this.data.sortMode });
  },

  /**
   * 获取类型标签
   */
  getTypeLabel(type) {
    const map = {
      hot: '热门',
      new: '新品',
      promotion: '促销',
      custom: '自定义',
    };
    return map[type] || type;
  },

  /**
   * 获取跳转目标描述
   */
  getTargetDesc(target) {
    if (!target || !target.targetType) return '无跳转';
    const { targetType, value } = target;
    const typeMap = {
      product: '商品',
      category: '分类',
      url: '链接',
      none: '无',
    };
    return `${typeMap[targetType] || targetType}${value ? `: ${value}` : ''}`;
  },

  /**
   * 格式化时间
   */
  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  /**
   * 排序值输入失焦
   */
  async onOrderBlur(e) {
    const bannerId = e.currentTarget.dataset.id;
    const newOrder = Number(e.detail.value) || 0;
    await this.updateBannerOrder(bannerId, newOrder);
  },

  /**
   * 排序值确认
   */
  async onOrderConfirm(e) {
    const bannerId = e.currentTarget.dataset.id;
    const newOrder = Number(e.detail.value) || 0;
    await this.updateBannerOrder(bannerId, newOrder);
  },

  /**
   * 更新Banner排序
   */
  async updateBannerOrder(bannerId, order) {
    try {
      const res = await callFunction('admin_updateBanner', {
        bannerId,
        order,
      });
      if (res.success) {
        // 更新本地数据
        const banners = this.data.banners.map(b => 
          b._id === bannerId ? { ...b, order } : b
        );
        this.setData({ banners });
      } else {
        wx.showToast({ title: res.message || '更新失败', icon: 'none' });
        this.loadBanners(true); // 重新加载
      }
    } catch (error) {
      console.error('updateBannerOrder error', error);
      wx.showToast({ title: '更新失败', icon: 'none' });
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
      wx.showLoading({ title: '保存排序', mask: true });
      const res = await callFunction('admin_sortBanners', { bannerIds: ids });
      wx.hideLoading();
      if (!res.success) {
        throw new Error(res.message || '保存失败');
      }
      wx.showToast({ title: '排序已保存', icon: 'success' });
      this.setData({ sortMode: false });
      this.loadBanners(true);
    } catch (err) {
      wx.hideLoading();
      console.error('saveSort error', err);
      wx.showToast({ title: err.message || '保存失败', icon: 'none' });
    }
  },
});

