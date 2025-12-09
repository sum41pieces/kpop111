// components/sku-manager/sku-manager.js
Component({
  properties: {
    skus: {
      type: Array,
      value: [],
    },
  },

  data: {
    skuList: [],
  },

  observers: {
    'skus': function(skus) {
      this.setData({
        skuList: Array.isArray(skus) ? skus.map((sku, index) => ({
          sku_id: sku.sku_id || `sku_${Date.now()}_${index}`,
          name: sku.name || '',
          price: sku.price ? String(sku.price / 100) : '', // 分转元
          stock: String(sku.stock || ''),
          images: Array.isArray(sku.images) ? sku.images : [],
        })) : [],
      });
    },
  },

  methods: {
    onSkuNameInput(e) {
      const index = e.currentTarget.dataset.index;
      const value = e.detail.value || '';
      this.updateSku(index, 'name', value);
    },

    onSkuPriceInput(e) {
      const index = e.currentTarget.dataset.index;
      const value = e.detail.value || '';
      this.updateSku(index, 'price', value);
    },

    onSkuStockInput(e) {
      const index = e.currentTarget.dataset.index;
      const value = e.detail.value || '';
      this.updateSku(index, 'stock', value);
    },

    updateSku(index, field, value) {
      const skuList = [...this.data.skuList];
      if (skuList[index]) {
        skuList[index][field] = value;
        this.setData({ skuList });
        this.emitChange();
      }
    },

    addSku() {
      const skuList = [...this.data.skuList];
      skuList.push({
        sku_id: `sku_${Date.now()}_${skuList.length}`,
        name: '',
        price: '',
        stock: '',
        images: [],
      });
      this.setData({ skuList });
      this.emitChange();
    },

    deleteSku(e) {
      const index = e.currentTarget.dataset.index;
      const skuList = [...this.data.skuList];
      skuList.splice(index, 1);
      this.setData({ skuList });
      this.emitChange();
    },

    emitChange() {
      // 转换为后端格式
      const skus = this.data.skuList.map(sku => ({
        sku_id: sku.sku_id,
        name: sku.name || '',
        price: sku.price ? Math.round(Number(sku.price) * 100) : 0, // 元转分
        stock: Number(sku.stock) || 0,
        images: Array.isArray(sku.images) ? sku.images : [],
      }));
      this.triggerEvent('change', { skus });
    },
  },
});

