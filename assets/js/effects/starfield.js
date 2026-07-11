const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (a, b, amount) => a + (b - a) * amount;

export class CinematicStarfield {
  constructor(canvas, profile) {
    this.canvas = canvas;
    this.ctx = canvas?.getContext("2d", { alpha: true });
    this.profile = profile;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.stars = [];
    this.sprites = [];
    this.nebulas = [];
    this.meteors = [];
    this.trail = [];
    this.bursts = [];
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0, cx: 0, cy: 0, inside: false };
    this.lastTrail = { x: 0, y: 0, time: 0 };
    this.tone = .28;
    this.targetTone = .28;
    this.density = 1;
    this.targetDensity = 1;
    this.scrollY = window.scrollY;
    this.warp = 0;
    this.warpTarget = 0;
    this.running = false;
    this.raf = 0;
    this.lastFrame = 0;
    this.nextMeteor = performance.now() + 9000;
    this.resizeTimer = 0;
    this.frameCosts = [];
    this.forcedCompact = false;
    this.bound = {};
    if (!this.ctx) return;
    this.buildSprites();
    this.resize();
    this.bind();
    this.start();
  }

  config() {
    const data = this.canvas.dataset;
    const tier = this.forcedCompact ? "compact" : this.profile.tier;
    const configs = {
      full: { count: Number(data.starsFull || 128), fps: 60, dpr: Number(data.dprCap || 1.5), nebula: true, trail: Number(data.trailLength || 20), meteors: Number(data.maxMeteors || 2) },
      standard: { count: Number(data.starsStandard || 88), fps: 50, dpr: Math.min(1.35, Number(data.dprCap || 1.5)), nebula: true, trail: Math.min(16, Number(data.trailLength || 20)), meteors: 1 },
      compact: { count: Number(data.starsCompact || 42), fps: 28, dpr: 1, nebula: true, trail: 0, meteors: 1 },
      static: { count: 30, fps: 1, dpr: 1, nebula: true, trail: 0, meteors: 0 }
    };
    return configs[tier] || configs.compact;
  }

  buildSprites() {
    const colors = [[210,239,255], [255,210,234], [159,175,255], [255,255,255]];
    this.sprites = colors.map((color) => {
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = 24;
      const ctx = sprite.getContext("2d");
      const gradient = ctx.createRadialGradient(12, 12, 0, 12, 12, 11);
      gradient.addColorStop(0, `rgba(${color.join(",")},1)`);
      gradient.addColorStop(.13, `rgba(${color.join(",")},.92)`);
      gradient.addColorStop(.42, `rgba(${color.join(",")},.22)`);
      gradient.addColorStop(1, `rgba(${color.join(",")},0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 24, 24);
      return sprite;
    });
  }

  buildNebulas() {
    const light = document.documentElement.dataset.theme === "light";
    const palettes = light
      ? [
        [[62,145,245,.18],[104,218,255,.13],[143,126,244,.08]],
        [[116,112,239,.14],[221,102,184,.12],[92,186,244,.1]],
        [[228,103,182,.14],[255,174,216,.1],[111,141,238,.1]]
      ]
      : [
        [[44,111,245,.26],[63,203,255,.15],[93,78,214,.16]],
        [[89,69,214,.24],[194,76,181,.17],[54,154,235,.16]],
        [[210,65,161,.2],[255,121,199,.14],[98,87,223,.18]]
      ];
    this.nebulas = palettes.map((palette, paletteIndex) => {
      const layer = document.createElement("canvas");
      layer.width = 480;
      layer.height = 270;
      const ctx = layer.getContext("2d");
      const random = this.seededRandom(137 + paletteIndex * 97);
      for (let index = 0; index < 30; index += 1) {
        const x = random() * layer.width;
        const y = random() * layer.height;
        const radiusX = 45 + random() * 125;
        const radiusY = radiusX * (.38 + random() * .45);
        const color = palette[index % palette.length];
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, radiusY / radiusX);
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radiusX);
        gradient.addColorStop(0, `rgba(${color.join(",")})`);
        gradient.addColorStop(.48, `rgba(${color[0]},${color[1]},${color[2]},${color[3] * .32})`);
        gradient.addColorStop(1, "transparent");
        ctx.fillStyle = gradient;
        ctx.fillRect(-radiusX, -radiusX, radiusX * 2, radiusX * 2);
        ctx.restore();
      }
      ctx.globalCompositeOperation = "screen";
      for (let index = 0; index < 320; index += 1) {
        ctx.globalAlpha = random() * .07;
        ctx.fillStyle = index % 4 ? "#75d7ff" : "#ff9ed6";
        ctx.fillRect(random() * layer.width, random() * layer.height, 1, 1);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      return layer;
    });
  }

  seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  resetStars() {
    const count = this.config().count;
    this.stars = Array.from({ length: count }, (_, index) => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      size: .35 + Math.random() * 1.55,
      depth: .15 + Math.random() * .85,
      phase: Math.random() * Math.PI * 2,
      speed: .004 + Math.random() * .016,
      drift: (Math.random() - .5) * .012,
      sprite: index % this.sprites.length
    }));
  }

  resize() {
    const cfg = this.config();
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const pixelBudget = Math.sqrt(2600000 / Math.max(1, this.width * this.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, cfg.dpr, pixelBudget);
    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.pointer.cx ||= this.width / 2;
    this.pointer.cy ||= this.height / 2;
    this.buildNebulas();
    this.resetStars();
    if (this.profile.tier === "static") this.draw(performance.now(), true);
  }

  bind() {
    this.bound.resize = () => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => this.resize(), 160);
    };
    this.bound.pointer = (event) => {
      this.pointer.cx = event.clientX;
      this.pointer.cy = event.clientY;
      this.pointer.tx = (event.clientX / Math.max(this.width, 1) - .5) * 2;
      this.pointer.ty = (event.clientY / Math.max(this.height, 1) - .5) * 2;
      this.pointer.inside = true;
      if (!this.profile.allows("trail")) return;
      const now = performance.now();
      const distance = Math.hypot(event.clientX - this.lastTrail.x, event.clientY - this.lastTrail.y);
      if (distance > 7 || now - this.lastTrail.time > 40) {
        this.trail.push({ x: event.clientX, y: event.clientY, born: now, seed: Math.random() });
        const limit = this.config().trail;
        if (this.trail.length > limit) this.trail.splice(0, this.trail.length - limit);
        this.lastTrail = { x: event.clientX, y: event.clientY, time: now };
      }
    };
    this.bound.leave = () => {
      this.pointer.tx = 0;
      this.pointer.ty = 0;
      this.pointer.inside = false;
    };
    this.bound.click = (event) => {
      if (!this.profile.allows("trail") || event.pointerType === "touch") return;
      this.bursts.push({ x: event.clientX, y: event.clientY, born: performance.now(), phase: Math.random() * Math.PI });
      if (this.bursts.length > 2) this.bursts.shift();
    };
    this.bound.scroll = () => { this.scrollY = window.scrollY; };
    this.bound.visibility = () => document.hidden ? this.stop() : this.start();
    this.bound.scene = (event) => {
      this.targetTone = clamp(Number(event.detail?.tone ?? .5), 0, 1);
      this.targetDensity = clamp(Number(event.detail?.density ?? 1), .25, 1);
    };
    this.bound.warp = (event) => { this.warpTarget = event.detail?.active ? 1 : 0; };
    this.bound.theme = () => this.buildNebulas();
    this.bound.profile = () => {
      this.forcedCompact = false;
      this.resize();
      this.profile.tier === "static" ? this.stop() : this.start();
    };
    window.addEventListener("resize", this.bound.resize, { passive: true });
    if (this.profile.finePointer.matches) {
      window.addEventListener("pointermove", this.bound.pointer, { passive: true });
      window.addEventListener("pointerdown", this.bound.click, { passive: true });
      document.documentElement.addEventListener("mouseleave", this.bound.leave);
    }
    window.addEventListener("scroll", this.bound.scroll, { passive: true });
    document.addEventListener("visibilitychange", this.bound.visibility);
    window.addEventListener("cinematic:scene", this.bound.scene);
    window.addEventListener("cinematic:warp", this.bound.warp);
    window.addEventListener("cinematic:theme", this.bound.theme);
    this.profile.addEventListener("change", this.bound.profile);
  }

  launchMeteor(now) {
    const max = this.config().meteors;
    if (!max || this.meteors.length >= max) return;
    const direction = Math.random() > .5 ? -1 : 1;
    this.meteors.push({
      x: direction < 0 ? this.width * (.55 + Math.random() * .5) : -80,
      y: this.height * (.08 + Math.random() * .42),
      dx: direction,
      dy: .4 + Math.random() * .2,
      length: 90 + Math.random() * 130,
      born: now,
      duration: 1200 + Math.random() * 650
    });
    this.nextMeteor = now + 11000 + Math.random() * 17000;
  }

  draw(now, once = false) {
    if (!once && (!this.running || document.hidden)) return;
    const cfg = this.config();
    const frameInterval = 1000 / cfg.fps;
    if (!once && now - this.lastFrame < frameInterval) {
      this.raf = requestAnimationFrame((time) => this.draw(time));
      return;
    }
    const elapsed = Math.min(50, this.lastFrame ? now - this.lastFrame : frameInterval);
    this.lastFrame = now;
    const started = performance.now();
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    this.tone = mix(this.tone, this.targetTone, .025);
    this.density = mix(this.density, this.targetDensity, .035);
    this.warp = mix(this.warp, this.warpTarget, .08);
    this.pointer.x = mix(this.pointer.x, this.pointer.tx, .045);
    this.pointer.y = mix(this.pointer.y, this.pointer.ty, .045);
    this.drawNebula(ctx, now);
    this.drawStars(ctx, now, elapsed);
    if (now > this.nextMeteor) this.launchMeteor(now);
    this.drawMeteors(ctx, now);
    this.drawTrail(ctx, now);
    this.drawBursts(ctx, now);
    this.measureCost(performance.now() - started);
    if (!once) this.raf = requestAnimationFrame((time) => this.draw(time));
  }

  drawNebula(ctx, now) {
    if (!this.config().nebula || !this.nebulas.length) return;
    const scaled = this.tone * (this.nebulas.length - 1);
    const first = Math.floor(scaled);
    const second = Math.min(this.nebulas.length - 1, first + 1);
    const blend = scaled - first;
    const driftX = Math.sin(now * .000018) * 34 + this.pointer.x * 8;
    const driftY = Math.cos(now * .000015) * 20 - (this.scrollY % 2200) * .009;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = (.62 + this.warp * .18) * (1 - blend);
    ctx.drawImage(this.nebulas[first], -70 + driftX, -55 + driftY, this.width + 140, this.height + 110);
    if (second !== first) {
      ctx.globalAlpha = (.62 + this.warp * .18) * blend;
      ctx.drawImage(this.nebulas[second], -70 - driftX * .35, -45 - driftY * .25, this.width + 140, this.height + 100);
    }
    ctx.restore();
  }

  drawStars(ctx, now, elapsed) {
    const visibleCount = Math.round(this.stars.length * this.density);
    for (let index = 0; index < visibleCount; index += 1) {
      const star = this.stars[index];
      star.y += star.speed * elapsed * (1 + this.warp * 28 * star.depth);
      star.x += star.drift * elapsed;
      if (star.y > this.height + 30) { star.y = -30; star.x = Math.random() * this.width; }
      if (star.x < -30) star.x = this.width + 30;
      if (star.x > this.width + 30) star.x = -30;
      const twinkle = .48 + Math.sin(now * .001 + star.phase) * .26;
      let x = star.x + this.pointer.x * star.depth * 13;
      let y = star.y + this.pointer.y * star.depth * 8 + (this.scrollY % Math.max(this.height, 1)) * star.depth * .014;
      if (this.profile.allows("parallax") && this.pointer.inside) {
        const dx = x - this.pointer.cx;
        const dy = y - this.pointer.cy;
        const squared = dx * dx + dy * dy;
        if (squared > 1 && squared < 12000) {
          const distance = Math.sqrt(squared);
          const force = (1 - squared / 12000) * 6 * star.depth;
          x += dx / distance * force;
          y += dy / distance * force;
        }
      }
      const length = this.warp * star.depth * 34;
      if (length > 2) {
        ctx.globalAlpha = twinkle * .42;
        ctx.strokeStyle = star.sprite % 2 ? "#ffd1ea" : "#77e5ff";
        ctx.lineWidth = Math.max(.5, star.size * .55);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - length);
        ctx.stroke();
      } else {
        const size = 7 + star.size * 7;
        ctx.globalAlpha = clamp(twinkle * (.45 + star.depth * .5), .12, .95);
        ctx.drawImage(this.sprites[star.sprite], x - size / 2, y - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawMeteors(ctx, now) {
    this.meteors = this.meteors.filter((meteor) => {
      const progress = (now - meteor.born) / meteor.duration;
      if (progress >= 1) return false;
      const x = meteor.x + meteor.dx * progress * this.width * .48;
      const y = meteor.y + meteor.dy * progress * this.height * .32;
      const alpha = Math.sin(progress * Math.PI);
      const gradient = ctx.createLinearGradient(x, y, x - meteor.dx * meteor.length, y - meteor.dy * meteor.length);
      gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
      gradient.addColorStop(.3, `rgba(119,229,255,${alpha * .68})`);
      gradient.addColorStop(1, "transparent");
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - meteor.dx * meteor.length, y - meteor.dy * meteor.length);
      ctx.stroke();
      return true;
    });
  }

  drawTrail(ctx, now) {
    if (!this.profile.allows("trail") || !this.trail.length) return;
    const lifetime = Number(this.canvas.dataset.trailLifetime || 520);
    this.trail = this.trail.filter((point) => now - point.born < lifetime);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (let index = 1; index < this.trail.length; index += 1) {
      const previous = this.trail[index - 1];
      const point = this.trail[index];
      const life = 1 - clamp((now - point.born) / lifetime, 0, 1);
      const weight = index / this.trail.length;
      ctx.strokeStyle = point.seed > .72 ? `rgba(255,134,200,${life * weight * .28})` : `rgba(119,229,255,${life * weight * .34})`;
      ctx.lineWidth = .5 + weight * 1.1;
      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
      if (index % 4 === 0) {
        const size = 5 + life * 5;
        ctx.globalAlpha = life * weight * .65;
        ctx.drawImage(this.sprites[index % this.sprites.length], point.x - size / 2, point.y - size / 2, size, size);
      }
    }
    ctx.restore();
  }

  drawBursts(ctx, now) {
    if (!this.bursts.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    this.bursts = this.bursts.filter((burst) => {
      const progress = (now - burst.born) / 680;
      if (progress >= 1) return false;
      ctx.globalAlpha = (1 - progress) * .36;
      ctx.strokeStyle = progress < .5 ? "#77e5ff" : "#ff86c8";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, 8 + progress * 42, 0, Math.PI * 2);
      ctx.stroke();
      for (let index = 0; index < 5; index += 1) {
        const angle = burst.phase + index / 5 * Math.PI * 2;
        const distance = 7 + progress * (24 + index * 2);
        const size = 4 + (1 - progress) * 5;
        const x = burst.x + Math.cos(angle) * distance;
        const y = burst.y + Math.sin(angle) * distance;
        ctx.drawImage(this.sprites[index % this.sprites.length], x - size / 2, y - size / 2, size, size);
      }
      return true;
    });
    ctx.restore();
  }

  measureCost(cost) {
    if (!["full", "standard"].includes(this.profile.tier) || this.forcedCompact) return;
    this.frameCosts.push(cost);
    if (this.frameCosts.length > 100) this.frameCosts.shift();
    if (this.frameCosts.length === 100 && this.frameCosts.reduce((sum, value) => sum + value, 0) / 100 > 18) {
      this.forcedCompact = true;
      this.frameCosts = [];
      this.resize();
    }
  }

  start() {
    if (this.running || this.profile.tier === "static") return;
    this.running = true;
    this.lastFrame = 0;
    this.raf = requestAnimationFrame((time) => this.draw(time));
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.stop();
    clearTimeout(this.resizeTimer);
    window.removeEventListener("resize", this.bound.resize);
    window.removeEventListener("pointermove", this.bound.pointer);
    window.removeEventListener("pointerdown", this.bound.click);
    document.documentElement.removeEventListener("mouseleave", this.bound.leave);
    window.removeEventListener("scroll", this.bound.scroll);
    document.removeEventListener("visibilitychange", this.bound.visibility);
    window.removeEventListener("cinematic:scene", this.bound.scene);
    window.removeEventListener("cinematic:warp", this.bound.warp);
    window.removeEventListener("cinematic:theme", this.bound.theme);
    this.profile.removeEventListener("change", this.bound.profile);
  }
}
