(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const coarsePointer = window.matchMedia("(pointer: coarse)");
  const saveData = Boolean(navigator.connection?.saveData);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const padTime = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

  const loader = document.querySelector("[data-loader]");
  const hideLoader = () => {
    loader?.classList.add("is-done");
    try { sessionStorage.setItem("xiayu-loaded", "1"); } catch (_) {}
  };
  try {
    if (sessionStorage.getItem("xiayu-loaded")) requestAnimationFrame(hideLoader);
    else {
      window.addEventListener("load", hideLoader, { once: true });
      window.setTimeout(hideLoader, 1800);
    }
  } catch (_) { hideLoader(); }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const applyTheme = (theme, remember = false) => {
    root.dataset.theme = theme;
    themeMeta?.setAttribute("content", theme === "light" ? "#eaf5ff" : "#050816");
    if (remember) {
      try { localStorage.setItem("xiayu-theme", theme); } catch (_) {}
    }
    window.dispatchEvent(new CustomEvent("xiayu:theme", { detail: theme }));
  };
  document.querySelector("[data-theme-toggle]")?.addEventListener("click", () => {
    applyTheme(root.dataset.theme === "light" ? "dark" : "light", true);
  });

  class Universe {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: true });
      this.home = body.classList.contains("page-home");
      this.reduced = reducedQuery.matches;
      this.userPaused = false;
      this.running = false;
      this.raf = 0;
      this.last = 0;
      this.frameSamples = [];
      this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      this.meteors = [];
      this.nextMeteor = performance.now() + 9000 + Math.random() * 9000;
      this.tier = this.chooseTier();
      this.sprites = [];
      this.stars = [];
      this.nebula = document.createElement("canvas");
      this.resizeTimer = 0;
      this.buildSprites();
      this.resize();
      this.bind();
      this.start();
    }

    chooseTier() {
      if (this.reduced || saveData) return "static";
      if (!this.home) return "low";
      const memory = navigator.deviceMemory;
      const cores = navigator.hardwareConcurrency || 4;
      if (coarsePointer.matches || (memory && memory <= 4) || cores <= 4) return "low";
      if (memory && memory >= 8 && cores >= 8 && finePointer.matches) return "high";
      return "medium";
    }

    config() {
      const data = this.canvas.dataset;
      const map = {
        high: { count: Number(data.starsDesktop || 100), fps: 60, dpr: 1.5, nebula: true, meteors: true },
        medium: { count: Number(data.starsMedium || 64), fps: 45, dpr: 1.25, nebula: true, meteors: true },
        low: { count: this.home ? Number(data.starsMobile || 34) : 24, fps: 24, dpr: 1, nebula: this.home, meteors: this.home },
        static: { count: 24, fps: 1, dpr: 1, nebula: true, meteors: false }
      };
      return map[this.tier];
    }

    buildSprites() {
      const colors = [[185,226,255], [255,214,241], [142,174,255], [255,255,255]];
      this.sprites = colors.map((color, index) => {
        const sprite = document.createElement("canvas");
        sprite.width = sprite.height = 20;
        const ctx = sprite.getContext("2d");
        const gradient = ctx.createRadialGradient(10,10,0,10,10,9);
        gradient.addColorStop(0, `rgba(${color.join(",")},1)`);
        gradient.addColorStop(.18, `rgba(${color.join(",")},.85)`);
        gradient.addColorStop(1, `rgba(${color.join(",")},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0,0,20,20);
        return { sprite, index };
      });
    }

    buildNebula() {
      const width = 480;
      const height = 270;
      this.nebula.width = width;
      this.nebula.height = height;
      const ctx = this.nebula.getContext("2d");
      ctx.clearRect(0,0,width,height);
      const light = root.dataset.theme === "light";
      const clouds = light
        ? [[95,180,255,.22],[255,143,211,.18],[148,112,255,.12]]
        : [[59,120,255,.26],[255,83,194,.18],[134,83,255,.2]];
      for (let i = 0; i < 26; i += 1) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        const radius = 45 + Math.random() * 120;
        const color = clouds[i % clouds.length];
        const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
        gradient.addColorStop(0, `rgba(${color.join(",")})`);
        gradient.addColorStop(.45, `rgba(${color[0]},${color[1]},${color[2]},${color[3] * .38})`);
        gradient.addColorStop(1, "transparent");
        ctx.fillStyle = gradient;
        ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
      }
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 550; i += 1) {
        ctx.globalAlpha = Math.random() * .08;
        ctx.fillStyle = i % 3 ? "#8adfff" : "#ff9ad8";
        ctx.fillRect(Math.random()*width, Math.random()*height, 1, 1);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    resetStars() {
      const { count } = this.config();
      this.stars = Array.from({ length: count }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: .45 + Math.random() * 1.45,
        depth: .2 + Math.random() * .8,
        vx: (Math.random() - .5) * .025,
        vy: .005 + Math.random() * .025,
        phase: Math.random() * Math.PI * 2,
        sprite: Math.floor(Math.random() * this.sprites.length)
      }));
    }

    resize() {
      const cfg = this.config();
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      const pixelBudget = Math.sqrt(2500000 / Math.max(1, this.width * this.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, cfg.dpr, pixelBudget);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
      this.buildNebula();
      this.resetStars();
      if (this.tier === "static") this.draw(performance.now(), true);
    }

    bind() {
      window.addEventListener("resize", () => {
        window.clearTimeout(this.resizeTimer);
        this.resizeTimer = window.setTimeout(() => this.resize(), 140);
      }, { passive: true });
      if (finePointer.matches && this.home) {
        window.addEventListener("pointermove", (event) => {
          this.pointer.tx = (event.clientX / this.width - .5) * 2;
          this.pointer.ty = (event.clientY / this.height - .5) * 2;
        }, { passive: true });
        window.addEventListener("pointerleave", () => { this.pointer.tx = 0; this.pointer.ty = 0; });
      }
      document.addEventListener("visibilitychange", () => document.hidden ? this.stop() : this.start());
      window.addEventListener("pagehide", () => this.stop(), { once: true });
      window.addEventListener("xiayu:theme", () => this.buildNebula());
      reducedQuery.addEventListener?.("change", (event) => {
        this.reduced = event.matches;
        this.tier = this.chooseTier();
        this.resize();
        event.matches ? this.stop() : this.start();
      });
    }

    launchMeteor(now) {
      if (!this.config().meteors || this.meteors.length >= 2) return;
      const fromRight = Math.random() > .45;
      this.meteors.push({
        x: fromRight ? this.width * (.55 + Math.random() * .5) : this.width * Math.random() * .35,
        y: this.height * Math.random() * .42,
        dx: fromRight ? -1 : .78,
        dy: .5 + Math.random() * .18,
        length: 85 + Math.random() * 105,
        born: now,
        duration: 1100 + Math.random() * 700
      });
      this.nextMeteor = now + 12000 + Math.random() * 15000;
    }

    draw(now, once = false) {
      if (!once && (!this.running || this.userPaused || document.hidden)) return;
      const cfg = this.config();
      const minFrame = 1000 / cfg.fps;
      if (!once && now - this.last < minFrame) {
        this.raf = requestAnimationFrame((time) => this.draw(time));
        return;
      }
      const elapsed = this.last ? now - this.last : minFrame;
      this.last = now;
      const start = performance.now();
      const ctx = this.ctx;
      ctx.clearRect(0,0,this.width,this.height);

      if (cfg.nebula) {
        const driftX = Math.sin(now * .000025) * 32;
        const driftY = Math.cos(now * .00002) * 18;
        ctx.globalAlpha = this.home ? .78 : .28;
        ctx.globalCompositeOperation = "screen";
        ctx.drawImage(this.nebula, -55 + driftX, -35 + driftY, this.width + 110, this.height + 70);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }

      this.pointer.x += (this.pointer.tx - this.pointer.x) * .045;
      this.pointer.y += (this.pointer.ty - this.pointer.y) * .045;
      this.stars.forEach((star) => {
        star.x += star.vx * elapsed;
        star.y += star.vy * elapsed;
        if (star.x < -20) star.x = this.width + 20;
        if (star.x > this.width + 20) star.x = -20;
        if (star.y > this.height + 20) { star.y = -20; star.x = Math.random() * this.width; }
        const twinkle = .45 + Math.sin(now * .0012 + star.phase) * .28;
        const offsetX = this.pointer.x * star.depth * 12;
        const offsetY = this.pointer.y * star.depth * 8;
        const size = 8 + star.size * 6;
        ctx.globalAlpha = clamp(twinkle * (.5 + star.depth * .55), .12, 1);
        ctx.drawImage(this.sprites[star.sprite].sprite, star.x + offsetX - size/2, star.y + offsetY - size/2, size, size);
      });
      ctx.globalAlpha = 1;

      if (now > this.nextMeteor) this.launchMeteor(now);
      this.meteors = this.meteors.filter((meteor) => {
        const progress = (now - meteor.born) / meteor.duration;
        if (progress >= 1) return false;
        const x = meteor.x + meteor.dx * progress * this.width * .42;
        const y = meteor.y + meteor.dy * progress * this.height * .34;
        const gradient = ctx.createLinearGradient(x, y, x - meteor.dx * meteor.length, y - meteor.dy * meteor.length);
        gradient.addColorStop(0, `rgba(255,255,255,${Math.sin(progress*Math.PI)})`);
        gradient.addColorStop(.35, `rgba(121,214,255,${.65*Math.sin(progress*Math.PI)})`);
        gradient.addColorStop(1, "transparent");
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x - meteor.dx * meteor.length, y - meteor.dy * meteor.length);
        ctx.stroke();
        return true;
      });

      const cost = performance.now() - start;
      if (this.tier === "high" || this.tier === "medium") {
        this.frameSamples.push(cost);
        if (this.frameSamples.length > 90) this.frameSamples.shift();
        if (this.frameSamples.length === 90 && this.frameSamples.reduce((a,b)=>a+b,0) / 90 > 20) {
          this.tier = this.tier === "high" ? "medium" : "low";
          this.resize();
          this.frameSamples = [];
        }
      }
      if (!once) this.raf = requestAnimationFrame((time) => this.draw(time));
    }

    start() {
      if (this.running || this.userPaused || this.tier === "static") return;
      this.running = true;
      this.last = 0;
      this.raf = requestAnimationFrame((time) => this.draw(time));
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }

    setPaused(paused) {
      this.userPaused = paused;
      paused ? this.stop() : this.start();
    }
  }

  const universeCanvas = document.querySelector("[data-universe-canvas]");
  const universe = universeCanvas ? new Universe(universeCanvas) : null;

  const motionButton = document.querySelector("[data-motion-toggle]");
  let motionPaused = false;
  try { motionPaused = localStorage.getItem("xiayu-motion-paused") === "1"; } catch (_) {}
  const applyMotionState = () => {
    body.classList.toggle("motion-paused", motionPaused);
    motionButton?.setAttribute("aria-pressed", String(motionPaused));
    motionButton?.setAttribute("aria-label", motionPaused ? "恢复背景动态" : "暂停背景动态");
    universe?.setPaused(motionPaused);
  };
  motionButton?.addEventListener("click", () => {
    motionPaused = !motionPaused;
    try { localStorage.setItem("xiayu-motion-paused", motionPaused ? "1" : "0"); } catch (_) {}
    applyMotionState();
  });
  applyMotionState();

  const navbar = document.querySelector("[data-navbar]");
  const progressBar = document.querySelector("[data-reading-progress]");
  const hero = document.querySelector("[data-hero]");
  const timeline = document.querySelector("[data-timeline]");
  let previousScroll = window.scrollY;
  let scrollFrame = 0;
  const updateScroll = () => {
    const y = window.scrollY;
    navbar?.classList.toggle("is-scrolled", y > 28);
    if (body.classList.contains("page-post") && window.innerWidth < 701) {
      navbar?.classList.toggle("is-hidden", y > previousScroll + 12 && y > 120);
      if (y < previousScroll - 12 || y < 50) navbar?.classList.remove("is-hidden");
    }
    previousScroll = y;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (progressBar) progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    if (hero && !motionPaused && !reducedQuery.matches) {
      const heroProgress = clamp(y / Math.max(hero.offsetHeight,1), 0, 1);
      hero.style.setProperty("--hero-fade", String(1 - heroProgress * .86));
      hero.style.setProperty("--hero-shift", `${heroProgress * -55}px`);
    }
    if (timeline) {
      const rect = timeline.getBoundingClientRect();
      const timelineProgress = clamp((window.innerHeight * .7 - rect.top) / Math.max(rect.height,1), 0, 1);
      timeline.style.setProperty("--timeline-progress", String(timelineProgress));
    }
    scrollFrame = 0;
  };
  window.addEventListener("scroll", () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  }, { passive: true });
  updateScroll();

  const menuButton = document.querySelector("[data-menu-toggle]");
  const mobileMenu = document.querySelector("[data-mobile-menu]");
  const setMenu = (open) => {
    menuButton?.setAttribute("aria-expanded", String(open));
    mobileMenu?.setAttribute("aria-hidden", String(!open));
    mobileMenu?.classList.toggle("is-open", open);
    body.classList.toggle("modal-open", open);
    if (open) mobileMenu?.querySelector("a")?.focus();
    else menuButton?.focus({ preventScroll: true });
  };
  menuButton?.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
  mobileMenu?.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mobileMenu?.classList.contains("is-open")) setMenu(false);
  });

  const revealItems = document.querySelectorAll("[data-reveal], .reveal-cluster");
  if (reducedQuery.matches || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: .11, rootMargin: "0px 0px -5%" });
    revealItems.forEach((item, index) => {
      item.style.transitionDelay = `${Math.min(index % 3, 2) * 70}ms`;
      revealObserver.observe(item);
    });
  }

  if (finePointer.matches && !reducedQuery.matches) {
    const aura = document.querySelector("[data-cursor-aura]");
    let auraFrame = 0;
    window.addEventListener("pointermove", (event) => {
      if (auraFrame) return;
      auraFrame = requestAnimationFrame(() => {
        root.style.setProperty("--mx", `${event.clientX}px`);
        root.style.setProperty("--my", `${event.clientY}px`);
        auraFrame = 0;
      });
    }, { passive: true });

    document.querySelectorAll("[data-parallax]").forEach((layer) => {
      const strength = Number(layer.dataset.parallax || 5);
      window.addEventListener("pointermove", (event) => {
        const x = (event.clientX / window.innerWidth - .5) * strength;
        const y = (event.clientY / window.innerHeight - .5) * strength;
        layer.style.setProperty("--parallax-x", `${x}px`);
        layer.style.setProperty("--parallax-y", `${y}px`);
      }, { passive: true });
    });

    document.querySelectorAll(".magnetic").forEach((button) => {
      button.addEventListener("pointermove", (event) => {
        const rect = button.getBoundingClientRect();
        const x = event.clientX - rect.left - rect.width / 2;
        const y = event.clientY - rect.top - rect.height / 2;
        button.style.translate = `${x * .08}px ${y * .08}px`;
      });
      button.addEventListener("pointerleave", () => { button.style.translate = "0 0"; });
    });

    document.querySelectorAll(".glass-reactive, .glass-button").forEach((element) => {
      element.addEventListener("pointermove", (event) => {
        const rect = element.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        element.style.setProperty("--shine-x", `${x}%`);
        element.style.setProperty("--shine-y", `${y}%`);
        element.style.setProperty("--gx", `${x}%`);
        element.style.setProperty("--gy", `${y}%`);
        if (element.classList.contains("article-card") && universe?.tier === "high") {
          element.style.setProperty("--rx", `${(50-y)*.035}deg`);
          element.style.setProperty("--ry", `${(x-50)*.035}deg`);
        }
      });
      element.addEventListener("pointerleave", () => {
        element.style.setProperty("--rx", "0deg");
        element.style.setProperty("--ry", "0deg");
      });
    });
  }

  document.querySelectorAll(".glass-button").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      const ripple = document.createElement("i");
      ripple.className = "button-ripple";
      const rect = button.getBoundingClientRect();
      ripple.style.left = `${event.clientX - rect.left}px`;
      ripple.style.top = `${event.clientY - rect.top}px`;
      button.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
    });
  });

  const stats = document.querySelector("[data-stats]");
  if (stats) {
    const animateValue = (element, target) => {
      const started = performance.now();
      const duration = 1100;
      const step = (now) => {
        const progress = clamp((now-started)/duration,0,1);
        const eased = 1 - Math.pow(1-progress,3);
        element.textContent = Math.floor(target*eased).toLocaleString("zh-CN");
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const statsObserver = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      stats.querySelectorAll("[data-count]").forEach((item) => animateValue(item, Number(item.dataset.count)));
      stats.querySelectorAll("[data-days-since]").forEach((item) => {
        const days = Math.max(1, Math.floor((Date.now() - new Date(`${item.dataset.daysSince}T00:00:00+08:00`).getTime()) / 86400000));
        animateValue(item, days);
      });
      statsObserver.disconnect();
    }, { threshold: .35 });
    statsObserver.observe(stats);
  }

  const letterForm = document.querySelector("[data-letter-form]");
  const letterList = document.querySelector("[data-saved-letters]");
  const letterStatus = document.querySelector("[data-letter-status]");
  const storageKey = "xiayu-private-letters";
  const readLetters = () => {
    try { return JSON.parse(localStorage.getItem(storageKey) || "[]"); } catch (_) { return []; }
  };
  const renderLetters = () => {
    if (!letterList) return;
    letterList.replaceChildren();
    readLetters().slice(-3).reverse().forEach((letter) => {
      const item = document.createElement("div");
      item.className = "saved-letter";
      const name = document.createElement("strong");
      name.textContent = `${letter.name}：`;
      item.append(name, document.createTextNode(letter.message));
      letterList.appendChild(item);
    });
  };
  letterForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(letterForm);
    const letter = { name: String(data.get("name") || "匿名").trim(), message: String(data.get("message") || "").trim(), date: Date.now() };
    if (!letter.name || !letter.message) return;
    const letters = readLetters();
    letters.push(letter);
    try { localStorage.setItem(storageKey, JSON.stringify(letters.slice(-12))); } catch (_) {}
    letterForm.reset();
    letterStatus.textContent = "这封信已经化作一颗只属于你的星星。";
    renderLetters();
  });
  renderLetters();

  const lightbox = document.querySelector("[data-lightbox]");
  const galleryTiles = [...document.querySelectorAll("[data-lightbox-src]")];
  let lightboxIndex = 0;
  const showLightbox = (index) => {
    if (!lightbox || !galleryTiles.length) return;
    lightboxIndex = (index + galleryTiles.length) % galleryTiles.length;
    const tile = galleryTiles[lightboxIndex];
    const image = lightbox.querySelector("[data-lightbox-image]");
    image.src = tile.dataset.lightboxSrc;
    image.alt = tile.dataset.lightboxTitle;
    lightbox.querySelector("[data-lightbox-caption]").textContent = tile.dataset.lightboxTitle;
    if (!lightbox.open) lightbox.showModal();
    body.classList.add("modal-open");
  };
  galleryTiles.forEach((tile, index) => tile.addEventListener("click", () => showLightbox(index)));
  lightbox?.querySelector("[data-lightbox-close]")?.addEventListener("click", () => lightbox.close());
  lightbox?.querySelector("[data-lightbox-prev]")?.addEventListener("click", () => showLightbox(lightboxIndex-1));
  lightbox?.querySelector("[data-lightbox-next]")?.addEventListener("click", () => showLightbox(lightboxIndex+1));
  lightbox?.addEventListener("close", () => body.classList.remove("modal-open"));
  lightbox?.addEventListener("click", (event) => { if (event.target === lightbox) lightbox.close(); });
  document.addEventListener("keydown", (event) => {
    if (!lightbox?.open) return;
    if (event.key === "ArrowLeft") showLightbox(lightboxIndex-1);
    if (event.key === "ArrowRight") showLightbox(lightboxIndex+1);
  });

  const player = document.querySelector("[data-player]");
  let audio = null;
  if (player) {
    const toggle = player.querySelector("[data-player-toggle]");
    const icon = player.querySelector("[data-player-icon]");
    const expand = player.querySelector("[data-player-expand]");
    const progress = player.querySelector("[data-player-progress]");
    const seek = player.querySelector("[data-player-seek]");
    const timeLabel = player.querySelector("[data-player-time]");
    const volume = player.querySelector("[data-player-volume]");
    let expanded = false;
    try {
      expanded = localStorage.getItem("xiayu-player-expanded") === "1";
      volume.value = String(Math.round(Number(localStorage.getItem("xiayu-volume") || ".48") * 100));
    } catch (_) {}
    const ensureAudio = () => {
      if (audio) return audio;
      audio = new Audio();
      audio.preload = "none";
      audio.src = player.dataset.src;
      audio.loop = true;
      audio.volume = Number(volume.value) / 100;
      audio.addEventListener("timeupdate", () => {
        const duration = audio.duration || Number(player.dataset.duration) || 1;
        const ratio = audio.currentTime / duration;
        progress.style.transform = `scaleX(${ratio})`;
        seek.setAttribute("aria-valuenow", String(Math.round(ratio*100)));
        timeLabel.textContent = padTime(audio.currentTime);
      });
      audio.addEventListener("play", () => {
        player.classList.add("is-playing");
        toggle.setAttribute("aria-label", "暂停背景音乐");
        toggle.setAttribute("aria-pressed", "true");
        icon.textContent = "Ⅱ";
      });
      audio.addEventListener("pause", () => {
        player.classList.remove("is-playing");
        toggle.setAttribute("aria-label", "播放背景音乐");
        toggle.setAttribute("aria-pressed", "false");
        icon.textContent = "▶";
      });
      return audio;
    };
    const toggleAudio = async () => {
      const instance = ensureAudio();
      try { instance.paused ? await instance.play() : instance.pause(); } catch (_) { toggle.setAttribute("aria-label", "音乐加载失败，请重试"); }
    };
    toggle.addEventListener("click", toggleAudio);
    document.querySelector("[data-music-quick]")?.addEventListener("click", toggleAudio);
    const setExpanded = (value) => {
      expanded = value;
      player.classList.toggle("is-collapsed", !expanded);
      expand.textContent = expanded ? "−" : "＋";
      expand.setAttribute("aria-expanded", String(expanded));
      expand.setAttribute("aria-label", expanded ? "收起音乐播放器" : "展开音乐播放器");
      try { localStorage.setItem("xiayu-player-expanded", expanded ? "1" : "0"); } catch (_) {}
    };
    expand.addEventListener("click", () => setExpanded(!expanded));
    setExpanded(expanded);
    volume.addEventListener("input", () => {
      const value = Number(volume.value)/100;
      if (audio) audio.volume = value;
      try { localStorage.setItem("xiayu-volume", String(value)); } catch (_) {}
    });
    const seekTo = (clientX) => {
      const instance = ensureAudio();
      const rect = seek.getBoundingClientRect();
      const ratio = clamp((clientX-rect.left)/rect.width,0,1);
      instance.currentTime = ratio * (instance.duration || Number(player.dataset.duration) || 1);
    };
    seek.addEventListener("pointerdown", (event) => seekTo(event.clientX));
    seek.addEventListener("keydown", (event) => {
      if (!["ArrowLeft","ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const instance = ensureAudio();
      instance.currentTime = clamp(instance.currentTime + (event.key === "ArrowRight" ? 5 : -5), 0, instance.duration || 999);
    });
  }

  const searchModal = document.querySelector("[data-search-modal]");
  const searchInput = document.querySelector("[data-search-input]");
  const searchResults = document.querySelector("[data-search-results]");
  let searchData = [];
  let activeResult = -1;
  const openSearch = async () => {
    searchModal?.showModal();
    body.classList.add("modal-open");
    searchInput?.focus();
    if (!searchData.length) {
      try { searchData = await fetch("/search.json").then((response) => response.json()); }
      catch (_) { searchResults.textContent = "搜索索引暂时无法抵达。"; }
    }
  };
  const closeSearch = () => searchModal?.close();
  document.querySelector("[data-search-open]")?.addEventListener("click", openSearch);
  document.querySelector("[data-search-close]")?.addEventListener("click", closeSearch);
  searchModal?.addEventListener("close", () => { body.classList.remove("modal-open"); activeResult = -1; });
  searchModal?.addEventListener("click", (event) => { if (event.target === searchModal) closeSearch(); });
  const renderSearch = (query) => {
    searchResults.replaceChildren();
    activeResult = -1;
    const keyword = query.trim().toLocaleLowerCase("zh-CN");
    if (!keyword) return;
    const matches = searchData.filter((item) => `${item.title} ${item.description} ${item.content} ${item.category}`.toLocaleLowerCase("zh-CN").includes(keyword)).slice(0,12);
    if (!matches.length) {
      const empty = document.createElement("p");
      empty.className = "search-empty";
      empty.textContent = "这片星域里暂时没有找到相关内容。";
      searchResults.appendChild(empty);
      return;
    }
    matches.forEach((item) => {
      const link = document.createElement("a");
      link.className = "search-result";
      link.href = item.url;
      const time = document.createElement("time");
      time.textContent = item.date;
      const copy = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = item.title;
      const description = document.createElement("p");
      description.textContent = item.description || "一则尚未展开的星海短笺。";
      copy.append(title, description);
      link.append(time, copy);
      searchResults.appendChild(link);
    });
  };
  searchInput?.addEventListener("input", () => renderSearch(searchInput.value));
  searchInput?.addEventListener("keydown", (event) => {
    const results = [...searchResults.querySelectorAll(".search-result")];
    if (!["ArrowDown","ArrowUp","Enter"].includes(event.key) || !results.length) return;
    event.preventDefault();
    if (event.key === "Enter" && activeResult >= 0) { results[activeResult].click(); return; }
    activeResult = event.key === "ArrowDown" ? (activeResult+1)%results.length : (activeResult-1+results.length)%results.length;
    results.forEach((result,index) => result.classList.toggle("is-active", index === activeResult));
    results[activeResult].scrollIntoView({ block: "nearest" });
  });

  document.querySelectorAll("[data-archive-filter] button").forEach((button) => {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter;
      document.querySelectorAll("[data-archive-filter] button").forEach((item) => item.classList.toggle("is-active", item === button));
      document.querySelectorAll("[data-archive-item]").forEach((item) => { item.hidden = filter !== "all" && item.dataset.category !== filter; });
      document.querySelectorAll(".archive-year").forEach((year) => { year.hidden = !year.querySelector("[data-archive-item]:not([hidden])"); });
    });
  });

  const postContent = document.querySelector("[data-post-content]");
  if (postContent) {
    postContent.querySelectorAll("img[data-src]").forEach((image) => {
      image.src = image.dataset.src;
      if (image.dataset.srcset) image.srcset = image.dataset.srcset;
      image.loading = "lazy";
      image.decoding = "async";
      if (!image.alt) image.alt = document.title;
    });
    const headings = [...postContent.querySelectorAll("h2, h3")];
    const toc = document.querySelector("[data-post-toc]");
    if (!headings.length) toc?.classList.add("is-empty");
    else {
      const tocNav = toc.querySelector("nav");
      headings.forEach((heading,index) => {
        heading.id ||= `section-${index+1}`;
        const link = document.createElement("a");
        link.href = `#${heading.id}`;
        link.textContent = heading.textContent;
        if (heading.tagName === "H3") link.style.paddingLeft = "22px";
        tocNav.appendChild(link);
      });
      const headingObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          tocNav.querySelectorAll("a").forEach((link) => link.classList.toggle("is-active", link.hash === `#${entry.target.id}`));
        });
      }, { rootMargin: "-20% 0px -65%" });
      headings.forEach((heading) => headingObserver.observe(heading));
    }
    postContent.querySelectorAll("pre").forEach((pre) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "copy-code";
      button.textContent = "复制";
      button.addEventListener("click", async () => {
        await navigator.clipboard.writeText(pre.innerText);
        button.textContent = "已复制";
        window.setTimeout(() => { button.textContent = "复制"; }, 1200);
      });
      pre.appendChild(button);
    });
  }

  document.querySelector("[data-back-top]")?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reducedQuery.matches ? "auto" : "smooth" }));

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || link.target === "_blank" || link.hasAttribute("download")) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || url.hash || url.pathname === location.pathname) return;
    event.preventDefault();
    body.classList.add("is-leaving");
    window.setTimeout(() => { location.href = url.href; }, reducedQuery.matches ? 0 : 360);
  });
})();
