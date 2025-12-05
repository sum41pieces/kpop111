const modules = [
  { name: 'getAlbumList', payload: { page: 1, pageSize: 5 } },
  { name: 'getAlbumDetail', payload: { album_id: 'demo_album_id' } },
  { name: 'addToCart', payload: { album_id: 'demo_album_id', quantity: 1 } },
  { name: 'getCart', payload: {} },
  { name: 'createOrder', payload: { items: [{ album_id: 'demo_album_id', quantity: 1 }] } },
  { name: 'payOrder', payload: { order_id: 'demo_order_id' } },
];

const run = async () => {
  console.log('--- checkAllModules START ---');
  for (const mod of modules) {
    try {
      console.log(`▶ 调用 ${mod.name}`);
      const res = await wx.cloud.callFunction({
        name: mod.name,
        data: mod.payload,
      });
      console.log(`✔ ${mod.name} 成功`, res.result);
    } catch (error) {
      console.error(`✘ ${mod.name} 失败`, error);
    }
  }
  console.log('--- checkAllModules END ---');
};

module.exports = {
  run,
};


