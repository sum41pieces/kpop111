# Sprint 1 完成总结（A1~A4）

## 完成时间
2024年12月（A4 收尾）

## 完成内容

### A1: 图片中心云函数（已完成）
- ✅ `image_upload` - 统一图片上传，支持 hash 去重
- ✅ `image_markUsed` - 标记图片使用，更新 refCount
- ✅ `image_removeUsed` - 移除图片使用，更新 refCount
- ✅ `image_delete` - 删除图片（仅当 refCount=0）
- ✅ 商品/Banner 基础联动完成

### A2: ImagePicker 组件与商品编辑页集成（已完成）
- ✅ 创建通用 `ImagePicker` 组件
- ✅ 商品编辑页完全接入图片中心
- ✅ 所有商品 CRUD 云函数统一 images 结构
- ✅ 编辑、新建、删除、排序均已接入图片中心引用计数

### A3: Banner 管理接入图片中心（已完成）
- ✅ Banner 创建/更新/删除接入图片中心
- ✅ Banner 列表/编辑页使用 ImagePicker
- ✅ 全局 `parseImage` 工具函数
- ✅ 数据修复脚本 `fix_image_references`

### A4: Admin 后台 UI 收尾（已完成）
- ✅ Dashboard 增强：显示最近订单、商品、媒体库统计
- ✅ Banner 列表 inline 编辑（order 快速编辑）
- ✅ Media Library 管理页面：列表、筛选、删除
- ✅ `image_gc` 垃圾回收云函数
- ✅ `admin_forceDeleteImage` 强制删除
- ✅ `admin_listOrphans` 孤儿文件检测
- ✅ 云函数日志记录（admin_logs）
- ✅ 自动化测试脚本

## 数据库 Schema

### media_library（媒体库）

```javascript
{
  "_id": "string",
  "fileID": "string",              // 云存储文件ID
  "hash": "string",                // MD5 hash（用于去重）
  "uploader": "string",            // 上传者 OPENID
  "createdAt": "number",           // 创建时间戳
  "updatedAt": "number",           // 更新时间戳
  "lastUsedAt": "number",          // 最后使用时间
  "usedBy": {
    "products": ["string"],        // 商品ID数组
    "banners": ["string"],         // Banner ID数组
    "posts": ["string"],           // 帖子ID数组
    "avatars": ["string"],         // 用户ID数组
    "comments": ["string"],        // 评论ID数组
    "others": ["string"]           // 其他引用
  },
  "refCount": "number",            // 引用计数（usedBy 各数组长度之和）
  "status": "active|unused|orphan" // 状态：active=使用中，unused=未使用，orphan=孤儿文件
}
```

### products（商品）- 更新

```javascript
{
  "_id": "string",
  "title": "string",
  "images": [
    {
      "fileID": "string",          // 必须引用 media_library
      "type": "cover|detail",      // cover 必须唯一
      "order": "number",            // 连续排序，从0开始
      "createdAt": "number"         // 创建时间戳
    }
  ],
  // ... 其他字段
}
```

### banners（Banner）- 更新

```javascript
{
  "_id": "string",
  "image": {
    "fileID": "string",            // 必须引用 media_library
    "type": "cover",
    "order": 0,
    "createdAt": "number"
  },
  // ... 其他字段
}
```

## 云函数列表

### 图片中心
- `image_upload` - 上传图片并登记到 media_library
- `image_markUsed` - 标记图片使用
- `image_removeUsed` - 移除图片使用
- `image_delete` - 删除图片（仅当 refCount=0）

### 商品管理
- `admin_createProduct` - 创建商品（含封面校验）
- `admin_updateProduct` - 更新商品（含封面校验）
- `admin_listProducts` - 商品列表（支持搜索、筛选）
- `admin_deleteProduct` - 删除商品（自动 removeUsed 图片）
- `admin_uploadProductImage` - 上传商品图片
- `admin_deleteProductImage` - 删除商品图片
- `admin_sortProductImages` - 排序商品图片

