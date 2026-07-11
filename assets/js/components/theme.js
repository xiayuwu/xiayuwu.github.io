const VALID_THEMES = ["dark", "light"];

export class ThemeController {
  constructor(profile) {
    this.profile = profile;
    this.root = document.documentElement;
    this.buttons = [...document.querySelectorAll("[data-theme-toggle]")];
    this.eclipse = document.querySelector("[data-theme-eclipse]");
    this.themeMeta = document.querySelector('meta[name="theme-color"]');
    this.animating = false;
    this.theme = VALID_THEMES.includes(this.root.dataset.theme) ? this.root.dataset.theme : "dark";
    this.buttons.forEach((button) => button.addEventListener("click", () => this.toggle(button)));
    this.sync();
  }

  toggle(origin) {
    this.set(this.theme === "dark" ? "light" : "dark", { origin, animate: true });
  }

  async set(theme, { origin = null, animate = false } = {}) {
    if (!VALID_THEMES.includes(theme) || theme === this.theme || this.animating) return;
    const simple = this.profile.reducedQuery.matches || !animate || !this.eclipse;
    this.animating = true;
    if (simple) {
      this.commit(theme);
      this.animating = false;
      return;
    }
    const rect = origin?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : innerHeight / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    this.eclipse.style.setProperty("--eclipse-x", `${x}px`);
    this.eclipse.style.setProperty("--eclipse-y", `${y}px`);
    this.eclipse.style.setProperty("--eclipse-scale", String(Math.max(1, radius / 34)));
    this.eclipse.dataset.toTheme = theme;
    this.eclipse.hidden = false;
    const animation = this.eclipse.animate([
      { transform: "translate(-50%,-50%) scale(0)", opacity: .95 },
      { transform: `translate(-50%,-50%) scale(${Math.max(1, radius / 34)})`, opacity: 1, offset: .52 },
      { transform: `translate(-50%,-50%) scale(${Math.max(1, radius / 34)})`, opacity: 0 }
    ], { duration: 680, easing: "cubic-bezier(.65,0,.2,1)", fill: "both" });
    window.setTimeout(() => this.commit(theme), 330);
    await animation.finished.catch(() => {});
    this.eclipse.hidden = true;
    this.animating = false;
  }

  commit(theme) {
    this.theme = theme;
    this.root.dataset.theme = theme;
    this.themeMeta?.setAttribute("content", theme === "light" ? "#eaf5ff" : "#050817");
    try { localStorage.setItem("xiayu-theme", theme); } catch (_) {}
    this.sync();
    window.dispatchEvent(new CustomEvent("cinematic:theme", { detail: { theme } }));
  }

  sync() {
    this.buttons.forEach((button) => {
      button.setAttribute("aria-label", this.theme === "dark" ? "切换到晨曦浅色主题" : "切换到深空夜色主题");
      button.setAttribute("aria-pressed", String(this.theme === "light"));
    });
  }
}
