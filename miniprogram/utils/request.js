const { clearAdminCache } = require('./admin');

const DEFAULT_OPTIONS = {
  loading: false,
  loadingText: 'Loading',
  toastError: true,
  errorMessage: 'Request failed',
};

const callFunction = async (name, data = {}, options = {}) => {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  if (!name) {
    throw new Error('callFunction requires a cloud function name.');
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
    if (result.code === 'UNAUTHORIZED' || result.statusCode === 401) {
      clearAdminCache();
    }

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
        title: opts.errorMessage || 'Network error',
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
