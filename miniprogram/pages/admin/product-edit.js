const { callFunction } = require('../../utils/request');
const { isAdminAuthed } = require('../../utils/auth');

const CATEGORY_OPTIONS = [
  { label: '韩专', value: 'kr' },
  { label: '日专', value: 'jp' },
  { label: '限定', value: 'limited' },
  { label: '周边', value: 'merch' },
];

Page({
  data: {
    mode: 'create',
    albumId: '',
    form: {
      title: '',
      artist: '',
      category: 'kr',
      cover_url: '',
      price: '',
      stock: '',
      description: '',
      status: 'online',
    },
    categoryOptions: CATEGORY_OPTIONS,
    categoryIndex: 0,
    saving: false,
  },

  onLoad(options = {}) {
    if (!isAdminAuthed()) {
      wx.redirectTo({ url: '/pages/admin/login' });
      return;
    }
    const { albumId, mode = 'create' } = options;
    this.setData({
      mode,
      albumId: albumId || '',
    });
    if (albumId) {
      wx.setNavigationBarTitle({ title: '编辑专辑' });
      this.fetchDetail(albumId);
    } else {
      wx.setNavigationBarTitle({ title: '新建专辑' });
    }
  },

  async fetchDetail(albumId) {
    try {
      wx.showLoading({ title: '加载中', mask: true });
      const res = await callFunction('getAlbumDetail', { album_id: albumId });
      wx.hideLoading();
      if (!res.success || !res.data) {
        wx.showToast({ title: '获取失败', icon: 'none' });
        return;
      }
      const form = {
        title: res.data.title || '',
        artist: res.data.artist || '',
        category: res.data.category || 'kr',
        cover_url: res.data.cover_url || res.data.cover || '',
        price: String(res.data.price || ''),
        stock: String(res.data.stock || ''),
        description: res.data.description || '',
        status: res.data.status || 'online',
      };
      const index = CATEGORY_OPTIONS.findIndex((item) => item.value === form.category);
      this.setData({
        form,
        categoryIndex: index >= 0 ? index : 0,
      });
    } catch (error) {
      wx.hideLoading();
      console.error('fetchDetail error', error);
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field;
    const value = e.detail.value || '';
    if (!field) return;
    this.setData({
      [`form.${field}`]: value,
    });
  },

  onCategoryChange(e) {
    const index = Number(e.detail.value || 0);
    const category = this.data.categoryOptions[index].value;
    this.setData({
      categoryIndex: index,
      'form.category': category,
    });
  },

  onStatusChange(e) {
    const status = e.detail.value ? 'online' : 'offline';
    this.setData({
      'form.status': status,
    });
  },

  async chooseCover() {
    try {
      const chooseRes = await wx.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
      });
      const filePath = chooseRes.tempFilePaths[0];
      wx.showLoading({ title: '上传中', mask: true });
      const cloudPath = `album_covers/${Date.now()}-${Math.floor(Math.random() * 1000)}.jpg`;
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath,
      });
      wx.hideLoading();
      this.setData({
        'form.cover_url': uploadRes.fileID,
      });
    } catch (error) {
      wx.hideLoading();
      console.error('chooseCover error', error);
      wx.showToast({ title: '上传失败', icon: 'none' });
    }
  },

  validate() {
    const { title, artist, cover_url, price, stock } = this.data.form;
    if (!title.trim()) {
      wx.showToast({ title: '请输入专辑名称', icon: 'none' });
      return false;
    }
    if (!artist.trim()) {
      wx.showToast({ title: '请输入艺人', icon: 'none' });
      return false;
    }
    if (!cover_url) {
      wx.showToast({ title: '请上传封面', icon: 'none' });
      return false;
    }
    if (price === '' || Number(price) < 0) {
      wx.showToast({ title: '请填写正确价格', icon: 'none' });
      return false;
    }
    if (stock === '' || Number(stock) < 0) {
      wx.showToast({ title: '请填写正确库存', icon: 'none' });
      return false;
    }
    return true;
  },

  async submit() {
    if (this.data.saving) return;
    if (!this.validate()) return;
    const payload = {
      ...this.data.form,
      price: Number(this.data.form.price),
      stock: Number(this.data.form.stock),
    };
    try {
      this.setData({ saving: true });
      const funcName = this.data.albumId ? 'updateProduct' : 'addProduct';
      const data = this.data.albumId
        ? { album_id: this.data.albumId, ...payload }
        : payload;
      const res = await callFunction(funcName, data, { loading: true, loadingText: '保存中' });
      if (!res.success) {
        throw new Error(res.message || '保存失败');
      }
      wx.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => {
        wx.navigateBack();
      }, 400);
    } catch (error) {
      console.error('submit error', error);
      wx.showToast({ title: error.message || '保存失败', icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  },

  goBack() {
    wx.navigateBack({ delta: 1 });
  },
});


