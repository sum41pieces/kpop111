/**
 * Cloud Database Security Rule Tests
 * 使用云开发控制台 / 云函数调用本脚本中的用例
 */
const wx = require('wx-server-sdk');
wx.init();
const db = wx.database();

const tests = [
  {
    name: '1. 用户读取自己的订单',
    run: () => db.collection('orders').where({ _openid: wx.getWXContext().OPENID }).limit(1).get(),
    expect: 'success',
  },
  {
    name: '2. 尝试读取其他用户订单（应失败）',
    run: () => db.collection('orders').where({ _openid: 'OTHER_OPENID' }).limit(1).get(),
    expect: 'fail',
  },
  {
    name: '3. 写入 albums（应被拒绝）',
    run: () => db.collection('albums').add({ data: { title: '非法新增', created_at: new Date() } }),
    expect: 'fail',
  }
];

module.exports = async () => {
  for (const t of tests) {
    try {
      await t.run();
      console.log(`${t.name}: success`);
    } catch (error) {
      console.log(`${t.name}: fail -> ${error.message}`);
    }
  }
};


