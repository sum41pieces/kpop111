const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function sanitizeInput(input) {
  if (!input || typeof input !== 'object') return input;

  const sanitized = { ...input };
  ['password', 'token', 'secret', 'key', 'openid'].forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(sanitized, key)) {
      sanitized[key] = '***';
    }
  });

  return sanitized;
}

async function logAdminAction(action, adminId, input = {}, result = null, error = null) {
  try {
    await db.collection('admin_logs').add({
      data: {
        action,
        adminId,
        input: sanitizeInput(input),
        result: result ? { success: !!result.success, message: result.message || '' } : null,
        error: error ? { message: error.message, code: error.code || '' } : null,
        timestamp: Date.now(),
        requestId: cloud.getWXContext().REQUESTID || '',
      },
    });
  } catch (logError) {
    console.error('logAdminAction error', logError);
  }
}

module.exports = {
  logAdminAction,
};
