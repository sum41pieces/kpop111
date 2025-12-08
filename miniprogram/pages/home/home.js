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
    // 优先使用新的 getHomeData 云函数（包含 banners, hot_picks, new_releases）
    this.fetchHomeData();
    // 向后兼容：如果新接口失败，使用旧接口
    // this.fetchBanners(); // 已由 fetchHomeData 处理，不再需要
    this.fetchHotAlbums();
    this.fetchNewAlbums();
  },

  onShow() {
    // 更新自定义 tabBar 选中状态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 0,
      });
      this.getTabBar().updateTabList();
    }
  },


  onPullDownRefresh() {
    this.fetchHomeData(true);
    this.fetchHotAlbums(true);
    this.fetchNewAlbums(true);
  },

  /**
   * 获取首页数据（新接口）
   */
  async fetchHomeData(isRefresh = false) {
    try {
      const res = await wx.cloud.callFunction({
        name: 'getHomeData',
        data: {},
      });

      const result = res.result || {};
      if (result.success && result.data) {
        const { banners, hot_picks, new_releases } = result.data;

        // 处理 banners（即使为空也要设置，避免显示旧数据）
        const normalizedBanners = (banners || []).map(banner => ({
          image: banner.imageUrl || banner.image || DEFAULT_BANNER,
          title: banner.title || '',
          link_page: banner.link_page || banner.redirect || '',
          link_params: banner.link_params || {},
        }));
        this.setData({ banners: normalizedBanners });

        // 处理 hot_picks（只有有数据时才设置，避免覆盖fetchHotAlbums的结果）
        if (hot_picks && hot_picks.length > 0) {
          const hotList = hot_picks.map(pick => {
            const product = pick.product || {};
            return {
              ...product,
              album_id: product._id || product.album_id,
              cover_url: pick.imageUrl || product.imageUrl || product.cover_url || DEFAULT_BANNER,
              image: pick.imageUrl || product.imageUrl || product.image || DEFAULT_BANNER,
            };
          });
          this.setData({ hotList });
        }

        // 处理 new_releases（只有有数据时才设置，避免覆盖fetchNewAlbums的结果）
        if (new_releases && new_releases.length > 0) {
          const newList = new_releases.map(release => {
            const product = release.product || {};
            return {
              ...product,
              album_id: product._id || product.album_id,
              cover_url: release.imageUrl || product.imageUrl || product.cover_url || DEFAULT_BANNER,
              image: release.imageUrl || product.imageUrl || product.image || DEFAULT_BANNER,
            };
          });
          this.setData({ newList });
        }
      }
    } catch (e) {
      console.error('fetchHomeData error', e);
      // 如果新接口失败，使用默认数据（但不覆盖hotList和newList，让旧接口处理）
      const localPaths = await readLocalBannerPaths();
      const localList = buildLocalBannerList(localPaths);
      this.setData({
        banners: normalizeBanners([], localList),
        // 不设置 hotList 和 newList，让 fetchHotAlbums 和 fetchNewAlbums 处理
      });
    } finally {
      if (isRefresh) {
        wx.stopPullDownRefresh();
      }
    }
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

