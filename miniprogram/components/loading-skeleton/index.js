Component({
  properties: {
    loading: {
      type: Boolean,
      value: false,
    },
    count: {
      type: Number,
      value: 3,
    },
  },
  data: {
    countArray: [],
  },
  observers: {
    count(val) {
      const n = Number(val) || 3;
      this.setData({
        countArray: Array.from({ length: n }),
      });
    },
  },
  lifetimes: {
    attached() {
      const n = Number(this.data.count) || 3;
      this.setData({
        countArray: Array.from({ length: n }),
      });
    },
  },
});



