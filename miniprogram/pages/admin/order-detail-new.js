// pages/admin/order-detail-new.js
// 闂佽崵濮抽梽宥夊垂閻熸壆鏆﹂柣鏃傚劋鐎氭岸鏌ㄩ弮鍥棄闁告挻婢橀—?
const { callFunction } = require('../../utils/request');
const { ensureAdmin } = require('../../utils/admin');

const STATUS_OPTIONS = [
  { label: 'Pending', value: 'pending' },
  { label: 'Paid', value: 'paid' },
  { label: 'Shipped', value: 'shipped' },
  { label: 'Completed', value: 'completed' },
  { label: 'Canceled', value: 'canceled' },
];

Page({
  data: {
    orderId: '',
    order: null,
    loading: true,
    statusOptions: STATUS_OPTIONS,
    statusIndex: 0,
    updating: false,
  },

  async onLoad(options = {}) {
    const auth = await ensureAdmin();
    if (!auth) return;

    const orderId = options.orderId || options.id || '';
    if (!orderId) {
      wx.showToast({ title: 'Order ID is required', icon: 'none' });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
      return;
    }

    this.setData({ orderId });
    this.loadOrderDetail();
  },

  /**
   * 闂備礁鎲″缁樻叏閹灐褰掑炊閳哄倸顎涢梺闈涚箳婵绮堢€ｎ喗鍋ｉ柛銉у厴濡绢噣鏌?
   */
  async loadOrderDetail() {
    try {
      this.setData({ loading: true });
      wx.showLoading({ title: 'Loading', mask: true });

      const res = await callFunction('admin_getOrderDetail', {
        orderId: this.data.orderId,
      });

      wx.hideLoading();

      if (!res.success || !res.order) {
        throw new Error(res.message || 'Load failed');
      }

      const order = res.order;
      const statusIndex = STATUS_OPTIONS.findIndex(opt => opt.value === order.status);

      // 濠碘槅鍋呭妯尖偓姘煎墴钘濋柍鍝勬噺閸嬬娀鏌涢埄鍐ㄥ毈闁告艾鍊块弻娑樜旀担鍦槰闂佸搫妫涢崰鏍嵁閹达富鏁嬮柛鈩冪懅椤︻噣姊洪崫鍕ら柛妯犲懏顫曢柨鐔哄Т缁€宀勬煛瀹ュ繐顩鐐叉閺屸€愁吋閸パ冧粯闂佺娓归崡鍐差嚕椤曗偓瀹曞ジ寮撮悤鍌滃惞闂備焦瀵х粙鎴濓耿缁涙┇L濠电偞鍨堕幐鍝ョ矓閻㈢鏋佹い鏇楀亾妤犵偞鍔栭幏鍛存倻濡厧鍤遍梻浣筋潐娴滀粙宕曢幘顔藉剭闁绘柨鍚嬮崑銊╂煏婵炲灝鍔氭慨锝嗗姍閺屸剝鎷呯粙璺ㄧ泿缂?
      // 闂備胶顭堢换鎺楀储瑜旈、娆撳箛椤撶偟绐炲┑顔斤耿绾顭囧鑸靛€垫繛鎴炵懐濞堟洘銇勯弬璺ㄧ劯鐎规洏鍎遍鑹扮疀閺囩姷宕秛serId/user_id, productId/product_id, createTime/created_at
      const formattedOrder = {
        ...order,
        userId: order.userId || order.user_id || '-',
        productId: order.productId || order.product_id || '-',
        count: order.count || (order.items && order.items.length > 0 ? order.items[0].qty : 0) || 0,
        price: order.price || (order.items && order.items.length > 0 ? order.items[0].price : 0) || 0,
        totalAmount: order.total || (order.price || 0) * (order.count || 0),
        createTime: order.createTime || order.created_at || Date.now(),
        priceFormatted: this.formatPrice(order.price || (order.items && order.items.length > 0 ? order.items[0].price : 0) || 0),
        totalAmountFormatted: this.formatPrice(order.total || ((order.price || 0) * (order.count || 0))),
        createTimeFormatted: this.formatTime(order.createTime || order.created_at),
        productPriceFormatted: order.product ? this.formatPrice(order.product.price || 0) : '-',
      };

      this.setData({
        order: formattedOrder,
        statusIndex: statusIndex >= 0 ? statusIndex : 0,
        loading: false,
      });
    } catch (error) {
      wx.hideLoading();
      console.error('loadOrderDetail error', error);
      wx.showToast({ title: error.message || 'Load failed', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  /**
   * 闂備胶绮…鍫ュ春閺嶎厼鐒垫い鎴ｆ硶缁愭棃鏌嶈閸撴瑩藝閹殿喒鍋?
   */
  onStatusChange(e) {
    const index = Number(e.detail.value || 0);
    this.setData({ statusIndex: index });
  },

  /**
   * 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鐘插婵ジ鏌曡箛鏇炐㈢紒鈧€ｎ喗鐓熸俊顖氱仢閻撴劙鏌?   */
  async updateStatus() {
    if (this.data.updating) return;

    const newStatus = STATUS_OPTIONS[this.data.statusIndex].value;
    const oldStatus = this.data.order.status;

    if (newStatus === oldStatus) {
      wx.showToast({ title: 'Status not changed', icon: 'none' });
      return;
    }

    wx.showModal({
      title: 'Confirm update',
      content: `缂備胶铏庨崣搴ㄥ窗閺嶎厽鍋╅柛鎾楀嫬鏆繛杈剧到閹芥粌鈻撳ú顏呭仯濞达綁娼ч悘鈺冣偓瑙勬礈閸犳牠骞冮埡鍛殝缁剧増锚娴滄儳霉閿濆牜娼愮紒缁㈠灦閺岋繝宕掗悜鍡樻闁?${STATUS_OPTIONS[this.data.statusIndex].label}"闂備礁鎲＄喊宥夈€冮幇顔筋潟缂佲偓?
      success: async (modalRes) => {
        if (modalRes.confirm) {
          try {
            this.setData({ updating: true });
            wx.showLoading({ title: 'Updating', mask: true });

            const res = await callFunction('admin_updateOrderStatus', {
              orderId: this.data.orderId,
              status: newStatus,
            });

            wx.hideLoading();
            this.setData({ updating: false });

            if (!res.success) {
              throw new Error(res.message || 'Update failed');
            }

            wx.showToast({ title: 'Updated', icon: 'success' });
            this.loadOrderDetail(); // 闂傚倷鐒﹁ぐ鍐矓閻㈢钃熷┑鐘叉搐缁€澶愭煟濡厧鍔嬬紒?
          } catch (error) {
            wx.hideLoading();
            this.setData({ updating: false });
            console.error('updateStatus error', error);
            wx.showToast({ title: error.message || 'Update failed', icon: 'none' });
          }
        }
      },
    });
  },

  /**
   * 闂備礁鎼粔鍫曞储瑜忓Σ鎰版晸閻樿尙顦遍梺鍝勭▌婵″洭鐛崱娑欑厸?   */
  formatPrice(price) {
    return (price / 100).toFixed(2);
  },

  /**
   * 闂備礁鎼粔鍫曞储瑜忓Σ鎰版晸閻樿尙顦遍梺鍝勭Р閸斿秹藝瑜斿?   */
  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  },
});
