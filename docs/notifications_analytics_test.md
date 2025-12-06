# 通知与数据报表功能测试文档

## 概述

本文档包含通知功能（客户端）和数据报表功能（管理端）的完整测试步骤、mock 数据和回滚说明。

---

## 一、通知功能测试

### 1.1 通知铃铛组件测试

#### 测试步骤
1. 打开小程序首页（`pages/home/home`）
2. 检查顶部搜索栏右侧是否显示通知铃铛图标
3. 检查是否有未读角标（红色数字）
4. 点击铃铛，应跳转到通知中心页面

#### 预期结果
- 铃铛图标正常显示
- 未读数量正确显示（0-99+）
- 点击后正确跳转到 `/pages/notifications/center`

#### Mock 数据准备
```javascript
// 在云数据库中插入测试通知
db.collection('notifications').add({
  data: {
    openid: 'test_user_openid',
    title: '测试通知',
    content: '这是一条测试通知内容',
    type: 'system',
    is_read: false,
    created_at: new Date(),
  }
});
```

---

### 1.2 通知中心页面测试

#### 测试步骤
1. 进入通知中心页面（`pages/notifications/center`）
2. 检查通知列表是否按时间倒序显示
3. 检查未读通知是否有红色圆点标记
4. 点击一条未读通知
5. 检查通知是否变为已读状态
6. 检查点击后是否跳转到关联页面（如果有 `link_page`）
7. 测试"清空历史"功能
8. 测试"通知设置"跳转

#### 预期结果
- 通知列表正确显示，按时间倒序
- 未读通知有红色圆点标记
- 点击后通知标记为已读，角标更新
- 有链接的通知点击后正确跳转
- 清空历史功能正常工作
- 设置跳转正常

#### Mock 数据
```javascript
// 多条测试通知
const notifications = [
  {
    openid: 'test_user_openid',
    title: '系统通知',
    content: '系统维护通知',
    type: 'system',
    is_read: false,
    created_at: new Date('2024-01-15T10:00:00Z'),
  },
  {
    openid: 'test_user_openid',
    title: '限时活动',
    content: '点击查看限时折扣专辑',
    type: 'activity',
    is_read: false,
    link_page: '/pages/detail/index',
    link_params: { album_id: 'test_album_001' },
    created_at: new Date('2024-01-15T09:00:00Z'),
  },
  {
    openid: 'test_user_openid',
    title: '订单通知',
    content: '您的订单已发货',
    type: 'order',
    is_read: true,
    created_at: new Date('2024-01-14T15:00:00Z'),
  },
];
```

---

### 1.3 弹出通知组件测试

#### 测试步骤
1. 在任意页面（如首页）触发弹出通知
2. 检查通知是否从底部滑入
3. 检查通知内容是否正确显示
4. 检查通知是否在指定时间后自动消失
5. 点击通知，检查是否跳转到关联页面

#### 预期结果
- 通知动画流畅（滑入/淡入）
- 内容正确显示（标题、内容、类型）
- 自动消失时间正确
- 点击跳转正常

#### 测试代码
```javascript
// 在页面中调用
const { showToastOnCurrentPage } = require('../../utils/notify');

showToastOnCurrentPage({
  title: '限时活动',
  content: '点击查看本次限时折扣专辑',
  type: '活动',
  duration: 4000,
  link_page: '/pages/detail/index',
  link_params: { album_id: 'test_album_001' },
});
```

---

### 1.4 通知设置页面测试

#### 测试步骤
1. 进入通知设置页面（`pages/settings/notification`）
2. 检查三种通知类型的开关是否正确显示
3. 切换"系统通知"开关
4. 检查是否显示"已保存"提示
5. 切换"免打扰模式"开关
6. 刷新页面，检查设置是否持久化

#### 预期结果
- 所有开关正确显示当前状态
- 切换后立即保存
- 设置持久化到数据库
- 刷新后状态保持一致

#### Mock 数据
```javascript
// 用户通知设置
db.collection('notification_settings').add({
  data: {
    openid: 'test_user_openid',
    settings: {
      system: true,
      activity: true,
      order: false,
    },
    doNotDisturb: false,
    created_at: new Date(),
  }
});
```

---

### 1.5 云函数测试

#### 1.5.1 getNotifications 测试

**测试步骤**
```javascript
// 调用云函数
wx.cloud.callFunction({
  name: 'getNotifications',
  data: {
    page: 1,
    pageSize: 20,
    onlyUnread: false,
    withCount: true,
  },
});
```

**预期结果**
- 返回成功，包含通知列表和总数
- 分页正确
- `onlyUnread=true` 时只返回未读通知

