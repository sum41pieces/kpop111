# TabBar 图标替换说明

## 当前状态

TabBar 图标路径配置在 `miniprogram/app.json` 中，当前使用的图标文件：

- **首页**: `images/icons/home.png` / `images/icons/home-active.png`
- **购买**: `images/icons/goods.png` / `images/icons/goods-active.png`
- **购物车**: `images/icons/business.png` / `images/icons/business-active.png`
- **我的**: `images/icons/usercenter.png` / `images/icons/usercenter-active.png`

## 需要替换的图标

根据 UI 优化要求，需要将所有 TabBar 图标替换为**圆润风格（圆角/线条柔和）**的版本：

1. **首页（Home）** - 圆润的首页图标
2. **购买（Buy）** - 圆滑的手提包（handbag）图标（iOS 风格，线条柔和）
3. **购物车（Cart）** - 圆润的购物车图标
4. **我的（Profile）** - 圆润的用户图标

## 图标要求

- 尺寸：建议 81px × 81px（小程序 TabBar 图标标准尺寸）
- 格式：PNG（支持透明背景）
- 风格：圆润、圆角、线条柔和
- 状态：需要提供普通态和选中态两套图标
- 适配：确保在不同屏幕密度下清晰显示

## 替换步骤

1. 准备新的圆润风格图标文件
2. 将文件放置到 `miniprogram/images/icons/` 目录
3. 确保文件名与 `app.json` 中的配置一致
4. 重新编译小程序预览效果

## 注意事项

- 图标路径配置在 `app.json` 中，无需修改代码
- 仅替换图标资源文件，不修改路由或逻辑
- 确保新图标在普通/选中态都能正常显示
- 测试不同屏幕尺寸下的显示效果


