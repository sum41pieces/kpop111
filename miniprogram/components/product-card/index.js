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
  },
});


