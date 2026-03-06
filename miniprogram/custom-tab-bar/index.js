const { checkIsAdmin, refreshAdminStatus } = require('../utils/admin');

function buildTabs(isAdmin) {
  const allTabs = [
    {
      pagePath: '/pages/home/home',
      text: 'Home',
      iconPath: '/images/icons/home.png',
      selectedIconPath: '/images/icons/home-active.png',
    },
    {
      pagePath: '/pages/list/index',
      text: 'Shop',
      iconPath: '/images/icons/goods.png',
      selectedIconPath: '/images/icons/goods-active.png',
    },
    {
      pagePath: '/pages/cart/index',
      text: 'Cart',
      iconPath: '/images/icons/business.png',
      selectedIconPath: '/images/icons/business-active.png',
    },
    {
      pagePath: '/pages/orders/index',
      text: 'Mine',
      iconPath: '/images/icons/usercenter.png',
      selectedIconPath: '/images/icons/usercenter-active.png',
    },
    {
      pagePath: '/pages/admin/index',
      text: 'Admin',
      iconPath: '/images/icons/admin.png',
      selectedIconPath: '/images/icons/admin-active.png',
      adminOnly: true,
    },
  ];

  return isAdmin ? allTabs : allTabs.filter((tab) => !tab.adminOnly);
}

Component({
  data: {
    selected: 0,
    color: '#808080',
    selectedColor: '#111111',
    backgroundColor: '#ffffff',
    borderStyle: 'black',
    list: buildTabs(false),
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
      const visibleTabs = buildTabs(checkIsAdmin());
      this.setData({ list: visibleTabs });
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
      this.setData({ selected: index });
      wx.switchTab({ url: path });
    },

    onImageError(e) {
      const index = e.currentTarget.dataset.index;
      console.error('Tab icon failed to load:', this.data.list[index]);
    },
  },
});
