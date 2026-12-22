# 验证记录

## 1.2.0 功能与兼容性验证

### 1. 已登录顶栏与个人头像防误伤修复

- 排查线上 `laputa-home` 与 `bili-header.umd.js` 顶栏组件，确认悬停个人头像后 `.avatar-panel-popover` 常驻挂载了 `member.bilibili.com/platform/upload-manager/article` 链接，原后代 `:has(...)` 选择器导致隐藏「创作中心」时误隐藏 `.header-avatar-wrap`。
- 同步修复已登录态「收藏」悬停前失效、「历史」漏配 `//www.bilibili.com/history`、海外版 `.overseas-vip-entry` 漏配，以及 `right()` / `promotion` 无作用域后代 `:has(...)` 的误伤风险。
- 使用 CDP 拦截 `/x/web-interface/nav` 在真实 `https://www.bilibili.com/` 首页（已登录与未登录）执行 159 项断言全部通过；旧版规则对照在新增 DOM 用例中精准失败 15 项。

### 2. `www.bilibili.com/c/*` 频道页兼容修复

- HTTP 普查 `/c/` 下全部 30 个频道子页面（`music`、`knowledge`、`tech`、`game`、`douga` 等），全部返回 `200` 并共用经典顶栏 `shanks/channel/assets/index-bedd2c00.js`（`ul.left-entry` / `ul.right-entry`）。
- 修复后在 `/c/music/`、`/c/knowledge/`、`/c/tech/`、`/c/game/`、`/c/douga/` 共 7 组未登录/模拟登录态实测中，**710 / 710 项断言全部通过**（涵盖左侧「首页」、右侧全部 7 项、悬停头像后隐藏「创作中心」与全开 17 项保留头像/登录按钮）。
- 旧规则对照在新增 `/c/` DOM 回归用例中精准失败 16 项。首页无回归检查 18 / 18 通过。

### 3. 首页轮播图停止自动切换

- 在真实 `https://www.bilibili.com/` 首页使用 CDP 对比验证（**8 / 8 项检查通过**）：
  - 无扩展对照组 6.5 秒后自动切换。
  - 默认开启插件时等待 11 秒（> 2 个周期）保持首张不动；真实鼠标移入移出（触发 `mouseleave`）后再等 6.5 秒仍保持不动。
  - 点击 `>` / `<` 与第 3 个圆点手动切换正常，且切换后 6.5 秒内不会恢复自动切换。
  - 通过 `chrome.storage.onChanged` 动态关闭 `page.carousel` 后 6.5 秒内立即恢复自动切换。

### 4. 新图标、暗色模式与弹窗截图

- 替换为「折纸净窗」Squircle 透明圆角 PNG（`16 / 32 / 48 / 128 px`）并同步更新弹窗顶部矢量图标 `.brand-icon`。
- 弹窗固定 `360 × 524 px`，在浅色/深色模式下分别展开「导航菜单」「搜索净化」「页面净化」，均无横向或纵向滚动条；更新 `docs/screenshots/{navigation,search,page}.png`。
- `npm test` 全部 **8 / 8 项测试通过**（含 `tests/rules.test.cjs`、`tests/navigation-dom.test.cjs` 与 `tests/carousel.test.cjs`）。

---

历史验证日期：2026-12-06。

## 1.1.1 首页悬停修复

使用本地 Microsoft Edge 158，在用户提供的视频页 `https://www.bilibili.com/video/BV1twHL6CEAo/` 复现并验证。为隔离用户浏览器设置，在独立 Edge 会话中注入 `rules.js` 生成的实际 CSS；不是改动用户已登录的浏览器。

复现配置与截图一致：保留首页、番剧，隐藏直播、游戏中心、会员购、漫画、赛事、下载客户端、活动推广、大会员。旧规则下首页在悬停前可见，悬停产生的分区面板包含直播、番剧链接后，首页容器误命中两项规则并被隐藏。

修复后，同一 Edge 页面 24 项断言通过：连续三次悬停首页及移开，首页文字和图标均保留；番剧仍可见；8 项被选入口仍隐藏；额外屏蔽番剧也不会误隐藏首页；主动选择首页时能够隐藏，取消后恢复。

`npm test` 的 6 项测试通过，其中 `tests/navigation-dom.test.cjs` 使用真实 Edge DOM 执行 187 个断言，覆盖新版入口、游戏入口额外包装、旧版列表入口、旧版 international-header，以及悬停后动态插入的子菜单。将该回归测试指向旧版规则时测试按预期失败，确认能检出原问题。

没有增加页面监听、轮询、运行依赖或权限。Edge 检查脚本与记录：`output/playwright/check-hover-edge.js`、`check-hover-edge-result.json`；截图：`edge-home-hover-fixed.png`。

