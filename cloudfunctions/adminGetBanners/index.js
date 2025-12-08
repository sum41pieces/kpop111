// cloudfunctions/adminGetBanners/index.js
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

// 管理员权限验证（内联，避免模块引用问题）
const ADMIN_OPENID = "otpXv609K7ExhvJ3QkrMrnpYPmu0";
function requireAdmin() {
  // 使用 cloud.getWXContext() 获取 openid（正确方式）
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
 * adminGetBanners
 * 管理员获取所有 Banners 数据（包括未启用的）
 * 入参：无
 * 返回：banners 列表，包含关联的图片 fileID
 */
exports.main = async (event, context) => {
  try {
    // 验证管理员权限
    requireAdmin();

    // 获取所有 banners（管理员可以看到所有，包括未启用的）
    const res = await db.collection('banners')
      .orderBy('order', 'asc')
      .orderBy('createdAt', 'desc')
      .get();

    const banners = res.data || [];

    // 获取图片的 fileID
    const bannersWithImages = await Promise.all(
      banners.map(async (banner) => {
        if (banner.imageRef) {
          try {
            const imageRes = await db.collection('images').doc(banner.imageRef).get();
            if (imageRes.data && !imageRes.data.deleted) {
              return {
                ...banner,
                imageRef: imageRes.data.fileID, // 将 imageRef 替换为 fileID，方便前端使用
              };
            }
          } catch (e) {
            console.error('获取图片失败:', e);
          }
        }
        return banner;
      })
    );

    return {
      success: true,
      data: bannersWithImages,
    };
  } catch (error) {
    console.error('adminGetBanners error', error);
    
    // 如果是权限错误，返回 401
    if (error.code === 401 || error.statusCode === 401) {
      return {
        success: false,
        code: 401,
        message: '无权限访问：需要管理员权限',
      };
    }

    return {
      success: false,
      message: error.message || '获取 Banners 失败',
      code: 'ADMIN_GET_BANNERS_ERROR',
    };
  }
};

