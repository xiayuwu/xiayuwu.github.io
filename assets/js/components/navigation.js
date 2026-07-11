const focusableSelector = "a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])";

export class NavigationController {
  constructor() {
    this.nav = document.querySelector("[data-site-nav]");
    this.menu = document.querySelector("[data-mobile-menu]");
    this.toggle = document.querySelector("[data-menu-toggle]");
    this.open = false;
    this.lastScroll = window.scrollY;
    this.ticking = false;
    this.boundScroll = () => this.onScroll();
    this.boundKey = (event) => this.onKey(event);
    this.toggle?.addEventListener("click", () => this.setMenu(!this.open));
    this.menu?.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => this.setMenu(false)));
    window.addEventListener("scroll", this.boundScroll, { passive: true });
    document.addEventListener("keydown", this.boundKey);
    window.addEventListener("cinematic:route-before", () => this.setMenu(false));
    this.sync();
    this.updateScroll();
  }

  onScroll() {
    if (this.ticking) return;
    this.ticking = true;
    requestAnimationFrame(() => {
      this.updateScroll();
      this.ticking = false;
    });
  }

  updateScroll() {
    const y = window.scrollY;
    this.nav?.classList.toggle("is-compact", y > 46);
    const post = document.querySelector("[data-router-view]")?.dataset.page === "post";
    if (post && innerWidth < 720) {
      if (y > this.lastScroll && y > 110) this.nav?.classList.add("is-hidden");
      if (y < this.lastScroll || y < 42) this.nav?.classList.remove("is-hidden");
    } else this.nav?.classList.remove("is-hidden");
    this.lastScroll = y;
  }

  setMenu(open) {
    if (!this.menu || !this.toggle) return;
    this.open = Boolean(open);
    this.toggle.setAttribute("aria-expanded", String(this.open));
    this.toggle.setAttribute("aria-label", this.open ? "关闭星空菜单" : "打开星空菜单");
    this.menu.setAttribute("aria-hidden", String(!this.open));
    this.menu.classList.toggle("is-open", this.open);
    document.documentElement.classList.toggle("menu-open", this.open);
    if (this.open) this.menu.querySelector(focusableSelector)?.focus();
    else if (document.activeElement && this.menu.contains(document.activeElement)) this.toggle.focus({ preventScroll: true });
  }

  onKey(event) {
    if (!this.open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      this.setMenu(false);
      return;
    }
    if (event.key !== "Tab") return;
    const items = [...this.menu.querySelectorAll(focusableSelector)];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  sync() {
    const path = location.pathname.replace(/\/+$/, "") || "/";
    const page = document.querySelector("[data-router-view]")?.dataset.page || "page";
    if (this.nav) this.nav.dataset.page = page;
    document.querySelectorAll("[data-nav-link]").forEach((link) => {
      const url = new URL(link.href, location.href);
      const active = (path === "/" && url.pathname === "/") || (path !== "/" && url.pathname.replace(/\/+$/, "") === path);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    this.updateScroll();
  }
}
