const {
  getAdminInfo,
  setAdminCache,
  clearAdminCache,
  checkIsAdmin,
} = require('./admin');

const setAdminSession = ({ admin }) => {
  if (admin) {
    setAdminCache({
      isAdmin: true,
      admin,
      openid: admin.openid || '',
    });
  }
};

const clearAdminSession = () => clearAdminCache();
const isAdminAuthed = () => checkIsAdmin();

module.exports = {
  setAdminSession,
  getAdminInfo,
  clearAdminSession,
  isAdminAuthed,
};


