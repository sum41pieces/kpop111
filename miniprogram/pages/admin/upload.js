const { ensureAdmin, getCurrentOpenId } = require('../../utils/admin');

Page({
  data: {
    selectedImage: '',
    fileName: '',
    uploading: false,
    uploadResult: null,
  },

  async onLoad() {
    await ensureAdmin();
  },

  async onShow() {
    await ensureAdmin({ force: false, showToast: false });
  },

  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFile = res.tempFiles[0] || {};
        const tempFilePath = tempFile.tempFilePath || '';
        const fileName = tempFile.name || `image_${Date.now()}.jpg`;

        this.setData({
          selectedImage: tempFilePath,
          fileName,
          uploadResult: null,
        });
      },
      fail: (err) => {
        console.error('chooseImage error', err);
        wx.showToast({
          title: 'Choose image failed',
          icon: 'none',
        });
      },
    });
  },

  async uploadImage() {
    if (!this.data.selectedImage) {
      wx.showToast({
        title: 'Pick an image first',
        icon: 'none',
      });
      return;
    }

    if (this.data.uploading) return;

    this.setData({
      uploading: true,
      uploadResult: null,
    });

    try {
      const cloudPath = `images/${Date.now()}_${Math.random().toString(36).slice(2, 11)}.jpg`;
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: this.data.selectedImage,
      });

      if (!uploadRes.fileID) {
        throw new Error('Upload failed: fileID missing');
      }

      let openid = getCurrentOpenId();
      if (!openid) {
        const app = getApp();
        openid = await app.getOpenId();
        if (!openid) {
          throw new Error('Upload failed: openid missing');
        }
      }

      const saveRes = await wx.cloud.callFunction({
        name: 'saveImageInfo',
        data: {
          fileID: uploadRes.fileID,
          fileName: this.data.fileName,
          uploadTime: Date.now(),
          uploaderOpenid: openid,
        },
      });

      if (!(saveRes.result && saveRes.result.success)) {
        throw new Error(saveRes.result?.message || 'Save image info failed');
      }

      this.setData({
        uploadResult: {
          success: true,
          message: 'Upload succeeded',
          fileID: uploadRes.fileID,
        },
        uploading: false,
      });

      wx.showToast({
        title: 'Upload succeeded',
        icon: 'success',
      });

      setTimeout(() => {
        this.setData({
          selectedImage: '',
          fileName: '',
        });
      }, 3000);
    } catch (error) {
      console.error('uploadImage error', error);
      this.setData({
        uploadResult: {
          success: false,
          message: error.message || 'Upload failed, please retry',
        },
        uploading: false,
      });

      wx.showToast({
        title: 'Upload failed',
        icon: 'none',
      });
    }
  },
});
