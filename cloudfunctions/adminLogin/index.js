const cloud = require('wx-server-sdk');
const { requireAdmin } = require('../common/adminAuth');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

exports.main = async (event = {}) => {
  try {
    const { admin, profile } = await requireAdmin();
    const { username } = event;

    if (username && admin.username && username.trim() !== admin.username) {
      return {
        success: false,
        message: 'Username does not match the current admin account.',
        code: 'AUTH_FAILED',
      };
    }

    return {
      success: true,
      data: {
        admin: profile,
      },
    };
  } catch (error) {
    console.error('adminLogin error', error);
    if (error.code === 'UNAUTHORIZED' || error.statusCode === 401) {
      return {
        success: false,
        message: error.message || 'Unauthorized',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || 'Admin login failed.',
      code: 'ADMIN_LOGIN_ERROR',
    };
  }
};
