Component({
  properties: {},

  data: {
    visible: false,
    title: '',
    content: '',
    type: '',
    link_page: '',
    link_params: null,
    animationClass: '',
    _hideTimer: null,
  },

  methods: {
    show(options = {}) {
      const {
        title = '通知',
        content = '',
        type = '',
        duration = 3000,
        link_page = '',
        link_params = null,
      } = options;

      if (this.data._hideTimer) {
        clearTimeout(this.data._hideTimer);
      }

      this.setData(
        {
          title,
          content,
          type,
          link_page,
          link_params,
          visible: true,
          animationClass: 'fade-in-up',
        },
        () => {
          const timer = setTimeout(() => {
            this.hide();
          }, duration);
          this.setData({ _hideTimer: timer });
        },
      );
    },

    hide() {
      if (!this.data.visible) return;
      this.setData({ animationClass: 'fade-out-down' });
      setTimeout(() => {
        this.setData({
          visible: false,
          _hideTimer: null,
        });
      }, 220);
    },

    onTap() {
      const { link_page, link_params } = this.data;
      if (link_page) {
        const query =
          link_params && Object.keys(link_params).length
            ? `?${Object.keys(link_params)
                .map((k) => `${k}=${encodeURIComponent(link_params[k])}`)
                .join('&')}`
            : '';
        wx.navigateTo({
          url: `${link_page}${query}`,
        });
      }
      this.hide();
    },
  },
});