---

#### 1.5.2 markNotificationRead 测试

**测试步骤**
```javascript
wx.cloud.callFunction({
  name: 'markNotificationRead',
  data: {
    notificationId: 'test_notification_id',
  },
});
```

**预期结果**
- 通知标记为已读
- 返回更新数量

---

#### 1.5.3 sendNotification 测试（管理员）

**测试步骤**
```javascript
wx.cloud.callFunction({
  name: 'sendNotification',
  data: {
    title: '测试通知',
    content: '这是一条测试通知',
    type: 'activity',
    link_page: '/pages/detail/index',
    link_params: { album_id: 'test_001' },
  },
});
```

**预期结果**
- 只有管理员可以发送
- 通知成功创建并发送给所有用户（或指定用户）
- 返回发送数量

---

#### 1.5.4 getNotificationSettings / updateNotificationSettings 测试

**测试步骤**
```javascript
// 获取设置
wx.cloud.callFunction({
  name: 'getNotificationSettings',
  data: {},
});

// 更新设置
wx.cloud.callFunction({
  name: 'updateNotificationSettings',
  data: {
    settings: {
      system: true,
      activity: false,
      order: true,
    },
    doNotDisturb: true,
  },
});
```

**预期结果**
- 获取设置成功，返回默认值或用户设置
- 更新设置成功，数据持久化

---

#### 1.5.5 clearNotifications 测试

**测试步骤**
```javascript
wx.cloud.callFunction({
  name: 'clearNotifications',
  data: {},
});
```

**预期结果**
- 该用户的所有通知被删除
- 返回删除数量

---

## 二、数据报表功能测试

### 2.1 报表页面访问测试

#### 测试步骤
1. 以管理员身份登录后台
2. 进入管理面板（`pages/admin/dashboard`）
3. 点击"数据报表"入口
4. 检查是否正常跳转到报表页面

#### 预期结果
- 非管理员无法访问（重定向到登录页）
- 管理员可以正常访问
- 页面加载正常

---

### 2.2 时间范围筛选测试

#### 测试步骤
1. 进入报表页面
2. 点击"今天"标签
3. 检查数据是否更新为今天的数据
4. 依次测试"本周"、"本月"、"自定义"

#### 预期结果
- 时间范围切换正常
- 数据根据时间范围正确筛选
- 自定义时间范围需要提供开始和结束日期

---

### 2.3 用户数据报表测试

#### 测试步骤
1. 选择时间范围（如"本周"）
2. 检查"活跃用户"数值
3. 检查"新用户"数值
4. 检查"留存率"数值

#### 预期结果
- 活跃用户：在指定时间范围内有操作的用户数
- 新用户：在指定时间范围内注册的用户数
- 留存率：7天前注册的用户中，最近7天活跃的比例

#### Mock 数据准备
```javascript
// 创建测试用户
db.collection('users').add({
  data: {
    openid: 'test_user_001',
    created_at: new Date('2024-01-10T00:00:00Z'),
    last_active_at: new Date('2024-01-15T10:00:00Z'),
  }
});

// 创建7天前注册但最近活跃的用户（用于留存率计算）
db.collection('users').add({
  data: {
    openid: 'test_user_002',
    created_at: new Date('2024-01-08T00:00:00Z'), // 7天前
    last_active_at: new Date('2024-01-15T10:00:00Z'), // 最近活跃
  }
});
```

---

### 2.4 销售数据报表测试

#### 测试步骤
1. 选择时间范围
2. 检查"订单数"数值
3. 检查"总收入"数值
4. 检查"转化率"数值

#### 预期结果
- 订单数：指定时间范围内已支付订单数
- 总收入：所有已支付订单的总金额
- 转化率：有订单的用户数 / 总用户数

#### Mock 数据准备
```javascript
// 创建测试订单
db.collection('orders').add({
  data: {
    order_id: 'test_order_001',
    user_openid: 'test_user_001',
    status: 'paid',
    total_amount: 199.00,
    items: [
      { album_id: 'test_album_001', quantity: 1, price: 199.00 },
    ],
    created_at: new Date('2024-01-15T10:00:00Z'),
  }
});
```

---

### 2.5 热门专辑报表测试

#### 测试步骤
1. 选择时间范围
2. 检查"热门专辑 TOP 10"列表
3. 检查排名是否正确（按销量降序）
4. 检查专辑信息是否正确显示

#### 预期结果
- 列表按销量降序排列
- 显示专辑封面、标题、销量
- 最多显示10条

---

### 2.6 通知统计报表测试

#### 测试步骤
1. 选择时间范围
2. 检查"发送总数"数值
3. 检查"已读率"数值

