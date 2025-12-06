# 轮播图数据配置指南

## 一、数据位置

轮播图数据存储在 **云数据库的 `banners` 集合**中。

---

## 二、添加轮播图数据的三种方法

### 方法一：通过微信开发者工具（推荐）

#### 步骤：

1. **打开云开发控制台**
   - 在微信开发者工具中，点击顶部工具栏的"云开发"按钮
   - 或访问：https://console.cloud.tencent.com/tcb

2. **进入数据库**
   - 在云开发控制台中，点击左侧菜单"数据库"
   - 找到或创建 `banners` 集合

3. **添加数据**
   - 点击"添加记录"按钮
   - 按照以下字段结构添加数据：

#### 数据字段说明：

| 字段名 | 类型 | 必填 | 说明 | 示例 |
|--------|------|------|------|------|
| `image` | String | ✅ | 轮播图图片URL | `https://example.com/banner1.jpg` |
| `title` | String | ❌ | 轮播图标题（显示在图片底部） | `热门专辑推荐` |
| `link_page` | String | ❌ | 点击后跳转的页面路径 | `/pages/hot-list/index` |
| `link_params` | Object | ❌ | 跳转页面的参数（可选） | `{ category: '预售' }` |
| `status` | String | ✅ | 状态：`active`（启用）或 `inactive`（禁用） | `active` |
| `sort` | Number | ✅ | 排序值，数字越小越靠前 | `1` |
| `created_at` | Date | ❌ | 创建时间（自动生成） | - |

---

### 方法二：通过云数据库控制台 Web 界面

1. **访问云开发控制台**
   - 打开：https://console.cloud.tencent.com/tcb
   - 选择对应的小程序环境

2. **进入数据库管理**
   - 左侧菜单 → "数据库" → "数据管理"
   - 找到 `banners` 集合

3. **添加记录**
   - 点击"新增文档"
   - 输入 JSON 格式的数据

---

### 方法三：通过云函数批量导入（适合多条数据）

创建一个临时的云函数来批量导入数据：

```javascript
// cloudfunctions/initBanners/index.js
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async () => {
  const banners = [
    {
      image: 'https://example.com/banner1.jpg',
      title: '热门专辑推荐',
      link_page: '/pages/hot-list/index',
      link_params: {},
      status: 'active',
      sort: 1,
      created_at: new Date(),
    },
    {
      image: 'https://example.com/banner2.jpg',
      title: '新品上架',
      link_page: '/pages/new-list/index',
      link_params: {},
      status: 'active',
      sort: 2,
      created_at: new Date(),
    },
    {
      image: 'https://example.com/banner3.jpg',
      title: '限时折扣活动',
      link_page: '/pages/list/index',
      link_params: { category: '预售' },
      status: 'active',
      sort: 3,
      created_at: new Date(),
    },
  ];

  try {
    for (const banner of banners) {
      await db.collection('banners').add({ data: banner });
    }
    return { success: true, message: '轮播图数据导入成功' };
  } catch (error) {
    return { success: false, message: error.message };
  }
};
```

---

## 三、示例数据（可直接复制使用）

### 示例 1：热门专辑推荐

```json
{
  "image": "https://example.com/banner1.jpg",
  "title": "热门专辑推荐",
  "link_page": "/pages/hot-list/index",
  "link_params": {},
  "status": "active",
  "sort": 1,
  "created_at": "2024-01-15T10:00:00.000Z"
}
```

### 示例 2：新品上架

```json
{
  "image": "https://example.com/banner2.jpg",
  "title": "新品上架",
  "link_page": "/pages/new-list/index",
  "link_params": {},
  "status": "active",
  "sort": 2,
  "created_at": "2024-01-15T10:00:00.000Z"
}
```

### 示例 3：限时折扣活动

```json
{
  "image": "https://example.com/banner3.jpg",
  "title": "限时折扣活动",
  "link_page": "/pages/list/index",
  "link_params": {
    "category": "预售"
  },
  "status": "active",
  "sort": 3,
  "created_at": "2024-01-15T10:00:00.000Z"
}
```

