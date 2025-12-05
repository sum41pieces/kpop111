const padZero = (num) => (num < 10 ? `0${num}` : `${num}`);

const formatDate = (date) => {
  const d = date ? new Date(date) : new Date();
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  const y = d.getFullYear();
  const m = padZero(d.getMonth() + 1);
  const day = padZero(d.getDate());
  const hh = padZero(d.getHours());
  const mm = padZero(d.getMinutes());
  return `${y}-${m}-${day} ${hh}:${mm}`;
};

const formatPrice = (value) => {
  const num = Number(value || 0);
  return num.toFixed(2);
};

const safeNavigate = (url, method = 'navigateTo') => {
  if (!url) return;
  const fn = wx[method];
  if (typeof fn !== 'function') {
    console.warn('safeNavigate: invalid method', method);
    return;
  }
  fn({ url });
};

module.exports = {
  formatDate,
  formatPrice,
  safeNavigate,
};


