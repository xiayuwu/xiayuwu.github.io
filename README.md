# 夏鱼屋 · Xiayu House

“漂浮在星海之中的个人空间”。这是一个使用 Jekyll 与 GitHub Pages 构建的沉浸式个人博客，包含深浅主题、分层 Canvas 星空、星云与流星、鼠标星光尾迹、文章归档、全文搜索、相册预览、音乐播放器和响应式文章阅读页。

## 技术方案

- Jekyll + Liquid：页面生成、文章与组件复用
- 原生 CSS：玻璃拟态、响应式布局、主题与过渡动画
- 原生 JavaScript + Canvas 2D：星空、星云、流星、视差和鼠标尾迹
- GitHub Pages：`main` 分支自动构建与发布
- 无大型前端框架或动画依赖，移动端和低性能设备会自动降级

## 页面与组件

首页依次展开为抵达、主故事、文章星座、分类轨道、记忆胶片、创作者、当前信号、本地留言和终章九幕场景。文章页包含电影头图、阅读进度、桌面/移动目录、字号与收藏工具、正文、上一篇/下一篇和相关文章。

可复用页面组件位于 `_includes/`，主要布局位于 `_layouts/`：

```text
_data/site_ui.yml          网站文字、主题、分类、相册、音乐和动画参数
_includes/shell/           持久导航、搜索、音乐、光箱、设置和转场外壳
_includes/home/            首页九幕场景
_includes/post/            文章头图、目录、阅读工具、关联文章
_layouts/default.html      全站外壳
_layouts/post.html         文章详情布局
_posts/                    所有博客文章
assets/css/style.css       全站设计变量与基础排版
assets/css/cinematic/      场景、组件、内页、动效和响应式样式
assets/js/core/            生命周期、路由、性能策略和应用入口
assets/js/effects/         Canvas 星空、鼠标、共享元素转场
assets/js/components/      搜索、音乐、主题、光箱与文章阅读器
assets/js/pages/           各页面独立交互
assets/images/             角色图、文章图和相册图片
search.json                构建时生成的文章搜索索引
```

## 本地安装与启动

先安装 Ruby 3.x 和 Bundler，然后在项目目录运行：

```powershell
bundle install
bundle exec jekyll serve --livereload
```

浏览器打开 `http://127.0.0.1:4000`。

生产构建：

```powershell
bundle exec jekyll build
```

构建结果位于 `_site/`。

## 部署

提交并推送到 GitHub 的 `main` 分支后，GitHub Pages 会自动构建：

```powershell
git add .
git commit -m "update blog"
git push origin main
```

站点地址：<https://xiayuwu.github.io>

## 修改内容

### 新增或修改文章

文章位于 `_posts/`。新文件命名为 `YYYY-MM-DD-slug.md`，示例：

```yaml
---
layout: post
title: "文章标题"
description: "用于首页、归档和搜索结果的摘要"
date: 2026-07-11 20:00:00 +0800
categories: ["随笔"]
image: "/assets/images/your-cover.jpg"
---

正文支持 Markdown 和 HTML。
```

旧 WordPress 文章的 `permalink` 不要删除，否则原链接会失效。没有正文的“回忆录”等页面会保留，并显示温和的待补充状态。

### 修改站点文字、相册或音乐

编辑 `_data/site_ui.yml`：

- `site`：站名、签名、建站日期与状态
- `hero`：首屏标题、简介和角色图
- `categories`：分类宇宙
- `gallery`：相册图片
- `music`：歌曲、作者、音频和封面

音乐默认关闭，只会在访客主动点击后加载和播放。

### 修改主题色

统一数据记录在 `_data/site_ui.yml` 的 `theme`。实际页面 CSS 变量位于 `assets/css/style.css` 顶部的 `:root` 与 `:root[data-theme="light"]`。

### 修改动画强度

星星、流星和尾迹参数位于 `_data/site_ui.yml` 的 `motion`；详细性能分级位于 `assets/js/core/performance.js`，Canvas 参数位于 `assets/js/effects/starfield.js`。建议保持移动端粒子数低于桌面端，不要取消 `prefers-reduced-motion` 和省流量降级。

### 替换角色图片

1. 将图片放入 `assets/images/custom/`。
2. 修改 `_data/site_ui.yml` 中的 `hero.character_image`。
3. 建议使用 WebP、AVIF 或经过压缩的 PNG/JPG，并保留清晰主体与足够暗部留白。

## 数据与隐私

- 首页文章数、累计字符数、运行天数和最近更新时间均由真实内容计算。
- 留言功能不会伪装成在线评论：内容仅保存在当前浏览器的 `localStorage` 中，不会上传到服务器。
- 搜索索引由 Jekyll 在构建时根据现有文章生成。

## 备份与回滚

重要改版前会创建 `backup/` 开头的 Git 分支。需要回滚时，可从对应分支恢复或重新部署。当前沉浸式改版前的备份为：

```text
backup/before-cinematic-rebuild
```

## WordPress 迁移

`scripts/migrate-wordpress.ps1` 可读取公开 WordPress REST API，将已发布文章保存到 `_posts/`，并把文章图片下载到 `assets/images/imported/`。