#### 预期结果
- 发送总数：指定时间范围内发送的通知总数
- 已读率：已读通知数 / 发送总数

---

### 2.7 CSV 导出测试

#### 测试步骤
1. 进入报表页面
2. 选择时间范围
3. 点击"导出 CSV"按钮
4. 检查是否成功复制到剪贴板
5. 检查 CSV 内容格式是否正确

#### 预期结果
- 导出成功，数据复制到剪贴板
- CSV 格式正确，包含所有报表数据
- 可以粘贴到 Excel 或其他工具中查看

#### CSV 格式示例
```csv
K-POP 商城数据报表
时间范围: 2024-01-15 至 2024-01-15

用户数据
指标,数值
活跃用户,10
新用户,5
留存率,60%

销售数据
指标,数值
订单数,20
总收入,¥3980.00
转化率,15%

热门专辑 TOP 10
排名,专辑ID,标题,艺术家,销量
1,test_album_001,测试专辑1,测试艺术家,50
...

通知统计
指标,数值
发送总数,100
已读率,75%
```

---

### 2.8 云函数测试

#### 2.8.1 getAnalytics 测试

**测试步骤**
```javascript
wx.cloud.callFunction({
  name: 'getAnalytics',
  data: {
    timeRange: 'week',
  },
});
```

**预期结果**
- 只有管理员可以调用
- 返回完整的报表数据（用户指标、销售指标、热门专辑、通知指标）
- 时间范围计算正确

---

#### 2.8.2 exportAnalyticsCsv 测试

**测试步骤**
```javascript
wx.cloud.callFunction({
  name: 'exportAnalyticsCsv',
  data: {
    timeRange: 'month',
  },
});
```

**预期结果**
- 只有管理员可以调用
- 返回 CSV 格式的字符串
- CSV 内容完整且格式正确

---

## 三、集成测试

### 3.1 通知发送到显示流程测试

#### 测试步骤
1. 管理员调用 `sendNotification` 发送一条活动通知
2. 用户打开小程序首页
3. 检查通知铃铛是否显示未读角标
4. 检查是否弹出通知 Toast
5. 点击通知，检查是否跳转到关联页面
6. 进入通知中心，检查通知是否正确显示

#### 预期结果
- 整个流程顺畅，无错误
- 通知及时显示
- 跳转正确

---

### 3.2 数据报表完整流程测试

#### 测试步骤
1. 创建一些测试数据（用户、订单、通知）
2. 管理员登录后台
3. 进入数据报表页面
4. 选择不同时间范围查看数据
5. 导出 CSV 并验证数据

#### 预期结果
- 所有数据正确统计
- 时间范围筛选正确
- CSV 导出成功

---

## 四、性能测试

### 4.1 大量通知测试

#### 测试步骤
1. 创建 1000 条测试通知
2. 进入通知中心
3. 检查加载速度
4. 测试分页加载

#### 预期结果
- 首次加载时间 < 2秒
- 分页加载流畅
- 无卡顿

---

### 4.2 报表查询性能测试

#### 测试步骤
1. 创建大量测试数据（1000+ 用户，1000+ 订单）
2. 选择"本月"时间范围
3. 检查报表加载时间

#### 预期结果
- 报表加载时间 < 3秒
- 数据统计准确

---

## 五、错误处理测试

### 5.1 权限测试

#### 测试步骤
1. 非管理员用户尝试调用 `sendNotification`
2. 非管理员用户尝试访问报表页面
3. 非管理员用户尝试调用 `getAnalytics`

#### 预期结果
- 所有操作返回"无权限"错误
- 页面重定向到登录页

---

### 5.2 数据异常测试

#### 测试步骤
1. 调用 `getNotifications` 时传入无效参数
2. 调用 `markNotificationRead` 时传入不存在的通知ID
3. 调用 `getAnalytics` 时传入无效时间范围

#### 预期结果
- 所有错误都被正确捕获
- 返回友好的错误提示

---

## 六、回滚说明

### 6.1 代码回滚

如果新功能出现问题，可以通过以下步骤回滚：

1. **切换到主分支**
```bash
git checkout main
```

2. **删除功能分支**（如果需要）
```bash
git branch -D feature/notifications-analytics
```

3. **重新部署云函数**
   - 在微信开发者工具中，右键点击需要回滚的云函数
   - 选择"上传并部署：云端安装依赖"

4. **清理数据库集合**（可选）
   - 如果新功能创建了新的数据库集合（如 `notifications`, `notification_settings`），可以手动删除或保留

### 6.2 数据库回滚

如果需要回滚数据库变更：

