# Day15 Release Checklist (≥20 Items)

1. [ ] 小程序基础信息（名称、图标、简介）已更新  
2. [ ] `app.json` 路由与 tabBar 与 PR 描述一致  
3. [ ] 全量页面均可打开，无报错日志  
4. [ ] 所有云函数部署成功（含 `checkCloudFunctions`）  
5. [ ] 云数据库集合及索引创建完毕  
6. [ ] 安全规则与 `docs/database_security_rules.json` 匹配  
7. [ ] 管理员入口可隐藏触发且登录成功  
8. [ ] 新建/编辑商品可上传封面并写入数据库  
9. [ ] 购物车加购/数量调整/删除无异常  
10. [ ] 提交订单、库存扣减、订单写入成功  
11. [ ] `payOrder` 沙箱支付流程可完整走通  
12. [ ] `notifyPayment` 回调脚本本地验签通过  
13. [ ] 数据看板指标与数据库数据一致  
14. [ ] `docs/day12_payment_callback_test.json` 回调示例通过测试  
15. [ ] `utils/checkAllModules.run()` 输出全部成功  
16. [ ] `cloudfunctions/checkCloudFunctions` 返回 OK  
17. [ ] `docs/day14_security_test.js` 执行通过，违规操作被拒绝  
18. [ ] `bug_report.md` 模板分享给测试与运营  
19. [ ] 手动步骤（`docs/manual_steps.md`）完成并记录执行人  
20. [ ] `CHANGELOG.md`、`FINAL_DELIVERY.md` 更新到最新版本  
21. [ ] 代码库通过 lint / 单元测试（如有）  
22. [ ] 上传体验版并邀请验收  
23. [ ] 生产环境密钥、证书（API_KEY、商户证书）已配置  
24. [ ] 重大运营位（banner、热销课）数据检查无误  


