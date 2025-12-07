// pages/admin/upload.js
const { checkIsAdmin, getCurrentOpenId } = require('../../utils/admin');

Page({
  data: {
    selectedImage: '', // 选中的图片临时路径
    fileName: '', // 图片文件名
    uploading: false, // 是否正在上传
    uploadResult: null, // 上传结果
  },

  onLoad(options) {
    // 进入页面时检查是否为管理员
    this.checkAdminPermission();
  },

  onShow() {
    // 每次显示页面时重新检查管理员权限
    this.checkAdminPermission();
  },

  /**
   * 检查管理员权限
   * 如果不是管理员，强制跳转到首页
   */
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
  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        const fileName = res.tempFiles[0].name || `image_${Date.now()}.jpg`;
        
        this.setData({
          selectedImage: tempFilePath,
          fileName: fileName,
          uploadResult: null, // 清除之前的上传结果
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

  /**
   * 上传图片
   */
  async uploadImage() {
    if (!this.data.selectedImage) {
      wx.showToast({
        title: '请先选择图片',
        icon: 'none',
      });
      return;
    }

    if (this.data.uploading) {
      return;
    }

    this.setData({
      uploading: true,
      uploadResult: null,
    });

    try {
      // 1. 上传图片到云存储
      const cloudPath = `images/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.jpg`;
      
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: this.data.selectedImage,
      });

      if (!uploadRes.fileID) {
        throw new Error('上传失败，未返回文件ID');
      }

      // 2. 获取当前用户 openid
      let openid = getCurrentOpenId();
      if (!openid) {
        // 如果本地没有 openid，尝试重新获取
        const app = getApp();
        openid = await app.getOpenId();
        if (!openid) {
          throw new Error('获取用户信息失败');
        }
      }

      // 3. 调用云函数保存图片信息到数据库
      const saveRes = await wx.cloud.callFunction({
        name: 'saveImageInfo',
        data: {
          fileID: uploadRes.fileID,
          fileName: this.data.fileName,
          uploadTime: Date.now(),
          uploaderOpenid: openid,
        },
      });

      if (saveRes.result && saveRes.result.success) {
        this.setData({
          uploadResult: {
            success: true,
            message: '图片上传成功！',
            fileID: uploadRes.fileID,
          },
          uploading: false,
        });

        wx.showToast({
          title: '上传成功',
          icon: 'success',
        });

        // 清空选中的图片，方便继续上传
        setTimeout(() => {
          this.setData({
            selectedImage: '',
            fileName: '',
          });
        }, 3000);
      } else {
        throw new Error(saveRes.result?.message || '保存图片信息失败');
      }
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

