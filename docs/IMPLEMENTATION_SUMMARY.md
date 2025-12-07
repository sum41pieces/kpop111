# 图片上传+数据管理+前端展示架构实现总结

## 一、数据库集合设计

### 1. banners（首页轮播图）
- `imageUrl`: 云存储文件URL
- `title`: 标题
- `sort`: 排序
- `link_page`: 跳转页面
- `link_params`: 跳转参数
- `enabled`: 是否启用

### 2. hot_picks（热门推荐）
- `productId`: 产品ID
- `imageUrl`: 图片URL（可选，覆盖产品默认图）
- `sort`: 排序
- `enabled`: 是否启用

### 3. new_releases（新品推荐）
- `productId`: 产品ID
- `imageUrl`: 图片URL（可选，覆盖产品默认图）
- `sort`: 排序
- `enabled`: 是否启用

### 4. products（产品列表）
- `name`: 产品名称
- `price`: 价格
- `imageUrl`: 主图URL
- `images`: 详情图URL数组
- `isActive`: 是否上架
- `description`: 描述
- `category`: 分类
- `stock`: 库存
- `sales`: 销量

## 二、云函数列表

### 1. adminCheck
- 功能：管理员权限验证
- 入参：无
- 返回：{ isAdmin, openid }

### 2. uploadImage
- 功能：上传图片并保存到数据库（按用途分类）
- 入参：{ fileID, fileName, target, options }
- target: 'banner' | 'hot_pick' | 'new_release' | 'product'
- 自动保存到对应集合

### 3. getHomeData
- 功能：获取首页数据（banners, hot_picks, new_releases）
- 入参：无
- 返回：{ banners, hot_picks, new_releases }

### 4. getProducts
- 功能：获取产品列表（筛选 isActive=true）
- 入参：{ page, pageSize, category }
- 返回：产品列表

### 5. updateProduct
- 功能：更新产品信息（后台管理用）
- 入参：{ productId, name?, price?, imageUrl?, images?, isActive?, ... }
- 返回：更新结果

## 三、后台管理页面

### 路径：`/pages/admin/image-manager`

### 功能：
1. **图片上传**
   - 选择图片（1-6张）
   - 选择用途：首页轮播图 / Hot Picks / 新品推荐 / 产品主图 / 产品详情图
   - 上传到云存储并自动保存到数据库

2. **数据管理**
   - Banners 管理
   - Hot Picks 管理
   - 新品推荐管理
   - 产品管理（上下架切换）

## 四、前端展示页面

### 1. 首页 (`/pages/home/home`)
- 轮播图：从 `banners` 集合读取
- Hot Picks：从 `hot_picks` 集合读取
- 新品推荐：从 `new_releases` 集合读取
- 优先使用 `getHomeData` 云函数，失败时回退到旧接口

### 2. 产品列表页 (`/pages/list/index`)
- 从 `products` 集合读取（筛选 `isActive=true`）
- 使用 `getProducts` 云函数

### 3. 产品详情页 (`/pages/detail/index`)
- 显示产品主图和详情图
- 从 `products` 集合读取

## 五、文件结构

### 新增/修改的云函数：
- `cloudfunctions/adminCheck/` - 管理员验证
- `cloudfunctions/uploadImage/` - 图片上传（已更新）
- `cloudfunctions/getHomeData/` - 获取首页数据（新增）
- `cloudfunctions/getProducts/` - 获取产品列表（新增）
- `cloudfunctions/updateProduct/` - 更新产品（已更新）

### 修改的前端页面：
- `miniprogram/pages/admin/image-manager.js` - 后台管理页面（重写）
- `miniprogram/pages/admin/image-manager.wxml` - 后台管理页面UI（重写）
- `miniprogram/pages/home/home.js` - 首页（已更新，支持新接口）

## 六、部署步骤

1. **创建数据库集合**
   - banners
   - hot_picks
   - new_releases
   - products

2. **上传云函数**
   - adminCheck
   - uploadImage
   - getHomeData
   - getProducts
   - updateProduct

3. **设置数据库权限**
   - 所有集合设置为：`read: false, write: false`
   - 所有操作通过云函数完成

4. **测试**
   - 后台上传图片
   - 首页显示
   - 产品列表显示
   - 产品详情显示

## 七、注意事项

1. **向后兼容**：首页代码同时支持新旧接口，确保平滑过渡
2. **权限控制**：所有写操作都通过云函数验证管理员权限
3. **错误处理**：所有接口都有错误处理和回退机制
4. **数据格式**：保持与现有数据格式兼容

