// components/image-picker/image-picker.js
const { callFunction } = require('../../utils/request');

Component({
  properties: {
    value: {
      type: Array,
      value: [],
    },
    mode: {
      type: String,
      value: 'detail', // 'cover' | 'detail'
    },
    module: {
      type: String,
      value: 'products', // products | banners | posts | avatars | others
    },
    bizId: {
      type: String,
      value: '',
    },
    autoMarkUsed: {
      type: Boolean,
      value: true,
    },
    autoRemoveUsed: {
      type: Boolean,
      value: true,
    },
  },

  data: {
    list: [],
  },

  lifetimes: {
    attached() {
      this.syncFromValue();
    },
    observers: {
      'value': function () {
        this.syncFromValue();
      },
    },
  },

  methods: {
    syncFromValue() {
      const list = (this.properties.value || []).map((item, index) => ({
        fileID: item.fileID || item.fileId || item.url || '',
        type: item.type || this.properties.mode,
        order: item.order !== undefined ? item.order : index,
        createdAt: item.createdAt || Date.now(),
      })).filter(i => i.fileID);
      this.setData({ list });
    },

    async handleAdd() {
      try {
        const chooseRes = await wx.chooseImage({ count: 1, sizeType: ['compressed'] });
        const filePath = chooseRes.tempFilePaths[0];
        
        // 获取文件信息
        const fileInfo = await wx.getFileInfo({ filePath });
        const fileSize = fileInfo.size;
        const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
        
        // 文件大小校验
        if (fileSize > MAX_FILE_SIZE) {
          wx.showToast({ 
            title: `文件大小超过限制（最大${MAX_FILE_SIZE / 1024 / 1024}MB）`, 
            icon: 'none' 
          });
          return;
        }

        // 获取文件扩展名判断MIME类型
        const ext = filePath.split('.').pop().toLowerCase();
        const allowedExts = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
        if (!allowedExts.includes(ext)) {
          wx.showToast({ 
            title: '不支持的文件类型，仅支持 JPG、PNG、GIF、WEBP', 
            icon: 'none' 
          });
          return;
        }

        const mimeTypeMap = {
          'jpg': 'image/jpeg',
          'jpeg': 'image/jpeg',
          'png': 'image/png',
          'gif': 'image/gif',
          'webp': 'image/webp',
        };
        const mimeType = mimeTypeMap[ext] || 'image/jpeg';

        const cloudPath = `${this.properties.module || 'assets'}/${this.properties.bizId || 'temp'}/${Date.now()}-${Math.floor(Math.random() * 1000)}.${ext}`;
        wx.showLoading({ title: '上传中', mask: true });
        const uploadRes = await wx.cloud.uploadFile({ cloudPath, filePath });
        wx.hideLoading();

        const fileID = uploadRes.fileID;
        // 登记（传递文件大小和MIME类型）
        await callFunction('image_upload', { 
          fileId: fileID, 
          type: this.properties.module, 
          ownerId: this.properties.bizId || null,
          fileSize,
          mimeType,
          ts: Date.now(),
        });
        // markUsed 仅在有 bizId 且允许自动标记时
        if (this.properties.bizId && this.properties.autoMarkUsed) {
          await callFunction('image_markUsed', { fileId: fileID, type: this.properties.module === 'products' ? 'products' : this.properties.module, id: this.properties.bizId });
        }

        const list = this.data.list.slice();
        const newItem = {
          fileID,
          type: this.properties.mode,
          order: list.length,
          createdAt: Date.now(),
        };
        if (this.properties.mode === 'cover') {
          const replaced = list.length ? list[0].fileID : null;
          list.splice(0, list.length, newItem);
          if (replaced && this.properties.bizId && this.properties.autoRemoveUsed) {
            await callFunction('image_removeUsed', { fileId: replaced, type: this.properties.module === 'products' ? 'products' : this.properties.module, id: this.properties.bizId });
          }
          this.triggerEvent('coverchange', newItem.fileID);
        } else {
          list.push(newItem);
        }
        this.setData({ list });
        this.emitChange('add', fileID);
      } catch (err) {
        wx.hideLoading();
        console.error('handleAdd error', err);
        wx.showToast({ title: '上传失败', icon: 'none' });
      }
    },

    async handleReplace(e) {
      const fileID = e.currentTarget.dataset.fileid;
      const index = this.data.list.findIndex(i => i.fileID === fileID);
      if (index < 0) return;
      try {
        const chooseRes = await wx.chooseImage({ count: 1, sizeType: ['compressed'] });
        const filePath = chooseRes.tempFilePaths[0];
        const cloudPath = `${this.properties.module || 'assets'}/${this.properties.bizId || 'temp'}/${Date.now()}-${Math.floor(Math.random() * 1000)}.jpg`;
        wx.showLoading({ title: '上传中', mask: true });
        const uploadRes = await wx.cloud.uploadFile({ cloudPath, filePath });
        wx.hideLoading();
        const newFileID = uploadRes.fileID;

        await callFunction('image_upload', { fileId: newFileID, type: this.properties.module, ownerId: this.properties.bizId || null });
        if (this.properties.bizId && this.properties.autoMarkUsed) {
          await callFunction('image_markUsed', { fileId: newFileID, type: this.properties.module === 'products' ? 'products' : this.properties.module, id: this.properties.bizId });
        }
        if (this.properties.bizId && this.properties.autoRemoveUsed) {
          await callFunction('image_removeUsed', { fileId, type: this.properties.module === 'products' ? 'products' : this.properties.module, id: this.properties.bizId });
        }

        const list = this.data.list.slice();
        list[index] = {
          ...list[index],
          fileID: newFileID,
          createdAt: list[index].createdAt || Date.now(),
        };
        this.setData({ list });
        if (this.properties.mode === 'cover') {
          this.triggerEvent('coverchange', newFileID);
        }
        this.emitChange('replace', newFileID);
      } catch (err) {
        wx.hideLoading();
        console.error('handleReplace error', err);
        wx.showToast({ title: '替换失败', icon: 'none' });
      }
    },

    async handleDelete(e) {
      const fileID = e.currentTarget.dataset.fileid;
      const list = this.data.list.filter(i => i.fileID !== fileID).map((item, idx) => ({ ...item, order: idx }));
      this.setData({ list });
      // 删除引用：仅在允许自动处理时调用，产品页由父组件先行调用 admin_deleteProductImage
      if (this.properties.bizId && this.properties.autoRemoveUsed) {
        try {
          await callFunction('image_removeUsed', { fileId: fileID, type: this.properties.module === 'products' ? 'products' : this.properties.module, id: this.properties.bizId });
        } catch (err) {
          console.warn('removeUsed warn', err);
        }
      }
      this.emitChange('delete', fileID);
    },

    moveUp(e) {
      const idx = Number(e.currentTarget.dataset.index);
      if (idx <= 0) return;
      const list = this.data.list.slice();
      [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
      this.recalcOrder(list);
    },

    moveDown(e) {
      const idx = Number(e.currentTarget.dataset.index);
      const list = this.data.list.slice();
      if (idx >= list.length - 1) return;
      [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
      this.recalcOrder(list);
    },

    recalcOrder(list) {
      const reordered = list.map((item, index) => ({ ...item, order: index }));
      this.setData({ list: reordered });
      this.emitChange('sort', null, reordered);
      this.triggerEvent('sort', { images: reordered });
    },

    emitChange(action, fileID, listOverride) {
      const images = (listOverride || this.data.list).map((item, index) => ({
        fileID: item.fileID,
        type: item.type || this.properties.mode,
        order: item.order !== undefined ? item.order : index,
        createdAt: item.createdAt || Date.now(),
      }));
      this.triggerEvent('change', { images, action, fileID });
      if (this.properties.mode === 'cover' && images.length) {
        this.triggerEvent('coverchange', images[0].fileID);
      }
      if (action === 'sort') {
        this.triggerEvent('onSort', { images });
      }
    },

    handleSelectCenter() {
      wx.showToast({ title: '图片中心入口待上线', icon: 'none' });
    },
  },
});

