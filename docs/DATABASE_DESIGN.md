# 数据库集合设计

## 1. banners（首页轮播图）

```javascript
{
  _id: string,              // 自动生成
  imageUrl: string,         // 云存储文件URL (cloud://...)
  title: string,             // 标题
  sort: number,              // 排序（数字越小越靠前）
  link_page: string,         // 跳转页面路径（可选）
  link_params: object,       // 跳转参数（可选）
  enabled: boolean,          // 是否启用
  createdAt: Date,           // 创建时间
  updatedAt: Date            // 更新时间
}
```

## 2. hot_picks（热门推荐）

```javascript
{
  _id: string,              // 自动生成
  productId: string,         // 产品ID（关联 products._id）
  imageUrl: string,          // 云存储文件URL（可选，覆盖产品默认图）
  sort: number,              // 排序（数字越小越靠前）
  enabled: boolean,          // 是否启用
  createdAt: Date,          // 创建时间
  updatedAt: Date           // 更新时间
}
```

## 3. new_releases（新品推荐）

```javascript
{
  _id: string,              // 自动生成
  productId: string,         // 产品ID（关联 products._id）
  imageUrl: string,          // 云存储文件URL（可选，覆盖产品默认图）
  sort: number,              // 排序（数字越小越靠前）
  enabled: boolean,          // 是否启用
  createdAt: Date,          // 创建时间
  updatedAt: Date           // 更新时间
}
```

## 4. products（产品列表）

```javascript
{
  _id: string,              // 自动生成
  name: string,              // 产品名称
  price: number,             // 价格
  imageUrl: string,          // 主图URL（云存储）
  images: [string],          // 详情图URL数组（云存储）
  isActive: boolean,         // 是否上架（true=上架，false=下架）
  description: string,       // 产品描述
  category: string,          // 分类
  stock: number,             // 库存
  sales: number,             // 销量
  album_id: string,          // 兼容旧字段（可选）
  title: string,             // 兼容旧字段（可选）
  artist: string,            // 兼容旧字段（可选）
  createdAt: Date,          // 创建时间
  updatedAt: Date           // 更新时间
}
```

## 数据库权限设置

所有集合建议设置为：
```json
{
  "read": false,
  "write": false
}
```

所有操作通过云函数完成，确保安全性。

