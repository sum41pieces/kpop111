# 完整实现指南 - 图片上传+数据管理+前端展示架构

## 📋 一、数据库集合创建

### 需要创建的集合（4个）

#### 1. banners（首页轮播图）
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

#### 2. hot_picks（热门推荐）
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

#### 3. new_releases（新品推荐）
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

#### 4. products（产品列表）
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

### 数据库权限设置

所有集合设置为：
```json
{
  "read": false,
  "write": false
}
```

所有操作通过云函数完成。

## 🔧 二、云函数部署

### 需要上传的云函数（5个）

#### 1. adminCheck
- **路径**: `cloudfunctions/adminCheck/`
- **功能**: 管理员权限验证
- **上传**: 右键文件夹 → "上传并部署：云端安装依赖"

#### 2. uploadImage（已更新）
- **路径**: `cloudfunctions/uploadImage/`
- **功能**: 上传图片并保存到数据库（按用途分类）
- **上传**: 右键文件夹 → "上传并部署：云端安装依赖"

#### 3. getHomeData（新增）
- **路径**: `cloudfunctions/getHomeData/`
- **功能**: 获取首页数据（banners, hot_picks, new_releases）
- **上传**: 右键文件夹 → "上传并部署：云端安装依赖"

#### 4. getProducts（新增）
- **路径**: `cloudfunctions/getProducts/`
- **功能**: 获取产品列表（筛选 isActive=true）
- **上传**: 右键文件夹 → "上传并部署：云端安装依赖"

#### 5. updateProduct（已更新）
- **路径**: `cloudfunctions/updateProduct/`
- **功能**: 更新产品信息（后台管理用）
- **上传**: 右键文件夹 → "上传并部署：云端安装依赖"

## 📱 三、前端页面

### 已更新的页面

#### 1. 后台管理页面
- **路径**: `miniprogram/pages/admin/image-manager/`
- **文件**: 
  - `image-manager.js` - 已重写
  - `image-manager.wxml` - 已重写
  - `image-manager.wxss` - 保持不变

#### 2. 首页
- **路径**: `miniprogram/pages/home/home.js`
- **更新**: 添加了 `fetchHomeData()` 方法，优先使用新接口

## 🚀 四、部署步骤

### 步骤 1：创建数据库集合

1. 打开微信开发者工具
2. 点击"云开发" → "数据库"
3. 点击"新建集合"，依次创建：
   - `banners`
   - `hot_picks`
   - `new_releases`
   - `products`

### 步骤 2：设置数据库权限

1. 在云开发控制台，点击"数据库" → "权限设置"
2. 为每个集合设置权限：
   ```json
   {
     "read": false,
     "write": false
   }
   ```

### 步骤 3：上传云函数

1. 在文件管理器中，找到 `cloudfunctions` 文件夹
2. 依次右键以下文件夹，选择"上传并部署：云端安装依赖"：
   - `adminCheck`
   - `uploadImage`
   - `getHomeData`
   - `getProducts`
   - `updateProduct`

### 步骤 4：测试

1. **后台测试**：
   - 进入"后台" tab
   - 点击"上传图片"
   - 选择图片，选择用途，上传
   - 检查是否成功

2. **前端测试**：
   - 进入首页，检查轮播图、Hot Picks、新品推荐是否显示
   - 进入产品列表页，检查产品是否显示
   - 进入产品详情页，检查图片是否显示

## 📝 五、使用说明

### 后台管理 - 上传图片

1. **选择图片**：点击"选择图片（1-6张）"，从相册或相机选择
2. **选择用途**：
   - **首页轮播图**：需要填写标题、跳转路径、排序
   - **Hot Picks**：需要选择产品
   - **新品推荐**：需要选择产品
   - **产品主图**：需要选择产品，会更新产品的主图
   - **产品详情图**：需要选择产品，会添加到产品的详情图数组
3. **上传**：点击"上传并保存"，等待完成

### 后台管理 - 产品管理

1. 切换到"产品管理" tab
2. 查看所有产品列表
3. 使用开关切换产品上下架状态

## ⚠️ 六、注意事项

1. **向后兼容**：首页和产品列表页同时支持新旧接口，确保平滑过渡
2. **权限控制**：所有写操作都通过云函数验证管理员权限
3. **错误处理**：所有接口都有错误处理和回退机制
4. **数据格式**：保持与现有数据格式兼容

## 🔍 七、故障排查

### 问题1：上传图片失败
- 检查云函数 `uploadImage` 是否已上传
- 检查管理员 openid 是否正确
- 检查云存储权限

### 问题2：首页不显示数据
- 检查数据库集合是否已创建
- 检查云函数 `getHomeData` 是否已上传
- 检查数据库权限设置

### 问题3：产品列表为空
- 检查 `products` 集合是否有数据
- 检查产品 `isActive` 字段是否为 `true`
- 检查云函数 `getProducts` 是否已上传

## 📚 八、相关文档

- `docs/DATABASE_DESIGN.md` - 数据库设计详细说明
- `docs/IMPLEMENTATION_SUMMARY.md` - 实现总结

