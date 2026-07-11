---
layout: default
title: 关于夏鱼
description: 认识夏鱼与夏鱼屋——一间收藏文字、图像、二次元幻想与私人回忆的数字小屋。
permalink: /about/
page_kind: about
---
<div class="inner-cinematic-page about-page" aria-labelledby="about-title">
  <section class="about-opening">
    <div class="about-opening-copy">
      <small>{{ site.data.site_ui.about.eyebrow }}</small>
      <h1 id="about-title">你好，<span>我是夏鱼。</span></h1>
      {% for paragraph in site.data.site_ui.about.paragraphs %}
        <p>{{ paragraph }}</p>
      {% endfor %}
      <div class="about-tags" aria-label="夏鱼的兴趣与技能">
        {% for skill in site.data.site_ui.about.skills %}<span>{{ skill }}</span>{% endfor %}
      </div>
    </div>

    <figure class="about-opening-visual" aria-label="夏鱼的虚拟形象">
      {% include shared/responsive-image.html src=site.data.site_ui.hero.character_image alt=site.data.site_ui.hero.character_alt width='830' height='467' loading='eager' fetchpriority='high' sizes='(max-width: 760px) 92vw, 50vw' %}
    </figure>
  </section>

  <section class="about-essay" aria-label="关于这间小屋">
    <article class="memory-fragment" data-memory-fragment>
      <small>01 / NAME</small>
      <div>
        <h2>为什么叫“夏鱼屋”？</h2>
        <p>“屋”代表一处属于自己的小空间。夏鱼屋不是急着追赶热点的信息站，而是一间可以慢慢添置内容的数字小屋：推开门，有文章、照片、夜色，也有仍在生长的生活。</p>
        <blockquote>一处属于夏鱼的小屋，也欢迎偶然经过星海的你停留片刻。</blockquote>
      </div>
    </article>

    <article class="memory-fragment" data-memory-fragment>
      <small>02 / MEMORY</small>
      <div>
        <h2>给回忆留一扇安静的门。</h2>
        <p>“回忆录”会一直保留。它不是为了填满导航而存在的栏目，而是给更重要、也更私密的片段预留的位置。现在保持克制，等合适的时候，再由夏鱼亲自把内容放进去。</p>
      </div>
    </article>

    <article class="memory-fragment" data-memory-fragment>
      <small>03 / SIGNAL</small>
      <div>
        <h2>{{ site.data.site_ui.status.mood }}</h2>
        <p>{{ site.data.site_ui.status.activity }}</p>
        <p>{{ site.data.site_ui.status.location }} · {{ site.data.site_ui.site.status }}</p>
      </div>
    </article>

    <article class="memory-fragment" data-memory-fragment>
      <small>04 / CREATE</small>
      <div>
        <h2>这片星海如何诞生？</h2>
        <p>{{ site.data.site_ui.site.built_with }}。文章与记忆属于夏鱼，Codex 参与前端结构、视觉语言与交互体验的实现；它会随着新的故事继续改变，而不是停在某一次“完成”。</p>
        <div class="about-tags" aria-label="站外入口">
          {% for item in site.data.site_ui.social %}
            <span><a href="{{ item.url }}"{% if item.url contains '://' %} target="_blank" rel="noopener noreferrer"{% endif %}>{{ item.mark }} / {{ item.name }}</a></span>
          {% endfor %}
        </div>
      </div>
    </article>
  </section>

  <aside class="about-private-note" data-memory-fragment>
    <h2>愿每一次回望，都能看见当时认真生活过的光。</h2>
    <p>{{ site.data.site_ui.site.signature }}。这里不需要把一切都说完，只需要让值得留下的东西拥有位置。</p>
  </aside>
</div>
