const isModifiedClick = (event) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

export class CinematicRouter extends EventTarget {
  constructor({ selector = "[data-router-view]", transitions, beforeSwap, afterSwap, onError }) {
    super();
    this.selector = selector;
    this.transitions = transitions;
    this.beforeSwap = beforeSwap;
    this.afterSwap = afterSwap;
    this.onError = onError;
    this.active = false;
    this.abortController = null;
    this.boundClick = (event) => this.handleClick(event);
    this.boundPopState = (event) => this.handlePopState(event);
  }

  start() {
    if (!("fetch" in window) || !("DOMParser" in window)) return;
    history.scrollRestoration = "manual";
    history.replaceState({ ...(history.state || {}), xiayu: true, scrollY: window.scrollY }, "", location.href);
    document.addEventListener("click", this.boundClick);
    window.addEventListener("popstate", this.boundPopState);
  }

  stop() {
    document.removeEventListener("click", this.boundClick);
    window.removeEventListener("popstate", this.boundPopState);
    this.abortController?.abort();
  }

  handleClick(event) {
    const anchor = event.target.closest("a[href]");
    if (!anchor || event.defaultPrevented || event.button !== 0 || isModifiedClick(event)) return;
    if (anchor.target === "_blank" || anchor.hasAttribute("download") || anchor.dataset.noRouter !== undefined) return;
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search) {
      if (url.hash) return;
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    event.preventDefault();
    this.navigate(url, { trigger: anchor, historyMode: "push" });
  }

  handlePopState(event) {
    const url = new URL(location.href);
    this.navigate(url, { historyMode: "pop", restoreY: Number(event.state?.scrollY || 0) });
  }

  async navigate(urlInput, { trigger = null, historyMode = "push", restoreY = 0 } = {}) {
    if (this.active) return;
    const url = urlInput instanceof URL ? urlInput : new URL(urlInput, location.href);
    this.active = true;
    this.abortController?.abort();
    this.abortController = new AbortController();
    const currentView = document.querySelector(this.selector);
    const fromPage = currentView?.dataset.page || "page";
    const shared = this.transitions?.capture(trigger);
    try {
      if (historyMode === "push") {
        history.replaceState({ ...(history.state || {}), xiayu: true, scrollY: window.scrollY }, "", location.href);
      }
      this.dispatchEvent(new CustomEvent("before", { detail: { url, trigger, fromPage } }));
      await this.transitions?.leave({ view: currentView, trigger, fromPage, shared });
      const response = await fetch(url.href, {
        signal: this.abortController.signal,
        headers: { "X-Xiayu-Transition": "cinematic" }
      });
      if (!response.ok) throw new Error(`页面请求失败：${response.status}`);
      const html = await response.text();
      const nextDocument = new DOMParser().parseFromString(html, "text/html");
      const nextView = nextDocument.querySelector(this.selector);
      if (!nextView) throw new Error("新页面缺少可替换的内容容器");
      const nextPage = nextView.dataset.page || "page";
      await this.beforeSwap?.({ fromPage, nextPage, url });
      currentView.replaceWith(document.importNode(nextView, true));
      this.updateHead(nextDocument);
      document.body.className = nextDocument.body.className;
      if (historyMode === "push") history.pushState({ xiayu: true, scrollY: 0 }, "", url.href);
      await this.afterSwap?.({ fromPage, nextPage, url });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      this.restoreScroll(url, historyMode === "pop" ? restoreY : 0);
      const mountedView = document.querySelector(this.selector);
      await this.transitions?.enter({ view: mountedView, fromPage, nextPage, shared });
      this.dispatchEvent(new CustomEvent("after", { detail: { url, fromPage, nextPage } }));
      this.focusView(mountedView);
    } catch (error) {
      if (error.name === "AbortError") return;
      console.error("Cinematic navigation failed", error);
      this.transitions?.reset();
      this.onError?.(error, url);
    } finally {
      this.active = false;
    }
  }

  updateHead(nextDocument) {
    document.title = nextDocument.title;
    [
      "meta[name='description']",
      "meta[property='og:title']",
      "meta[property='og:description']",
      "meta[property='og:url']",
      "meta[property='og:image']",
      "meta[name='twitter:title']",
      "meta[name='twitter:description']",
      "meta[name='twitter:image']",
      "link[rel='canonical']"
    ].forEach((selector) => {
      const current = document.head.querySelector(selector);
      const next = nextDocument.head.querySelector(selector);
      if (current && next) current.replaceWith(document.importNode(next, true));
      else if (!current && next) document.head.appendChild(document.importNode(next, true));
      else if (current && !next) current.remove();
    });
  }

  restoreScroll(url, restoreY) {
    if (restoreY > 0) {
      window.scrollTo(0, restoreY);
      return;
    }
    if (url.hash) {
      document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView();
      return;
    }
    window.scrollTo(0, 0);
  }

  focusView(view) {
    const target = view?.querySelector("h1, [data-route-focus]") || view;
    if (!target) return;
    const hadTabIndex = target.hasAttribute("tabindex");
    if (!hadTabIndex) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    if (!hadTabIndex) target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
  }
}
