// pages/admin/product-images.js
// 商品图片管理页面（支持多图上传、排序、删除）

const { callFunction } = require('../../utils/request');
const { checkIsAdmin } = require('../../utils/admin');

Page({
  data: {
    productId: '',
    productTitle: '',
    images: [], // [{fileID, type, order}]
    coverImage: null, // 封面图
    detailImages: [], // 详情图列表
    uploading: false,
    currentUploadType: 'detail', // 'cover' | 'detail'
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

    const { productId } = options;
    if (!productId) {
      wx.showToast({ title: '商品ID不能为空', icon: 'none' });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
      return;
    }

    this.setData({ productId });
    this.loadProductImages();
    this.loadProductInfo();
  },

  /**
   * 加载商品信息
   */
  async loadProductInfo() {
    try {
      const res = await callFunction('public_getProduct', {
        productId: this.data.productId,
      });
      if (res.success && res.product) {
        this.setData({
          productTitle: res.product.title || '商品图片管理',
        });
        wx.setNavigationBarTitle({
          title: res.product.title || '商品图片管理',
        });
      }
    } catch (error) {
      console.error('loadProductInfo error', error);
    }
  },

  /**
   * 加载商品图片
   */
  async loadProductImages() {
    try {
      wx.showLoading({ title: '加载中', mask: true });
      const res = await callFunction('public_getProduct', {
        productId: this.data.productId,
      });
      wx.hideLoading();

      if (res.success && res.product) {
        const images = res.product.images || [];
        const coverImage = images.find(img => img.type === 'cover') || null;
        const detailImages = images
          .filter(img => img.type === 'detail')
          .sort((a, b) => (a.order || 0) - (b.order || 0));

        this.setData({
          images: images,
          coverImage: coverImage,
          detailImages: detailImages,
        });
      }
    } catch (error) {
      wx.hideLoading();
      console.error('loadProductImages error', error);
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  /**
   * 选择上传类型
   */
  onUploadTypeChange(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ currentUploadType: type });
  },

  /**
   * 选择图片（多选）
   */
  async chooseImages() {
    if (this.data.uploading) return;

    try {
      const chooseRes = await wx.chooseImage({
        count: 9, // 最多9张
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
      });

      if (chooseRes.tempFilePaths.length === 0) return;

      this.setData({ uploading: true });
      wx.showLoading({ title: '上传中...', mask: true });

      // 逐个上传
      for (const filePath of chooseRes.tempFilePaths) {
        await this.uploadSingleImage(filePath);
      }

      wx.hideLoading();
      this.setData({ uploading: false });
      wx.showToast({ title: '上传成功', icon: 'success' });
      this.loadProductImages(); // 重新加载
    } catch (error) {
      wx.hideLoading();
      this.setData({ uploading: false });
      console.error('chooseImages error', error);
      wx.showToast({ title: '上传失败', icon: 'none' });
    }
  },

  /**
   * 上传单张图片
   */
  async uploadSingleImage(filePath) {
    try {
      // 1. 上传到云存储
      const productId = this.data.productId;
      const timestamp = Date.now();
      const random = Math.floor(Math.random() * 1000);
      const cloudPath = `products/${productId}/${timestamp}-${random}.jpg`;

      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath,
      });

      // 2. 调用云函数写入数据库
      const imageType = this.data.currentUploadType;
      const res = await callFunction('admin_uploadProductImage', {
        productId: productId,
        fileID: uploadRes.fileID,
        imageType: imageType,
      });

      if (!res.success) {
        throw new Error(res.message || '上传失败');
      }
    } catch (error) {
      console.error('uploadSingleImage error', error);
      throw error;
    }
  },

  /**
   * 删除图片
   */
  async deleteImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    if (!fileID) return;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这张图片吗？',
      success: async (modalRes) => {
        if (modalRes.confirm) {
          try {
            wx.showLoading({ title: '删除中', mask: true });
            const res = await callFunction('admin_deleteProductImage', {
              productId: this.data.productId,
              fileID: fileID,
              deleteFromStorage: false, // 暂不删除云存储文件
            });
            wx.hideLoading();

            if (res.success) {
              wx.showToast({ title: '删除成功', icon: 'success' });
              this.loadProductImages(); // 重新加载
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
   * 设置封面图
   */
  async setCoverImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    if (!fileID) return;

    try {
      wx.showLoading({ title: '设置中', mask: true });
      const res = await callFunction('admin_uploadProductImage', {
        productId: this.data.productId,
        fileID: fileID,
        imageType: 'cover',
      });
      wx.hideLoading();

      if (res.success) {
        wx.showToast({ title: '设置成功', icon: 'success' });
        this.loadProductImages(); // 重新加载
      } else {
        throw new Error(res.message || '设置失败');
      }
    } catch (error) {
      wx.hideLoading();
      console.error('setCoverImage error', error);
      wx.showToast({ title: error.message || '设置失败', icon: 'none' });
    }
  },

  /**
   * 上移图片
   */
  async moveImageUp(e) {
    const index = e.currentTarget.dataset.index;
    if (index === 0) return; // 已经是第一个

    const detailImages = [...this.data.detailImages];
    [detailImages[index - 1], detailImages[index]] = [detailImages[index], detailImages[index - 1]];

    // 更新order
    const images = detailImages.map((img, i) => ({
      ...img,
      order: i + 1,
    }));

    await this.updateImageOrder(images);
  },

  /**
   * 下移图片
   */
  async moveImageDown(e) {
    const index = e.currentTarget.dataset.index;
    const detailImages = this.data.detailImages;
    if (index === detailImages.length - 1) return; // 已经是最后一个

    const newImages = [...detailImages];
    [newImages[index], newImages[index + 1]] = [newImages[index + 1], newImages[index]];

    // 更新order
    const images = newImages.map((img, i) => ({
      ...img,
      order: i + 1,
    }));

    await this.updateImageOrder(images);
  },

  /**
   * 更新图片排序
   */
  async updateImageOrder(detailImages) {
    try {
      // 合并封面图和详情图
      const coverImage = this.data.coverImage;
      const allImages = coverImage ? [coverImage, ...detailImages] : detailImages;

      wx.showLoading({ title: '排序中', mask: true });
      const res = await callFunction('admin_sortProductImages', {
        productId: this.data.productId,
        images: allImages,
      });
      wx.hideLoading();

      if (res.success) {
        this.setData({ detailImages: detailImages });
      } else {
        throw new Error(res.message || '排序失败');
      }
    } catch (error) {
      wx.hideLoading();
      console.error('updateImageOrder error', error);
      wx.showToast({ title: error.message || '排序失败', icon: 'none' });
      this.loadProductImages(); // 重新加载恢复
    }
  },
});



