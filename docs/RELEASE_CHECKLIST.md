# 发布前自检清单（不改数据，仅检查）

## 快速检查
- [ ] `bash scripts/tests/run_all.sh` 通过（若脚本存在）
- [ ] `fix_image_references` dry-run 无异常
- [ ] `image_gc` dry-run 输出合理
- [ ] 商品列表筛选/排序功能正常（价格/库存/状态/SKU）
- [ ] Banner 排序/跳转校验正常
- [ ] 图片库筛选、批量删除（refCount=0）正常
- [ ] Dashboard 数据展示正常（24h 新订单、低库存）

## 安全与配置
- [ ] 确认未提交真实密钥/APPID/ENV（应为占位符）
- [ ] 上传接口已校验大小/MIME，含时间戳防重放
- [ ] 数据库索引：products(published,categories,created_at)、orders(status,createTime)、media_library(refCount,status)

## 构建与打包
- [ ] 小程序构建通过（不含私有配置）
- [ ] release 包含：源码、测试脚本、文档
- [ ] 生成 checksum（sha256）并保存

