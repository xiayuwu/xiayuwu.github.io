const LABELS = { read: "READ", view: "VIEW", drag: "DRAG", open: "OPEN", play: "PLAY" };

export class CinematicCursor {
  constructor(profile) {
    this.profile = profile;
    this.root = document.querySelector("[data-cursor-root]");
    this.dot = this.root?.querySelector("[data-cursor-dot]");
    this.ring = this.root?.querySelector("[data-cursor-ring]");
    this.label = this.root?.querySelector("[data-cursor-label]");
    this.position = { x: innerWidth / 2, y: innerHeight / 2, rx: innerWidth / 2, ry: innerHeight / 2 };
    this.raf = 0;
    this.running = false;
    this.bound = {};
    if (!this.root) return;
    this.bind();
    this.applyProfile();
  }

  bind() {
    this.bound.move = (event) => {
      this.position.x = event.clientX;
      this.position.y = event.clientY;
      this.root.classList.add("is-visible");
      this.updateState(event.target);
    };
    this.bound.leave = () => this.root.classList.remove("is-visible");
    this.bound.down = () => this.root.classList.add("is-pressed");
    this.bound.up = () => this.root.classList.remove("is-pressed");
    this.bound.profile = () => this.applyProfile();
    window.addEventListener("pointermove", this.bound.move, { passive: true });
    document.documentElement.addEventListener("mouseleave", this.bound.leave);
    window.addEventListener("pointerdown", this.bound.down, { passive: true });
    window.addEventListener("pointerup", this.bound.up, { passive: true });
    this.profile.addEventListener("change", this.bound.profile);
  }

  updateState(target) {
    const interactive = target.closest?.("[data-cursor], a, button, input, textarea, select");
    const explicit = interactive?.dataset.cursor;
    let state = explicit || (interactive?.matches("a") ? "open" : interactive ? "action" : "default");
    if (target.closest?.("[data-gallery-item], .post-content img")) state = "view";
    if (target.closest?.("[data-article-link]")) state = "read";
    this.root.dataset.state = state;
    this.label.textContent = LABELS[state] || "";
  }

  applyProfile() {
    const enabled = this.profile.allows("cursor") && this.profile.finePointer.matches;
    document.documentElement.classList.toggle("has-cinematic-cursor", enabled);
    this.root.hidden = !enabled;
    enabled ? this.start() : this.stop();
  }

  start() {
    if (this.running) return;
    this.running = true;
    const tick = () => {
      if (!this.running) return;
      this.position.rx += (this.position.x - this.position.rx) * .16;
      this.position.ry += (this.position.y - this.position.ry) * .16;
      this.dot.style.transform = `translate3d(${this.position.x}px,${this.position.y}px,0)`;
      this.ring.style.transform = `translate3d(${this.position.rx}px,${this.position.ry}px,0)`;
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.root.classList.remove("is-visible", "is-pressed");
  }

  destroy() {
    this.stop();
    window.removeEventListener("pointermove", this.bound.move);
    document.documentElement.removeEventListener("mouseleave", this.bound.leave);
    window.removeEventListener("pointerdown", this.bound.down);
    window.removeEventListener("pointerup", this.bound.up);
    this.profile.removeEventListener("change", this.bound.profile);
  }
}
