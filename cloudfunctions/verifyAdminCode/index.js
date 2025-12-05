const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * verifyAdminCode
 * 校验管理员暗号（admin_codes 集合）
 * 入参：{ code }
 */
exports.main = async (event) => {
  try {
    const { code } = event || {};
    if (!code || !String(code).trim()) {
      return {
        success: false,
        valid: false,
        message: 'code 不能为空',
      };
    }

    const res = await db
      .collection('admin_codes')
      .where({
        code: String(code).trim(),
        active: true,
      })
      .limit(1)
      .get();

    if (!res.data || !res.data.length) {
      return {
        success: true,
        valid: false,
        message: '暗号错误或已失效',
      };
    }

    return {
      success: true,
      valid: true,
      message: '验证通过',
      adminCodeId: res.data[0]._id,
    };
  } catch (error) {
    console.error('verifyAdminCode error', error);
    return {
      success: false,
      valid: false,
      message: error.message || '校验失败',
    };
  }
};



