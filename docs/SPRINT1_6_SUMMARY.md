# Sprint 1.6 总结：Media Library 数据模型与 image_gc

## 概述

Sprint 1.6 完成了统一的媒体库（Media Library）系统，实现了图片的去重、引用计数、生命周期管理，以及垃圾回收功能。

## Media Library 数据模型

### 集合结构

```javascript
// media_library 集合
{
  "_id": "string",                 // 自动生成
  "fileID": "string",              // 云存储文件ID（唯一）
  "hash": "string",                // MD5 hash（用于去重）
  "uploader": "string",            // 上传者 OPENID
  "createdAt": "number",           // 创建时间戳
  "updatedAt": "number",           // 更新时间戳
  "lastUsedAt": "number",          // 最后使用时间戳
  "usedBy": {
    "products": ["string"],        // 商品ID数组
    "banners": ["string"],         // Banner ID数组
    "posts": ["string"],           // 帖子ID数组（预留）
    "avatars": ["string"],         // 用户头像ID数组（预留）
    "comments": ["string"],        // 评论ID数组（预留）
    "others": ["string"]           // 其他引用数组
  },
  "refCount": "number",            // 引用计数（usedBy 各数组长度之和）
  "status": "active|unused|orphan" // 状态
}
```

### 字段说明

#### fileID
- 云存储文件ID，唯一标识
- 用于访问图片：`wx.cloud.getTempFileURL({ fileList: [fileID] })`

#### hash
- MD5 hash，用于去重
- 相同 hash 的图片会被复用，避免重复上传

#### refCount
- 引用计数，等于 `usedBy` 各数组长度之和
- `refCount === 0` 时图片可被删除
- `refCount > 0` 时禁止删除

#### status
- `active`：正在使用中（refCount > 0）
- `unused`：未使用（refCount === 0）
- `orphan`：孤儿文件（数据库有记录但云存储文件缺失）

### 引用关系

#### 商品图片
- 商品创建/更新时，图片自动 `markUsed`
- 商品删除时，图片自动 `removeUsed`
- 商品编辑删除图片时，调用 `removeUsed`

#### Banner 图片
- Banner 创建/更新时，图片自动 `markUsed`
- Banner 删除时，图片自动 `removeUsed`

## image_gc 使用说明

### 功能

`image_gc` 用于清理未使用的图片，释放云存储空间。

### 参数

```javascript
{
  dryRun: true,      // 是否 dry-run 模式（默认 true）
  daysOld: 30        // 清理多少天前的未使用图片（默认 30）
}
```

### Dry-Run 模式

预览将要删除的图片，不实际删除：

```javascript
wx.cloud.callFunction({
  name: 'image_gc',
  data: {
    dryRun: true,
    daysOld: 30,
  },
}).then(res => {
  console.log('候选删除:', res.candidates);
  console.log('数量:', res.count);
});
```

返回结果：
```javascript
{
  success: true,
  dryRun: true,
  candidates: [
    {
      _id: "...",
      fileID: "...",
      createdAt: 1234567890,
      createdAtFormatted: "2024-11-01 10:00:00",
      daysOld: 35,
    },
    // ...
  ],
  count: 10,
  message: "找到 10 条可清理记录（dry-run模式）",
}
```

### 执行删除

确认无误后执行实际删除：

```javascript
wx.cloud.callFunction({
  name: 'image_gc',
  data: {
    dryRun: false,
    daysOld: 30,
  },
}).then(res => {
  console.log('删除成功:', res.deleted);
  console.log('删除失败:', res.errors);
});
```

返回结果：
```javascript
{
  success: true,
  dryRun: false,
  deleted: 10,
  errors: 0,
  deletedList: [
    { _id: "...", fileID: "..." },
    // ...
  ],
  errorList: [],
  message: "成功删除 10 条记录，失败 0 条",
}
```

### 删除日志

删除操作会记录到 `gc_logs` 集合：

```javascript
{
  fileID: "cloud://...",
  mediaId: "...",
  deletedAt: 1234567890,
  deletedBy: "admin_openid",
  reason: "GC: unused and older than 30 days",
}
```

### 使用建议

1. **定期运行 dry-run**：每周运行一次 dry-run，检查可清理图片
2. **确认后执行**：确认无误后执行实际删除
3. **调整 daysOld**：根据实际需求调整清理天数（建议 30 天以上）
4. **备份重要数据**：删除前确保重要图片已备份

## fix_image_references 使用说明

### 功能

修复图片引用计数不一致问题，确保 `refCount` 与 `usedBy` 数组长度一致。

### 参数

```javascript
{
  dryRun: true,   // 是否 dry-run 模式（默认 true）
  apply: false     // 是否执行修复（默认 false）
}
```

### Dry-Run 模式

预览需要修复的项：

```javascript
wx.cloud.callFunction({
  name: 'fix_image_references',
  data: {
    dryRun: true,
    apply: false,
  },
}).then(res => {
  console.log('修复预览:', res.log);
  console.log('数量:', res.logCount);
});
```

### 执行修复

确认无误后执行修复：

```javascript
wx.cloud.callFunction({
  name: 'fix_image_references',
  data: {
    dryRun: false,
    apply: true,
  },
}).then(res => {
  console.log('修复完成:', res.log);
});
```

### 修复日志

修复操作会记录到 `fix_logs` 集合：

```javascript
{
  executedAt: 1234567890,
  executedBy: "admin_openid",
  dryRun: false,
  logCount: 15,
  log: [
    "product xxx: images normalized (3)",
    "banner yyy: image normalized",
    "media zzz: refCount 2 -> 3",
    // ...
  ],
}
```

## 最佳实践

### 图片上传
1. 始终使用 `image_upload` 上传图片
2. 上传后立即 `markUsed`（如果已知使用场景）
3. 避免直接操作云存储，统一通过 media_library

### 图片删除
1. 先调用 `removeUsed` 移除引用
2. 确认 `refCount === 0` 后再调用 `image_delete`
3. 使用 `admin_forceDeleteImage` 强制删除（仅当 refCount=0）

### 数据一致性
1. 定期运行 `fix_image_references` dry-run 检查
2. 发现不一致时及时修复
3. 使用 `admin_listOrphans` 检查孤儿文件

### 性能优化
1. 使用 `parseImage` 统一解析图片 URL
2. 避免重复上传相同图片（hash 去重）
3. 定期清理未使用图片（image_gc）

## 相关文档

- `docs/DATABASE_SCHEMA.md` - 数据库 Schema 设计
- `docs/TESTING.md` - 测试指南
- `docs/SPRINT1_SUMMARY.md` - Sprint 1 完成总结



