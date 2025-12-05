const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const crypto = require('crypto');

/**
 * 简单管理员登录
 * 入参：{ username, password }
 * 返回：{ token }
 */
exports.main = async (event) => {
  try {
    const { username, password } = event || {};
    if (!username || !password) {
      return {
        success: false,
        message: '用户名和密码不能为空',
        code: 'INVALID_PARAM',
      };
    }

    const res = await db
      .collection('admins')
      .where({ username, password })
      .limit(1)
      .get();

    if (!res.data || !res.data.length) {
      return {
        success: false,
        message: '用户名或密码错误',
        code: 'AUTH_FAILED',
      };
    }

    const admin = res.data[0];
    const raw = `${admin._id}-${Date.now()}-${Math.random()}`;
    const token = crypto.createHash('sha256').update(raw).digest('hex');

    await db.collection('admin_tokens').add({
      data: {
        admin_id: admin._id,
        token,
        role: admin.role || 'admin',
        created_at: new Date(),
      },
    });

    return {
      success: true,
      data: {
        token,
        admin: {
          _id: admin._id,
          username: admin.username,
          role: admin.role || 'admin',
        },
      },
    };
  } catch (error) {
    console.error('adminLogin error', error);
    return {
      success: false,
      message: error.message || '管理员登录失败',
      code: 'ADMIN_LOGIN_ERROR',
    };
  }
};



