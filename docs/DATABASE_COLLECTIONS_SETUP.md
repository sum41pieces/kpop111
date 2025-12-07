# 数据库集合创建和权限设置指南

## 一、已有集合列表

根据你的数据库，已有以下集合：
- ✅ admins
- ✅ albums
- ✅ banners
- ✅ cart
- ✅ favorites
- ✅ images
- ✅ orders
- ✅ users

## 二、需要新创建的集合

根据图片路由系统需求，还需要创建以下 **2个新集合**：

### 1. hot_picks（热门推荐）✅ **必须创建**
### 2. new_arrivals（新品推荐）✅ **必须创建**
### 3. products（产品）❌ **暂时不需要创建**

**关于 products 集合的说明：**
- 当前系统使用 `albums` 集合存储产品数据
- 新的图片路由系统已做兼容处理，会回退到 `albums` 集合
- **建议先不创建**，测试后再决定
- 如果后续需要完整使用后台产品图片管理功能，再创建也不迟

## 三、创建新集合的步骤

### 方法一：通过微信开发者工具创建

1. 打开微信开发者工具
2. 点击顶部工具栏的 **"云开发"** 按钮
3. 在云开发控制台中，点击左侧菜单 **"数据库"**
4. 点击 **"数据管理"** 标签页
5. 点击 **"新建集合"** 按钮
6. 输入集合名称（如：`hot_picks`）
7. 点击 **"确定"**
8. 重复步骤 5-7，创建其他集合

### 方法二：通过云开发控制台 Web 界面创建

1. 访问：https://console.cloud.tencent.com/tcb
2. 选择对应的小程序环境
3. 点击左侧菜单 **"数据库"** → **"数据管理"**
4. 点击 **"新建集合"** 按钮
5. 输入集合名称
6. 点击 **"确定"**

## 四、设置自定义权限规则

### 需要设置权限的集合

以下集合需要设置为 **自定义安全规则**，禁止前端直接读写：

1. **images**（已存在，需要更新权限）
2. **banners**（已存在，需要更新权限）
3. **hot_picks**（新建后设置）
4. **new_arrivals**（新建后设置）
5. **products**（如果新建，需要设置）

### 设置步骤（以 images 集合为例）

1. 在云开发控制台中，点击 **"数据库"** → **"权限设置"**
2. 找到 **images** 集合
3. 点击集合名称右侧的 **"权限设置"** 或 **"编辑权限"** 按钮
4. 选择 **"自定义安全规则"**
5. 在规则编辑器中输入以下 JSON：

```json
{
  "read": false,
  "write": false
}
```

6. 点击 **"保存"** 按钮
7. 等待几秒钟让规则生效

### 所有需要设置的集合权限配置

#### 1. images 集合
```json
{
  "read": false,
  "write": false
}
```

#### 2. banners 集合
```json
{
  "read": false,
  "write": false
}
```

#### 3. hot_picks 集合（新建后设置）
```json
{
  "read": false,
  "write": false
}
```

#### 4. new_arrivals 集合（新建后设置）
```json
{
  "read": false,
  "write": false
}
```

#### 5. products 集合（如果新建，需要设置）
```json
{
  "read": false,
  "write": false
}
```

## 五、集合字段结构说明

### hot_picks 集合字段
创建集合后，首次添加数据时会自动创建字段。字段结构如下：
```javascript
{
  _id: string,              // 自动生成
  productId: string,        // 产品ID（products._id）
  imageRef: string,         // 图片ID（images._id，可选）
  order: number,            // 排序（数字，越小越前）
  enabled: boolean,         // 是否启用
  note: string,             // 备注（可选）
  createdAt: Date           // 创建时间（自动生成）
}
```

### new_arrivals 集合字段
```javascript
{
  _id: string,              // 自动生成
  productId: string,        // 产品ID（products._id）
  imageRef: string,         // 图片ID（images._id，可选）
  order: number,            // 排序（数字，越小越前）
  enabled: boolean,         // 是否启用
  note: string,             // 备注（可选）
  createdAt: Date           // 创建时间（自动生成）
}
```

### products 集合字段（如果新建）
```javascript
{
  _id: string,              // 自动生成
  name: string,             // 产品名称
  category: string,         // 分类
  price: number,            // 价格
  description: string,      // 描述
  stock: number,            // 库存
  sales: number,            // 销量
  images: [string],         // 图片ID数组（images._id），第一项为主图
  status: string,           // 状态：'published' | 'draft' | 'offline'
  updatedAt: Date           // 更新时间（自动生成）
}
```

## 六、快速操作清单

### 创建集合
- [ ] 创建 `hot_picks` 集合（必须）
- [ ] 创建 `new_arrivals` 集合（必须）
- [ ] ~~创建 `products` 集合~~（暂时不需要，系统会使用 `albums` 集合）

### 设置权限
- [ ] 设置 `images` 集合权限为 `read: false, write: false`
- [ ] 设置 `banners` 集合权限为 `read: false, write: false`
- [ ] 设置 `hot_picks` 集合权限为 `read: false, write: false`
- [ ] 设置 `new_arrivals` 集合权限为 `read: false, write: false`
- [ ] ~~设置 `products` 集合权限~~（暂时不需要，因为不创建）

## 七、注意事项

1. **集合名称**：集合名称必须完全匹配（区分大小写）
   - ✅ `hot_picks`（正确）
   - ❌ `hotPicks`（错误）
   - ❌ `hot-picks`（错误）

2. **权限生效时间**：设置权限后通常几秒钟内生效，如果立即测试失败，等待几秒后重试

3. **数据兼容**：如果 `products` 集合已存在但字段结构不同，需要：
   - 检查现有字段结构
   - 确保包含 `images` 和 `status` 字段
   - 如果缺少，可以通过云函数添加默认值

4. **测试验证**：设置完权限后，可以尝试在前端直接读取集合，应该会失败（证明权限生效）

## 八、验证权限设置

设置完权限后，可以在小程序前端测试：

```javascript
// 这段代码应该会失败（如果权限设置正确）
wx.cloud.database().collection('images').get()
  .then(res => {
    console.log('读取成功（不应该成功）', res);
  })
  .catch(err => {
    console.log('读取失败（正确）', err);
  });
```

如果看到权限错误，说明设置成功！

