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
    
    // 当前分类：banners | posts
    currentType: 'banners',
    selectedIds: [],
    uploading: false,
    sortMode: false,
  },

  onLoad() {
    this.checkAdminPermission();
    this.loadList(true);
  },

  onShow() {
    this.loadList(true);
  },

  onPullDownRefresh() {
    this.loadList(true);
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadList(false);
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
   * 加载列表（按当前分类）
   */
  async loadList(refresh = false) {
    try {
      if (refresh) {
        this.setData({ loading: true, page: 1, mediaList: [] });
      } else {
        this.setData({ loading: true });
      }

      if (this.data.currentType === 'banners') {
        const res = await callFunction('admin_listBanners', {
          page: this.data.page,
          pageSize: this.data.pageSize,
        });
        if (!res.success) throw new Error(res.message || '加载失败');
        const list = res.banners || res.list || [];
        const currentPage = refresh ? 1 : this.data.page;
        const nextPage = currentPage + 1;
        const hasMore = list.length < (res.total || list.length);
        const merged = refresh ? list : this.data.mediaList.concat(list);
        const formatted = merged.map(item => ({
          _id: item._id,
          fileID: parseImage(item.image) || '',
          displayUrl: parseImage(item.image) || '',
          order: item.order || 0,
          title: item.title || '',
          status: 'banner',
        })).sort((a, b) => a.order - b.order);
        this.setData({
          mediaList: formatted,
          total: res.total || formatted.length,
          page: nextPage,
          hasMore,
          loading: false,
          selectedIds: [],
        });
      } else {
        // 社区/占位：使用 media_library posts 类型
        const res = await callFunction('admin_listMediaLibrary', {
          page: this.data.page,
          pageSize: this.data.pageSize,
          type: 'posts',
        });
        if (!res.success) throw new Error(res.message || '加载失败');

        const currentPage = refresh ? 1 : this.data.page;
        const nextPage = currentPage + 1;
        const hasMore = res.mediaList.length < res.total;
        const merged = refresh ? res.mediaList : this.data.mediaList.concat(res.mediaList);
        const formatted = (merged || []).map((item, idx) => ({
          _id: item._id,
          fileID: item.fileID || item.fileId || '',
          displayUrl: parseImage(item) || item.fileID || '',
          order: item.order !== undefined ? item.order : idx,
          title: '',
          status: 'post',
        })).sort((a, b) => a.order - b.order);

        this.setData({
          mediaList: formatted,
          total: res.total,
          page: nextPage,
          hasMore,
          loading: false,
          selectedIds: [],
        });
      }
    } catch (error) {
      console.error('loadList error', error);
      wx.showToast({ title: error.message || '加载失败', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  switchType(e) {
    const type = e.currentTarget.dataset.type || 'banners';
    this.setData({
      currentType: type,
      page: 1,
      hasMore: true,
      mediaList: [],
      sortMode: false,
    });
    this.loadList(true);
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
    const id = e.currentTarget.dataset.id;
    const fileID = e.currentTarget.dataset.fileid;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这张图片吗？此操作不可恢复。',
      success: async (modalRes) => {
        if (!modalRes.confirm) return;
        try {
          wx.showLoading({ title: '删除中', mask: true });
          if (this.data.currentType === 'banners') {
            const res = await callFunction('admin_deleteBanner', { bannerId: id });
            if (!res.success) throw new Error(res.message || '删除失败');
          } else {
            const res = await callFunction('image_delete', { fileID });
            if (!res.success) throw new Error(res.message || '删除失败');
          }
          wx.hideLoading();
          wx.showToast({ title: '删除成功', icon: 'success' });
          this.loadList(true);
        } catch (error) {
          wx.hideLoading();
          console.error('deleteImage error', error);
          wx.showToast({ title: error.message || '删除失败', icon: 'none' });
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
   * 新建上传（使用当前分类）
   */
  async uploadForType(e) {
    if (this.data.uploading) return;
    const moduleKey = this.data.currentType === 'banners' ? 'banners' : 'posts';
    try {
      this.setData({ uploading: true });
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

      if (moduleKey === 'banners') {
        const createRes = await callFunction('admin_createBanner', {
          image: { fileID: uploadRes.fileID, type: 'cover', order: 0, createdAt: Date.now() },
          type: 'custom',
          target: { targetType: 'none', value: '' },
          order: 1,
        });

        if (!createRes.success) {
          wx.showToast({ title: createRes.message || '创建 Banner 失败', icon: 'none' });
        } else {
          // 新建放最上：更新排序
          const ids = [createRes.id, ...this.data.mediaList.map(i => i._id)];
          await callFunction('admin_sortBanners', { bannerIds: ids });
          wx.showToast({ title: '上传并创建成功', icon: 'success' });
        }
      } else {
        wx.showToast({ title: '上传成功', icon: 'success' });
      }

      this.loadList(true);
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

  /**
   * 长按进入/退出排序模式
   */
  toggleSortMode() {
    this.setData({ sortMode: !this.data.sortMode });
  },

  moveItem(e) {
    const direction = e.currentTarget.dataset.dir;
    const id = e.currentTarget.dataset.id;
    const list = [...this.data.mediaList];
    const idx = list.findIndex(i => i._id === id);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];
    const reordered = list.map((item, index) => ({ ...item, order: index }));
    this.setData({ mediaList: reordered });
  },

  async saveSort() {
    if (!this.data.sortMode) return;
    try {
      wx.showLoading({ title: '保存排序', mask: true });
      if (this.data.currentType === 'banners') {
        const ids = this.data.mediaList.map(i => i._id);
        const res = await callFunction('admin_sortBanners', { bannerIds: ids });
        if (!res.success) throw new Error(res.message || '保存排序失败');
      }
      wx.hideLoading();
      wx.showToast({ title: '排序已保存', icon: 'success' });
      this.setData({ sortMode: false });
      this.loadList(true);
    } catch (err) {
      wx.hideLoading();
      console.error('saveSort error', err);
      wx.showToast({ title: err.message || '保存排序失败', icon: 'none' });
    }
  },
});
