# TabBar 手提包图标替换说明

## 当前状态

"购买" TabBar 图标需要替换为圆滑手提包（handbag）图标。

## 图标要求

1. **尺寸**: 81px × 81px（小程序 TabBar 标准尺寸）
2. **格式**: PNG（支持透明背景）
3. **风格**: 
   - 圆润、圆角、线条柔和
   - 与其他 TabBar 图标风格一致
   - iOS 风格的手提包图标
4. **状态**: 需要提供两套图标
   - 普通态: `goods.png`
   - 选中态: `goods-active.png`

## 文件位置

图标文件应放置在：
- `miniprogram/images/icons/goods.png`（普通态）
- `miniprogram/images/icons/goods-active.png`（选中态）

## 替换步骤

1. 准备圆滑手提包图标（81px × 81px，PNG格式）
2. 将普通态图标命名为 `goods.png`，替换 `miniprogram/images/icons/goods.png`
3. 将选中态图标命名为 `goods-active.png`，替换 `miniprogram/images/icons/goods-active.png`
4. 重新编译小程序预览效果

## 验证要求

- ✅ 图标不会出现 404 错误
- ✅ 普通态/选中态切换正常
- ✅ 图标不变形、不模糊
- ✅ 圆角明显，风格统一

## 备用方案

如果暂时无法获取图标，可以使用以下在线资源：
- Iconify: https://iconify.design/
- Flaticon: https://www.flaticon.com/
- Icons8: https://icons8.com/

搜索关键词：`handbag icon rounded smooth iOS style`


