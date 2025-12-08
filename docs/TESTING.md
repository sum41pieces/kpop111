# 测试指南

本文档说明如何运行自动化测试脚本，验证图片中心功能的正确性。

## 前置要求

1. 微信开发者工具已安装并配置
2. 云开发环境已初始化
3. 具有管理员权限的测试账号

## 测试脚本

### 1. test_image_mark_remove.sh

测试图片 mark/remove 功能，校验 refCount。

**运行方式：**

```bash
# 在 scripts/tests/ 目录下
bash test_image_mark_remove.sh
```

**测试步骤：**

1. 准备测试数据：
   - 上传一张测试图片，获取 fileID
   - 创建一个测试商品，获取 productId

2. 调用 `image_markUsed`：
   ```javascript
   wx.cloud.callFunction({
     name: 'image_markUsed',
     data: {
       fileId: 'test_file_id',
       type: 'products',
       id: 'test_product_id',
     },
   });
   ```

3. 检查 media_library：
   - refCount 应该增加 1
   - usedBy.products 数组应包含 productId

4. 调用 `image_removeUsed`：
   ```javascript
   wx.cloud.callFunction({
     name: 'image_removeUsed',
     data: {
       fileId: 'test_file_id',
       type: 'products',
       id: 'test_product_id',
     },
   });
   ```

5. 再次检查 media_library：
   - refCount 应该减少 1
   - usedBy.products 数组应不再包含 productId

**预期结果：**
- refCount 与 usedBy 各数组长度之和一致
- markUsed 后 refCount 增加
- removeUsed 后 refCount 减少

### 2. test_fix_image_references_dryrun.sh

运行 fix_image_references dry-run 并对比差异。

**运行方式：**

```bash
# 在 scripts/tests/ 目录下
bash test_fix_image_references_dryrun.sh
```

**测试步骤：**

1. 运行 dry-run 模式：
   ```javascript
   wx.cloud.callFunction({
     name: 'fix_image_references',
     data: {
       dryRun: true,
       apply: false,
     },
   });
   ```

2. 检查返回结果：
   - `success: true`
   - `dryRun: true`
   - `logCount` 为数字
   - `log` 数组包含修复预览

3. 分析 log 内容：
   - product images 归一化项
   - banner image 归一化项
   - media_library refCount 校正项

4. 确认无误后执行实际修复：
   ```javascript
   wx.cloud.callFunction({
     name: 'fix_image_references',
     data: {
       dryRun: false,
       apply: true,
     },
   });
   ```

**预期结果：**
- dry-run 模式不修改数据
- 返回的 log 准确反映需要修复的项
- apply 模式成功执行修复

## 手动测试清单

### 图片中心功能

- [ ] 上传图片 → image_upload → media_library 创建记录
- [ ] 标记使用 → image_markUsed → refCount 增加
- [ ] 移除使用 → image_removeUsed → refCount 减少
- [ ] 删除图片 → image_delete（refCount=0）→ 成功删除
- [ ] 删除图片 → image_delete（refCount>0）→ 失败提示

### 商品管理

- [ ] 创建商品 → admin_createProduct → 图片自动 markUsed
- [ ] 更新商品 → admin_updateProduct → 图片引用正确
- [ ] 删除商品 → admin_deleteProduct → 图片自动 removeUsed
- [ ] 商品编辑页 → ImagePicker → 上传/删除/排序正常

### Banner 管理

- [ ] 创建 Banner → admin_createBanner → 图片自动 markUsed
- [ ] 更新 Banner → admin_updateBanner → 图片引用正确
- [ ] 删除 Banner → admin_deleteBanner → 图片自动 removeUsed
- [ ] Banner 列表 → inline 编辑 order → 更新成功

### 媒体库管理

- [ ] 媒体库列表 → 筛选 refCount=0 → 显示正确
- [ ] 媒体库列表 → 筛选 status=unused → 显示正确
- [ ] 媒体库列表 → 删除（refCount=0）→ 成功删除
- [ ] 媒体库列表 → 删除（refCount>0）→ 提示无法删除

### 垃圾回收

- [ ] image_gc dry-run → 返回候选列表
- [ ] image_gc 执行 → 成功删除未使用图片
- [ ] gc_logs → 记录删除日志

## 注意事项

1. 测试前备份数据库
2. 使用测试环境，避免影响生产数据
3. 测试完成后清理测试数据
4. 检查 admin_logs 确保操作被正确记录

