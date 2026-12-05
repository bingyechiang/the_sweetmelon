# the_sweetmelon

桶（Bucket）的个人站，线上地址 <https://www.tgc.qzz.io>。

页面是纯静态的，没有构建步骤、没有依赖。唯一的服务端代码是 `api/curseforge.js`，一个 Vercel 函数，用来隐藏 CurseForge 的 API Key。

## 目录

| 路径 | 内容 |
| --- | --- |
| `index.html` | 主页：封面、最新视频目录、站内入口 |
| `video/` | 视频页，目前是占位列表 |
| `mod/` | 模组搜索：按类型、加载器、游戏版本筛选 Modrinth 与 CurseForge 上的模组，CurseForge 可切 Java 版 / 基岩版 |
| `mod/mod.html` | 单个项目的详情页：`?id=<project_id>` 走 Modrinth，`?cf=<mod_id>` 走 CurseForge；文件列表可按版本和加载器筛选，并列出依赖及其适用版本 |
| `tool/` | 资源导航：常用 Minecraft 站点，带筛选和悬停说明 |
| `download/` | 整合包下载跳转 |
| `mmc/` | 旧地址，自动跳转到 `/mod/` |
| `api/curseforge.js` | Vercel 函数，代理 CurseForge 的搜索、项目详情、文件列表与批量项目查询 |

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
- 类型下拉以接口返回的大类为准，没有的大类不会出现。

如果哪天 CurseForge 改了目录结构，可以在环境变量里加 `CF_BEDROCK_GAME_ID` 直接指定 gameId 兜底；排查时用 `/api/curseforge?action=probe` 看解析出来的 id。

### 代理动作

| `action` | 对应 CurseForge | 用途 |
| --- | --- | --- |
| 省略 / `search` | `/v1/mods/search` | 搜索 |
| `project` | `/v1/mods/{id}` | 详情页头部、简介、链接 |
| `files` | `/v1/mods/{id}/files` | 详情页文件列表与依赖 |
| `mods` | `POST /v1/mods` | 批量取依赖的名字和图标 |
| `probe` | `/v1/games`、`/v1/categories` | 自检基岩版目录 |

### CurseForge 配置

在 Vercel 项目的 Environment Variables 里加一条：

| 名称 | 值 |
| --- | --- |
| `CFBENBNB` | CurseForge 的 API Key |

改完环境变量需要重新部署一次才会生效。没有配 Key 时，前端切到 CurseForge 会提示「还没配好 API Key」，不影响 Modrinth。

代理只转发查询，不代理文件下载，避免把站点变成下载中转。

### 详情页

CurseForge 的项目不再跳原站，走站内 `mod.html?cf=<mod_id>`，和 Modrinth 的 `?id=` 共用一套版式：

- 头部：图标、简介、作者、下载量、分类、原站与源码链接。
- 支持版本：把所有文件里出现过的游戏版本去重后列出来。
- 简介：作者写的 HTML 先过一遍 `sanitizeHtml`（去掉脚本、内联事件、`javascript:` 链接）再插进页面。
- 文件下载：按版本和加载器筛选，每个文件标出正式版 / 测试版 / 预览版、支持的版本和体积；作者关了分发的话按钮变成「原站」。
- 依赖：把各文件声明的依赖合并，标出「必需 / 可选 / 不兼容」，并写明这个依赖在哪些游戏版本下需要（`适用 1.20.1 · 1.21.1 +3`）。

### 本地缓存

接口有调用额度，前端把成功的响应写进 `localStorage`（前缀 `bucket.cache.`）：搜索 10 分钟、详情与文件 6 小时。写入失败时先清过期项，还不行就整片清掉重写。失败响应不缓存，避免把临时故障记成结果。

搜索卡片上会直接显示项目支持的游戏版本范围（`1.20.1 – 1.21.1`），不用点进去才知道。

### 版本记忆

选过游戏版本后，搜索框下方会问一次要不要设为默认。确认后存在浏览器 `localStorage` 的 `bucket.mc.pref` 里，下次打开自动套用，详情页的文件列表也会直接按这个版本过滤。点结果上方的「默认 … ✕」可以清除。

## 注意

- `pic/logo/web/` 里的图标是从各站点 Logo 压到 160px 的 WebP，替换时保持同名即可。
- `pic/logo/北境标.jpeg` 目前没有页面引用，留着备用。
- 新增页面时记得同步顶部导航（主页 / 视频 / 模组 / 工具 / 下载）。
