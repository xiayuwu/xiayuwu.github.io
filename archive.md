---
layout: default
title: 文章归档
permalink: /archive/
page_kind: archive
---
<main class="inner-page archive-world shell">
  <header class="page-hero reveal-cluster">
    <p class="section-kicker"><i></i>ARCHIVE OF STARLIGHT</p>
    <h1>所有文章</h1>
    <p>共 {{ site.posts.size }} 篇文字，没有一篇被落下。可以按年份或内容方向慢慢寻找。</p>
  </header>

  <div class="archive-tools" data-archive-filter>
    <button class="is-active" type="button" data-filter="all">全部</button>
    <button id="notes" type="button" data-filter="notes">随笔日常</button>
    <button id="memoir" type="button" data-filter="memoir">回忆录</button>
    <button id="anime" type="button" data-filter="anime">二次元</button>
    <button id="gallery" type="button" data-filter="gallery">图像记忆</button>
  </div>

  {% assign posts_by_year = site.posts | group_by_exp: "post", "post.date | date: '%Y'" %}
  <div class="archive-years">
    {% for year in posts_by_year %}
      <section class="archive-year reveal" data-reveal>
        <h2>{{ year.name }}</h2>
        <ol>
          {% for post in year.items %}
            {% assign type = 'notes' %}
            {% if post.title contains '回忆录' %}{% assign type = 'memoir' %}
            {% elsif post.title contains 'eva' or post.title contains 'vrc' or post.title contains 'doro' or post.title contains '好感度' %}{% assign type = 'anime' %}
            {% elsif post.image %}{% assign type = 'gallery' %}{% endif %}
            <li data-archive-item data-category="{{ type }}">
              <time datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: '%m.%d' }}</time>
              <a href="{{ post.url | relative_url }}"><strong>{{ post.title }}</strong><span>{{ post.description | default: post.excerpt | strip_html | strip_newlines | default: '一则尚未展开的星海短笺。' | truncate: 72 }}</span></a>
              <b>↗</b>
            </li>
          {% endfor %}
        </ol>
      </section>
    {% endfor %}
  </div>
</main>
