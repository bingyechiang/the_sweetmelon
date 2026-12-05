# the_sweetmelon

桶（Bucket）的个人站，线上地址 <https://www.tgc.qzz.io>。

页面是纯静态的，没有构建步骤、没有依赖。唯一的服务端代码是 `api/curseforge.js`，一个 Vercel 函数，用来隐藏 CurseForge 的 API Key。

## 目录

| 路径 | 内容 |
| --- | --- |
| `index.html` | 主页：封面、最新视频目录、站内入口 |
| `video/` | 视频页，目前是占位列表 |
| `mod/` | 模组搜索：按类型、加载器、游戏版本筛选 Modrinth 与 CurseForge 上的模组，CurseForge 可切 Java 版 / 基岩版 |
| `mod/mod.html` | 单个项目的详情页，参数 `?id=<project_id>`，文件列表可按版本和加载器筛选 |
| `tool/` | 资源导航：常用 Minecraft 站点，带筛选和悬停说明 |
| `download/` | 整合包下载跳转 |
| `mmc/` | 旧地址，自动跳转到 `/mod/` |
| `api/curseforge.js` | Vercel 函数，代理 CurseForge 搜索 |

## 样式

全站一套设计系统，主题「森林墨」：纸色 `#f5f1e8`、墨色 `#1a2e1f`、强调色 `#2e6b4f`。

- `site.css`：色彩、字体、报头、按钮、章节、目录列表、页脚。主页、视频、资源导航、下载四个页面共用。
- `mod/style.css`：模组搜索是应用界面，样式独立，但配色和圆角跟 `site.css` 对齐。
- `tool/` 的槽位、提示框等页面专属样式内联在页面 `<head>` 里。

字体不引外部 CDN，走系统字体栈（标题宋体、正文宋体、界面无衬线、编号等宽），国内访问不会因为字体加载卡住。

## 本地预览

页面用了根路径（`/pic/...`、`/mod/...`），必须从仓库根目录起一个服务，不能直接双击打开 HTML。

```bash
npm run dev          # 等于 python3 -m http.server 8080
# 然后访问 http://localhost:8080
```

## 数据来源

模组搜索支持两个来源，页面上可以切换：

- **Modrinth**：直接调 [Modrinth API](https://docs.modrinth.com/api/)，前端完成，不需要密钥。游戏版本下拉来自 `/v2/tag/game_version`，不再硬编码。
- **CurseForge**：经过 `api/curseforge.js` 代理，Key 只存在服务端环境变量里。选中 CurseForge 后，搜索框上方会出现「Java 版 / 基岩版」切换。

### 基岩版

基岩版在 CurseForge 里是单独的游戏条目，没有公开的 gameId，所以代理第一次用到时会去 `/v1/games` 里按名字找（slug 或名称带 `bedrock`），再读 `/v1/categories` 把「附加包 / 世界 / 材质包 / 皮肤 / 种子」对应到各自的 classId，结果在函数实例里缓存一天。

- 基岩版没有加载器概念，切过去时加载器下拉会自动收起。
- 版本下拉换成基岩版的版本号（`1.21.94` 这种三段式），Java 的版本记忆不套用到基岩版。
- 搜到的卡片直接跳 CurseForge 原站，不走站内详情页。

如果哪天 CurseForge 改了目录结构，可以在环境变量里加 `CF_BEDROCK_GAME_ID` 直接指定 gameId 兜底；排查时用 `/api/curseforge?probe=1&edition=bedrock` 看解析出来的 id。

### CurseForge 配置

在 Vercel 项目的 Environment Variables 里加一条：

| 名称 | 值 |
| --- | --- |
| `CFBENBNB` | CurseForge 的 API Key |

改完环境变量需要重新部署一次才会生效。没有配 Key 时，前端切到 CurseForge 会提示「还没配好 API Key」，不影响 Modrinth。

代理只转发搜索请求（`/v1/mods/search`），不代理文件下载，避免把站点变成下载中转。

### 版本记忆

选过游戏版本后，搜索框下方会问一次要不要设为默认。确认后存在浏览器 `localStorage` 的 `bucket.mc.pref` 里，下次打开自动套用，详情页的文件列表也会直接按这个版本过滤。点结果上方的「默认 … ✕」可以清除。

## 注意

- `pic/logo/web/` 里的图标是从各站点 Logo 压到 160px 的 WebP，替换时保持同名即可。
- `pic/logo/北境标.jpeg` 目前没有页面引用，留着备用。
- 新增页面时记得同步顶部导航（主页 / 视频 / 模组 / 工具 / 下载）。
