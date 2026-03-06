const { ensureAdmin } = require('../../utils/admin');
const { callFunction } = require('../../utils/request');

Page({
  data: {
    loading: true,
    mediaList: [],
    total: 0,
    page: 1,
    pageSize: 20,
    hasMore: true,
    filterRefCount: null,
    filterStatus: '',
    filterType: '',
    selectedIds: [],
  },

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    this.loadMediaList(true);
  },

  async onShow() {
    const auth = await ensureAdmin({ force: false, showToast: false });
    if (!auth) return;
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

  async loadMediaList(refresh = false) {
    try {
      this.setData({
        loading: true,
        ...(refresh ? { page: 1 } : {}),
      });

      const res = await callFunction('admin_listMediaLibrary', {
        page: refresh ? 1 : this.data.page,
        pageSize: this.data.pageSize,
        ...(this.data.filterRefCount !== null ? { refCount: this.data.filterRefCount } : {}),
        ...(this.data.filterStatus ? { status: this.data.filterStatus } : {}),
        ...(this.data.filterType ? { type: this.data.filterType } : {}),
      });

      if (res.code === 'COLLECTION_NOT_FOUND') {
        wx.showToast({
          title: '请先创建 media_library 集合',
          icon: 'none',
          duration: 2500,
        });
        this.setData({
          loading: false,
          mediaList: [],
          total: 0,
          hasMore: false,
        });
        return;
      }

      if (!res.success) {
        throw new Error(res.message || '加载失败');
      }

      const pageList = (res.mediaList || []).map((item) => ({
        ...item,
        createdAtFormatted: this.formatTime(item.createdAt),
        lastUsedAtFormatted: this.formatTime(item.lastUsedAt),
        usedBySummary: item.usedBySummary || '未使用',
        statusLabel: this.getStatusLabel(item.status),
      }));

      const merged = refresh ? pageList : this.data.mediaList.concat(pageList);
      const total = Number(res.total) || merged.length;

      this.setData({
        mediaList: merged,
        total,
        page: (refresh ? 1 : this.data.page) + 1,
        hasMore: merged.length < total,
        loading: false,
        selectedIds: [],
      });
    } catch (error) {
      console.error('loadMediaList error', error);
      wx.showToast({ title: error.message || '加载失败', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  onFilterRefCountZero() {
    const nextValue = this.data.filterRefCount === 0 ? null : 0;
    this.setData({ filterRefCount: nextValue });
    this.loadMediaList(true);
  },

  onFilterStatusChange(e) {
    const status = e.currentTarget.dataset.status || '';
    this.setData({ filterStatus: status, filterType: e.currentTarget.dataset.type || this.data.filterType });
    this.loadMediaList(true);
  },

  onFilterTypeChange(e) {
    const type = e.currentTarget.dataset.type || '';
    this.setData({ filterType: type });
    this.loadMediaList(true);
  },

  toggleSelect(e) {
    const id = e.currentTarget.dataset.id;
    const refCount = Number(e.currentTarget.dataset.refcount || 0);
    if (!id) return;

    if (refCount > 0) {
      wx.showToast({ title: '被引用的图片不能删除', icon: 'none' });
      return;
    }

    const selectedIds = [...this.data.selectedIds];
    const index = selectedIds.indexOf(id);
    if (index > -1) {
      selectedIds.splice(index, 1);
    } else {
      selectedIds.push(id);
    }
    this.setData({ selectedIds });
  },

  async batchDeleteSelected() {
    if (!this.data.selectedIds.length) {
      wx.showToast({ title: '请先选择图片', icon: 'none' });
      return;
    }

    const fileIds = this.data.mediaList
      .filter((item) => this.data.selectedIds.includes(item._id) && Number(item.refCount || 0) === 0)
      .map((item) => item.fileID);

    if (!fileIds.length) {
      wx.showToast({ title: '当前没有可删除的图片', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认删除',
      content: `确定删除 ${fileIds.length} 张图片吗？删除后无法恢复。`,
      success: async (res) => {
        if (!res.confirm) return;

        try {
          wx.showLoading({ title: '删除中', mask: true });
          await Promise.all(fileIds.map((fileID) => callFunction('image_delete', { fileID })));
          wx.hideLoading();
          wx.showToast({ title: '已删除', icon: 'success' });
          this.setData({ selectedIds: [] });
          this.loadMediaList(true);
        } catch (error) {
          wx.hideLoading();
          console.error('batchDeleteSelected error', error);
          wx.showToast({ title: error.message || '删除失败', icon: 'none' });
        }
      },
    });
  },

  async deleteImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    const refCount = Number(e.currentTarget.dataset.refcount || 0);

    if (refCount > 0) {
      wx.showToast({ title: '图片仍被引用，无法删除', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认删除',
      content: '确定删除这张图片吗？删除后无法恢复。',
      success: async (res) => {
        if (!res.confirm) return;

        try {
          wx.showLoading({ title: '删除中', mask: true });
          const result = await callFunction('image_delete', { fileID });
          wx.hideLoading();

          if (!result.success) {
            throw new Error(result.message || '删除失败');
          }

          wx.showToast({ title: '已删除', icon: 'success' });
          this.loadMediaList(true);
        } catch (error) {
          wx.hideLoading();
          console.error('deleteImage error', error);
          wx.showToast({ title: error.message || '删除失败', icon: 'none' });
        }
      },
    });
  },

  previewImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    if (!fileID) return;
    wx.previewImage({
      urls: [fileID],
      current: fileID,
    });
  },

  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '-';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hour}:${minute}`;
  },

  getStatusLabel(status) {
    const map = {
      unused: '未使用',
      orphan: '孤儿资源',
      active: '使用中',
    };
    return map[status] || status || '-';
  },
});
