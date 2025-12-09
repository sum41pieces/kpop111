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
      sku: [],
    },
    categoryOptions: CATEGORY_OPTIONS,
    selectedCategories: [],
    categoryIndex: 0, // picker的value
    categoryLabel: '请选择分类', // picker显示的文本
    saving: false,
    coverImages: [],
    detailImages: [],
    originalImages: [],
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
      const normalizedImages = this.normalizeImages(product.images || []);
      const { coverImages, detailImages } = this.splitImages(normalizedImages);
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
        images: normalizedImages,
        sku: Array.isArray(product.sku) ? product.sku : [],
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
        coverImages,
        detailImages,
        originalImages: normalizedImages,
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

  normalizeImages(images = []) {
    if (!Array.isArray(images)) return [];
    return images
      .filter(img => img && (img.fileID || img.fileId))
      .map((img, idx) => ({
        fileID: img.fileID || img.fileId,
        type: img.type === 'cover' ? 'cover' : 'detail',
        order: img.order !== undefined ? img.order : idx,
        createdAt: img.createdAt || Date.now(),
      }))
      .sort((a, b) => a.order - b.order);
  },

  splitImages(images = []) {
    const coverImages = images.filter(i => i.type === 'cover');
    const detailImages = images.filter(i => i.type !== 'cover');
    return { coverImages, detailImages };
  },

  onCoverChange(e) {
    const { images = [], action, fileID } = e.detail || {};
    if (action === 'delete' && this.data.productId && fileID) {
      this.safeDeleteProductImage(fileID);
    }
    this.setData({ coverImages: images });
  },

  onCoverOnlyChange(e) {
    const fileID = e.detail;
    if (fileID) {
      this.setData({ coverImages: [{ fileID, type: 'cover', order: 0, createdAt: Date.now() }] });
    }
  },

  onDetailImagesChange(e) {
    const { images = [], action, fileID } = e.detail || {};
    if (action === 'delete' && this.data.productId && fileID) {
      this.safeDeleteProductImage(fileID);
    }
    this.setData({ detailImages: images });
  },

  onDetailImagesSort(e) {
    const images = e.detail.images || [];
    this.setData({ detailImages: images });
    if (this.data.productId) {
      const payload = this.mergeImages(images);
      this.safeSortImages(payload);
    }
  },

  validate() {
    const { title, price, stock } = this.data.form;
    const hasCover = (this.data.coverImages || []).length === 1;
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
    if (!hasCover) {
      wx.showToast({ title: '请上传封面图', icon: 'none' });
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
      const imagesCombined = this.mergeImages();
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
        images: imagesCombined,
        sku: Array.isArray(this.data.form.sku) ? this.data.form.sku : [],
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

      // 新建成功后补充 markUsed
      if (!this.data.productId && res.id) {
        await this.markAllUsed(res.id, imagesCombined);
      } else if (this.data.productId) {
        await this.markNewUsed(this.data.productId, imagesCombined, this.data.originalImages || []);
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

  mergeImages(detailOverride) {
    const cover = (this.data.coverImages || []).slice(0, 1).map((item) => ({
      fileID: item.fileID,
      type: 'cover',
      order: 0,
      createdAt: item.createdAt || Date.now(),
    }));
    const sourceDetails = detailOverride || this.data.detailImages || [];
    const details = sourceDetails.map((item, index) => ({
      fileID: item.fileID,
      type: 'detail',
      order: item.order !== undefined ? item.order : index,
      createdAt: item.createdAt || Date.now(),
    }));
    const merged = cover.concat(details.map((item, idx) => ({ ...item, order: idx + cover.length })));
    return merged;
  },

  async markAllUsed(productId, images = []) {
    const tasks = images.map(img => callFunction('image_markUsed', {
      fileId: img.fileID,
      type: 'products',
      id: productId,
    }));
    try {
      await Promise.all(tasks);
    } catch (err) {
      console.warn('markAllUsed warn', err);
    }
  },

  async markNewUsed(productId, newImages = [], oldImages = []) {
    const oldSet = new Set((oldImages || []).map(img => img.fileID));
    const needMark = (newImages || []).filter(img => img && img.fileID && !oldSet.has(img.fileID));
    if (!needMark.length) return;
    try {
      await Promise.all(needMark.map(img => callFunction('image_markUsed', {
        fileId: img.fileID,
        type: 'products',
        id: productId,
      })));
    } catch (err) {
      console.warn('markNewUsed warn', err);
    }
  },

  async safeDeleteProductImage(fileID) {
    try {
      await callFunction('admin_deleteProductImage', {
        productId: this.data.productId,
        fileID,
        deleteFromStorage: false,
      });
    } catch (err) {
      console.warn('safeDeleteProductImage warn', err);
    }
  },

  async safeSortImages(images) {
    try {
      await callFunction('admin_sortProductImages', {
        productId: this.data.productId,
        images,
      });
    } catch (err) {
      console.warn('safeSortImages warn', err);
    }
  },

  onSkuChange(e) {
    const { skus } = e.detail || {};
    this.setData({
      'form.sku': Array.isArray(skus) ? skus : [],
    });
  },

  goBack() {
    wx.navigateBack({ delta: 1 });
  },
});


