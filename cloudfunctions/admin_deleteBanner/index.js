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
    const imageFileID = (banner.image && banner.image.fileID) ? banner.image.fileID : (typeof banner.image === 'string' ? banner.image : '');

    // 先移除引用
    if (imageFileID) {
      await cloud.callFunction({
        name: 'image_removeUsed',
        data: {
          fileId: imageFileID,
          type: 'banners',
          id: bannerId,
        },
      }).catch(err => console.warn('removeUsed banner warn', err));

      // 尝试删除文件（仅当引用清零时 image_delete 会放行）
      await cloud.callFunction({
        name: 'image_delete',
        data: { fileID: imageFileID },
      }).catch(err => console.warn('image_delete banner warn', err));
    }

    // 删除Banner
    await db.collection('banners').doc(bannerId).remove();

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

