---
layout: default
title: 关于夏鱼
permalink: /about/
page_kind: about
---
<main class="inner-page about-page-world">
  <section class="about-page-hero shell">
    <div class="about-page-portrait reveal-cluster">
      <div class="portrait-moon"></div>
      <img src="{{ site.data.site_ui.hero.character_image | relative_url }}" alt="夏鱼的虚拟形象">
    </div>
    <div class="about-page-copy reveal-cluster">
      <p class="section-kicker"><i></i>ABOUT THIS UNIVERSE</p>
      <h1>你好，<br>我是夏鱼。</h1>
      <p>夏鱼屋是一处温柔、安静、带着深空感的个人数字空间。它不急着解释一切，只负责把值得留下的情绪、照片、文章和记忆安放好。</p>
      <p>这里的视觉、结构与交互由夏鱼和 Codex 一起搭建。它不只是一页博客，更像一间会随着时间慢慢改变陈设的小屋。</p>
      <p>“回忆录”会长期保留。它不是装饰性的栏目，而是为那些更私密、更重要的内容留出的位置。</p>
      <div class="skill-cloud">{% for skill in site.data.site_ui.skills %}<span>{{ skill }}</span>{% endfor %}</div>
      <div class="hero-actions"><a class="glass-button primary" href="{{ '/' | relative_url }}"><span>回到首页</span><b>←</b></a><a class="glass-button" href="https://github.com/{{ site.author.github }}"><span>GitHub</span><b>↗</b></a></div>
    </div>
  </section>
</main>
