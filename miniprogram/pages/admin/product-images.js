// pages/admin/product-images.js
// 闂備礁鎽滈崰搴∥涘Δ鍛鐟滄柨鐣烽崼鏇炵鐟滃秹銆傞懡銈囩＜闁绘瑥鎳愮壕鍧楁煙椤旂》鏀婚柕鍥у閹粙宕ㄦ繝鍐︹偓鍐⒑閹稿海鈽夐柣妤€锕顐︻敋閳ь剟鐛幇顓熷闁告挸寮堕埢濂告⒑閹肩偛鍔氱憸鎵仧缁參宕掑☉姗嗗殼闂佺粯锕╅崰鎺楀磻閹惧瓨濯撮柣鐔稿閻熲晠鏌熼崗鍏肩稇缂佽鐗撻崺鈧い鎴ｆ硶椤︼箓鏌涢妸銉хШ婵﹣绮欐俊鎯扮疀閺囩媭妲?

const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');

Page({
  data: {
    productId: '',
    productTitle: '',
    images: [], // [{fileID, type, order}]
    coverImage: null, // 闂佽绻愮换瀣濮橆剦鐒藉ù鍏兼綑閻?
    detailImages: [], // 闂佽崵濮村ù鍕⒔閸曨垰纾块煫鍥ㄧ☉閻愬﹪鏌熼鍡楀暟娴犳岸鏌?
    uploading: false,
    currentUploadType: 'detail', // 'cover' | 'detail'
  },

  async onLoad(options = {}) {
    const auth = await ensureAdmin();
    if (!auth) return;

    const { productId } = options;
    if (!productId) {
      wx.showToast({ title: 'Product ID is required', icon: 'none' });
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
   * 闂備礁鎲″缁樻叏閹灐褰掑炊椤掆偓閻ゎ噣鏌涢埄鍐炬畷闁诡垰鍊歌彁闁搞儻绲芥晶鎻捗?
   */
  async loadProductInfo() {
    try {
      const res = await callFunction('public_getProduct', {
        productId: this.data.productId,
      });
      if (res.success && res.product) {
        this.setData({
          productTitle: res.product.title || 'Product images',
        });
        wx.setNavigationBarTitle({
          title: res.product.title || 'Product images',
        });
      }
    } catch (error) {
      console.error('loadProductInfo error', error);
    }
  },

  /**
   * 闂備礁鎲″缁樻叏閹灐褰掑炊椤掆偓閻ゎ噣鏌涢埄鍐炬畷闁诡垰鍊块弻娑㈠Ψ閵夈儮鎸冩繝?
   */
  async loadProductImages() {
    try {
      wx.showLoading({ title: 'Loading', mask: true });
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
      wx.showToast({ title: 'Load failed', icon: 'none' });
    }
  },

  /**
   * 闂傚倷绶￠崑鍕囬幍顔瑰亾濮樸儱濡界紒瀣槹缁绘繃鎷呴搹鐟扳偓鐐电磽娓氬洤浜い鏇嗗洦鍊?
   */
  onUploadTypeChange(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ currentUploadType: type });
  },

  /**
   * 闂傚倷绶￠崑鍕囬幍顔瑰亾濮樸儱濮傜€规洖鐖煎畷婊嗩槻妞わ絽顭烽弻銊モ槈濡厧顣哄銈忕畱濞硷繝寮婚崨顔肩窞婵炴垶姘ㄩˇ?
   */
  async chooseImages() {
    if (this.data.uploading) return;

    try {
      const chooseRes = await wx.chooseImage({
        count: 9, // 闂備礁鎼悧鍐磻閹炬剚鐔?闁?
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
      });

      if (chooseRes.tempFilePaths.length === 0) return;

      this.setData({ uploading: true });
      wx.showLoading({ title: '濠电偞鍨堕幐鎼佹晝閿濆洦顫曢柤鍝ユ暩閳?..', mask: true });

      // 闂傚倷绶￠崑鍛村礉閹烘鐓傛繝濠傚閳绘柨鈹戦悩杈厡闁?
      for (const filePath of chooseRes.tempFilePaths) {
        await this.uploadSingleImage(filePath);
      }

      wx.hideLoading();
      this.setData({ uploading: false });
      wx.showToast({ title: 'Uploaded', icon: 'success' });
      this.loadProductImages(); // 闂傚倷鐒﹁ぐ鍐矓閻㈢钃熷┑鐘叉搐缁€澶愭煟濡厧鍔嬬紒?
    } catch (error) {
      wx.hideLoading();
      this.setData({ uploading: false });
      console.error('chooseImages error', error);
      wx.showToast({ title: 'Upload failed', icon: 'none' });
    }
  },

  /**
   * 濠电偞鍨堕幐鎼佹晝閿濆洦顫曢柛顐ｆ礀绾偓闂佸搫娲ㄩ崑鐔兼倷婵犲洦鐓曢柕澶堝劚閳锋柨顭?
   */
  async uploadSingleImage(filePath) {
    try {
      // 1. 濠电偞鍨堕幐鎼佹晝閿濆洦顫曢柛顐ｆ礀缁€鍡椢涙０浣藉厡闂傚懏锕㈤幃妤€鈽夊▍顓т邯瀹?
      const productId = this.data.productId;
      const timestamp = Date.now();
      const random = Math.floor(Math.random() * 1000);
      const cloudPath = `products/${productId}/${timestamp}-${random}.jpg`;

      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath,
      });

      // 2. 闂佽崵濮撮鍛村疮娴兼潙鏋侀柕鍫濇椤╂煡鏌熺€涙绠撴慨锝嗗姍閺屸剝鎷呯憴鍕嚒闂佸摜鍠愰幑鍥х暦濡ゅ懎唯闁挎棁濮ら宥夋⒑绾拋鍤冮柛鐘崇墱閼?
      const imageType = this.data.currentUploadType;
      const res = await callFunction('admin_uploadProductImage', {
        productId: productId,
        fileID: uploadRes.fileID,
        imageType: imageType,
      });

      if (!res.success) {
        throw new Error(res.message || 'Upload failed');
      }
    } catch (error) {
      console.error('uploadSingleImage error', error);
      throw error;
    }
  },

  /**
   * 闂備礁鎲＄敮鐐寸箾閳ь剚绻涢崨顓㈠弰鐎规洖鐖煎畷婊嗩槻妞?
   */
  async deleteImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    if (!fileID) return;

    wx.showModal({
      title: 'Confirm delete',
      content: 'Delete this image?',
      success: async (modalRes) => {
        if (modalRes.confirm) {
          try {
            wx.showLoading({ title: 'Deleting', mask: true });
            const res = await callFunction('admin_deleteProductImage', {
              productId: this.data.productId,
              fileID: fileID,
              deleteFromStorage: false, // 闂備礁鎼Λ妤呭磹妞嬪海绠斿鑸靛姇缁€鍡涙煟濡偐甯涢柣婵堝枎闇夋繝濠傚閻忋儵鏌ｆ幊閸旀垵鐣烽幒妤€惟闁挎梻鏅埀顒夊枛闇?
            });
            wx.hideLoading();

            if (res.success) {
              wx.showToast({ title: 'Deleted', icon: 'success' });
              this.loadProductImages(); // 闂傚倷鐒﹁ぐ鍐矓閻㈢钃熷┑鐘叉搐缁€澶愭煟濡厧鍔嬬紒?
            } else {
              throw new Error(res.message || 'Delete failed');
            }
          } catch (error) {
            wx.hideLoading();
            console.error('deleteImage error', error);
            wx.showToast({ title: error.message || 'Delete failed', icon: 'none' });
          }
        }
      },
    });
  },

  /**
   * 闂佽崵濮崇粈浣规櫠娴犲鍋柛鈩冪懁閻掑﹤銆掑锝呬壕濠电偤妫块崡鍐茬暦?
   */
  async setCoverImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    if (!fileID) return;

    try {
      wx.showLoading({ title: 'Setting', mask: true });
      const res = await callFunction('admin_uploadProductImage', {
        productId: this.data.productId,
        fileID: fileID,
        imageType: 'cover',
      });
      wx.hideLoading();

      if (res.success) {
        wx.showToast({ title: 'Set as cover', icon: 'success' });
        this.loadProductImages(); // 闂傚倷鐒﹁ぐ鍐矓閻㈢钃熷┑鐘叉搐缁€澶愭煟濡厧鍔嬬紒?
      } else {
        throw new Error(res.message || 'Set cover failed');
      }
    } catch (error) {
      wx.hideLoading();
      console.error('setCoverImage error', error);
      wx.showToast({ title: error.message || 'Set cover failed', icon: 'none' });
    }
  },

  /**
   * 濠电偞鍨堕幐鎼佹晝閿旇法鏄傞梻浣规偠閸庤鲸鏅堕懞銉︽珷?
   */
  async moveImageUp(e) {
    const index = e.currentTarget.dataset.index;
    if (index === 0) return; // 闁诲氦顫夐悺鏇犱焊濞嗘垵鍨濋柨鐔哄Т閸欏﹥銇勯弽銊х煠闁稿孩鍨甸埥澶愬箻椤栨矮澹曞┑?

    const detailImages = [...this.data.detailImages];
    [detailImages[index - 1], detailImages[index]] = [detailImages[index], detailImages[index - 1]];

    // 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鈥崇獛der
    const images = detailImages.map((img, i) => ({
      ...img,
      order: i + 1,
    }));

    await this.updateImageOrder(images);
  },

  /**
   * 濠电偞鍨堕幐鎼侇敄閸ワ妇鏄傞梻浣规偠閸庤鲸鏅堕懞銉︽珷?
   */
  async moveImageDown(e) {
    const index = e.currentTarget.dataset.index;
    const detailImages = this.data.detailImages;
    if (index === detailImages.length - 1) return; // 闁诲氦顫夐悺鏇犱焊濞嗘垵鍨濋柨鐔哄Т閸欏﹥銇勯弽銊р姇濞寸姵锕㈤弻娑橆潩椤掑倸鍤紓浣规煥閻°劎绮?

    const newImages = [...detailImages];
    [newImages[index], newImages[index + 1]] = [newImages[index + 1], newImages[index]];

    // 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鈥崇獛der
    const images = newImages.map((img, i) => ({
      ...img,
      order: i + 1,
    }));

    await this.updateImageOrder(images);
  },

  /**
   * 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鐘叉搐閻愬﹪鏌涢幘妤€鍠氶弳顒勬⒑閸︻厼鍔嬮悽顖涘笧閼?
   */
  async updateImageOrder(detailImages) {
    try {
      // 闂備礁鎲￠懝楣冩偋閸℃稒鍤愰柣鏃囨〃閻掑﹤銆掑锝呬壕濠电偤妫块崡鍐茬暦閸洖绠氱憸搴ｂ偓姘叀閹綊宕堕悜鑺ヮ€嶉梺绋块缁绘ê鐣?
      const coverImage = this.data.coverImage;
      const allImages = coverImage ? [coverImage, ...detailImages] : detailImages;

      wx.showLoading({ title: 'Sorting', mask: true });
      const res = await callFunction('admin_sortProductImages', {
        productId: this.data.productId,
        images: allImages,
      });
      wx.hideLoading();

      if (res.success) {
        this.setData({ detailImages: detailImages });
      } else {
        throw new Error(res.message || 'Sort failed');
      }
    } catch (error) {
      wx.hideLoading();
      console.error('updateImageOrder error', error);
      wx.showToast({ title: error.message || 'Sort failed', icon: 'none' });
      this.loadProductImages(); // 闂傚倷鐒﹁ぐ鍐矓閻㈢钃熷┑鐘叉搐缁€澶愭煟濡厧鍔嬬紒浣峰嵆閺岀喖顢樺鍐患濡?
    }
  },
});



