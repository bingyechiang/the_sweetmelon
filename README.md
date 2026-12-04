# the_sweetmelon

桶（Bucket）的个人站，线上地址 <https://www.tgc.qzz.io>。

纯静态站点：没有构建步骤、没有后端、没有依赖。改完 HTML 直接推上去就能生效。

## 目录

| 路径 | 内容 |
| --- | --- |
| `index.html` | 主页：个人介绍、最新视频宫格 |
| `video/` | 视频页，目前是占位列表 |
| `mod/` | 模组搜索：按类型、加载器、游戏版本筛选 Modrinth 上的模组与整合包 |
| `mod/mod.html` | 单个项目的详情页，参数 `?id=<project_id>` |
| `tool/` | 资源导航：常用 Minecraft 站点，带筛选和悬停说明 |
| `download/` | 整合包下载跳转 |
| `mmc/` | 旧地址，自动跳转到 `/mod/` |

样式：主页与视频页共用 `style.css`；`mod/` 有自己的 `mod/style.css`；`tool/` 的样式内联在页面里。

## 本地预览

页面用了根路径（`/pic/...`、`/mod/...`），必须从仓库根目录起一个服务，不能直接双击打开 HTML。

```bash
npm run dev          # 等于 python3 -m http.server 8080
# 然后访问 http://localhost:8080
```

## 数据来源

模组搜索直接调 [Modrinth API](https://docs.modrinth.com/api/)，全部在前端完成，不需要密钥。站点没有服务端函数。

## 注意

- `pic/logo/web/` 里的图标是从各站点 Logo 压到 160px 的 WebP，替换时保持同名即可。
- `pic/logo/北境标.jpeg` 目前没有页面引用，留着备用。
- 新增页面时记得同步顶部导航（主页 / 视频 / 模组 / 工具 / 下载）。
