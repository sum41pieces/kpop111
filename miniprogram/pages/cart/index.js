// pages/cart/index.js
Page({
  data: {
    cartList: [],
    loading: false,
    totalPrice: '0.00',
    defaultCover: '/images/default-goods-image.png',
    selectAll: false,
    selectedItems: [],
  },

  onShow() {
    // 更新自定义 tabBar 选中状态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 2,
      });
      this.getTabBar().updateTabList();
    }
    this.fetchCart();
  },

  async fetchCart() {
    try {
      this.setData({ loading: true });
      const res = await wx.cloud.callFunction({
        name: 'getCart',
      });
      const list = (res.result && res.result.data) || [];
      const filtered = list.filter((item) => item.album);
      this.setData({
        cartList: filtered,
      });
      this.computeTotal();
    } catch (e) {
      console.error('fetchCart error', e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
      wx.stopPullDownRefresh();
    }
  },

  computeTotal() {
    const total = this.data.cartList.reduce((sum, item) => {
      const price = Number(item.album.price || 0);
      const qty = Number(item.quantity || 0);
      return sum + price * qty;
    }, 0);
    this.setData({
      totalPrice: total.toFixed(2),
    });
  },

  async updateQuantity(e) {
    const { id, quantity } = e.currentTarget.dataset;
    const qty = Number(quantity || 0);
    if (!id) return;
    try {
      wx.showLoading({ title: '更新中', mask: true });
      await wx.cloud.callFunction({
        name: 'updateCartQuantity',
        data: {
          cart_id: id,
          quantity: qty,
        },
      });
      wx.hideLoading();
      this.fetchCart();
    } catch (err) {
      wx.hideLoading();
      console.error('updateQuantity error', err);
      wx.showToast({ title: '更新失败', icon: 'none' });
    }
  },

  onSelectAllChange(e) {
    const checked = e.detail.value.includes('all');
    this.setData({ selectAll: checked });
  },

  deleteSelected() {
    if (!this.data.selectedItems.length) {
      wx.showToast({ title: '请选择要删除的商品', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '确认删除',
      content: `确定要删除选中的${this.data.selectedItems.length}件商品吗？`,
      success: (res) => {
        if (res.confirm) {
          // 这里可以添加删除逻辑
          wx.showToast({ title: '删除功能开发中', icon: 'none' });
        }
      },
    });
  },

  checkout() {
    if (!this.data.cartList.length) {
      wx.showToast({ title: '购物车为空', icon: 'none' });
      return;
    }
    const items = this.data.cartList.map((item) => ({
      album_id: item.album_id,
      quantity: item.quantity,
    }));
    const payload = encodeURIComponent(JSON.stringify(items));
    wx.navigateTo({
      url: `/pages/order/confirm?items=${payload}`,
    });
  },
});
