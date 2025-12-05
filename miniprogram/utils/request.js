const DEFAULT_OPTIONS = {
  loading: false,
  loadingText: '加载中',
  toastError: true,
  errorMessage: '请求失败',
};

const callFunction = async (name, data = {}, options = {}) => {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  if (!name) {
    throw new Error('callFunction 需传入云函数名称');
  }
  try {
    if (opts.loading) {
      wx.showLoading({
        title: opts.loadingText,
        mask: true,
      });
    }
    const res = await wx.cloud.callFunction({
      name,
      data,
    });
    const result = res.result || {};
    if (opts.toastError && result.success === false) {
      wx.showToast({
        title: result.message || opts.errorMessage,
        icon: 'none',
      });
    }
    return result;
  } catch (error) {
    console.error(`callFunction ${name} error`, error);
    if (opts.toastError) {
      wx.showToast({
        title: opts.errorMessage || '网络异常',
        icon: 'none',
      });
    }
    throw error;
  } finally {
    if (opts.loading) {
      wx.hideLoading();
    }
  }
};

module.exports = {
  callFunction,
};


