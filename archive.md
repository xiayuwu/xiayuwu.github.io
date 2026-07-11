---
layout: default
title: 文章归档
description: 夏鱼屋的完整文章归档，沿着年份与主题寻找散落在星海里的文字。
permalink: /archive/
page_kind: archive
---
<div class="inner-cinematic-page archive-page" aria-labelledby="archive-title">
  <header class="page-intro">
    <span class="page-intro-index" aria-hidden="true">01 / ARCHIVE</span>
    <div>
      <p class="section-kicker">ALL STELLAR LOGS</p>
      <h1 id="archive-title">文章归档</h1>
    </div>
    <p class="page-intro-copy">这里收录夏鱼屋的全部 {{ site.posts.size }} 篇文字。沿着时间坐标寻找，不让任何一段真实的生活被落下。</p>
  </header>

  <section class="archive-console" aria-label="归档筛选工具">
    <label class="archive-search">
      <span aria-hidden="true">⌕</span>
      <span class="sr-only">在归档中搜索</span>
      <input type="search" inputmode="search" autocomplete="off" placeholder="搜索标题、摘要或日期…" data-archive-search>
    </label>

    <div class="archive-filters" role="group" aria-label="按内容方向筛选">
      <button class="is-active" type="button" data-archive-filter="all" aria-pressed="true">全部</button>
      <button id="notes" type="button" data-archive-filter="notes" aria-pressed="false">随笔</button>
      <button id="memoir" type="button" data-archive-filter="memoir" aria-pressed="false">回忆录</button>
      <button id="anime" type="button" data-archive-filter="anime" aria-pressed="false">二次元</button>
      <button id="gallery" type="button" data-archive-filter="gallery" aria-pressed="false">图像</button>
    </div>

    <div class="archive-views" role="group" aria-label="切换归档布局">
      <button type="button" data-archive-view="list" aria-pressed="true" aria-label="列表布局">☷</button>
      <button type="button" data-archive-view="grid" aria-pressed="false" aria-label="网格布局">⊞</button>
    </div>
  </section>

  {% assign posts_by_year = site.posts | group_by_exp: "post", "post.date | date: '%Y'" %}
  <div class="archive-stream" data-archive-stream data-view="list">
    {% for year in posts_by_year %}
      <section class="archive-year" data-archive-year aria-labelledby="archive-year-{{ year.name }}">
        <header>
          <h2 id="archive-year-{{ year.name }}">{{ year.name }}</h2>
          <span>{{ year.items.size }} SIGNALS</span>
        </header>
        <ol>
          {% for post in year.items %}
            {% assign archive_type = 'notes' %}
            {% assign archive_label = '随笔日常' %}
            {% assign title_downcase = post.title | downcase %}
            {% if post.title contains '回忆录' %}
              {% assign archive_type = 'memoir' %}
              {% assign archive_label = '回忆录' %}
            {% elsif title_downcase contains 'eva' or title_downcase contains 'vrc' or title_downcase contains 'doro' or post.title contains '好感度' %}
              {% assign archive_type = 'anime' %}
              {% assign archive_label = '二次元' %}
            {% elsif post.image %}
              {% assign archive_type = 'gallery' %}
              {% assign archive_label = '图像记忆' %}
            {% endif %}
            {% assign archive_summary = post.description | default: post.excerpt | strip_html | strip_newlines | default: '一则尚未展开的星海短笺。' %}
            {% capture archive_search_text %}{{ post.title }} {{ archive_summary }} {{ archive_label }} {{ post.date | date: '%Y.%m.%d' }} {{ post.tags | join: ' ' }}{% endcapture %}
            <li>
              <a class="archive-entry"
                 href="{{ post.url | relative_url }}"
                 data-archive-item
                 data-article-link
                 data-category="{{ archive_type }}"
                 data-search-text="{{ archive_search_text | strip_newlines | escape }}">
                <time datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: '%m.%d' }}</time>
                <span class="archive-entry-copy">
                  <strong>{{ post.title }}</strong>
                  <small>{{ archive_label }} · {{ post.date | date: '%Y' }}</small>
                </span>
                <p>{{ archive_summary | truncate: 86 }}</p>
                <b aria-hidden="true">↗</b>
              </a>
            </li>
          {% endfor %}
        </ol>
      </section>
    {% endfor %}
  </div>

  <p class="archive-count" data-archive-count aria-live="polite">当前显示 {{ site.posts.size }} 篇</p>
</div>
