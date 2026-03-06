const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');

const CATEGORY_OPTIONS = [
  { label: 'K-Pop Album', value: 'K-Pop Album' },
  { label: 'Merch', value: 'Merch' },
  { label: 'Lightstick', value: 'Lightstick' },
  { label: 'Photo Book', value: 'Photo Book' },
  { label: 'Limited', value: 'Limited' },
  { label: 'Pre-Order', value: 'Pre-Order' },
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
      price: '',  // 闂備礁鎲￠〃鍡椕洪幋鐘电闁告稑鐡ㄩ弲顒佹叏濮楀棗澧悽顖涱殜閺屻劌鈽夊Ο鐓庮暫婵犫拃鍛ョ紒顔规櫊椤㈡稑鈽夊▎灞剧亙缂傚倷璁查崑鎾绘煟濮橆剦鍤熺紒鈧?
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
    categoryIndex: 0, // picker闂備焦鐪归崝灞炬櫠濮掓悋ue
    categoryLabel: '璇烽€夋嫨鍒嗙被',
    saving: false,
    detailImages: [],
    originalImages: [],
  },

  async onLoad(options = {}) {
    const auth = await ensureAdmin();
    if (!auth) return;
    const { productId, mode = 'create' } = options;
    this.setData({
      mode,
      productId: productId || '',
    });
    if (productId) {
      wx.setNavigationBarTitle({ title: 'Edit product' });
      this.fetchDetail(productId);
    } else {
      wx.setNavigationBarTitle({ title: 'Create product' });
    }
  },

  async fetchDetail(productId) {
    try {
      wx.showLoading({ title: 'Loading', mask: true });
      const res = await callFunction('public_getProduct', { productId });
      wx.hideLoading();
      if (!res.success || !res.product) {
        wx.showToast({ title: 'Load failed', icon: 'none' });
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
        price: product.price ? String(product.price / 100) : '', // 闂備礁鎲＄敮鎺懳涘鍏犲綊宕卞☉妯碱槯?        cost: product.cost ? String(product.cost / 100) : '',
        stock: String(product.stock || ''),
        is_presale: product.is_presale || false,
        presale_date: product.presale_date || '',
        published: product.published || false,
        images: normalizedImages,
        sku: Array.isArray(product.sku) ? product.sku : [],
      };
      // 闂佽崵濮崇欢銈囨閺囥垺鍋╁┑鐘宠壘缁€鍡涙煕閳╁啰鎳嗘い顐缁辨帗绗熼崹顔句患缂備焦澧庨弲鐘茬暦椤忓棔娌柛鎾楀啰浼囩紓?      const categoryIndex = form.categories.length > 0
        ? CATEGORY_OPTIONS.findIndex(opt => opt.value === form.categories[0])
        : 0;
      const categoryLabel = form.categories.length > 0 && categoryIndex >= 0
        ? CATEGORY_OPTIONS[categoryIndex].label
        : '璇烽€夋嫨鍒嗙被';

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
      wx.showToast({ title: 'Load failed', icon: 'none' });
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
    // 濠电姰鍨奸崺鏍х暆閹间礁鐒垫い鎺嗗亾妞わ富鍨跺畷瑙勬償閿濆洤鏆楁繛鏉戝悑閻熝呯矆閸曨厾纾奸柣姗嗗亜娴滈箖姊洪崨濠勫闁绘绮嶉弲璺何旈崨顔芥珫闁诲繒鍋犲Λ鍕暜閵夆晜鐓涢柍褜鍓熼、娑樷槈濡吋啸闂備礁鎲￠〃鍡椕洪悢鐓庣劦妞ゆ巻鍋撴い褉鍋撶紓?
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
      wx.showToast({ title: 'Enter product title', icon: 'none' });
      return false;
    }
    if (price === '' || Number(price) < 0) {
      wx.showToast({ title: 'Enter valid price', icon: 'none' });
      return false;
    }
    if (stock === '' || Number(stock) < 0) {
      wx.showToast({ title: 'Enter valid stock', icon: 'none' });
      return false;
    }
    if (!hasCover) {
      wx.showToast({ title: 'Upload one cover image', icon: 'none' });
      return false;
    }
    return true;
  },

  async submit() {
    if (this.data.saving) return;
    if (!this.validate()) return;

    try {
      this.setData({ saving: true });

      // 闂備礁鎼鍛偓姘煎墰缁辨捇骞樼拠鑼焾闂佺硶鍓濋〃鍡涘箚閸岀偞鐓涘ù锝呮惈椤ｈ偐鈧鎸风欢姘跺极瀹ュ閱囬柕蹇婃櫅閸撱劑姊洪崨濠呭闁绘锕缁樼附椤★箟ema闂?      const imagesCombined = this.mergeImages();
      const productData = {
        title: this.data.form.title.trim(),
        subtitle: this.data.form.subtitle || '',
        description: this.data.form.description || '',
        categories: this.data.form.categories || [],
        tags: this.data.form.tags || [],
        price: Math.round(Number(this.data.form.price) * 100), // 闂備胶顭堢换鎰板疮閸愯褰掑幢濞戞顦?        cost: this.data.form.cost ? Math.round(Number(this.data.form.cost) * 100) : 0,
        stock: Number(this.data.form.stock) || 0,
        is_presale: this.data.form.is_presale || false,
        presale_date: this.data.form.presale_date || null,
        images: imagesCombined,
        sku: Array.isArray(this.data.form.sku) ? this.data.form.sku : [],
        published: this.data.form.published || false,
      };

      let res;
      if (this.data.productId) {
        // 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鐘叉搐閻ゎ噣鏌涢埄鍐炬畷闁?
        res = await callFunction('admin_updateProduct', {
          productId: this.data.productId,
          productData: productData,
        }, { loading: true, loadingText: 'Saving' });
      } else {
        // 闂備礁鎲＄敮妤冪矙閹寸姷纾介柟鎹愵嚙閻ゎ噣鏌涢埄鍐炬畷闁?
        res = await callFunction('admin_createProduct', {
          productData: productData,
        }, { loading: true, loadingText: 'Saving' });
      }

      if (!res.success) {
        throw new Error(res.message || 'Save failed');
      }

      // 闂備礁鎼崐鐟邦熆濡偐纾介柟鎹愵嚙缁狅綁鏌熼柇锕€澧い顐ゅ█閺屾稑顫濋浣告敪闁芥鍠栭弻?markUsed
      if (!this.data.productId && res.id) {
        await this.markAllUsed(res.id, imagesCombined);
      } else if (this.data.productId) {
        await this.markNewUsed(this.data.productId, imagesCombined, this.data.originalImages || []);
      }

      wx.showToast({ title: 'Saved', icon: 'success' });
      setTimeout(() => {
        wx.navigateBack();
      }, 400);
    } catch (error) {
      console.error('submit error', error);
      wx.showToast({ title: error.message || 'Save failed', icon: 'none' });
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

