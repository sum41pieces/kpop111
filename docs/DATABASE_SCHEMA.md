# 数据库 Schema 设计文档

## 集合列表

### 1. products（商品）

```javascript
{
  "_id": "string",              // 自动生成
  "title": "string",            // 商品标题
  "subtitle": "string",         // 简短描述
  "description": "string",      // 详细描述（Markdown/HTML/文本）
  "categories": ["string"],     // 分类数组，如：["专辑","周边","周边-周边"]
  "tags": ["string"],           // 标签数组，如：["预售","限量","签名"]
  "price": 0,                   // 价格（单位：分）
  "cost": 0,                    // 采购价（单位：分，用于内部）
  "stock": 0,                   // 库存数量
  "is_presale": false,          // 是否预售
  "presale_date": "ISODate|null", // 预售日期
  "images": [                   // 图片数组（精准绑定）
    {
      "fileID": "string",       // 云存储文件ID
      "type": "cover|gallery|detail", // 图片类型
      "order": 0                // 排序
    }
  ],
  "sku": [                      // SKU（可选，用于版本/版别）
    {
      "sku_id": "string",       // SKU ID
      "name": "string",         // SKU名称，如："标准版"、"限量版"
      "price": 0,               // SKU价格（单位：分）
      "stock": 0,               // SKU库存
      "images": []              // SKU专属图片
    }
  ],
  "created_at": "ISODate",      // 创建时间
  "updated_at": "ISODate",      // 更新时间
  "published": false            // 是否发布（true=上架，false=下架/草稿）
}
```

**索引：**
- `published` (用于筛选已发布商品)
- `categories` (用于分类筛选)
- `created_at` (用于排序)

---

### 2. orders（订单）

```javascript
{
  "_id": "string",              // 自动生成
  "order_no": "string",         // 订单号（唯一）
  "user_id": "string",          // 用户openid
  "items": [                    // 订单商品列表
    {
      "product_id": "string",   // 商品ID
      "sku_id": "string|null",  // SKU ID（可选）
      "title": "string",        // 商品标题（快照）
      "qty": 1,                 // 数量
      "price": 0                // 单价（快照，单位：分）
    }
  ],
  "total": 0,                   // 订单总金额（单位：分）
  "status": "created|paid|pending_ship|shipped|completed|cancelled|refunded",
  "logistics": {                // 物流信息
    "carrier": "string",        // 承运商（如："顺丰"、"圆通"）
    "tracking_no": "string",    // 物流单号
    "status": "string"          // 物流状态
  },
  "created_at": "ISODate",      // 创建时间
  "updated_at": "ISODate",      // 更新时间
  "notes": "string"             // 备注
}
```

**索引：**
- `order_no` (唯一索引)
- `user_id` (用于查询用户订单)
- `status` (用于状态筛选)
- `created_at` (用于排序)

---

### 3. banners（CMS - 轮播图/推荐位）

```javascript
{
  "_id": "string",              // 自动生成
  "title": "string",            // 标题
  "image": {                    // 图片信息（精准绑定）
    "fileID": "string"          // 云存储文件ID
  },
  "type": "product|category|custom|external", // 跳转类型
  "target": "string",           // 跳转目标
                              // - type=product: 商品ID
                              // - type=category: 分类ID
                              // - type=custom: 自定义路由（如："/pages/list/index?category=kr"）
                              // - type=external: 外部链接
  "position": "home_top|hot_picks|new_arrivals", // 展示位置
  "order": 0,                   // 排序（数字越小越前）
  "published": true,            // 是否发布
  "created_at": "ISODate"       // 创建时间
}
```

**索引：**
- `position` (用于按位置筛选)
- `published` (用于筛选已发布)
- `order` (用于排序)

---

### 4. admins（管理员）

```javascript
{
  "_id": "string",              // 自动生成
  "openid": "string",           // 微信openid（唯一）
  "username": "string",         // 用户名
  "role": "superadmin|editor|logistics", // 角色
                              // - superadmin: 超级管理员（全部权限）
                              // - editor: 编辑（商品/CMS管理）
                              // - logistics: 物流（订单管理）
  "created_at": "ISODate"      // 创建时间
}
```

**索引：**
- `openid` (唯一索引)

---

### 5. media_library（媒体库，可选）

用于存放独立媒体资源，便于复用：

```javascript
{
  "_id": "string",              // 自动生成
  "fileID": "string",           // 云存储文件ID
  "owner_type": "product|banner|user|cms", // 所有者类型
  "owner_id": "string|null",   // 所有者ID（可选）
  "uploaded_by": "string",     // 上传者openid
  "tags": ["string"],           // 标签
  "created_at": "ISODate"      // 创建时间
}
```

**索引：**
- `owner_type` + `owner_id` (用于查询特定所有者的媒体)
- `uploaded_by` (用于查询特定用户上传的媒体)

---

## 数据库权限设置

所有集合设置为：
```json
{
  "read": false,
  "write": false
}
```

所有操作必须通过云函数完成，确保数据安全。

---

## 数据迁移说明

如果现有数据库已有旧数据，需要编写迁移脚本：

1. **products 集合迁移**：
   - 将 `albums` 集合数据迁移到 `products`
   - 字段映射：`title` → `title`, `price` → `price`, `cover_url` → `images[0].fileID`
   - 设置 `published: true` 对应旧 `status: 'online'`

2. **orders 集合迁移**：
   - 将现有订单数据迁移到新结构
   - 确保 `order_no` 唯一

3. **banners 集合迁移**：
   - 将现有 `banners` 集合数据迁移到新结构
   - 确保 `image.fileID` 正确映射

---

## 示例数据

### products 示例
```javascript
{
  "_id": "prod_001",
  "title": "BLACKPINK - THE ALBUM",
  "subtitle": "正规一辑",
  "description": "BLACKPINK 首张正规专辑...",
  "categories": ["专辑", "K-Pop"],
  "tags": ["预售", "限量"],
  "price": 12800,  // 128元（单位：分）
  "cost": 8000,
  "stock": 100,
  "is_presale": false,
  "images": [
    {
      "fileID": "cloud://xxx/cover.jpg",
      "type": "cover",
      "order": 0
    },
    {
      "fileID": "cloud://xxx/detail1.jpg",
      "type": "detail",
      "order": 1
    }
  ],
  "sku": [],
  "created_at": "2024-01-01T00:00:00.000Z",
  "updated_at": "2024-01-01T00:00:00.000Z",
  "published": true
}
```

### banners 示例
```javascript
{
  "_id": "banner_001",
  "title": "热门推荐",
  "image": {
    "fileID": "cloud://xxx/banner1.jpg"
  },
  "type": "product",
  "target": "prod_001",
  "position": "home_top",
  "order": 0,
  "published": true,
  "created_at": "2024-01-01T00:00:00.000Z"
}
```



