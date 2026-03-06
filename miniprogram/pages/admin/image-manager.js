// pages/admin/image-manager.js
// 濠电姵顔栭崹杈╂暜婵犲嫮绀婇悗锝庡亝閸庣喖鏌熸ィ鍐炬澓闁告埃鍋撻梻浣藉吹閸嬫稑螞濠靛违濠㈣埖鍔栭ˉ?
const { ensureAdmin } = require('../../utils/admin');
const { callFunction } = require('../../utils/request');
const { parseImage } = require('../../utils/image');

Page({
  data: {
    loading: true,
    mediaList: [],
    total: 0,
    page: 1,
    pageSize: 20,
    hasMore: true,
    
    // 缂傚倷鐒︾粙鎺楁儎椤栫偛鐒垫い鎺嗗亾妞わ附婢橀…鍥敍濞戞凹娴?    filterRefCount: null, // null | 0
    filterStatus: '', // '' | 'unused' | 'orphan' | 'active'
    filterType: '', // '' | 'products' | 'banners' | 'posts'
    selectedIds: [],
  },

  async onLoad() {
    const auth = await ensureAdmin();
    if (!auth) return;
    this.loadMediaList(true);
  },

  async onShow() {
    const auth = await ensureAdmin({ force: false, showToast: false });
    if (!auth) return;
    this.loadMediaList(true);
  },

  onPullDownRefresh() {
    this.loadMediaList(true);
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadMediaList(false);
    }
  },

  /**
   * 闂備礁鎲″缁樻叏閹灐褰掑炊閵娿儱鐏侀梺鐟版惈缁夊墎绮旀總绋跨閻庢稒蓱鐏忣參鏌涢…鎴滅敖闁?   */
  async loadMediaList(refresh = false) {
    try {
      if (refresh) {
        this.setData({ loading: true, page: 1 });
      } else {
        this.setData({ loading: true });
      }

      const filters = {};
      if (this.data.filterRefCount !== null) {
        filters.refCount = this.data.filterRefCount;
      }
      if (this.data.filterStatus) {
        filters.status = this.data.filterStatus;
      }
      if (this.data.filterType) {
        filters.type = this.data.filterType;
      }

      const res = await callFunction('admin_listMediaLibrary', {
        page: this.data.page,
        pageSize: this.data.pageSize,
        ...filters,
      });

      if (!res.success) {
        throw new Error(res.message || 'Load failed');
      }

      // 濠电姷顣介埀顒€鍟块埀顒€缍婇幃妯诲緞閹邦剝袝闁硅壈鎻紞鍡樺閸岀偞鐓欑紓浣姑慨澶愭煏閸ャ劌鍝烘慨濠傛健瀹曞崬螖娴ｇ硶鍋撻妶鍛闁规儳纾瓭闂佸鏉垮鐎规洜鍏橀垾锕傚箳閺冨偆妲风紓鍌氬€烽悞锕傛偡閵夆晛鍚规い鎾跺剱閸ゆ洟鏌￠崶鈺佸壉闁?
      if (res.code === 'COLLECTION_NOT_FOUND') {
        wx.showToast({
          title: 'Create media_library collection in cloud database first',
          icon: 'none',
          duration: 2500,
        });
        this.setData({ loading: false, mediaList: [], total: 0, hasMore: false });
        return;
      }

      const currentPage = refresh ? 1 : this.data.page;
      const nextPage = currentPage + 1;
      const hasMore = res.mediaList.length < res.total;

      const mediaList = refresh
        ? res.mediaList
        : this.data.mediaList.concat(res.mediaList);

      this.setData({
        mediaList,
        total: res.total,
        page: nextPage,
        hasMore,
        loading: false,
        selectedIds: [], // 闂備礁鎲＄敮锟犲绩闁秴钃熷┑鐘叉搐缁秹鏌ら崫銉︽毄妞ゅ繐鎽滅槐鎺斾沪閻愵兙浠㈤梺閫炲苯澧い锔藉閳?
      });
    } catch (error) {
      console.error('loadMediaList error', error);
      wx.showToast({ title: error.message || 'Load failed', icon: 'none' });
      this.setData({ loading: false });
    } finally {
      wx.stopPullDownRefresh();
    }
  },

  /**
   * 缂傚倷鐒︾粙鎺楁儎椤栫偛鐒垫い鎺嗗亾妞ぱ€鍋撶紓浣戒含濞堟獔fCount === 0
   */
  onFilterRefCountZero() {
    const newValue = this.data.filterRefCount === 0 ? null : 0;
    this.setData({ filterRefCount: newValue });
    this.loadMediaList(true);
  },

  /**
   * 缂傚倷鐒︾粙鎺楁儎椤栫偛鐒垫い鎺嗗亾妞ぱ€鍋撶紓浣戒含濞堟涪atus
   */
  onFilterStatusChange(e) {
    const status = e.currentTarget.dataset.status || '';
    this.setData({ filterStatus: status });
    this.loadMediaList(true);
  },

  /**
   * 缂傚倷鐒︾粙鎺楁儎椤栫偛鐒垫い鎺嗗亾妞ぱ€鍋撶紓浣戒含濞堢€e
   */
  onFilterTypeChange(e) {
    const type = e.currentTarget.dataset.type || '';
    this.setData({ filterType: type });
    this.loadMediaList(true);
  },

  /**
   * 闂備礁鎲″ú鐔虹不閺嶎厼鐒?闂備礁鎲￠悷锕傛偋濡ゅ啰鐭撻柣鎴ｅГ閺咁剟鏌涢锝囩煂闁?refCount==0 闂備礁缍婂褏绮旈幘顔煎偍闁瑰濮垫刊濂告煕濞戞﹫宸ユい銉︻殜濮婃椽骞撻幒鏃傤唶闂佹悶鍔岀紞濠傤潖娴犲围闊洦娲滈ˇ?
   */
  toggleSelect(e) {
    const id = e.currentTarget.dataset.id;
    const refCount = Number(e.currentTarget.dataset.refcount || 0);
    if (!id) return;
    if (refCount > 0) {
      wx.showToast({ title: 'Referenced images cannot be deleted', icon: 'none' });
      return;
    }
    const selectedIds = [...this.data.selectedIds];
    const idx = selectedIds.indexOf(id);
    if (idx > -1) {
      selectedIds.splice(idx, 1);
    } else {
      selectedIds.push(id);
    }
    this.setData({ selectedIds });
  },

  /**
   * 闂備礁缍婂褏绱炴繝鍥ч棷婵炲樊浜滅粈鍡涙煟濡偐甯涢柣婵堝枔閳ь剛鎳撻幉锟犳偂閿熺姴鐒垫い鎺嗗亾妞ぱ€鍋撶紓浣介哺閻燂妇绮?refCount == 0闂?   */
  async batchDeleteSelected() {
    if (!this.data.selectedIds.length) {
      wx.showToast({ title: 'Images in use cannot be batch deleted', icon: 'none' });
      return;
    }
    const fileIds = this.data.mediaList
      .filter(item => this.data.selectedIds.includes(item._id) && item.refCount === 0)
      .map(item => item.fileID);
    if (!fileIds.length) {
      wx.showToast({ title: 'No deletable images selected', icon: 'none' });
      return;
    }

    wx.showModal({
      title: 'Confirm delete',
      content: `闂佽绻愮换鎰涘Δ鍛瀭鐟滅増甯楅埛?${fileIds.length} 闁诲孩顔栭崰姘叏闂堟冻鑰挎い鎾跺剱閸ゆ洟鏌￠崶鈺佇ｉ柡鍡楃箻閺岋綁濡搁妷銉患濠电偛鐡ㄩ敃銏ゅ箖瑜斿畷鑸殿槹鎼达綆妲峰┑鐐村灦閹稿寮昏缁厽寰勯幇顒傜厬濡炪倖鐗楃粙鎰板礆閹烘埈鐔嗛悹楦挎琚梺閫炲苯澧柛濠傤煼楠炲顦版惔锝囷紲濡炪倖鎸堕崝搴ㄥ触缁?
      success: async (res) => {
        if (!res.confirm) return;
        try {
          wx.showLoading({ title: 'Deleting', mask: true });
          await Promise.all(fileIds.map(fid => callFunction('image_delete', { fileID: fid })));
          wx.hideLoading();
          wx.showToast({ title: 'Deleted', icon: 'success' });
          this.setData({ selectedIds: [] });
          this.loadMediaList(true);
        } catch (err) {
          wx.hideLoading();
          console.error('batchDeleteSelected error', err);
          wx.showToast({ title: err.message || 'Delete failed', icon: 'none' });
        }
      },
    });
  },

  /**
   * 闂備礁鎲＄敮鐐寸箾閳ь剚绻涢崨顓㈠弰鐎规洖鐖煎畷婊嗩槻妞わ絽顭烽弻銊モ槈濡厧顣圭紓渚囧枛濮橈箓濡?refCount === 0闂?   */
  async deleteImage(e) {
    const mediaId = e.currentTarget.dataset.id;
    const fileID = e.currentTarget.dataset.fileid;
    const refCount = e.currentTarget.dataset.refcount || 0;

    if (refCount > 0) {
      wx.showToast({
        title: 'Image is still referenced',
        icon: 'none',
      });
      return;
    }

    wx.showModal({
      title: 'Confirm delete',
      content: 'Delete this image? This action cannot be undone.',
      success: async (modalRes) => {
        if (modalRes.confirm) {
          try {
            wx.showLoading({ title: 'Deleting', mask: true });
            const res = await callFunction('image_delete', {
              fileID,
            });
            wx.hideLoading();

            if (res.success) {
              wx.showToast({ title: 'Deleted', icon: 'success' });
              this.loadMediaList(true);
            } else {
              throw new Error(res.message || 'Delete failed');
            }
          } catch (error) {
            wx.hideLoading();
            console.error('deleteImage error', error);
            wx.showToast({ title: error.message || 'Delete failed', icon: 'none' });
          }
        }
      },
    });
  },

  /**
   * 濠碘槅鍋呭妯尖偓姘煎灦閿濈偛顓兼径濠勫€為梺鍛婃寙閸愮偓姣?
   */
  previewImage(e) {
    const fileID = e.currentTarget.dataset.fileid;
    if (fileID) {
      wx.previewImage({
        urls: [fileID],
        current: fileID,
      });
    }
  },
});
