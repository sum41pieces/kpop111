// pages/home/home.js
const { attachLocalCovers } = require('../../data/albums');
const DEFAULT_BANNER = '/images/default-goods-image.png';
const LOCAL_BANNERS = [
  {
    image: '/images/banners/seventeen-best.jpg',
    title: 'SEVENTEEN BEST ALBUM',
    link_page: '/pages/detail/index',
    link_params: { album_id: 'seventeen-best' },
  },
  {
    image: '/images/banners/kpop-demon-hunters.jpg',
    title: '首页推荐',
    link_page: '/pages/list/index',
  },
  {
    image: '/images/banners/bts-proof.jpg',
    title: 'BTS PROOF',
    link_page: '/pages/detail/index',
    link_params: { album_id: 'bts-proof' },
  },
];

const PLACEHOLDER_PREFIXES = ['https://via.placeholder.com', 'http://via.placeholder.com'];
const fs = wx.getFileSystemManager ? wx.getFileSystemManager() : null;
const LOCAL_LINK_DEFAULT = '/pages/list/index';

function buildLocalBannerList(paths = []) {
  if (!paths.length) return LOCAL_BANNERS;
  return paths.map((p, idx) => ({
    image: p,
    title: `本地Banner${idx + 1}`,
    link_page: LOCAL_LINK_DEFAULT,
  }));
}

function isPlaceholderOrExternal(image) {
  if (!image) return true;
  const isPlaceholder = PLACEHOLDER_PREFIXES.some(p => image.startsWith(p));
  const isExternal = image.startsWith('http://') || image.startsWith('https://');
  return isPlaceholder || isExternal;
}

function normalizeBanners(list = [], localList = LOCAL_BANNERS) {
  const fallbackImages = localList.map(b => b.image);
  let fallbackIndex = 0;
  const sanitized = (list || []).map(item => {
    let image = item?.image;
    if (isPlaceholderOrExternal(image)) {
      image = fallbackImages[fallbackIndex % fallbackImages.length];
      fallbackIndex += 1;
    }
    return { ...item, image };
  });
  return sanitized.length ? sanitized : localList;
}

function readLocalBannerPaths() {
  return new Promise(resolve => {
    if (!fs) {
      resolve([]);
      return;
    }
    const tryPaths = ['/images/banners', `${wx.env.USER_DATA_PATH}/images/banners`];
    const results = [];
    const exts = ['.jpg', '.jpeg', '.png', '.webp'];

    const tryRead = (index) => {
      if (index >= tryPaths.length) {
        resolve(results);
        return;
      }
      fs.readdir({
        dirPath: tryPaths[index],
        success: (res) => {
          const files = (res.files || []).filter(name =>
            exts.some(ext => name.toLowerCase().endsWith(ext)),
          );
          files.forEach(name => results.push(`/images/banners/${name}`));
          resolve(results);
        },
        fail: () => tryRead(index + 1),
      });
    };
    tryRead(0);
  });
}

Page({
  data: {
    keyword: '',
    banners: [],
    currentBannerIndex: 0,
    hotList: [],
    newList: [],
    loadingHot: false,
    loadingNew: false,
  },

  onLoad() {
    this.fetchBanners();
    this.fetchHotAlbums();
    this.fetchNewAlbums();
  },

  onPullDownRefresh() {
    this.fetchHotAlbums(true);
    this.fetchNewAlbums(true);
  },

  async fetchHotAlbums(isRefresh = false) {
    try {
      if (!isRefresh) {
        this.setData({ loadingHot: true });
      }
      const res = await wx.cloud.callFunction({
        name: 'getHotAlbums',
        data: { limit: 6 },
      });
      let list = (res.result && res.result.data) || [];
      list = await attachLocalCovers(list);
      this.setData({ hotList: list });
    } catch (e) {
      console.error('fetchHotAlbums error', e);
      wx.showToast({
        title: '获取热门失败',
        icon: 'none',
      });
    } finally {
      this.setData({ loadingHot: false });
      wx.stopPullDownRefresh();
    }
  },

  async fetchNewAlbums(isRefresh = false) {
    try {
      if (!isRefresh) {
        this.setData({ loadingNew: true });
      }
      const res = await wx.cloud.callFunction({
        name: 'getNewAlbums',
        data: { limit: 6 },
      });
      let list = (res.result && res.result.data) || [];
      list = await attachLocalCovers(list);
      this.setData({ newList: list });
    } catch (e) {
      console.error('fetchNewAlbums error', e);
      wx.showToast({
        title: '获取新品失败',
        icon: 'none',
      });
    } finally {
      this.setData({ loadingNew: false });
      wx.stopPullDownRefresh();
    }
  },

  onTapProduct(e) {
    const { product } = e.detail || {};
    if (!product || !product.album_id) return;
    wx.navigateTo({
      url: `/pages/detail/index?album_id=${product.album_id}`,
    });
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value || '' });
  },

  onSearchConfirm() {
    const keyword = (this.data.keyword || '').trim();
    if (!keyword) {
      wx.showToast({
        title: '请输入关键词',
        icon: 'none',
      });
      return;
    }
    wx.navigateTo({
      url: `/pages/list/index?keyword=${encodeURIComponent(keyword)}`,
    });
  },

  async fetchBanners() {
    try {
      const localPaths = await readLocalBannerPaths();
      const localList = buildLocalBannerList(localPaths);
      // 从云函数获取轮播图数据，如果没有则使用默认数据
      const res = await wx.cloud.callFunction({
        name: 'getBanners',
        data: {},
      });
      const banners = (res.result && res.result.data) || [];
      const normalized = normalizeBanners(banners, localList);
      this.setData({ banners: normalized });
    } catch (e) {
      console.error('fetchBanners error', e);
      // 使用默认数据（占位图）- 确保至少有3条数据
      const localPaths = await readLocalBannerPaths();
      const localList = buildLocalBannerList(localPaths);
      this.setData({ banners: normalizeBanners([], localList) });
    }
  },

  onBannerChange(e) {
    this.setData({
      currentBannerIndex: e.detail.current || 0,
    });
  },

  onBannerError(e) {
    const index = e?.currentTarget?.dataset?.index;
    if (index === undefined) return;
    const key = `banners[${index}].image`;
    this.setData({
      [key]: DEFAULT_BANNER,
    });
  },

  onTapBanner(e) {
    const banner = e.currentTarget.dataset.banner;
    if (!banner) return;
    
    // 如果有点击链接，优先使用链接
    if (banner.link_page) {
      let url = banner.link_page;
      if (banner.link_params) {
        const params = Object.keys(banner.link_params)
          .map(key => `${key}=${banner.link_params[key]}`)
          .join('&');
        url += `?${params}`;
      }
      wx.navigateTo({ url });
      return;
    }
    
    // 如果指定了产品ID，跳转到产品详情
    if (banner.album_id) {
      wx.navigateTo({
        url: `/pages/detail/index?album_id=${banner.album_id}`,
      });
      return;
    }
    
    // 如果指定了分类，跳转到购买页面的对应分类
    if (banner.category) {
      wx.switchTab({
        url: '/pages/list/index',
      });
      // 注意：switchTab后无法传递参数，需要在list页面onShow时处理
      // 或者使用全局变量
      wx.setStorageSync('defaultCategory', banner.category);
      return;
    }
  },

  goHotList() {
    wx.navigateTo({
      url: '/pages/hot-list/index',
    });
  },

  goNewList() {
    wx.navigateTo({
      url: '/pages/new-list/index',
    });
  },
});

