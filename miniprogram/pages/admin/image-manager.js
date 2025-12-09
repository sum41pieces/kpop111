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
    
    // 筛选条件（已不展示，仅保留兼容）
    filterRefCount: null, // null | 0
    filterStatus: '', // '' | 'unused' | 'orphan' | 'active'
    filterType: '', // '' | 'products' | 'banners' | 'posts'
    selectedIds: [],
    uploading: false,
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

      // 如果后端提示集合不存在，给出引导
      if (res.code === 'COLLECTION_NOT_FOUND') {
        wx.showToast({
          title: 'media_library 未创建，请在云数据库建表',
          icon: 'none',
          duration: 2500,
        });
        this.setData({ loading: false, mediaList: [], total: 0, hasMore: false });
        return;
      }

      const currentPage = refresh ? 1 : this.data.page;
      const nextPage = currentPage + 1;
      const hasMore = res.mediaList.length < res.total;

      const mediaList = refresh
        ? res.mediaList
        : this.data.mediaList.concat(res.mediaList);

      const formattedList = (mediaList || []).map(item => ({
        ...item,
        displayUrl: parseImage(item) || item.fileID || item.fileId || '',
        usedBySummary: item.usedBySummary || '',
        createdAtFormatted: item.createdAtFormatted || '',
        lastUsedAtFormatted: item.lastUsedAtFormatted || '',
      }));

      this.setData({
        mediaList: formattedList,
        total: res.total,
        page: nextPage,
        hasMore,
        loading: false,
        selectedIds: [], // 刷新时清空选择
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
   * 勾选/取消（仅 refCount==0 才允许批量删除）
   */
  toggleSelect(e) {
    const id = e.currentTarget.dataset.id;
    const refCount = Number(e.currentTarget.dataset.refcount || 0);
    if (!id) return;
    if (refCount > 0) {
      wx.showToast({ title: '有引用的图片不可批量删除', icon: 'none' });
      return;
    }
    const selectedIds = [...this.data.selectedIds];
    const idx = selectedIds.indexOf(id);
    if (idx > -1) {
      selectedIds.splice(idx, 1);
    } else {
      selectedIds.push(id);
    }
    this.setData({ selectedIds });
  },

  /**
   * 批量删除已选（仅 refCount == 0）
   */
  async batchDeleteSelected() {
    if (!this.data.selectedIds.length) {
      wx.showToast({ title: '请先选择可删除的图片', icon: 'none' });
      return;
    }
    const fileIds = this.data.mediaList
      .filter(item => this.data.selectedIds.includes(item._id) && item.refCount === 0)
      .map(item => item.fileID);
    if (!fileIds.length) {
      wx.showToast({ title: '没有可删除的图片', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '批量删除确认',
      content: `将删除 ${fileIds.length} 张未引用的图片，且不可恢复。继续？`,
      success: async (res) => {
        if (!res.confirm) return;
        try {
          wx.showLoading({ title: '删除中', mask: true });
          await Promise.all(fileIds.map(fid => callFunction('image_delete', { fileID: fid })));
          wx.hideLoading();
          wx.showToast({ title: '批量删除完成', icon: 'success' });
          this.setData({ selectedIds: [] });
          this.loadMediaList(true);
        } catch (err) {
          wx.hideLoading();
          console.error('batchDeleteSelected error', err);
          wx.showToast({ title: err.message || '删除失败', icon: 'none' });
        }
      },
    });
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

  /**
   * 后台上传图片：专供 Banner / 社区素材
   */
  async uploadForType(e) {
    const type = e.currentTarget.dataset.type;
    if (!type || this.data.uploading) return;
    const moduleKey = type === 'banner' ? 'banners' : type === 'post' ? 'posts' : type;
    try {
      this.setData({ uploading: true });
      // 先获取排序序号（仅 banner 需要）
      let order = 1;
      if (moduleKey === 'banners') {
        order = await new Promise((resolve, reject) => {
          wx.showModal({
            title: '设置排序序号',
            editable: true,
            placeholderText: '从 1 开始，数字越小越靠前',
            success: (res) => {
              if (res.confirm) {
                const num = parseInt(res.content || '1', 10);
                resolve(Number.isFinite(num) && num > 0 ? num : 1);
              } else {
                reject(new Error('cancel-order'));
              }
            },
            fail: () => reject(new Error('cancel-order')),
          });
        });
      }

      const chooseRes = await wx.chooseImage({ count: 1, sizeType: ['compressed'] });
      const filePath = chooseRes.tempFilePaths[0];

      const fileInfo = await wx.getFileInfo({ filePath });
      const fileSize = fileInfo.size;
      const MAX_FILE_SIZE = 10 * 1024 * 1024;
      if (fileSize > MAX_FILE_SIZE) {
        wx.showToast({ title: `文件大小超过限制（最大${MAX_FILE_SIZE / 1024 / 1024}MB）`, icon: 'none' });
        this.setData({ uploading: false });
        return;
      }

      const ext = filePath.split('.').pop().toLowerCase();
      const allowedExts = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
      if (!allowedExts.includes(ext)) {
        wx.showToast({ title: '仅支持 JPG / PNG / GIF / WEBP', icon: 'none' });
        this.setData({ uploading: false });
        return;
      }
      const mimeTypeMap = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' };
      const mimeType = mimeTypeMap[ext] || 'image/jpeg';

      const cloudPath = `${moduleKey}/admin/${Date.now()}-${Math.floor(Math.random() * 1000)}.${ext}`;
      wx.showLoading({ title: '上传中', mask: true });
      const uploadRes = await wx.cloud.uploadFile({ cloudPath, filePath });
      wx.hideLoading();

      await callFunction('image_upload', {
        fileId: uploadRes.fileID,
        type: moduleKey,
        ownerId: null,
        fileSize,
        mimeType,
        ts: Date.now(),
      });

      // 如果是 banner，提示输入排序序号并创建 banner 记录
      if (moduleKey === 'banners') {
        const createRes = await callFunction('admin_createBanner', {
          image: { fileID: uploadRes.fileID, type: 'cover', order: 0, createdAt: Date.now() },
          type: 'custom',
          target: { targetType: 'none', value: '' },
          order,
        });

        if (!createRes.success) {
          wx.showToast({ title: createRes.message || '创建 Banner 失败', icon: 'none' });
        } else {
          wx.showToast({ title: '上传并创建成功', icon: 'success' });
        }
      } else {
        wx.showToast({ title: '上传成功', icon: 'success' });
      }

      this.loadMediaList(true);
    } catch (err) {
      wx.hideLoading();
      // 用户取消不提示错误
      if (
        (err && err.errMsg && err.errMsg.indexOf('cancel') > -1) ||
        (err && err.message === 'cancel-order')
      ) {
        this.setData({ uploading: false });
        return;
      }
      console.error('uploadForType error', err);
      wx.showToast({ title: err.message || '上传失败', icon: 'none' });
    } finally {
      this.setData({ uploading: false });
    }
  },
});
