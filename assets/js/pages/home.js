import { LocalLibrary } from "../components/local-library.js";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const splitTitle = (element) => {
  if (!element || element.dataset.splitReady) return;
  element.dataset.splitReady = "true";
  [...element.querySelectorAll("[data-title-line]")].forEach((line) => {
    const text = line.textContent;
    line.setAttribute("aria-label", text);
    line.replaceChildren(...[...text].map((character, index) => {
      const span = document.createElement("span");
      span.textContent = character;
      span.style.setProperty("--char-index", String(index));
      span.setAttribute("aria-hidden", "true");
      return span;
    }));
  });
};

export const mountHome = (root, scope, services) => {
  const { profile } = services;
  splitTitle(root.querySelector("[data-hero-title]"));
  window.dispatchEvent(new CustomEvent("cinematic:scene", { detail: { tone: .18, density: 1 } }));

  const scenes = [...root.querySelectorAll("[data-scene]")];
  const sceneIndicator = root.querySelector("[data-scene-indicator]");
  if (scenes.length && "IntersectionObserver" in window) {
    const sceneObserver = new IntersectionObserver((entries) => {
      const active = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!active) return;
      const tone = Number(active.target.dataset.sceneTone || .5);
      const density = Number(active.target.dataset.sceneDensity || .75);
      window.dispatchEvent(new CustomEvent("cinematic:scene", { detail: { tone, density, id: active.target.id } }));
      if (sceneIndicator) {
        sceneIndicator.querySelector("b").textContent = String(scenes.indexOf(active.target) + 1).padStart(2, "0");
        sceneIndicator.querySelector("span").textContent = active.target.dataset.sceneLabel || "SCENE";
      }
    }, { rootMargin: "-22% 0px -46%", threshold: [0, .18, .42] });
    scope.observe(sceneObserver, scenes);
  }

  const revealItems = [...root.querySelectorAll("[data-reveal]")];
  if (!profile.allows("scrollAnimation") || !("IntersectionObserver" in window)) revealItems.forEach((item) => item.classList.add("is-revealed"));
  else {
    const revealObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-revealed");
      revealObserver.unobserve(entry.target);
    }), { rootMargin: "0px 0px -9%", threshold: .08 });
    scope.observe(revealObserver, revealItems);
  }

  const constellation = root.querySelector("[data-constellation-map]");
  if (constellation && "IntersectionObserver" in window) {
    const mapObserver = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      constellation.classList.add("is-drawn");
      mapObserver.disconnect();
    }, { threshold: .25 });
    scope.observe(mapObserver, constellation);
  }

  if (profile.allows("parallax") && profile.finePointer.matches) {
    const hero = root.querySelector("[data-cinematic-hero]");
    const parallaxLayers = [...hero?.querySelectorAll("[data-parallax-depth]") || []];
    let frame = 0;
    scope.listen(hero, "pointermove", (event) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - .5;
        const y = (event.clientY - rect.top) / rect.height - .5;
        parallaxLayers.forEach((layer) => {
          const depth = Number(layer.dataset.parallaxDepth || 1);
          layer.style.setProperty("--px", `${x * depth * 16}px`);
          layer.style.setProperty("--py", `${y * depth * 12}px`);
        });
        frame = 0;
      });
    }, { passive: true });
    scope.listen(hero, "pointerleave", () => parallaxLayers.forEach((layer) => {
      layer.style.setProperty("--px", "0px");
      layer.style.setProperty("--py", "0px");
    }));
    scope.add(() => cancelAnimationFrame(frame));
  }

  if (profile.allows("tilt") && profile.finePointer.matches) {
    root.querySelectorAll("[data-tilt]").forEach((card) => {
      scope.listen(card, "pointermove", (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        card.style.setProperty("--tilt-x", `${(50 - y * 100) * .025}deg`);
        card.style.setProperty("--tilt-y", `${(x * 100 - 50) * .025}deg`);
        card.style.setProperty("--light-x", `${x * 100}%`);
        card.style.setProperty("--light-y", `${y * 100}%`);
      }, { passive: true });
      scope.listen(card, "pointerleave", () => {
        card.style.setProperty("--tilt-x", "0deg");
        card.style.setProperty("--tilt-y", "0deg");
      });
    });
  }

  if (profile.finePointer.matches && profile.allows("parallax")) {
    root.querySelectorAll("[data-magnetic]").forEach((button) => {
      scope.listen(button, "pointermove", (event) => {
        const rect = button.getBoundingClientRect();
        const x = clamp((event.clientX - rect.left - rect.width / 2) * .12, -10, 10);
        const y = clamp((event.clientY - rect.top - rect.height / 2) * .12, -10, 10);
        button.style.setProperty("--magnet-x", `${x}px`);
        button.style.setProperty("--magnet-y", `${y}px`);
      });
      scope.listen(button, "pointerleave", () => {
        button.style.setProperty("--magnet-x", "0px");
        button.style.setProperty("--magnet-y", "0px");
      });
    });
  }

  const film = root.querySelector("[data-film-track]");
  if (film) {
    let drag = null;
    scope.listen(film, "pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      drag = { x: event.clientX, scroll: film.scrollLeft };
      film.setPointerCapture?.(event.pointerId);
      film.classList.add("is-dragging");
    });
    scope.listen(film, "pointermove", (event) => {
      if (!drag) return;
      film.scrollLeft = drag.scroll - (event.clientX - drag.x) * 1.15;
    }, { passive: true });
    const endDrag = () => { drag = null; film.classList.remove("is-dragging"); };
    scope.listen(film, "pointerup", endDrag);
    scope.listen(film, "pointercancel", endDrag);
    root.querySelector("[data-film-previous]") && scope.listen(root.querySelector("[data-film-previous]"), "click", () => film.scrollBy({ left: -innerWidth * .62, behavior: "smooth" }));
    root.querySelector("[data-film-next]") && scope.listen(root.querySelector("[data-film-next]"), "click", () => film.scrollBy({ left: innerWidth * .62, behavior: "smooth" }));
  }

  const randomData = root.querySelector("[data-random-posts]");
  let randomPosts = [];
  try { randomPosts = JSON.parse(randomData?.textContent || "[]"); } catch (_) {}
  root.querySelectorAll("[data-random-post]").forEach((button) => scope.listen(button, "click", () => {
    if (!randomPosts.length) return;
    const target = randomPosts[Math.floor(Math.random() * randomPosts.length)];
    window.dispatchEvent(new CustomEvent("cinematic:navigate", { detail: { url: target.url, trigger: button } }));
  }));

  const recentList = root.querySelector("[data-recent-reading]");
  if (recentList) {
    recentList.replaceChildren();
    const recent = LocalLibrary.recent().slice(0, 3);
    if (!recent.length) {
      const empty = document.createElement("p");
      empty.textContent = "最近阅读会在这里留下轨迹。";
      recentList.appendChild(empty);
    } else recent.forEach((item) => {
      const link = document.createElement("a");
      link.href = item.url;
      link.dataset.articleLink = "";
      const time = document.createElement("small");
      time.textContent = new Date(item.visitedAt).toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" });
      const title = document.createElement("strong");
      title.textContent = item.title;
      link.append(time, title);
      recentList.appendChild(link);
    });
  }

  root.querySelectorAll("[data-count-to]").forEach((element) => {
    const target = Number(element.dataset.countTo || 0);
    if (!profile.allows("scrollAnimation")) { element.textContent = target.toLocaleString("zh-CN"); return; }
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      const start = performance.now();
      const tick = (now) => {
        const progress = clamp((now - start) / 1000, 0, 1);
        element.textContent = Math.floor(target * (1 - Math.pow(1 - progress, 3))).toLocaleString("zh-CN");
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      observer.disconnect();
    }, { threshold: .5 });
    scope.observe(observer, [element]);
  });

  if (window.gsap && window.ScrollTrigger && profile.allows("scrollAnimation")) {
    window.gsap.registerPlugin(window.ScrollTrigger);
    const context = window.gsap.context(() => {
      window.gsap.fromTo("[data-hero-orbit]", { rotate: -12, scale: .88, opacity: 0 }, { rotate: 0, scale: 1, opacity: 1, duration: 1.3, ease: "power3.out" });
      window.gsap.to("[data-hero-visual]", { yPercent: 8, scale: .94, ease: "none", scrollTrigger: { trigger: "[data-cinematic-hero]", start: "top top", end: "bottom top", scrub: .7 } });
      window.gsap.to("[data-hero-back-title]", { xPercent: -8, opacity: .22, ease: "none", scrollTrigger: { trigger: "[data-cinematic-hero]", start: "top top", end: "bottom top", scrub: .7 } });
      window.gsap.fromTo("[data-featured-image]", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", ease: "power2.out", scrollTrigger: { trigger: "[data-featured-image]", start: "top 82%", end: "top 42%", scrub: .45 } });
    }, root);
    scope.add(() => context.revert());
  }
};
