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
          title: '选择图片失败',
          icon: 'none',
        });
      },
    });
  },

  async uploadImage() {
    if (!this.data.selectedImage) {
      wx.showToast({
        title: '请先选择图片',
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
        throw new Error('上传失败：缺少 fileID');
      }

      let openid = getCurrentOpenId();
      if (!openid) {
        const app = getApp();
        openid = await app.getOpenId();
        if (!openid) {
          throw new Error('上传失败：缺少 openid');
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
        throw new Error(saveRes.result?.message || '保存图片信息失败');
      }

      this.setData({
        uploadResult: {
          success: true,
          message: '上传成功',
          fileID: uploadRes.fileID,
        },
        uploading: false,
      });

      wx.showToast({
        title: '上传成功',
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
          message: error.message || '上传失败，请重试',
        },
        uploading: false,
      });

      wx.showToast({
        title: '上传失败',
        icon: 'none',
      });
    }
  },
});