## 1.1.0 弹窗修复补充验证

修复前的 `@media (max-width: 419px)` 将 body 宽度改为 `100vw`，干扰浏览器 Action 弹窗的自动尺寸测量。此前以普通标签页模拟窗口的检查未覆盖这一实际入口；旧版 375px 自适应验证不能代表工具栏弹窗行为。

本次使用 `chrome.action.openPopup()` 打开真实工具栏弹窗，以 `chrome.extension.getViews({type: "popup"})` 和 CDP 测量、截图，另做普通标签页预览。没有修改用户常用浏览器配置。

新增 17 项回归断言全部通过：

- 真实工具栏弹窗内容宽度固定为 440px，品牌单行、主开关靠右、无横向溢出。
- 测试环境把弹窗限制到 510px 高时，底栏下边缘恰好为 510px，仍完整可见；内容区可独立滚动。
- 五个开关轨道统一为 38 × 22px，点击区域统一为 44 × 44px。
- 折叠卡片能访问全部 17 个导航选项，选择番剧后真实 B 站首页即时隐藏对应入口。
- 搜索开关独立保存；暂停恢复页面；「全部显示」不更改搜索设置；恢复默认成功。
- 普通标签页故意设为 200px 宽时，内容仍为 440px，无法触发原来的窄条回归。
- 分组支持 Enter 键开合、切换时重置内容滚动位置；减少动画偏好生效；重新打开面板无 JavaScript 错误。

原有 5 项 Node 测试也通过。本次没有改变网页屏蔽规则和内容脚本。

检查脚本：`output/playwright/check-popup-v110.js`；结果：`check-popup-v110-result.json`。`popup-v110-search.png` 是真实工具栏弹窗截图；`popup-v110-search-preview.png` 与 `popup-v110-nav-preview.png` 是 440 × 600px 普通标签页的界面预览。

以下为 1.0.0 原有功能验证记录，旧标签页布局的描述仅作历史记录。

## 环境

- Windows，Node.js v22.20.0。
- Playwright CLI 驱动本地 Chromium，在独立临时配置中实际加载 Manifest V3 扩展。
- 使用 Edge 检查线上页面结构；扩展交互回归在 Chromium 中完成，没有改动用户常用浏览器配置。
- B 站桌面端未登录状态：首页、搜索结果页、视频页。

## 已通过

`npm test`：5 项 Node 内置测试通过，包括无效配置回退、暂停清空 CSS、默认偏好、配置对象隔离和扩展权限检查。

真实 Chromium 页面共 96 项断言通过（导航与面板 72、搜索 13、历史与视频页等 11）：

- 17 个导航选项都匹配当前线上 DOM，并可单独隐藏；非目标的创作中心、投稿保持可用。
- 设置保存后无须刷新页面，总开关恢复导航和原始提示词，重新打开面板保留设置。
- 热榜和联想可以独立恢复、隐藏。隐藏联想后方向键不会替换输入值。
- 在首页输入 `Node.js` 并回车，真实打开对应搜索结果页，关键词保持原样。
- 默认保留真实搜索历史；隐藏、恢复后历史内容不变。全部隐藏时不会留下空白下拉框。
- 默认推荐词和 title 被清理，网站再次更新这两个属性仍可清理；暂停后恢复网站最新值。
- 空白 Enter 和点击搜索按钮被拦截；输入法组合事件不被拦截。搜索结果页搜索按钮同样检查。
- 视频页顶栏屏蔽生效，搜索框可用。
- 后加入的导航项自动被 CSS 隐藏，顶栏外的同类链接不受影响；反复修改设置仍只有一张注入样式表。
- 标签页支持键盘切换，375px 窄窗口没有横向溢出，检查了减少动画模式。
- 扩展管理页确认状态为 `ENABLED`，无 manifestErrors / runtimeErrors。

视觉检查截图保存在 `output/playwright/popup-nav.png`、`popup-search.png`、`popup-narrow.png`。浏览器验证脚本保存在同目录 `check-navigation.js`、`check-search.js`、`check-final.js`，属于本地检查产物，不包含在扩展中。

## 验证边界

- 没有进行登录态验证；登录后菜单结构、灰度实验及后续站点改版仍可能需要调整选择器。
- 未逐个验证直播、漫画、会员购等独立子站。
- 未做 CPU / 内存基准测试。“轻量”依据为零运行时依赖、无后台、无轮询、CSS 驱动以及仅观察输入框两个属性的实现，不代表量化的性能承诺。
- 扩展隐藏推荐展示，不阻止 B 站原有推荐网络请求。
