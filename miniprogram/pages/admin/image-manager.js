// pages/admin/image-manager.js
// 后台图片上传和管理页面（全新版本）

const { checkIsAdmin } = require('../../utils/admin');
const { callFunction } = require('../../utils/request');

Page({
  data: {
    // 上传相关
    selectedImages: [], // 选中的图片 [{path, name}]
    uploading: false,
    
    // 用途选择
    targetType: 'banner', // 'banner' | 'hot_pick' | 'new_release' | 'product'
    targetOptions: [
      { label: '首页轮播图', value: 'banner' },
      { label: 'Hot Picks', value: 'hot_pick' },
      { label: '新品推荐', value: 'new_release' },
      { label: '产品主图', value: 'product_main' },
      { label: '产品详情图', value: 'product_detail' },
    ],
    targetIndex: 0,
    
    // Banner 选项
    bannerTitle: '',
    bannerLinkPage: '',
    bannerSort: 0,
    
    // 产品选择
    productSearchKeyword: '',
    searchedProducts: [],
    selectedProductId: '',
    selectedProductName: '',
    
    // 管理 Tabs
    currentTab: 0,
    managementTabs: ['Banners', 'Hot Picks', '新品推荐', '产品管理'],
    
    // 数据列表
    bannersList: [],
    hotPicksList: [],
    newReleasesList: [],
    productsList: [],
  },

  onLoad() {
    this.checkAdminPermission();
    this.loadBanners();
    this.loadHotPicks();
    this.loadNewReleases();
    this.loadProducts();
  },

  onShow() {
    this.checkAdminPermission();
  },

  checkAdminPermission() {
    const isAdmin = checkIsAdmin();
    if (!isAdmin) {
      wx.showToast({
        title: '无权限访问',
        icon: 'none',
        duration: 2000,
      });
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/home/home',
        });
      }, 2000);
    }
  },

  /**
   * 选择图片
   */
  chooseImages() {
    wx.chooseMedia({
      count: 6,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const images = res.tempFiles.map((file, index) => ({
          path: file.tempFilePath,
          name: file.name || `image_${Date.now()}_${index}.jpg`,
        }));
        this.setData({
          selectedImages: images,
        });
      },
      fail: (err) => {
        console.error('chooseImages error', err);
        wx.showToast({
          title: '选择图片失败',
          icon: 'none',
        });
      },
    });
  },

  /**
   * 移除选中的图片
   */
  removeSelectedImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.selectedImages;
    images.splice(index, 1);
    this.setData({
      selectedImages: images,
    });
  },

  /**
   * 用途选择改变
   */
  onTargetChange(e) {
    const index = parseInt(e.detail.value);
    const target = this.data.targetOptions[index].value;
    this.setData({
      targetIndex: index,
      targetType: target,
      selectedProductId: '', // 重置产品选择
      searchedProducts: [],
    });
  },

  /**
   * 产品搜索输入
   */
  onProductSearchInput(e) {
    this.setData({
      productSearchKeyword: e.detail.value,
    });
  },

  /**
   * 搜索产品
   */
  async searchProduct() {
    const keyword = this.data.productSearchKeyword.trim();
    if (!keyword) {
      wx.showToast({
        title: '请输入搜索关键词',
        icon: 'none',
      });
      return;
    }

    try {
      wx.showLoading({ title: '搜索中...' });
      const res = await callFunction('products', {
        page: 1,
        pageSize: 20,
      });

      if (res.success && res.data) {
        // 简单过滤（实际应该用云函数搜索）
        const filtered = res.data.filter(p => 
          p.name && p.name.includes(keyword) ||
          p._id && p._id.includes(keyword)
        );
        this.setData({
          searchedProducts: filtered,
        });
      }
    } catch (e) {
      console.error('searchProduct error', e);
      wx.showToast({
        title: '搜索失败',
        icon: 'none',
      });
    } finally {
      wx.hideLoading();
    }
  },

  /**
   * 选择产品
   */
  selectProduct(e) {
    const { id, name } = e.currentTarget.dataset;
    this.setData({
      selectedProductId: id,
      selectedProductName: name,
    });
  },

  /**
   * Banner 选项输入
   */
  onBannerTitleInput(e) {
    this.setData({ bannerTitle: e.detail.value });
  },
  onBannerLinkPageInput(e) {
    this.setData({ bannerLinkPage: e.detail.value });
  },
  onBannerSortInput(e) {
    this.setData({ bannerSort: parseInt(e.detail.value) || 0 });
  },

  /**
   * 上传并分配图片
   */
  async uploadAndAssign() {
    if (this.data.selectedImages.length === 0) {
      wx.showToast({
        title: '请先选择图片',
        icon: 'none',
      });
      return;
    }

    // 验证产品选择（如果是产品相关）
    if (this.data.targetType.includes('product') && !this.data.selectedProductId) {
      wx.showToast({
        title: '请先选择产品',
        icon: 'none',
      });
      return;
    }

    // 验证产品选择（如果是 hot_pick 或 new_release）
    if ((this.data.targetType === 'hot_pick' || this.data.targetType === 'new_release') && !this.data.selectedProductId) {
      wx.showToast({
        title: '请先选择产品',
        icon: 'none',
      });
      return;
    }

    this.setData({ uploading: true });

    try {
      let successCount = 0;
      let failCount = 0;

      // 逐个上传图片
      for (const image of this.data.selectedImages) {
        try {
          // 1. 上传到云存储
          const cloudPath = `images/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.jpg`;
          const uploadRes = await wx.cloud.uploadFile({
            cloudPath: cloudPath,
            filePath: image.path,
          });

          if (!uploadRes.fileID) {
            throw new Error('上传到云存储失败');
          }

          // 2. 构建 options
          const options = {};
          const target = this.data.targetType;

          if (target === 'banner') {
            options.title = this.data.bannerTitle;
            options.link_page = this.data.bannerLinkPage;
            options.sort = this.data.bannerSort;
            options.enabled = true;
          } else if (target === 'hot_pick' || target === 'new_release') {
            options.productId = this.data.selectedProductId;
            options.sort = 0;
            options.enabled = true;
          } else if (target === 'product_main') {
            options.productId = this.data.selectedProductId;
            options.slot = 'main';
          } else if (target === 'product_detail') {
            options.productId = this.data.selectedProductId;
            options.slot = 'detail';
          }

          // 3. 调用 uploadImage 云函数（会自动保存到对应集合）
          const res = await callFunction('uploadImage', {
            fileID: uploadRes.fileID,
            fileName: image.name,
            target: target === 'product_main' || target === 'product_detail' ? 'product' : target,
            options: options,
          });

          if (res.success) {
            successCount++;
          } else {
            failCount++;
            console.error('uploadImage failed:', res.message);
          }
        } catch (error) {
          failCount++;
          console.error('upload single image error:', error);
        }
      }

      // 显示结果
      if (successCount > 0) {
        wx.showToast({
          title: `成功上传${successCount}张`,
          icon: 'success',
        });
      }
      if (failCount > 0) {
        wx.showToast({
          title: `${failCount}张上传失败`,
          icon: 'none',
        });
      }

      // 清空选择
      this.setData({
        selectedImages: [],
        bannerTitle: '',
        bannerLinkPage: '',
        bannerSort: 0,
        selectedProductId: '',
        selectedProductName: '',
        productSearchKeyword: '',
        searchedProducts: [],
      });

      // 刷新列表
      this.loadBanners();
      this.loadHotPicks();
      this.loadNewReleases();
      this.loadProducts();
    } catch (error) {
      console.error('uploadAndAssign error', error);
      wx.showToast({
        title: error.message || '上传失败',
        icon: 'none',
      });
    } finally {
      this.setData({ uploading: false });
    }
  },

  /**
   * 加载 Banners
   */
  async loadBanners() {
    try {
      const res = await callFunction('adminGetBanners', {}, {
        loading: false,
        toastError: false,
      });

      if (res.success) {
        this.setData({ bannersList: res.data || [] });
      } else {
        this.setData({ bannersList: [] });
      }
    } catch (e) {
      console.error('loadBanners error', e);
      this.setData({ bannersList: [] });
    }
  },

  /**
   * 加载 Hot Picks
   */
  async loadHotPicks() {
    try {
      const res = await callFunction('adminGetHotPicks', {}, {
        loading: false,
        toastError: false,
      });

      if (res.success) {
        this.setData({ hotPicksList: res.data || [] });
      } else {
        this.setData({ hotPicksList: [] });
      }
    } catch (e) {
      console.error('loadHotPicks error', e);
      this.setData({ hotPicksList: [] });
    }
  },

  /**
   * 加载 New Releases
   */
  async loadNewReleases() {
    try {
      const res = await callFunction('adminGetNewArrivals', {}, {
        loading: false,
        toastError: false,
      });

      if (res.success) {
        this.setData({ newReleasesList: res.data || [] });
      } else {
        this.setData({ newReleasesList: [] });
      }
    } catch (e) {
      console.error('loadNewReleases error', e);
      this.setData({ newReleasesList: [] });
    }
  },

  /**
   * 加载产品列表
   */
  async loadProducts() {
    try {
      const res = await callFunction('products', {
        page: 1,
        pageSize: 100,
      });

      if (res.success) {
        this.setData({ productsList: res.data || [] });
      } else {
        this.setData({ productsList: [] });
      }
    } catch (e) {
      console.error('loadProducts error', e);
      this.setData({ productsList: [] });
    }
  },

  /**
   * 切换 Tab
   */
  switchTab(e) {
    const index = parseInt(e.currentTarget.dataset.index);
    this.setData({
      currentTab: index,
    });
  },

  /**
   * 切换产品上下架
   */
  async toggleProductStatus(e) {
    const productId = e.currentTarget.dataset.id;
    const product = this.data.productsList.find(p => p._id === productId);
    if (!product) return;

    const newStatus = !product.isActive;

    try {
      wx.showLoading({ title: '更新中...' });
      const res = await callFunction('updateProduct', {
        productId: productId,
        isActive: newStatus,
      });

      if (res.success) {
        wx.showToast({
          title: newStatus ? '已上架' : '已下架',
          icon: 'success',
        });
        this.loadProducts();
      } else {
        wx.showToast({
          title: res.message || '更新失败',
          icon: 'none',
        });
      }
    } catch (error) {
      console.error('toggleProductStatus error', error);
      wx.showToast({
        title: '更新失败',
        icon: 'none',
      });
    } finally {
      wx.hideLoading();
    }
  },
});
