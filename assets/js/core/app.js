import { createRouteScope } from "./lifecycle.js";
import { PerformanceProfile } from "./performance.js";
import { CinematicRouter } from "./router.js";
import { showToast } from "./toast.js";
import { TransitionDirector } from "../effects/transitions.js";
import { CinematicStarfield } from "../effects/starfield.js";
import { CinematicCursor } from "../effects/cursor.js";
import { ThemeController } from "../components/theme.js";
import { NavigationController } from "../components/navigation.js";
import { PreferencePanel } from "../components/preferences.js";
import { SearchPalette } from "../components/search.js";
import { MusicPlayer } from "../components/music-player.js";
import { CinematicLightbox } from "../components/lightbox.js";
import { mountArticleReader } from "../components/article-reader.js";
import { mountGuestbook } from "../components/guestbook.js";
import { mountHome } from "../pages/home.js";
import { mountArchive } from "../pages/archive.js";
import { mountAbout } from "../pages/about.js";
import { mountNotFound } from "../pages/not-found.js";
import { mountGeneric } from "../pages/generic.js";

class CinematicApp {
  constructor() {
    this.profile = new PerformanceProfile();
    this.theme = new ThemeController(this.profile);
    this.navigation = new NavigationController();
    this.preferences = new PreferencePanel(this.profile, this.theme);
    this.search = new SearchPalette();
    this.music = new MusicPlayer(this.profile);
    this.lightbox = new CinematicLightbox(this.profile);
    this.starfield = new CinematicStarfield(document.querySelector("[data-universe-canvas]"), this.profile);
    this.cursor = new CinematicCursor(this.profile);
    this.transitions = new TransitionDirector({ profile: this.profile });
    this.routeScope = null;
    this.router = new CinematicRouter({
      selector: "[data-router-view]",
      transitions: this.transitions,
      beforeSwap: () => this.unmountPage(),
      afterSwap: () => this.mountPage(),
      onError: (error, url) => this.showRouteError(error, url)
    });
    this.bindRouter();
    this.mountPage();
    this.router.start();
    this.finishLoading();
    document.documentElement.classList.add("cinematic-ready");
    window.__xiayuCinematicApp = this;
  }

  bindRouter() {
    this.router.addEventListener("before", (event) => window.dispatchEvent(new CustomEvent("cinematic:route-before", { detail: event.detail })));
    this.router.addEventListener("after", (event) => {
      this.navigation.sync();
      window.dispatchEvent(new CustomEvent("cinematic:route-after", { detail: event.detail }));
      document.querySelector("[data-route-announcer]").textContent = `已进入：${document.title}`;
    });
    window.addEventListener("cinematic:navigate", (event) => {
      const url = new URL(event.detail?.url, location.href);
      this.router.navigate(url, { trigger: event.detail?.trigger, historyMode: "push" });
    });
  }

  mountPage() {
    this.unmountPage();
    const root = document.querySelector("[data-router-view]");
    if (!root) return;
    const page = root.dataset.page || "page";
    this.routeScope = createRouteScope(page);
    const services = { profile: this.profile, theme: this.theme, router: this.router, app: this };
    if (page === "home") {
      mountHome(root, this.routeScope, services);
      mountGuestbook(root, this.routeScope);
    } else if (page === "post") mountArticleReader(root, this.routeScope, this.profile);
    else if (page === "archive") mountArchive(root, this.routeScope, services);
    else if (page === "about") mountAbout(root, this.routeScope, services);
    else if (page === "not-found") mountNotFound(root, this.routeScope, services);
    else mountGeneric(root, this.routeScope, services);
    this.navigation.sync();
    document.documentElement.dataset.page = page;
    this.syncThemeColor(page);
  }

  unmountPage() {
    this.routeScope?.destroy();
    this.routeScope = null;
  }

  syncThemeColor(page) {
    const quiet = page === "post";
    document.documentElement.classList.toggle("reading-mode", quiet);
    if (!quiet) window.dispatchEvent(new CustomEvent("cinematic:scene", { detail: { tone: .32, density: .75 } }));
  }

  finishLoading() {
    const loader = document.querySelector("[data-cinematic-loader]");
    if (!loader) return;
    let visited = false;
    try { visited = sessionStorage.getItem("xiayu-cinematic-loaded") === "1"; } catch (_) {}
    const hide = () => {
      loader.classList.add(visited ? "is-skipped" : "is-complete");
      try { sessionStorage.setItem("xiayu-cinematic-loaded", "1"); } catch (_) {}
      window.clearTimeout(window.__xiayuBootTimer);
    };
    if (visited) requestAnimationFrame(hide);
    else if (document.readyState === "complete") hide();
    else window.addEventListener("load", hide, { once: true });
    window.setTimeout(hide, visited ? 450 : 1900);
  }

  showRouteError(error, url) {
    const dialog = document.querySelector("[data-route-error]");
    if (!dialog) {
      location.assign(url.href);
      return;
    }
    dialog.querySelector("[data-route-error-message]").textContent = error.message || "页面信号暂时中断";
    const retry = dialog.querySelector("[data-route-retry]");
    retry.onclick = () => { dialog.close(); this.router.navigate(url, { historyMode: "push" }); };
    dialog.querySelector("[data-route-hard-load]").href = url.href;
    dialog.showModal();
    showToast("页面切换失败，已为你保留当前位置", { tone: "error" });
  }
}

try {
  new CinematicApp();
} catch (error) {
  console.error("Cinematic app failed to start", error);
  document.documentElement.classList.add("cinematic-failed");
  const loader = document.querySelector("[data-cinematic-loader]");
  loader?.classList.add("has-error");
  const message = loader?.querySelector("[data-loader-error]");
  if (message) message.hidden = false;
}