### Banner 管理
- `admin_createBanner` - 创建 Banner（自动 markUsed）
- `admin_updateBanner` - 更新 Banner（自动 markUsed/removeUsed）
- `admin_deleteBanner` - 删除 Banner（自动 removeUsed）
- `admin_listBanners` - Banner 列表

### 媒体库管理
- `admin_listMediaLibrary` - 媒体库列表（支持筛选）
- `admin_getMediaStats` - 媒体库统计
- `admin_forceDeleteImage` - 强制删除图片（仅当 refCount=0）
- `admin_listOrphans` - 列出孤儿文件

### 工具函数
- `fix_image_references` - 修复图片引用（dry-run/apply 模式）
- `image_gc` - 图片垃圾回收（清理未使用图片）

## 前端组件

### ImagePicker（通用图片选择器）
- 位置：`miniprogram/components/image-picker/`
- 功能：
  - 本地上传 → `image_upload`
  - 自动 `markUsed`（可选）
  - 删除 → `image_removeUsed`
  - 排序（上移/下移）
  - 封面/详情图模式

### 页面
- `pages/admin/dashboard` - Dashboard（最近订单、商品、媒体库统计）
- `pages/admin/product-list` - 商品列表（统一封面显示）
- `pages/admin/product-edit` - 商品编辑（使用 ImagePicker）
- `pages/admin/banner-list` - Banner 列表（inline 编辑）
- `pages/admin/banner-edit` - Banner 编辑（使用 ImagePicker）
- `pages/admin/image-manager` - 媒体库管理（列表、筛选、删除）

## 工具函数

### parseImage（图片解析）
- 位置：`miniprogram/utils/image.js`
- 功能：统一解析图片 URL，兼容多种字段格式
- 使用：`parseImage(imageObj)` → `fileID`

## 数据一致性

### 引用计数规则
1. 上传图片 → `image_upload` → `refCount = 0`
2. 使用图片 → `image_markUsed` → `refCount++`
3. 移除使用 → `image_removeUsed` → `refCount--`
4. 删除图片 → `image_delete`（仅当 `refCount === 0`）

### 修复脚本
- `fix_image_references`：扫描并修复引用计数不一致
- 支持 dry-run 模式预览修复项
- 支持 apply 模式执行修复

## 测试

### 测试脚本
- `scripts/tests/test_image_mark_remove.sh` - 测试 mark/remove 功能
- `scripts/tests/test_fix_image_references_dryrun.sh` - 测试修复脚本

### 测试文档
- `docs/TESTING.md` - 测试指南

## 部署说明

### 云函数部署
1. 部署所有新增云函数
2. 确保 `admin_logs`、`gc_logs`、`fix_logs` 集合已创建
3. 设置集合权限（仅管理员可写）

### 数据库设置
1. 创建 `media_library` 集合
2. 创建索引：
   - `fileID`（唯一）
   - `hash`
   - `refCount`
   - `status`
   - `createdAt`

### 初始化
1. 运行 `fix_image_references` dry-run 检查数据一致性
2. 确认无误后运行 apply 模式修复
3. 运行 `image_gc` dry-run 检查可清理图片

## 已知问题

1. 微信云开发不支持传统事务，使用 try-catch 确保一致性
2. 文件存在性检测依赖 `getTempFileURL`，可能不够准确
3. 日志记录可能影响性能，建议异步处理（当前为同步）

## 代码提交

所有代码已提交到 `feature/admin-rework` 分支，提交记录：
- `feat(A4): admin dashboard + media-library UI`
- `feat(A4): banner/product inline edit improvements`
- `feat(A4): add image_gc cloud function`
- `feat(A4): add admin_forceDeleteImage + admin_listOrphans`
- `chore(A4): add cloud fn logging to admin_* functions`
- `test(A4): add simple image tests + scripts`
