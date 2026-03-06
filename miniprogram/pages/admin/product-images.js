const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');

Page({
  data: {
    productId: '',
    productTitle: '',
    images: [],
    coverImage: null,
    detailImages: [],
    uploading: false,
    currentUploadType: 'detail',
  },

  async onLoad(options = {}) {
    const auth = await ensureAdmin();
    if (!auth) return;

    const { productId } = options;
    if (!productId) {
      wx.showToast({ title: 'Product ID is required', icon: 'none' });
      setTimeout(() => {
        wx.navigateBack({ delta: 1 });
      }, 1500);
      return;
    }

    this.setData({ productId });
    this.loadProductImages();
    this.loadProductInfo();
  },

  async loadProductInfo() {
    try {
      const res = await callFunction('public_getProduct', {
        productId: this.data.productId,
      });

      if (res.success && res.product) {
        const title = res.product.title || 'Product images';
        this.setData({ productTitle: title });
        wx.setNavigationBarTitle({ title });
      }
    } catch (error) {
      console.error('loadProductInfo error', error);
    }
  },

  async loadProductImages() {
    try {
      wx.showLoading({ title: 'Loading', mask: true });
      const res = await callFunction('public_getProduct', {
        productId: this.data.productId,
      });
      wx.hideLoading();

      if (res.success && res.product) {
        const images = res.product.images || [];
        const coverImage = images.find((img) => img.type === 'cover') || null;
        const detailImages = images
          .filter((img) => img.type === 'detail')
          .sort((a, b) => (a.order || 0) - (b.order || 0));

        this.setData({
          images,
          coverImage,
          detailImages,
        });
      }
    } catch (error) {
      wx.hideLoading();
      console.error('loadProductImages error', error);
      wx.showToast({ title: 'Load failed', icon: 'none' });
    }
  },

  onUploadTypeChange(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ currentUploadType: type });
  },

  async chooseImages() {
    if (this.data.uploading) return;

    try {
      const chooseRes = await wx.chooseImage({
        count: 9,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
      });

      if (chooseRes.tempFilePaths.length === 0) return;

      this.setData({ uploading: true });
      wx.showLoading({ title: 'Uploading', mask: true });

      for (const filePath of chooseRes.tempFilePaths) {
        await this.uploadSingleImage(filePath);
      }

      wx.hideLoading();
      this.setData({ uploading: false });
      wx.showToast({ title: 'Uploaded', icon: 'success' });
      this.loadProductImages();
    } catch (error) {
      wx.hideLoading();
      this.setData({ uploading: false });
      console.error('chooseImages error', error);
      wx.showToast({ title: 'Upload failed', icon: 'none' });
    }
  },

  async uploadSingleImage(filePath) {
    try {
      const productId = this.data.productId;
      const timestamp = Date.now();
      const random = Math.floor(Math.random() * 1000);
      const cloudPath = `products/${productId}/${timestamp}-${random}.jpg`;

      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath,
      });

      const res = await callFunction('admin_uploadProductImage', {
        productId,
        fileID: uploadRes.fileID,
        imageType: this.data.currentUploadType,
      });

      if (!res.success) {
        throw new Error(res.message || 'Upload failed');
      }
    } catch (error) {
      console.error('uploadSingleImage error', error);
      throw error;
    }
  },

  async deleteImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    if (!fileID) return;

    wx.showModal({
      title: 'Confirm delete',
      content: 'Delete this image?',
      success: async (modalRes) => {
        if (!modalRes.confirm) return;

        try {
          wx.showLoading({ title: 'Deleting', mask: true });
          const res = await callFunction('admin_deleteProductImage', {
            productId: this.data.productId,
            fileID,
            deleteFromStorage: false,
          });
          wx.hideLoading();

          if (!res.success) {
            throw new Error(res.message || 'Delete failed');
          }

          wx.showToast({ title: 'Deleted', icon: 'success' });
          this.loadProductImages();
        } catch (error) {
          wx.hideLoading();
          console.error('deleteImage error', error);
          wx.showToast({ title: error.message || 'Delete failed', icon: 'none' });
        }
      },
    });
  },

  async setCoverImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    if (!fileID) return;

    try {
      wx.showLoading({ title: 'Setting', mask: true });
      const res = await callFunction('admin_uploadProductImage', {
        productId: this.data.productId,
        fileID,
        imageType: 'cover',
      });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || 'Set cover failed');
      }

      wx.showToast({ title: 'Set as cover', icon: 'success' });
      this.loadProductImages();
    } catch (error) {
      wx.hideLoading();
      console.error('setCoverImage error', error);
      wx.showToast({ title: error.message || 'Set cover failed', icon: 'none' });
    }
  },

  async moveImageUp(e) {
    const index = e.currentTarget.dataset.index;
    if (index === 0) return;

    const detailImages = [...this.data.detailImages];
    [detailImages[index - 1], detailImages[index]] = [detailImages[index], detailImages[index - 1]];

    const images = detailImages.map((img, i) => ({
      ...img,
      order: i + 1,
    }));

    await this.updateImageOrder(images);
  },

  async moveImageDown(e) {
    const index = e.currentTarget.dataset.index;
    const detailImages = this.data.detailImages;
    if (index === detailImages.length - 1) return;

    const newImages = [...detailImages];
    [newImages[index], newImages[index + 1]] = [newImages[index + 1], newImages[index]];

    const images = newImages.map((img, i) => ({
      ...img,
      order: i + 1,
    }));

    await this.updateImageOrder(images);
  },

  async updateImageOrder(detailImages) {
    try {
      const coverImage = this.data.coverImage;
      const allImages = coverImage ? [coverImage, ...detailImages] : detailImages;

      wx.showLoading({ title: 'Sorting', mask: true });
      const res = await callFunction('admin_sortProductImages', {
        productId: this.data.productId,
        images: allImages,
      });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || 'Sort failed');
      }

      this.setData({ detailImages });
    } catch (error) {
      wx.hideLoading();
      console.error('updateImageOrder error', error);
      wx.showToast({ title: error.message || 'Sort failed', icon: 'none' });
      this.loadProductImages();
    }
  },
});
