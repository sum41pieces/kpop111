const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

const REQUIRED_FUNCTIONS = [
  'getAlbumList',
  'getAlbumDetail',
  'createOrder',
  'payOrder',
  'getAlbumRealtimeData',
  'verifyAdminCode',
];

const REQUIRED_COLLECTIONS = ['albums', 'orders', 'cart', 'admin_codes'];

exports.main = async () => {
  const result = {
    functions: [],
    collections: [],
  };

  for (const func of REQUIRED_FUNCTIONS) {
    try {
      await cloud.callFunction({
        name: func,
        data: {},
      });
      result.functions.push({ name: func, status: 'ok' });
    } catch (error) {
      result.functions.push({
        name: func,
        status: 'error',
        message: error.message,
      });
    }
  }

  for (const col of REQUIRED_COLLECTIONS) {
    try {
      await db.collection(col).limit(1).get();
      result.collections.push({ name: col, status: 'ok' });
    } catch (error) {
      result.collections.push({
        name: col,
        status: 'error',
        message: error.message,
      });
    }
  }

  return {
    success: true,
    data: result,
  };
};


