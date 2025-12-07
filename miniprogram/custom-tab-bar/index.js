// custom-tab-bar/index.js
const { checkIsAdmin } = require('../utils/admin');

Component({
  data: {
    selected: 0,
    color: '#808080',
    selectedColor: '#111111',
    backgroundColor: '#ffffff',
    borderStyle: 'black',
    list: [
      {
        pagePath: '/pages/home/home',
        text: '首页',
        iconPath: '/images/icons/home.png',
        selectedIconPath: '/images/icons/home-active.png',
      },
      {
        pagePath: '/pages/list/index',
        text: '购买',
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
        adminOnly: true, // 标记为仅管理员可见
      },
    ],
  },

  attached() {
    // 组件加载时检查管理员权限并更新 tab 列表
    // 延迟一下确保 openid 已获取
    setTimeout(() => {
      this.updateTabList();
    }, 100);
  },

  ready() {
    // 组件准备就绪时再次更新（确保 openid 已获取）
    this.updateTabList();
    console.log('自定义 tabBar 已加载，tab 列表:', this.data.list);
  },

  methods: {
    /**
     * 根据管理员权限更新 tab 列表
     */
    updateTabList() {
      const isAdmin = checkIsAdmin();
      const allTabs = [
        {
          pagePath: '/pages/home/home',
          text: '首页',
          iconPath: '/images/icons/home.png',
          selectedIconPath: '/images/icons/home-active.png',
        },
        {
          pagePath: '/pages/list/index',
          text: '购买',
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

      // 如果不是管理员，过滤掉 adminOnly 的 tab
      const visibleTabs = isAdmin
        ? allTabs
        : allTabs.filter((tab) => !tab.adminOnly);

      this.setData({
        list: visibleTabs,
      });

      console.log('TabBar 更新完成，可见 tab 数量:', visibleTabs.length, '是否为管理员:', isAdmin);

      // 更新当前选中的索引
      this.updateSelected();
    },

    /**
     * 更新当前选中的 tab 索引
     */
    updateSelected() {
      const pages = getCurrentPages();
      const currentPage = pages[pages.length - 1];
      const url = currentPage.route;
      const index = this.data.list.findIndex((item) => {
        return item.pagePath === `/${url}`;
      });

      if (index !== -1) {
        this.setData({
          selected: index,
        });
      }
    },

    /**
     * 切换 tab
     */
    switchTab(e) {
      const data = e.currentTarget.dataset;
      const url = data.path;
      const index = data.index;

      this.setData({
        selected: index,
      });

      wx.switchTab({
        url: url,
      });
    },

    /**
     * 图标加载错误处理
     */
    onImageError(e) {
      const index = e.currentTarget.dataset.index;
      console.error('TabBar 图标加载失败:', this.data.list[index]);
    },
  },
});

