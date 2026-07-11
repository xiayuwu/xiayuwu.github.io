import { LocalLibrary } from "./local-library.js";
import { showToast } from "../core/toast.js";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const slugify = (text, index) => {
  const slug = String(text || "")
    .trim()
    .toLocaleLowerCase("zh-CN")
    .replace(/[\s]+/g, "-")
    .replace(/[^\p{Letter}\p{Number}\-_]/gu, "")
    .slice(0, 60);
  return slug || `section-${index + 1}`;
};

export const mountArticleReader = (root, scope, profile) => {
  const reader = root.querySelector("[data-post-reader]");
  const content = root.querySelector("[data-post-content]");
  if (!reader || !content) return;
  const progressLine = document.querySelector("[data-reading-progress]");
  const tocAside = root.querySelector("[data-article-toc]");
  const tocNav = tocAside?.querySelector("[data-toc-nav]");
  const tocDrawer = root.querySelector("[data-toc-drawer]");
  const tocDrawerNav = tocDrawer?.querySelector("[data-toc-drawer-nav]");
  const tocOpen = root.querySelector("[data-toc-open]");
  const tocClose = root.querySelector("[data-toc-close]");
  const currentHeading = root.querySelector("[data-current-heading]");
  const meta = root.querySelector("[data-post-meta]");
  const post = {
    url: meta?.dataset.url || location.pathname,
    title: meta?.dataset.title || document.title,
    date: meta?.dataset.date || ""
  };
  window.dispatchEvent(new CustomEvent("cinematic:scene", { detail: { tone: .14, density: .42 } }));
  LocalLibrary.addRecent(post);

  const headings = [...content.querySelectorAll("h2, h3")];
  const usedIds = new Set();
  const makeUniqueId = (heading, index) => {
    const base = heading.id || slugify(heading.textContent, index);
    let id = base;
    let counter = 2;
    while (usedIds.has(id)) id = `${base}-${counter++}`;
    usedIds.add(id);
    heading.id = id;
    return id;
  };

  const createTocLink = (heading, index) => {
    const link = document.createElement("a");
    link.href = `#${makeUniqueId(heading, index)}`;
    link.textContent = heading.textContent;
    link.dataset.headingId = heading.id;
    if (heading.tagName === "H3") link.dataset.level = "3";
    return link;
  };

  if (!headings.length) {
    reader.classList.add("has-no-toc");
    tocAside?.setAttribute("hidden", "");
    tocOpen?.setAttribute("hidden", "");
  } else {
    headings.forEach((heading, index) => {
      const link = createTocLink(heading, index);
      tocNav?.appendChild(link);
      tocDrawerNav?.appendChild(link.cloneNode(true));
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "heading-anchor";
      copy.setAttribute("aria-label", `复制“${heading.textContent}”章节链接`);
      copy.textContent = "#";
      copy.dataset.headingCopy = heading.id;
      heading.appendChild(copy);
    });
  }

  const setToc = (open) => {
    if (!tocDrawer) return;
    tocDrawer.classList.toggle("is-open", open);
    tocDrawer.setAttribute("aria-hidden", String(!open));
    document.documentElement.classList.toggle("toc-open", open);
    tocOpen?.setAttribute("aria-expanded", String(open));
    if (open) tocClose?.focus();
    else if (tocDrawer.contains(document.activeElement)) tocOpen?.focus({ preventScroll: true });
  };
  scope.listen(tocOpen, "click", () => setToc(true));
  scope.listen(tocClose, "click", () => setToc(false));
  scope.listen(tocDrawer, "click", (event) => { if (event.target === tocDrawer || event.target.closest("a")) setToc(false); });
  scope.listen(document, "keydown", (event) => {
    if (!tocDrawer?.classList.contains("is-open")) return;
    if (event.key === "Escape") { setToc(false); return; }
    if (event.key !== "Tab") return;
    const focusable = [...tocDrawer.querySelectorAll("a[href], button:not([disabled]), [tabindex]:not([tabindex='-1'])")];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  if (headings.length && "IntersectionObserver" in window) {
    const headingObserver = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!visible) return;
      const id = visible.target.id;
      root.querySelectorAll("[data-heading-id]").forEach((link) => {
        const active = link.dataset.headingId === id;
        link.classList.toggle("is-active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      if (currentHeading) currentHeading.textContent = visible.target.childNodes[0]?.textContent?.trim() || visible.target.textContent;
    }, { rootMargin: "-18% 0px -68%", threshold: [0, .15] });
    scope.observe(headingObserver, headings);
  }

  const images = [...content.querySelectorAll("img")];
  images.forEach((image, index) => {
    if (!image.getAttribute("src") && image.dataset.src) image.src = image.dataset.src;
    if (!image.getAttribute("srcset") && image.dataset.srcset) image.srcset = image.dataset.srcset;
    if (index > 0) image.loading = "lazy";
    image.decoding = "async";
    if (!image.alt) image.alt = `${post.title}中的图片`;
    image.classList.add("reader-image");
    image.addEventListener("load", () => image.classList.add("is-loaded"), { once: true });
    if (image.complete) image.classList.add("is-loaded");
  });
  if (images.length && "IntersectionObserver" in window && profile.allows("scrollAnimation")) {
    const imageObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-revealed");
      imageObserver.unobserve(entry.target);
    }), { rootMargin: "120px 0px", threshold: .08 });
    scope.observe(imageObserver, images);
  } else images.forEach((image) => image.classList.add("is-revealed"));

  content.querySelectorAll("pre").forEach((pre) => {
    if (pre.querySelector(".code-copy")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy";
    button.textContent = "复制代码";
    button.setAttribute("aria-label", "复制代码块内容");
    pre.appendChild(button);
    scope.listen(button, "click", async () => {
      try {
        await navigator.clipboard.writeText(pre.querySelector("code")?.innerText || pre.innerText.replace("复制代码", ""));
        button.textContent = "已复制 ✦";
        showToast("代码已复制到剪贴板", { tone: "success" });
        scope.timeout(() => { button.textContent = "复制代码"; }, 1500);
      } catch (_) { showToast("复制失败，请手动选择代码", { tone: "error" }); }
    });
  });

  root.querySelectorAll("[data-heading-copy]").forEach((button) => scope.listen(button, "click", async () => {
    const url = new URL(location.href);
    url.hash = button.dataset.headingCopy;
    try {
      await navigator.clipboard.writeText(url.href);
      history.replaceState(history.state, "", url.href);
      showToast("章节链接已复制", { tone: "success" });
    } catch (_) { showToast("无法复制章节链接", { tone: "error" }); }
  }));

  const favoriteButtons = [...root.querySelectorAll("[data-favorite-post]")];
  const syncFavorite = () => {
    const favorite = LocalLibrary.isFavorite(post.url);
    favoriteButtons.forEach((button) => {
      button.classList.toggle("is-active", favorite);
      button.setAttribute("aria-pressed", String(favorite));
      button.setAttribute("aria-label", favorite ? "取消收藏这篇文章" : "收藏这篇文章");
      const label = button.querySelector("span");
      if (label) label.textContent = favorite ? "已收藏" : "收藏";
    });
  };
  favoriteButtons.forEach((button) => scope.listen(button, "click", () => {
    const favorite = LocalLibrary.toggleFavorite(post);
    syncFavorite();
    showToast(favorite ? "文章已收入你的本地星图" : "已从本地收藏中移除", { tone: "success" });
  }));
  syncFavorite();

  root.querySelectorAll("[data-share-post]").forEach((button) => scope.listen(button, "click", async () => {
    const share = { title: post.title, text: `来自夏鱼屋的文章：${post.title}`, url: location.href };
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share(share);
      else {
        await navigator.clipboard.writeText(location.href);
        showToast("文章链接已复制", { tone: "success" });
      }
    } catch (error) {
      if (error.name !== "AbortError") showToast("分享没有完成", { tone: "error" });
    }
  }));

  const fontButtons = [...root.querySelectorAll("[data-font-scale]")];
  let fontScale = 1;
  try { fontScale = clamp(Number(localStorage.getItem("xiayu-reader-scale") || 1), .9, 1.2); } catch (_) {}
  const applyFontScale = () => {
    reader.style.setProperty("--reader-scale", String(fontScale));
    fontButtons.forEach((button) => button.setAttribute("aria-pressed", String(Number(button.dataset.fontScale) === fontScale)));
  };
  fontButtons.forEach((button) => scope.listen(button, "click", () => {
    fontScale = clamp(Number(button.dataset.fontScale), .9, 1.2);
    try { localStorage.setItem("xiayu-reader-scale", String(fontScale)); } catch (_) {}
    applyFontScale();
  }));
  applyFontScale();

  const backTop = root.querySelector("[data-reader-top]");
  scope.listen(backTop, "click", () => window.scrollTo({ top: 0, behavior: profile.reducedQuery.matches ? "auto" : "smooth" }));

  let scrollFrame = 0;
  let lastSaved = 0;
  const updateProgress = () => {
    const rect = content.getBoundingClientRect();
    const total = Math.max(content.offsetHeight - innerHeight * .45, 1);
    const travelled = clamp(-rect.top + innerHeight * .28, 0, total);
    const ratio = clamp(travelled / total, 0, 1);
    progressLine?.style.setProperty("--reading-progress", String(ratio));
    root.style.setProperty("--reading-progress", String(ratio));
    backTop?.classList.toggle("is-visible", window.scrollY > 700);
    if (Date.now() - lastSaved > 1200 && ratio > .01) {
      LocalLibrary.saveProgress(post.url, { ratio, scrollY: window.scrollY, title: post.title });
      lastSaved = Date.now();
    }
    scrollFrame = 0;
  };
  scope.listen(window, "scroll", () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateProgress); }, { passive: true });
  scope.add(() => cancelAnimationFrame(scrollFrame));
  scope.add(() => {
    const rect = content.getBoundingClientRect();
    const total = Math.max(content.offsetHeight - innerHeight * .45, 1);
    const ratio = clamp((-rect.top + innerHeight * .28) / total, 0, 1);
    if (ratio > .01) LocalLibrary.saveProgress(post.url, { ratio, scrollY: window.scrollY, title: post.title });
    progressLine?.style.removeProperty("--reading-progress");
    document.documentElement.classList.remove("toc-open");
  });
  updateProgress();

  const saved = LocalLibrary.progress(post.url);
  const resume = root.querySelector("[data-reading-resume]");
  if (resume && saved?.ratio > .08 && saved.ratio < .92 && Date.now() - saved.updatedAt < 1000 * 60 * 60 * 24 * 30) {
    resume.hidden = false;
    resume.querySelector("[data-resume-percent]").textContent = `${Math.round(saved.ratio * 100)}%`;
    scope.listen(resume.querySelector("[data-resume-yes]"), "click", () => {
      const target = content.getBoundingClientRect().top + window.scrollY + saved.ratio * Math.max(content.offsetHeight - innerHeight * .45, 1) - innerHeight * .28;
      window.scrollTo({ top: target, behavior: profile.reducedQuery.matches ? "auto" : "smooth" });
      resume.hidden = true;
    });
    scope.listen(resume.querySelector("[data-resume-no]"), "click", () => { resume.hidden = true; });
  }
};
