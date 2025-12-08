// cloudfunctions/common/adminLogger.js
// 管理员操作日志记录工具

const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

/**
 * 记录管理员操作日志
 * @param {string} action - 操作名称
 * @param {string} adminId - 管理员 OPENID
 * @param {object} input - 输入参数（可选，敏感信息会被过滤）
 * @param {object} result - 结果（可选）
 * @param {Error} error - 错误（可选）
 */
async function logAdminAction(action, adminId, input = {}, result = null, error = null) {
  try {
    const logData = {
      action,
      adminId,
      input: sanitizeInput(input),
      result: result ? { success: result.success || false, message: result.message || '' } : null,
      error: error ? { message: error.message, code: error.code } : null,
      timestamp: Date.now(),
      requestId: cloud.getWXContext().REQUESTID || '',
    };

    await db.collection('admin_logs').add({
      data: logData,
    });
  } catch (logError) {
    console.error('logAdminAction error', logError);
    // 不抛出错误，避免影响主流程
  }
}

/**
 * 清理敏感信息
 */
function sanitizeInput(input) {
  if (!input || typeof input !== 'object') return input;
  const sanitized = { ...input };
  const sensitiveKeys = ['password', 'token', 'secret', 'key', 'openid'];
  sensitiveKeys.forEach(key => {
    if (sanitized[key]) {
      sanitized[key] = '***';
    }
  });
  return sanitized;
}

module.exports = {
  logAdminAction,
};

