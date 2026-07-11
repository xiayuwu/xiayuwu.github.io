const MOTION_LEVELS = ["full", "standard", "minimal", "off"];

export class PerformanceProfile extends EventTarget {
  constructor() {
    super();
    this.reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    this.saveData = Boolean(navigator.connection?.saveData);
    this.memory = Number(navigator.deviceMemory || 4);
    this.cores = Number(navigator.hardwareConcurrency || 4);
    this.userMotion = this.readMotion();
    this.tier = this.detectTier();
    this.apply();
    this.reducedQuery.addEventListener?.("change", () => {
      this.tier = this.detectTier();
      this.apply();
      this.dispatchEvent(new CustomEvent("change", { detail: this.snapshot() }));
    });
  }

  readMotion() {
    try {
      const stored = localStorage.getItem("xiayu-motion-level");
      return MOTION_LEVELS.includes(stored) ? stored : "standard";
    } catch (_) { return "standard"; }
  }

  detectTier() {
    if (this.reducedQuery.matches || this.userMotion === "off" || this.saveData) return "static";
    if (!this.finePointer.matches || this.memory <= 4 || this.cores <= 4) return "compact";
    if (this.userMotion === "minimal") return "compact";
    if (this.userMotion === "full" && this.memory >= 8 && this.cores >= 8) return "full";
    return "standard";
  }

  setMotion(level) {
    if (!MOTION_LEVELS.includes(level)) return;
    this.userMotion = level;
    try { localStorage.setItem("xiayu-motion-level", level); } catch (_) {}
    this.tier = this.detectTier();
    this.apply();
    const detail = this.snapshot();
    this.dispatchEvent(new CustomEvent("change", { detail }));
    window.dispatchEvent(new CustomEvent("cinematic:motion", { detail }));
  }

  allows(feature) {
    const table = {
      cursor: ["full", "standard"],
      trail: ["full", "standard"],
      tilt: ["full"],
      parallax: ["full", "standard"],
      meteors: ["full", "standard", "compact"],
      complexTransition: ["full", "standard"],
      scrollAnimation: ["full", "standard", "compact"]
    };
    return (table[feature] || []).includes(this.tier);
  }

  snapshot() {
    return {
      tier: this.tier,
      motion: this.userMotion,
      reduced: this.reducedQuery.matches,
      finePointer: this.finePointer.matches,
      saveData: this.saveData
    };
  }

  apply() {
    document.documentElement.dataset.performance = this.tier;
    document.documentElement.dataset.motion = this.userMotion;
  }
}
