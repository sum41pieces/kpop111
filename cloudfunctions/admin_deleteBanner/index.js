// cloudfunctions/admin_deleteBanner/index.js
// 管理员删除Banner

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
 * admin_deleteBanner
 * 删除Banner
 * 入参：{
 *   bannerId: string,
 *   deleteFromStorage?: boolean  // 是否同时删除云存储文件
 * }
 * 返回：{
 *   success: boolean,
 *   message: string
 * }
 */
exports.main = async (event) => {
  try {
    requireAdmin();

    const { bannerId, deleteFromStorage = false } = event || {};

    if (!bannerId) {
      return {
        success: false,
        message: 'bannerId 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    // 获取Banner信息（用于删除云存储文件）
    const bannerRes = await db.collection('banners').doc(bannerId).get();
    if (!bannerRes.data) {
      return {
        success: false,
        message: 'Banner不存在',
        code: 'BANNER_NOT_FOUND',
      };
    }

    const banner = bannerRes.data;

    // 删除Banner
    await db.collection('banners').doc(bannerId).remove();

    // 可选：删除云存储文件
    if (deleteFromStorage && banner.image) {
      try {
        await cloud.deleteFile({
          fileList: [banner.image],
        });
      } catch (deleteError) {
        console.warn('删除云存储文件失败', deleteError);
        // 不阻止整个流程
      }
    }

    return {
      success: true,
      message: 'Banner删除成功',
    };
  } catch (error) {
    console.error('admin_deleteBanner error', error);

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
      message: error.message || '删除Banner失败',
      code: 'DELETE_BANNER_ERROR',
    };
  }
};

