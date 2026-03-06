const { checkIsAdmin, refreshAdminStatus } = require('../utils/admin');

const TABS = [
  {
    pagePath: '/pages/home/home',
    text: '首页',
    iconPath: '/images/icons/home.png',
    selectedIconPath: '/images/icons/home-active.png',
  },
  {
    pagePath: '/pages/list/index',
    text: '商城',
    iconPath: '/images/icons/goods.png',
    selectedIconPath: '/images/icons/goods-active.png',
  },
  {
    pagePath: '/pages/cart/index',
    text: '购物车',
    iconPath: '/images/icons/business.png',
    selectedIconPath: '/images/icons/business-active.png',
  },
  {
    pagePath: '/pages/orders/index',
    text: '我的',
    iconPath: '/images/icons/usercenter.png',
    selectedIconPath: '/images/icons/usercenter-active.png',
  },
  {
    pagePath: '/pages/admin/index',
    text: '后台',
    iconPath: '/images/icons/admin.png',
    selectedIconPath: '/images/icons/admin-active.png',
    adminOnly: true,
  },
];

Component({
  data: {
    selected: 0,
    color: '#808080',
    selectedColor: '#111111',
    backgroundColor: '#ffffff',
    borderStyle: 'black',
    list: TABS,
  },

  pageLifetimes: {
    show() {
      refreshAdminStatus({ force: true })
        .catch((error) => {
          console.warn('tabBar page show refreshAdminStatus error', error);
        })
        .finally(() => {
          this.updateTabList();
        });
    },
  },

  attached() {
    this.updateTabList();
    refreshAdminStatus({ force: true })
      .then(() => this.updateTabList())
      .catch((error) => {
        console.warn('tabBar refreshAdminStatus error', error);
      });
  },

  ready() {
    this.updateTabList();
  },

  methods: {
    updateTabList() {
      const isAdmin = checkIsAdmin();
      const list = TABS.filter((item) => !item.adminOnly || isAdmin);
      this.setData({ list });
      this.updateSelected();
    },

    updateSelected() {
      const pages = getCurrentPages();
      const currentPage = pages[pages.length - 1];
      if (!currentPage) return;

      const url = currentPage.route;
      const index = this.data.list.findIndex((item) => item.pagePath === `/${url}`);
      if (index !== -1) {
        this.setData({ selected: index });
      }
    },

    switchTab(e) {
      const { path, index } = e.currentTarget.dataset;
      if (!path) return;

      if (path === '/pages/admin/index' && !checkIsAdmin()) {
        wx.navigateTo({
          url: '/pages/admin/login',
        });
        return;
      }

      this.setData({ selected: index });
      wx.switchTab({ url: path });
    },

    onImageError(e) {
      const index = e.currentTarget.dataset.index;
      console.error('Tab icon failed to load:', this.data.list[index]);
    },
  },
});
