// cloudfunctions/admin_sortBanners/index.js
// 管理员排序Banner

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";

/**
 * 验证管理员权限
 */
function requireAdmin() {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  if (!openid || openid !== ADMIN_OPENID) {
    const error = new Error('无权限访问：需要管理员权限');
    error.code = 401;
    error.statusCode = 401;
    throw error;
  }
  return { isAdmin: true, openid };
}

/**
 * admin_sortBanners
 * 排序Banner
 * 入参：{
 *   bannerIds: Array<string>    // 排序后的Banner ID数组
 * }
 * 返回：{
 *   success: boolean,
 *   message: string
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { bannerIds } = event || {};

    if (!Array.isArray(bannerIds) || bannerIds.length === 0) {
      return {
        success: false,
        message: 'bannerIds 必须是非空数组',
        code: 'INVALID_PARAM',
      };
    }

    // 批量更新order
    const updatePromises = bannerIds.map((bannerId, index) => {
      return db.collection('banners').doc(bannerId).update({
        data: {
          order: index + 1,
        },
      });
    });

    await Promise.all(updatePromises);

    return {
      success: true,
      message: 'Banner排序成功',
    };
  } catch (error) {
    console.error('admin_sortBanners error', error);

    if (error.code === 401) {
      return {
        success: false,
        message: error.message || '无权限访问',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      };
    }

    return {
      success: false,
      message: error.message || '排序Banner失败',
      code: 'SORT_BANNERS_ERROR',
    };
  }
};



