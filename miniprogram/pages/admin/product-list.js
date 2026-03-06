const { callFunction } = require('../../utils/request');
const { formatDate } = require('../../utils/common');
const { ensureAdmin } = require('../../utils/admin');
const { getMockProductsByCategory, getAllMockProducts } = require('../../data/mock-products');
const { parseImage, DEFAULT_IMAGE } = require('../../utils/image');

const MOCK_SYNC_KEY = 'admin_mock_synced';

const CATEGORY_MAP = [
  { label: 'All', value: '' },
  { label: 'K-Pop 濠电偞鍨堕幐濠氬箲娴ｇ儤顐?, value: 'K-Pop 濠电偞鍨堕幐濠氬箲娴ｇ儤顐? },
  { label: '闂備礁鎲＄粙蹇涘礉韫囨洜鍗?, value: '闂備礁鎲＄粙蹇涘礉韫囨洜鍗? },
  { label: '闂佸湱鍘ч悺銊ヮ潖绾懌浜归柛婵嗗珋?, value: '闂佸湱鍘ч悺銊ヮ潖绾懌浜归柛婵嗗珋? },
  { label: '闂佽姘﹂～澶庢懌闂佸搫鐬奸崰鏍х暦濡　鏋庨柟瀵稿仜閻?, value: '闂佽姘﹂～澶庢懌闂佸搫鐬奸崰鏍х暦濡　鏋庨柟瀵稿仜閻? },
  { label: '闂傚倸鍊哥€氼參宕濆▎鎾抽棷婵炲樊浜濋崑?, value: '闂傚倸鍊哥€氼參宕濆▎鎾抽棷婵炲樊浜濋崑? },
  { label: '濠碘槅鍋呭妯尖偓姘煎墴瀵?, value: '濠碘槅鍋呭妯尖偓姘煎墴瀵? },
];

