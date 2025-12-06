Page({
  data: {
    coupons: [
      {
        id: '1',
        title: '新用户专享',
        amount: 10,
        type: 'discount',
        minAmount: 50,
        expiryDate: '2024-12-31',
        used: false,
        expired: false,
      },
      {
        id: '2',
        title: '满减优惠',
        amount: 20,
        type: 'discount',
        minAmount: 100,
        expiryDate: '2024-12-31',
        used: false,
        expired: false,
      },
      {
        id: '3',
        title: '限时折扣',
        amount: 30,
        type: 'discount',
        minAmount: 200,
        expiryDate: '2024-06-30',
        used: false,
        expired: true,
      },
      {
        id: '4',
        title: '会员专享',
        amount: 50,
        type: 'discount',
        minAmount: 300,
        expiryDate: '2024-12-31',
        used: true,
        expired: false,
      },
    ],
  },

  onLoad() {
    // 可以在这里从云函数获取优惠券数据
    // 目前使用模拟数据
  },

  onTapCoupon(e) {
    const { coupon } = e.currentTarget.dataset;
    // 可以跳转到优惠券详情页
    wx.showToast({
      title: coupon.title,
      icon: 'none',
    });
  },
});


