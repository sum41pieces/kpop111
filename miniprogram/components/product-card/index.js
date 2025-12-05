const { callFunction } = require('../../utils/request');

Component({
  properties: {
    product: {
      type: Object,
      value: {},
    },
  },
  data: {
    defaultCover: '/images/default-goods-image.png',
  },
  methods: {
    onTap() {
      this.triggerEvent('tapcard', { product: this.data.product });
    },
    onImageError(e) {
      // 图片加载失败时使用默认图片
      const cover = this.data.product.cover_url || this.data.defaultCover;
      if (cover !== this.data.defaultCover) {
        this.setData({
          'product.cover_url': this.data.defaultCover,
        });
      }
    },
    async onToggleFavorite(e) {
      if (e && typeof e.stopPropagation === 'function') {
        e.stopPropagation();
      }
      const { product } = e.currentTarget.dataset;
      if (!product || !product.album_id) return;

      const isFavorite = product.isFavorite;
      const newProduct = { ...product, isFavorite: !isFavorite };
      
      // 立即更新UI
      this.setData({ product: newProduct });
      this.triggerEvent('favoritechange', { product: newProduct, isFavorite: !isFavorite });

      try {
        if (isFavorite) {
          // 取消收藏
          await callFunction('removeFavorite', { albumId: product.album_id });
        } else {
          // 添加收藏
          await callFunction('addFavorite', { albumId: product.album_id });
        }
      } catch (error) {
        console.error('toggleFavorite error', error);
        // 回滚UI
        this.setData({ product });
        wx.showToast({
          title: isFavorite ? '取消收藏失败' : '收藏失败',
          icon: 'none',
        });
      }
    },
  },
});