Page({
  data: {
    loading: true,
    list: [],
    page: 1,
    pageSize: 10,
    total: 0,
    hasMore: true,
    category: '',
    categories: CATEGORY_MAP,
    keyword: '',
    defaultCover: DEFAULT_IMAGE,
    batchMode: false, // 闂備礁缍婂褏绱炴繝鍥ч棷婵炲樊浜滅粻鑲┾偓骞垮劚鐎氼喚绮欐繝鍐х箚妞ゆ牗銇涢崑鎾崇暦閸モ晩鏀?
    selectedIds: [], // 闂傚倷绶￠崑鍕囬鈧幊娆撳箣閿旇棄鍓梺鍛婃处閸嬪懎鈻嶅畝鍕厱婵犻潧鎳忕拠婵梻浣芥〃閻掞附绔熼崱娆忓灊?
    status: '', // '', online, offline
    priceMin: '',
    priceMax: '',
    stockMin: '',
    stockMax: '',
    skuKeyword: '',
    sortField: 'updated_at',
    sortOrder: 'desc',
  },

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    this.fetchList(true);
  },

  async onShow() {
    const auth = await ensureAdmin({ force: false, showToast: false });
    if (!auth) return;
    if (this.data.list.length) {
      this.fetchList(true);
    }
  },

  onPullDownRefresh() {
    this.fetchList(true);
  },

  onReachBottom() {
    this.fetchList(false);
  },

  onKeywordInput(e) {
    this.setData({
      keyword: e.detail.value || '',
    });
  },

  onSkuKeywordInput(e) {
    this.setData({
      skuKeyword: e.detail.value || '',
    });
  },

  onPriceMinInput(e) {
    this.setData({ priceMin: e.detail.value || '' });
  },

  onPriceMaxInput(e) {
    this.setData({ priceMax: e.detail.value || '' });
  },

  onStockMinInput(e) {
    this.setData({ stockMin: e.detail.value || '' });
  },

  onStockMaxInput(e) {
    this.setData({ stockMax: e.detail.value || '' });
  },

  onStatusChange(e) {
    const idx = Number(e.detail.value || 0);
    const status = idx === 0 ? '' : (idx === 1 ? 'online' : 'offline');
    this.setData({ status });
    this.fetchList(true);
  },

  onSortChange(e) {
    const field = e.currentTarget.dataset.field;
    if (!field) return;
    let order = this.data.sortOrder;
    if (field === this.data.sortField) {
      order = order === 'asc' ? 'desc' : 'asc';
    } else {
      order = 'desc';
    }
    this.setData({ sortField: field, sortOrder: order });
    this.fetchList(true);
  },

  clearKeyword() {
    this.setData({ keyword: '' });
    this.fetchList(true);
  },

  switchCategory(e) {
    const value = e.currentTarget.dataset.value;
    if (value === this.data.category) return;
    this.setData({ category: value || '' });
    this.fetchList(true);
  },

  async handleSearch() {
    const keyword = (this.data.keyword || '').trim();
    if (!keyword) {
      this.fetchList(true);
      return;
    }
    // 闂備胶鎳撻崥瀣垝鎼淬劌纾奸柕濠忓閳绘洟鏌ｉ弮鈧Σ鎺戔枖?fetchList闂備焦瀵х粙鎴︽儗閸岀偛鐒垫い鎺嶆娴溿垻绱?filters.keyword 濠电偟顥愰崑鎰箾閳ь剟鏌?    this.fetchList(true);
  },

  async fetchList(refresh = false, allowSyncMock = true) {
    if (!this.ensureScroll(refresh)) {
      return;
    }
    try {
      if (refresh) {
        this.setData({ loading: true });
      }

      const filters = {};
      if (this.data.keyword) {
        filters.keyword = this.data.keyword.trim();
      }
      if (this.data.category) {
        filters.category = this.data.category;
      }
       if (this.data.status) {
        filters.published = this.data.status === 'online';
      }
      if (this.data.priceMin !== '') {
        filters.priceMin = Math.round(Number(this.data.priceMin || 0) * 100);
      }
      if (this.data.priceMax !== '') {
        filters.priceMax = Math.round(Number(this.data.priceMax || 0) * 100);
      }
      if (this.data.stockMin !== '') {
        filters.stockMin = Number(this.data.stockMin || 0);
      }
      if (this.data.stockMax !== '') {
        filters.stockMax = Number(this.data.stockMax || 0);
      }
      if (this.data.skuKeyword) {
        filters.skuKeyword = this.data.skuKeyword.trim();
      }

      const res = await callFunction('admin_listProducts', {
        page: refresh ? 1 : this.data.page,
        pageSize: this.data.pageSize,
        filters: filters,
        sort: {
          field: this.data.sortField,
          order: this.data.sortOrder,
        },
      });

      if (!res.success) {
        throw new Error(res.message || 'Load failed');
      }

      let products = res.products || [];
      let total = res.total || 0;

      // 濠电姷顣介埀顒€鍟块埀顒€缍婇幃妯诲緞鐎ｎ剦娲搁梺鐟邦嚟婵厽瀵奸崒婊呯＝闁稿本纰嶉幆鍫ユ煟椤垵鐏ｇ紒顔肩墛濞碱亪骞嶉鑽ょ煑闂備礁鎽滈崰搴∥涘Δ鍛鐟滄棃寮鍥︽勃闁芥ê顦辨禒褔姊洪悡搴疇濞存粍绮嶉幈銊╁煛閸涱厾顦ㄥ┑鐐叉缁绘劕顕ｉ崘瑁佺懓顭ㄩ崟顐や患濡炪倕娴氶崜鐔风暦閵夛附鍎熼柕濞垮劜椤忕喖姊洪崫鍕偓缁樻櫠濡や礁鍨旀繛宸簻閻鏌″鍥ㄦ毄缂佲偓閸曨個褰掓偐閸欏娈楀銈傛櫈椤曆囧煝鎼淬劌鐓￠柛娑卞灣椤?
      const normalizedCategory = this.normalizeCategoryValue(this.data.category);
      const mockList = normalizedCategory
        ? getMockProductsByCategory(normalizedCategory)
        : getAllMockProducts();
      const hasSynced = this.hasMockSynced(normalizedCategory);
      if (allowSyncMock && mockList && mockList.length && !hasSynced) {
        const missingMocks = this.findMissingMockProducts(mockList, products);
        if (missingMocks.length) {
          wx.showLoading({ title: 'Syncing', mask: true });
          await this.syncMockProductsToCloud(missingMocks);
          wx.hideLoading();
          this.markMockSynced(normalizedCategory);
          // 闂備礁鎲￠懝楣冨嫉椤掑嫷鏁嗛柣鎰暯閸嬫捇鎮烽悧鍫熸嫳闂佹悶鍔嶅畝绋跨暦閵夛附鍎熼柕濞垮劜椤忕喖姊洪崫鍕偓缁樻櫠濡や礁鍨旀繛宸簻閻鏌″蹇擃洭闂傚懏顭囩槐鎺楀籍閹存繄浠梺鍝勬閸犳牠鐛幋锔绘晪闁糕剝鐟чˇ顕€姊绘笟鍥у闁诲繑绻堝畷銏ゅΧ閸℃ê顎撻柣鐘充航閸斿秹寮宠箛娑欑厸闁割偒鍋勬晶顔界節閳?mock
          return this.fetchList(true, false);
        } else {
          this.markMockSynced(normalizedCategory);
        }
      }

      const currentPage = refresh ? 1 : this.data.page;
      const nextPage = currentPage + 1;
      const hasMore = products.length < total;

      const list = refresh ? products : this.data.list.concat(products);
      const decorated = this.decorateList(list);

      this.setData({
        list: decorated,
        total,
        hasMore,
        page: nextPage,
        loading: false,
      });
    } catch (error) {
      console.error('fetchList error', error);
      wx.showToast({ title: error.message || 'Load failed', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  ensureScroll(refresh) {
    if (refresh) {
      this.setData({ page: 1, hasMore: true });
      return true;
    }
    if (!this.data.hasMore || this.data.loading) {
      return false;
    }
    return true;
  },

  decorateList(list) {
    return list.map((item) => {
      // 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉㈡櫃閻掑﹤銆掑锝呬壕濠电偤妫块崡鍐茬暦閸洖绠婚柛娑卞灣椤︹晜绻涢弶鎴濇倯闁挎岸鏌涘Ο鑽も姇闁瑰嘲鎳愰幑鍕Ω閿旇姤顓?images[0]闂?      const coverImage = item.images && item.images.length > 0
        ? item.images.find(img => img.type === 'cover') || item.images[0]
        : null;
      const coverUrl = parseImage(coverImage) || this.data.defaultCover;

      return {
        ...item,
        cover_url: coverUrl,
        title: item.title || '',
        subtitle: item.subtitle || '',
        price: item.price ? (item.price / 100).toFixed(2) : '0.00', // 濠电偛顕繛鈧柡鈧柆宥嗗亱闁归棿绀佺涵鈧梺鍝勬处濮樸劎绮旈幘顔界叆婵炴垶鐟ㄦ竟姗€鏌涢妸銉ヮ劉婵炵⒈浜、妤呭焵椤掑嫬鍌?
        stock: item.stock || 0,
        category: item.categories && item.categories.length > 0 ? item.categories[0] : '',
        status: item.published ? 'online' : 'offline',
        created_display: item.created_at ? formatDate(item.created_at) : '',
      };
    });
  },

  normalizeCategoryValue(category = '') {
    // 闂備胶顭堢换鎺楀储瑜旈、娆撳箛閺夎法浼嬪┑鐘诧工濡寮搁悩娴嬫闁哄啠鍋撳鐟邦儔閸┾偓妞ゆ帊鑳剁粻鐐烘煏閸℃妯€闁诡垰鍟村畷鐔碱敃閵忊懇鍋撻懡銈囩＜妞ゆ劑鍎洪崵娆撴煙缁涘湱绡€鐎?    const map = {
      'K-pop濠电偞鍨堕幐濠氬箲娴ｇ儤顐?: 'K-Pop 濠电偞鍨堕幐濠氬箲娴ｇ儤顐?,
      'K-Pop 濠电偞鍨堕幐濠氬箲娴ｇ儤顐?: 'K-Pop 濠电偞鍨堕幐濠氬箲娴ｇ儤顐?,
    };
    return map[category] || category;
  },

  findMissingMockProducts(mockList = [], existing = []) {
    const existingIds = new Set(existing.map(item => item._id || item.album_id));
    return mockList.filter(item => item && !existingIds.has(item.album_id));
  },

  async syncMockProductsToCloud(mockList = []) {
    const todayTs = this.getTodayTimestamp();
    for (const item of mockList) {
      const payload = this.buildProductPayloadFromMock(item, todayTs);
      try {
        await callFunction('admin_createProduct', { productData: payload });
      } catch (err) {
        console.error('sync mock to cloud failed', item, err);
      }
    }
  },

  buildProductPayloadFromMock(item, ts) {
    return {
      title: item.title || '',
      subtitle: item.artist || '',
      description: item.description || '',
      categories: [item.category || ''],
      tags: [],
      price: Math.round((item.price || 0) * 100),
      cost: 0,
      stock: item.stock || 0,
      is_presale: false,
      presale_date: null,
      images: item.cover_url ? [{ fileID: item.cover_url, type: 'cover', order: 0 }] : [],
      sku: [],
      published: item.status !== 'offline',
      created_at: ts,
      updated_at: ts,
    };
  },

  getTodayTimestamp() {
    // 闂備焦鎮堕崕閬嶅箹椤愶附鍋╅柣鎰靛墰閳?2025-12-08 00:00:00
    return new Date('2025-12-08').getTime();
  },

  hasMockSynced(category = '') {
    try {
      const cache = wx.getStorageSync(MOCK_SYNC_KEY) || {};
      // '' 濠电偛顕刊瀵哥礊閳ь剟鏌曢崱妤€鏆ｇ€规洘顨婃俊鎼佸煛娴ｇ袚闂備礁鎲＄敮鎺懳涘☉姘仏妞ゆ劧闄勯弲顒佺箾閹寸伝顏堟倵閼姐倗纾兼い鎰剁稻椤绱掔拠鎻掓殭妞ゎ厹鍔戞俊鍫曞幢濮楀棙袧濠电偞娼欓崥瀣晪闂佸憡蓱閻╊垶骞冩禒瀣╅柕澶堝劚缁额喗绻涙潏鍓хɑ闁瑰憡鎮傚畷瑙勬償閿濆洤鏆楅梺鐓庮潟閸婃牠鎮鹃柆宥嗙厸鐎广儱鎳忕粚鎸庛亜?
      return cache[category || '_all'] === true;
    } catch (e) {
      return false;
    }
  },

  markMockSynced(category = '') {
    try {
      const cache = wx.getStorageSync(MOCK_SYNC_KEY) || {};
      cache[category || '_all'] = true;
      wx.setStorageSync(MOCK_SYNC_KEY, cache);
    } catch (e) {
      // 闂傚鍋勫ú銊╁疾椤愶箑姹查柟閭﹀枓閸嬫挸鈽夊▍顓т邯瀹曟垵顓兼径瀣弳濠电偛妫欑敮鈺呭吹閺嶎厽鐓ユ繛鎴灻〃娆戠磼濡も偓椤﹂潧顫忛懖鈺傚珰鐎瑰壊鍠楅弳浣糕攽閻愮數绡€闁煎啿鐖奸崺?
    }
  },

  loadMore() {
    this.fetchList(false);
  },

  handleAdd() {
    wx.navigateTo({
      url: '/pages/admin/product-edit?mode=create',
    });
  },

  openEdit(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({
      url: `/pages/admin/product-edit?productId=${id}`,
    });
  },

  async togglePublished(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;

    const product = this.data.list.find(item => item._id === id || item.album_id === id);
    if (!product) return;

    const newPublished = !product.published;
    try {
      wx.showLoading({ title: 'Updating', mask: true });
      const res = await callFunction('admin_updateProduct', {
        productId: id,
        productData: {
          published: newPublished,
        },
      });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || 'Update failed');
      }

      wx.showToast({
        title: newPublished ? '闁诲氦顫夐悺鏇烆嚕閹惧墎绠旈柛宀€鍋涢崙? : '闁诲氦顫夐悺鏇烆嚕閹惧墎绠旈柛娑欐綑閸?,
        icon: 'success',
      });

      // 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鐘叉搐缁€鍡樹繆閵堝懎顏ラ柍?
      const list = this.data.list.map((item) => {
        if (item._id === id) {
          return { ...item, published: newPublished, status: newPublished ? 'online' : 'offline' };
        }
        return item;
      });
      this.setData({ list });
    } catch (error) {
      wx.hideLoading();
      console.error('togglePublished error', error);
      wx.showToast({ title: error.message || 'Update failed', icon: 'none' });
    }
  },

  // 闂備礁缍婂褏绱炴繝鍥ч棷婵炲樊浜滅粻鑲┾偓骞垮劚鐎氼喚绮欐繝鍥ㄧ厽闁冲搫鍠氶悞楣冩煕濞呰娲ゅΛ姗€鎮峰▎蹇擃伀闁?
  toggleBatchMode() {
    const batchMode = !this.data.batchMode;
    this.setData({
      batchMode,
      selectedIds: batchMode ? [] : [],
    });
  },

  toggleSelect(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    const selectedIds = [...this.data.selectedIds];
    const index = selectedIds.indexOf(id);
    if (index > -1) {
      selectedIds.splice(index, 1);
    } else {
      selectedIds.push(id);
    }
    this.setData({ selectedIds });
  },

  selectAll() {
    const allIds = this.data.list.map(item => item._id).filter(id => id);
    this.setData({ selectedIds: allIds });
  },

  clearSelection() {
    this.setData({ selectedIds: [] });
  },

  async batchUpdatePublished(e) {
    const selectedIds = this.data.selectedIds;
    if (selectedIds.length === 0) {
      wx.showToast({ title: 'Select products first', icon: 'none' });
      return;
    }

    const published = e.currentTarget.dataset.published === 'true' || e.currentTarget.dataset.published === true;

    try {
      wx.showLoading({ title: 'Batch updating', mask: true });
      const res = await callFunction('admin_batchUpdateProducts', {
        productIds: selectedIds,
        updates: { published },
      });
      wx.hideLoading();

      if (!res.success) {
        throw new Error(res.message || 'Batch update failed');
      }

      wx.showToast({
        title: Updated  products,
        icon: 'success',
      });

      // 闂備礁鎲＄敮锟犲绩闁秴钃熷┑鐘叉搐缁€鍡樹繆閵堝懎顏ラ柍?
      this.fetchList(true);
      this.setData({ selectedIds: [], batchMode: false });
    } catch (error) {
      wx.hideLoading();
      console.error('batchUpdatePublished error', error);
      wx.showToast({ title: error.message || 'Batch update failed', icon: 'none' });
    }
  },

  async batchUpdatePrice() {
    const selectedIds = this.data.selectedIds;
    if (selectedIds.length === 0) {
      wx.showToast({ title: 'Select products first', icon: 'none' });
      return;
    }

    wx.showModal({
      title: 'Batch update price',
      editable: true,
      placeholderText: 'Enter new price (yuan)',
      success: async (modalRes) => {
        if (modalRes.confirm && modalRes.content) {
          const price = Number(modalRes.content);
          if (isNaN(price) || price < 0) {
            wx.showToast({ title: 'Price must be a non-negative number', icon: 'none' });
            return;
          }

          try {
            wx.showLoading({ title: 'Batch updating', mask: true });
            const res = await callFunction('admin_batchUpdateProducts', {
              productIds: selectedIds,
              updates: { price: Math.round(price * 100) }, // 闂備胶顭堢换鎰板疮閸愯褰掑幢濞戞顦?            });
            wx.hideLoading();

            if (!res.success) {
              throw new Error(res.message || 'Batch update failed');
            }

            wx.showToast({
              title: Updated  products,
              icon: 'success',
            });

            this.fetchList(true);
            this.setData({ selectedIds: [], batchMode: false });
          } catch (error) {
            wx.hideLoading();
            console.error('batchUpdatePrice error', error);
            wx.showToast({ title: error.message || 'Batch update failed', icon: 'none' });
          }
        }
      },
    });
  },

  async batchUpdateStock() {
    const selectedIds = this.data.selectedIds;
    if (selectedIds.length === 0) {
      wx.showToast({ title: 'Select products first', icon: 'none' });
      return;
    }

    wx.showModal({
      title: 'Batch update stock',
      editable: true,
      placeholderText: 'Enter new stock quantity',
      success: async (modalRes) => {
        if (modalRes.confirm && modalRes.content) {
          const stock = Number(modalRes.content);
          if (isNaN(stock) || stock < 0) {
            wx.showToast({ title: 'Stock must be a non-negative number', icon: 'none' });
            return;
          }

          try {
            wx.showLoading({ title: 'Batch updating', mask: true });
            const res = await callFunction('admin_batchUpdateProducts', {
              productIds: selectedIds,
              updates: { stock },
            });
            wx.hideLoading();

            if (!res.success) {
              throw new Error(res.message || 'Batch update failed');
            }

            wx.showToast({
              title: Updated  products,
              icon: 'success',
            });

            this.fetchList(true);
            this.setData({ selectedIds: [], batchMode: false });
          } catch (error) {
            wx.hideLoading();
            console.error('batchUpdateStock error', error);
            wx.showToast({ title: error.message || 'Batch update failed', icon: 'none' });
          }
        }
      },
    });
  },
});

