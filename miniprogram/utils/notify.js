const showToastOnCurrentPage = (options = {}) => {
  const pages = getCurrentPages();
  if (!pages.length) return;
  const current = pages[pages.length - 1];
  const comp = current.selectComponent('#notificationToast');
  if (comp && typeof comp.show === 'function') {
    comp.show(options);
  } else {
    console.warn('notificationToast component not found on current page');
  }
};

const triggerPromotion = (albumId) => {
  showToastOnCurrentPage({
    title: '限时活动',
    content: '点击查看本次限时折扣专辑',
    type: '活动',
    duration: 4000,
    link_page: '/pages/detail/index',
    link_params: { album_id: albumId },
  });
};

module.exports = {
  showToastOnCurrentPage,
  triggerPromotion,
};




