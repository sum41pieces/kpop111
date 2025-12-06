# favorites 集合权限设置指南

## 一、权限配置说明

`favorites` 集合的权限配置如下：

```json
{
  "favorites": {
    ".read": "auth.uid != null && doc._openid == auth.uid",
    ".write": "auth.uid != null && doc._openid == auth.uid"
  }
}
```

**权限含义：**
- **读取权限（`.read`）**：用户必须登录，且只能读取自己的收藏记录（`doc._openid == auth.uid`）
- **写入权限（`.write`）**：用户必须登录，且只能写入/修改自己的收藏记录（`doc._openid == auth.uid`）

---

## 二、设置步骤（微信开发者工具）

### 方法一：通过云开发控制台 Web 界面（推荐）

1. **打开云开发控制台**
   - 在微信开发者工具中，点击顶部工具栏的"云开发"按钮
   - 或直接访问：https://console.cloud.tencent.com/tcb
   - 选择对应的小程序环境

2. **进入数据库权限设置**
   - 在云开发控制台中，点击左侧菜单"数据库"
   - 点击"权限设置"标签页

3. **找到或创建 favorites 集合**
   - 在权限设置页面，找到 `favorites` 集合
   - 如果不存在，先创建集合：
     - 点击"数据库" → "数据管理"
     - 点击"新建集合"
     - 输入集合名称：`favorites`
     - 点击"确定"

4. **设置权限规则**
   - 在权限设置页面，找到 `favorites` 集合
   - 点击"权限设置"或"编辑权限"
   - 选择"自定义安全规则"
   - 在规则编辑器中输入以下规则：

```json
{
  "read": "auth.uid != null && doc._openid == auth.uid",
  "write": "auth.uid != null && doc._openid == auth.uid"
}
```

5. **保存规则**
   - 点击"保存"或"确定"
   - 等待规则生效（通常几秒钟）

---

### 方法二：通过微信开发者工具界面

1. **打开云开发控制台**
   - 在微信开发者工具中，点击"云开发"按钮
   - 进入云开发控制台

2. **进入数据库**
   - 点击左侧"数据库"
   - 找到 `favorites` 集合（如果不存在，先创建）

3. **设置权限**
   - 点击集合名称进入集合详情
   - 点击"权限设置"或右上角的"权限"按钮
   - 选择"自定义安全规则"
   - 输入权限规则（同上）
   - 保存

---

## 三、权限规则详解

### 规则语法说明

```json
{
  "read": "auth.uid != null && doc._openid == auth.uid",
  "write": "auth.uid != null && doc._openid == auth.uid"
}
```

**规则解释：**
- `auth.uid != null`：用户必须已登录（有身份认证）
- `doc._openid == auth.uid`：文档的 `_openid` 字段必须等于当前用户的 `openid`
- `&&`：逻辑与，两个条件都必须满足

**效果：**
- ✅ 用户可以读取自己的收藏记录
- ✅ 用户可以添加/删除自己的收藏记录
- ❌ 用户无法读取其他用户的收藏记录
- ❌ 用户无法修改其他用户的收藏记录

---

## 四、验证权限设置

### 测试步骤

1. **测试读取权限**
   ```javascript
   // 在小程序中测试
   wx.cloud.database().collection('favorites')
     .where({ _openid: '自己的openid' })
     .get()
     .then(res => {
       console.log('读取成功', res);
     })
     .catch(err => {
       console.error('读取失败', err);
     });
   ```

2. **测试写入权限**
   ```javascript
   // 在小程序中测试
   wx.cloud.database().collection('favorites')
     .add({
       data: {
         openid: '自己的openid',
         album_id: 'test_album_001',
         created_at: new Date(),
       }
     })
     .then(res => {
       console.log('写入成功', res);
     })
     .catch(err => {
       console.error('写入失败', err);
     });
   ```

3. **测试跨用户访问（应该失败）**
   ```javascript
   // 尝试读取其他用户的收藏（应该失败）
   wx.cloud.database().collection('favorites')
     .where({ _openid: '其他用户的openid' })
     .get()
     .then(res => {
       console.log('不应该成功', res);
     })
     .catch(err => {
       console.log('正确：跨用户访问被阻止', err);
     });
   ```

---

## 五、常见权限配置选项

### 选项1：仅创建者可读写（推荐，与当前配置相同）

```json
{
  "read": "auth.uid != null && doc._openid == auth.uid",
  "write": "auth.uid != null && doc._openid == auth.uid"
}
```

**适用场景：** 用户只能管理自己的收藏

---

### 选项2：仅创建者可读写，所有人可读（不推荐用于收藏）

```json
{
  "read": true,
  "write": "auth.uid != null && doc._openid == auth.uid"
}
```

**适用场景：** 收藏数据公开，但只能修改自己的

---

### 选项3：仅创建者可读写，管理员可写（高级）

```json
{
  "read": "auth.uid != null && doc._openid == auth.uid",
  "write": "auth.uid != null && (doc._openid == auth.uid || get(/database/admins/$(auth.uid)).data.role == 'admin')"
}
```

**适用场景：** 需要管理员可以管理所有收藏（不推荐用于收藏系统）

---

## 六、注意事项

1. **权限规则生效时间**
   - 保存后通常几秒钟内生效
   - 如果立即测试失败，等待几秒后重试

2. **权限规则语法**
   - 必须使用有效的 JSON 格式
   - 规则表达式必须返回布尔值（true/false）
   - 可以使用 `auth`、`doc`、`resource` 等内置对象

3. **测试环境**
   - 建议先在测试环境配置和测试
   - 确认无误后再应用到生产环境

4. **数据安全**
   - 不要使用 `"read": true` 和 `"write": true`（所有人可读写）
   - 确保用户只能访问自己的数据

---

## 七、快速配置步骤（简化版）

1. 打开云开发控制台 → 数据库 → 权限设置
2. 找到或创建 `favorites` 集合
3. 点击"自定义安全规则"
4. 复制以下规则：

```json
{
  "read": "auth.uid != null && doc._openid == auth.uid",
  "write": "auth.uid != null && doc._openid == auth.uid"
}
```

5. 粘贴到规则编辑器
6. 点击"保存"
7. 完成！

---

## 八、故障排查

### Q1: 权限设置后仍然无法访问？
**A:** 
- 检查规则语法是否正确（JSON格式）
- 检查是否使用了正确的字段名（`_openid` 不是 `openid`）
- 等待几秒钟让规则生效
- 清除小程序缓存后重试

### Q2: 提示"权限不足"？
**A:** 
- 检查用户是否已登录（`auth.uid != null`）
- 检查文档的 `_openid` 字段是否等于当前用户的 `openid`
- 检查云函数中是否正确获取了 `openid`

### Q3: 如何查看当前权限设置？
**A:** 
- 在云开发控制台 → 数据库 → 权限设置
- 找到 `favorites` 集合
- 查看当前权限规则

---

## 九、相关文档

- 数据库安全规则文档：`docs/database_security_rules.json`
- 收藏功能测试文档：`docs/profile_favorite_order_test.md`

---

**文档版本**: 1.0  
**最后更新**: 2024-01-15  
**维护者**: 开发团队


