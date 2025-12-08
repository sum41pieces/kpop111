const { callFunction } = require('../../utils/request');
const { checkIsAdmin } = require('../../utils/admin');

const CATEGORY_OPTIONS = [
  { label: 'K-Pop 专辑', value: 'K-Pop 专辑' },
  { label: '周边', value: '周边' },
  { label: '应援棒', value: '应援棒' },
  { label: '官方写真', value: '官方写真' },
  { label: '限量版', value: '限量版' },
  { label: '预售', value: '预售' },
];

Page({
  data: {
    mode: 'create',
    productId: '',
    form: {
      title: '',
      subtitle: '',
      description: '',
      categories: [],
      tags: [],
      price: '',  // 单位：元（前端显示）
      cost: '',
      stock: '',
      is_presale: false,
      presale_date: '',
      published: false,
      images: [],
    },
    categoryOptions: CATEGORY_OPTIONS,
    selectedCategories: [],
    categoryIndex: 0, // picker的value
    categoryLabel: '请选择分类', // picker显示的文本
    saving: false,
  },

  normalizeImages(images = []) {
    if (!Array.isArray(images)) return [];
    const cover = images.find(img => img && img.type === 'cover');
    if (!cover) return images;
    const rest = images.filter(img => img && img !== cover);
    return [cover, ...rest];
  },

  normalizeImages(images = []) {
    if (!Array.isArray(images)) return [];
    // 让 cover 在最前，其余顺序保持
    const cover = images.find(img => img && img.type === 'cover');
    if (!cover) return images;
    const rest = images.filter(img => img && img !== cover);
    return [cover, ...rest];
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
    const { productId, mode = 'create' } = options;
    this.setData({
      mode,
      productId: productId || '',
    });
    if (productId) {
      wx.setNavigationBarTitle({ title: '编辑商品' });
      this.fetchDetail(productId);
    } else {
      wx.setNavigationBarTitle({ title: '新建商品' });
    }
  },

  async fetchDetail(productId) {
    try {
      wx.showLoading({ title: '加载中', mask: true });
      const res = await callFunction('public_getProduct', { productId });
      wx.hideLoading();
      if (!res.success || !res.product) {
        wx.showToast({ title: '获取失败', icon: 'none' });
        return;
      }
      const product = res.product;
      const form = {
        title: product.title || '',
        subtitle: product.subtitle || '',
        description: product.description || '',
        categories: product.categories || [],
        tags: product.tags || [],
        price: product.price ? String(product.price / 100) : '', // 分转元
        cost: product.cost ? String(product.cost / 100) : '',
        stock: String(product.stock || ''),
        is_presale: product.is_presale || false,
        presale_date: product.presale_date || '',
        published: product.published || false,
        images: this.normalizeImages(product.images || []),
      };
      // 计算分类索引和标签
      const categoryIndex = form.categories.length > 0
        ? CATEGORY_OPTIONS.findIndex(opt => opt.value === form.categories[0])
        : 0;
      const categoryLabel = form.categories.length > 0 && categoryIndex >= 0
        ? CATEGORY_OPTIONS[categoryIndex].label
        : '请选择分类';

      this.setData({
        form,
        selectedCategories: form.categories,
        categoryIndex: categoryIndex >= 0 ? categoryIndex : 0,
        categoryLabel: categoryLabel,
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
    // 多选分类（简化版，先支持单选）
    const index = Number(e.detail.value || 0);
    const category = this.data.categoryOptions[index].value;
    const categoryLabel = this.data.categoryOptions[index].label;
    this.setData({
      'form.categories': [category],
      selectedCategories: [category],
      categoryIndex: index,
      categoryLabel: categoryLabel,
    });
  },

  onPublishedChange(e) {
    this.setData({
      'form.published': e.detail.value,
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
      
      // 上传到云存储
      const productId = this.data.productId || 'temp';
      const cloudPath = `products/${productId}/${Date.now()}-${Math.floor(Math.random() * 1000)}.jpg`;
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath,
      });
      wx.hideLoading();

      // 更新 images 数组（Sprint 1 简化版：只支持单张封面图）
      const images = [{
        fileID: uploadRes.fileID,
        type: 'cover',
        order: 0,
      }];
      this.setData({
        'form.images': images,
      });
      wx.showToast({ title: '上传成功', icon: 'success' });
    } catch (error) {
      wx.hideLoading();
      console.error('chooseCover error', error);
      wx.showToast({ title: '上传失败', icon: 'none' });
    }
  },

  validate() {
    const { title, price, stock } = this.data.form;
    if (!title || !title.trim()) {
      wx.showToast({ title: '请输入商品标题', icon: 'none' });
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

    try {
      this.setData({ saving: true });

      // 构建商品数据（符合新Schema）
      const productData = {
        title: this.data.form.title.trim(),
        subtitle: this.data.form.subtitle || '',
        description: this.data.form.description || '',
        categories: this.data.form.categories || [],
        tags: this.data.form.tags || [],
        price: Math.round(Number(this.data.form.price) * 100), // 元转分
        cost: this.data.form.cost ? Math.round(Number(this.data.form.cost) * 100) : 0,
        stock: Number(this.data.form.stock) || 0,
        is_presale: this.data.form.is_presale || false,
        presale_date: this.data.form.presale_date || null,
        images: this.data.form.images || [],
        sku: [],
        published: this.data.form.published || false,
      };

      let res;
      if (this.data.productId) {
        // 更新商品
        res = await callFunction('admin_updateProduct', {
          productId: this.data.productId,
          productData: productData,
        }, { loading: true, loadingText: '保存中' });
      } else {
        // 创建商品
        res = await callFunction('admin_createProduct', {
          productData: productData,
        }, { loading: true, loadingText: '保存中' });
      }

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