### 示例 4：跳转到特定专辑详情

```json
{
  "image": "https://example.com/banner4.jpg",
  "title": "精选专辑",
  "link_page": "/pages/detail/index",
  "link_params": {
    "album_id": "album_001"
  },
  "status": "active",
  "sort": 4,
  "created_at": "2024-01-15T10:00:00.000Z"
}
```

---

## 四、图片上传建议

### 4.1 使用云存储（推荐）

1. **上传图片到云存储**
   - 云开发控制台 → "存储" → "上传文件"
   - 上传轮播图图片（建议尺寸：750x400px 或 16:9 比例）
   - 复制文件的 FileID（如：`cloud://xxx/banners/banner1.jpg`）

2. **在数据库中使用 FileID**
   ```json
   {
     "image": "cloud://xxx/banners/banner1.jpg"
   }
   ```

### 4.2 使用外部图片URL

如果图片已托管在其他服务器（如 CDN），直接使用完整 URL：
```json
{
  "image": "https://cdn.example.com/banners/banner1.jpg"
}
```

---

## 五、注意事项

1. **图片尺寸建议**
   - 推荐尺寸：750x400px（16:9 比例）
   - 文件大小：建议 < 500KB，避免加载过慢

2. **排序规则**
   - `sort` 值越小，显示越靠前
   - 建议从 1 开始递增

3. **状态管理**
   - `status: 'active'` - 显示在首页
   - `status: 'inactive'` - 不显示（可用于临时隐藏）

4. **数据验证**
   - `image` 字段必填，否则无法显示
   - `link_page` 如果为空，点击轮播图不会跳转
   - `title` 可选，如果不填则不显示标题覆盖层

5. **默认数据**
   - 如果数据库中没有 `status: 'active'` 的数据，首页会使用默认的占位图
   - 默认数据在 `miniprogram/pages/home/home.js` 的 `fetchBanners` 方法中定义

---

## 六、测试步骤

1. **添加数据后**
   - 在小程序中下拉刷新首页
   - 检查轮播图是否显示新添加的图片

2. **验证跳转**
   - 点击轮播图
   - 检查是否跳转到 `link_page` 指定的页面
   - 检查 `link_params` 是否正确传递

3. **验证排序**
   - 检查轮播图顺序是否按 `sort` 值从小到大排列

---

## 七、常见问题

### Q1: 轮播图不显示？
**A:** 
- 检查 `banners` 集合是否存在
- 检查数据中 `status` 是否为 `'active'`
- 检查 `image` 字段的 URL 是否正确
- 检查图片是否可以正常访问

### Q2: 如何修改轮播图？
**A:** 
- 在数据库中找到对应记录
- 点击"编辑"按钮
- 修改字段后保存

### Q3: 如何删除轮播图？
**A:** 
- 方法1：将 `status` 改为 `'inactive'`（推荐，可保留历史）
- 方法2：直接删除记录

### Q4: 轮播图顺序不对？
**A:** 
- 检查 `sort` 字段的值
- 确保按 `sort` 升序排列（数字越小越靠前）

### Q5: 图片加载慢？
**A:** 
- 使用云存储的 FileID（自动 CDN 加速）
- 或使用 CDN 托管的图片
- 压缩图片大小（建议 < 500KB）

---

## 八、快速开始

**最简单的添加方式：**

1. 打开云开发控制台 → 数据库 → `banners` 集合
2. 点击"添加记录"
3. 输入以下 JSON（替换图片 URL）：
```json
{
  "image": "你的图片URL",
  "title": "轮播图标题",
  "link_page": "/pages/hot-list/index",
  "status": "active",
  "sort": 1
}
```
4. 保存
5. 在小程序中刷新首页查看效果

---

**文档版本**: 1.0  
**最后更新**: 2024-01-15


