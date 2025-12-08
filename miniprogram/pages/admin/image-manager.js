// pages/admin/image-manager.js
// 媒体库管理页面

const { checkIsAdmin } = require('../../utils/admin');
const { callFunction } = require('../../utils/request');
const { parseImage } = require('../../utils/image');

Page({
  data: {
    loading: true,
    mediaList: [],
    total: 0,
    page: 1,
    pageSize: 20,
    hasMore: true,
    
    // 筛选条件
    filterRefCount: null, // null | 0
    filterStatus: '', // '' | 'unused' | 'orphan' | 'active'
    filterType: '', // '' | 'products' | 'banners' | 'posts'
  },

  onLoad() {
    this.checkAdminPermission();
    this.loadMediaList(true);
  },

  onShow() {
    this.loadMediaList(true);
  },

  onPullDownRefresh() {
    this.loadMediaList(true);
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadMediaList(false);
    }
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
   * 加载媒体库列表
   */
  async loadMediaList(refresh = false) {
    try {
      if (refresh) {
        this.setData({ loading: true, page: 1 });
      } else {
        this.setData({ loading: true });
      }

      const filters = {};
      if (this.data.filterRefCount !== null) {
        filters.refCount = this.data.filterRefCount;
      }
      if (this.data.filterStatus) {
        filters.status = this.data.filterStatus;
      }
      if (this.data.filterType) {
        filters.type = this.data.filterType;
      }

      const res = await callFunction('admin_listMediaLibrary', {
        page: this.data.page,
        pageSize: this.data.pageSize,
        ...filters,
      });

      if (!res.success) {
        throw new Error(res.message || '加载失败');
      }

      const currentPage = refresh ? 1 : this.data.page;
      const nextPage = currentPage + 1;
      const hasMore = res.mediaList.length < res.total;

      const mediaList = refresh
        ? res.mediaList
        : this.data.mediaList.concat(res.mediaList);

      this.setData({
        mediaList,
        total: res.total,
        page: nextPage,
        hasMore,
        loading: false,
      });
    } catch (error) {
      console.error('loadMediaList error', error);
      wx.showToast({ title: error.message || '加载失败', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  /**
   * 筛选：refCount === 0
   */
  onFilterRefCountZero() {
    const newValue = this.data.filterRefCount === 0 ? null : 0;
    this.setData({ filterRefCount: newValue });
    this.loadMediaList(true);
  },

  /**
   * 筛选：status
   */
  onFilterStatusChange(e) {
    const status = e.currentTarget.dataset.status || '';
    this.setData({ filterStatus: status });
    this.loadMediaList(true);
  },

  /**
   * 筛选：type
   */
  onFilterTypeChange(e) {
    const type = e.currentTarget.dataset.type || '';
    this.setData({ filterType: type });
    this.loadMediaList(true);
  },

  /**
   * 删除图片（仅当 refCount === 0）
   */
  async deleteImage(e) {
    const mediaId = e.currentTarget.dataset.id;
    const fileID = e.currentTarget.dataset.fileid;
    const refCount = e.currentTarget.dataset.refcount || 0;

    if (refCount > 0) {
      wx.showToast({
        title: '图片仍在被引用，无法删除',
        icon: 'none',
      });
      return;
    }

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这张图片吗？此操作不可恢复。',
      success: async (modalRes) => {
        if (modalRes.confirm) {
          try {
            wx.showLoading({ title: '删除中', mask: true });
            const res = await callFunction('image_delete', {
              fileID,
            });
            wx.hideLoading();

            if (res.success) {
              wx.showToast({ title: '删除成功', icon: 'success' });
              this.loadMediaList(true);
            } else {
              throw new Error(res.message || '删除失败');
            }
          } catch (error) {
            wx.hideLoading();
            console.error('deleteImage error', error);
            wx.showToast({ title: error.message || '删除失败', icon: 'none' });
          }
        }
      },
    });
  },

  /**
   * 预览图片
   */
  previewImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    if (fileID) {
      wx.previewImage({
        urls: [fileID],
        current: fileID,
      });
    }
  },
});
