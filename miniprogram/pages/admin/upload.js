// pages/admin/upload.js
const { ensureAdmin, getCurrentOpenId } = require('../../utils/admin');

Page({
  data: {
    selectedImage: '', // 闂傚倸鍊风欢锟犲磻閸曨垁鍥敋閳ь剟骞婂▎鎾崇闁挎棁妫勯崜顓㈡⒑閸涘﹥澶勯柛瀣噽缁宕奸妷锔惧幗濠德板€愰崑鎾寸箾鐠囇呯ɑ鐎垫澘瀚鍏煎緞婵犲嫮娼夐梻浣筋嚃閸ㄨ鲸绔熼崱娑欏亜闁告侗鍨崑?    fileName: '', // 闂傚倷鐒﹂幃鍫曞磿鏉堛劍娅犻柤鎭掑劜濞呯娀鏌″搴″箹婵☆偅锕㈤弻娑㈠Ψ椤栫偞顎嶅銈嗗姃缁瑩寮?    uploading: false, // 闂傚倷绀侀幖顐も偓姘卞厴瀹曡瀵奸弶鎴犵暰婵炶揪绲芥竟濠傤焽娴煎瓨鐓ユ繝闈涙閸ｆ椽妫呴澶婂闁宠棄顦甸獮妯肩驳鐟欏嫷鏆紓?
    uploadResult: null, // 婵犵數鍋為崹鍫曞箰閹间焦鏅濋柨婵嗘处椤洟鏌涢幘鑼跺厡缁炬儳銈搁弻鐔煎箚瑜滈崵鐔访?
  },

  async onLoad() {
    await ensureAdmin();
  },

  async onShow() {
    await ensureAdmin({ force: false, showToast: false });
  },

  /**
   * 闂傚倸鍊风欢锟犲磻閸曨垁鍥箥椤旂懓浜炬慨妯稿劚婵倻鈧娲栭悥鐓庣暦濠婂棭妲诲?
   */
  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        const fileName = res.tempFiles[0].name || `image_${Date.now()}.jpg`;
        
        this.setData({
          selectedImage: tempFilePath,
          fileName: fileName,
          uploadResult: null, // 濠电姷鏁搁崑鐐哄箰閹间礁绠犳俊顖濄€€閺嬪秹骞栧ǎ顒€鐏柍缁樻礋閹鏁愭惔婵堢泿濡炪們鍊曢幊姗€寮婚敐澶娢╅柕澶堝労娴犲湱绱撴担璇℃當闁稿﹤婀遍埀顒勬涧閵堟悂骞冮埡鍛仺闁割煈鍋勯惃楣冩⒒?        });
      },
      fail: (err) => {
        console.error('chooseImage error', err);
        wx.showToast({
          title: 'Choose image failed',
          icon: 'none',
        });
      },
    });
  },

  /**
   * 婵犵數鍋為崹鍫曞箰閹间焦鏅濋柨婵嗘处椤洟鏌涢锝嗙闁绘劕锕弻娑㈠箻濡も偓閸犳岸寮?
   */
  async uploadImage() {
    if (!this.data.selectedImage) {
      wx.showToast({
        title: 'Pick an image first',
        icon: 'none',
      });
      return;
    }

    if (this.data.uploading) {
      return;
    }

    this.setData({
      uploading: true,
      uploadResult: null,
    });

    try {
      // 1. 婵犵數鍋為崹鍫曞箰閹间焦鏅濋柨婵嗘处椤洟鏌涢锝嗙闁绘劕锕弻娑㈠箻濡も偓閸犳岸寮抽鍕拺闁告稑锕ゅù顔姐亜閿濆繐顩柤娲憾椤㈡稑鈹冮幆褌澹曞┑鐐村灦椤忣亪顢旈崼婵堬紱?
      const cloudPath = `images/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.jpg`;
      
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: this.data.selectedImage,
      });

      if (!uploadRes.fileID) {
        throw new Error('Upload failed: save image info failed');
      }

      // 2. 闂傚倷绀侀崥瀣磿閹惰棄搴婇柤鑹扮堪娴滃綊鏌涢妷顔荤暗濞存粌缍婇弻鐔煎箚瑜嶉弳杈ㄣ亜閵堝懏鍤囬柡宀嬬秮閿濈偤顢楅埀顒佷繆娴犲鐓?openid
      let openid = getCurrentOpenId();
      if (!openid) {
        // 婵犵數濮烽。浠嬪焵椤掆偓閸熷潡鍩€椤掆偓缂嶅﹪骞冨Ο璇茬窞闁归偊鍓欓悵妯侯渻閵堝棗鍧婇柛瀣尰缁绘繈鍩€椤掑嫬绾ч柟瀛樻⒐閻撱垽姊洪弬銉︽珔闁哥噥鍨崇划?openid闂傚倷鐒︾€笛呯矙閹达附鍤愭い鏍仦閸庡秹鏌涢幘妤€瀚悵浼存⒑閸濆嫭鍌ㄩ柛銊ф嚀閳诲秹濮€閵堝棛鍘搁梺绋挎湰缁嬫垿顢撳鍕垫闁绘劘灏欑粻鑽も偓?        const app = getApp();
        openid = await app.getOpenId();
        if (!openid) {
        throw new Error('Upload failed: fileID missing');
        }
      }

      // 3. 闂備浇宕垫慨鎾敄閸涙潙鐤ù鍏兼綑閺嬩線鏌曢崼婵囶棤妞も晜鐓￠弻鐔衡偓娑欘焽缁犳挻鎱ㄩ敐鍡楀闁哄备鍓濈粭鐔煎焵椤掑嫨鈧倿鏁傞悙顒€搴婂┑顔缴戞晶搴ㄥ磻閹炬枼妲堟繛鍜佸弾娴滄粓婀佸┑顔姐仜閸嬫捇鏌熼銊ユ搐閻愬﹪鏌ㄩ弮鍥ㄧ《缂佺姵宀稿铏规嫚閳ュ啿瀛ｉ梺鎼炲妺閸楀啿鐣烽崫鍕殕闁告洦鍋呴悗顒勬⒑缂佹﹩娈旈柣妤€妫涚划濠囨晝閸屾氨顔?      const saveRes = await wx.cloud.callFunction({
        name: 'saveImageInfo',
        data: {
          fileID: uploadRes.fileID,
          fileName: this.data.fileName,
          uploadTime: Date.now(),
          uploaderOpenid: openid,
        },
      });

      if (saveRes.result && saveRes.result.success) {
        this.setData({
          uploadResult: {
            success: true,
            message: 'Upload succeeded',
            fileID: uploadRes.fileID,
          },
          uploading: false,
        });

        wx.showToast({
          title: 'Upload succeeded',
          icon: 'success',
        });

        // 濠电姷鏁搁崑鐐哄箰閹间礁绠犻柟鐗堟緲閻撴﹢鏌″搴″箺闁绘帟顕ч…璺ㄦ崉娓氼垱歇闂佸憡锕╅崜鐔煎蓟閿濆惟闁靛鍎烘禒鐓庘攽閻愯尙鎽犻柨鏇樺灲楠炲啳顦圭€规洝鍩栭ˇ鐗堟償閿濆孩啸闂傚倷绀侀幖顐﹀磹閸ф鐒垫い鎺嶈兌閵嗘帡鏌嶇憴鍕缂佽鲸鎸婚幏鍛村醇濠靛洤娅ч梺杞扮劍閸庢娊鍩ユ径鎰缂佹稖顫夐。鑲╃磽?
        setTimeout(() => {
          this.setData({
            selectedImage: '',
            fileName: '',
          });
        }, 3000);
      } else {
        throw new Error(saveRes.result?.message || 'Save image info failed');
      }
    } catch (error) {
      console.error('uploadImage error', error);
      this.setData({
        uploadResult: {
          success: false,
          message: error.message || 'Upload failed, please retry',
        },
        uploading: false,
      });

      wx.showToast({
        title: 'Upload failed',
        icon: 'none',
      });
    }
  },
});