1. **删除新增集合**
   - `notifications` - 通知记录
   - `notification_settings` - 通知设置

2. **保留现有数据**
   - 其他集合（`albums`, `orders`, `users` 等）不受影响

### 6.3 页面回滚

如果需要回滚前端页面：

1. **从 app.json 中移除新页面**
```json
// 移除这两行
"pages/notifications/center",
"pages/settings/notification",
"pages/admin/reports",
```

2. **删除页面文件**
   - `miniprogram/pages/notifications/`
   - `miniprogram/pages/settings/`
   - `miniprogram/pages/admin/reports.*`

3. **移除组件引用**
   - 从 `pages/home/home.json` 和 `pages/orders/index.json` 中移除 `notify-bell` 和 `notification-toast` 组件引用

---

## 七、Mock 数据脚本

### 7.1 通知 Mock 数据

```javascript
// 在云函数中执行或通过数据库控制台执行
const db = cloud.database();

// 创建测试通知
const testNotifications = [
  {
    openid: 'test_user_001',
    title: '系统维护通知',
    content: '系统将于今晚 22:00-24:00 进行维护，期间可能无法访问',
    type: 'system',
    is_read: false,
    created_at: new Date(),
  },
  {
    openid: 'test_user_001',
    title: '限时折扣活动',
    content: '点击查看本次限时折扣专辑，限时3天！',
    type: 'activity',
    is_read: false,
    link_page: '/pages/detail/index',
    link_params: { album_id: 'test_album_001' },
    created_at: new Date(),
  },
  {
    openid: 'test_user_001',
    title: '订单已发货',
    content: '您的订单 #12345 已发货，请注意查收',
    type: 'order',
    is_read: true,
    read_at: new Date(),
    created_at: new Date('2024-01-14T10:00:00Z'),
  },
];

// 批量插入
for (const notif of testNotifications) {
  await db.collection('notifications').add({ data: notif });
}
```

### 7.2 报表 Mock 数据

```javascript
// 创建测试用户
const testUsers = [
  {
    openid: 'test_user_001',
    created_at: new Date('2024-01-10T00:00:00Z'),
    last_active_at: new Date('2024-01-15T10:00:00Z'),
  },
  {
    openid: 'test_user_002',
    created_at: new Date('2024-01-08T00:00:00Z'),
    last_active_at: new Date('2024-01-15T09:00:00Z'),
  },
];

// 创建测试订单
const testOrders = [
  {
    order_id: 'test_order_001',
    user_openid: 'test_user_001',
    status: 'paid',
    total_amount: 199.00,
    items: [
      { album_id: 'test_album_001', quantity: 1, price: 199.00 },
    ],
    created_at: new Date('2024-01-15T10:00:00Z'),
  },
  {
    order_id: 'test_order_002',
    user_openid: 'test_user_002',
    status: 'paid',
    total_amount: 299.00,
    items: [
      { album_id: 'test_album_002', quantity: 2, price: 149.50 },
    ],
    created_at: new Date('2024-01-15T11:00:00Z'),
  },
];
```

---

## 八、测试检查清单

### 通知功能
- [ ] 通知铃铛显示和角标更新
- [ ] 通知中心列表显示
- [ ] 通知已读/未读状态
- [ ] 通知点击跳转
- [ ] 弹出通知 Toast
- [ ] 通知设置保存和读取
- [ ] 清空通知历史
- [ ] 云函数权限校验

### 数据报表功能
- [ ] 报表页面访问权限
- [ ] 时间范围筛选
- [ ] 用户数据统计
- [ ] 销售数据统计
- [ ] 热门专辑列表
- [ ] 通知统计
- [ ] CSV 导出
- [ ] 云函数权限校验

### 集成和性能
- [ ] 通知发送到显示完整流程
- [ ] 报表数据准确性
- [ ] 大量数据性能测试
- [ ] 错误处理

---

## 九、常见问题

### Q1: 通知角标不更新？
**A:** 检查 `notify-bell` 组件的 `refreshUnread` 方法是否在页面显示时被调用。

### Q2: 报表数据不准确？
**A:** 检查时间范围计算逻辑，确保 `start` 和 `end` 时间正确。

### Q3: CSV 导出失败？
**A:** 检查云函数返回的 `csvData` 格式是否正确，小程序端是否正确处理。

### Q4: 权限校验失败？
**A:** 确保 `admins` 集合中有对应的管理员记录，或检查环境变量配置。

---

## 十、联系方式

如有问题，请联系开发团队或查看项目文档。

---

**文档版本**: 1.0  
**最后更新**: 2024-01-15  
**维护者**: 开发团队


