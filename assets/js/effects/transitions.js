const animate = (target, keyframes, options) => {
  if (!target?.animate) return Promise.resolve();
  return target.animate(keyframes, options).finished.catch(() => {});
};

export class TransitionDirector {
  constructor({ profile }) {
    this.profile = profile;
    this.veil = document.querySelector("[data-transition-veil]");
    this.beam = this.veil?.querySelector("[data-transition-beam]");
    this.label = this.veil?.querySelector("[data-transition-label]");
    this.sharedClone = null;
  }

  capture(trigger) {
    if (!trigger || !this.profile.allows("complexTransition")) return null;
    const source = trigger.querySelector?.("[data-shared-title]") || (trigger.matches?.("[data-shared-title]") ? trigger : null);
    if (!source) return null;
    const rect = source.getBoundingClientRect();
    return { text: source.textContent.trim(), rect, source };
  }

  async leave({ view, trigger, fromPage, shared }) {
    document.documentElement.classList.add("is-transitioning");
    trigger?.classList.add("is-transition-source");
    window.dispatchEvent(new CustomEvent("cinematic:warp", { detail: { active: true, fromPage } }));
    if (this.label) this.label.textContent = shared ? "FOLLOWING SIGNAL" : "CROSSING THE NEBULA";
    if (shared) this.createSharedClone(shared);
    const duration = this.profile.allows("complexTransition") ? 520 : 180;
    this.veil?.classList.add("is-active");
    await Promise.all([
      animate(view, [
        { opacity: 1, transform: "scale(1)", filter: "blur(0px)" },
        { opacity: .2, transform: "scale(.985)", filter: "blur(8px)" }
      ], { duration, easing: "cubic-bezier(.55,0,.2,1)", fill: "forwards" }),
      animate(this.beam, [
        { transform: "translate3d(-115%,0,0) skewX(-12deg)" },
        { transform: "translate3d(115%,0,0) skewX(-12deg)" }
      ], { duration: duration + 160, easing: "cubic-bezier(.65,0,.2,1)", fill: "both" })
    ]);
  }

  async enter({ view, nextPage, shared }) {
    const duration = this.profile.allows("complexTransition") ? 620 : 220;
    const targetTitle = shared ? view?.querySelector("[data-transition-title]") : null;
    if (targetTitle && this.sharedClone) await this.animateSharedTitle(targetTitle, duration);
    const revealTargets = [...(view?.querySelectorAll("[data-route-reveal]") || [])].slice(0, 8);
    await Promise.all([
      animate(view, [
        { opacity: .05, transform: "scale(1.018)", filter: "blur(10px)" },
        { opacity: 1, transform: "scale(1)", filter: "blur(0px)" }
      ], { duration, easing: "cubic-bezier(.18,.72,.18,1)", fill: "both" }),
      ...revealTargets.map((target, index) => animate(target, [
        { opacity: 0, transform: index % 2 ? "translateX(26px)" : "translateY(22px)" },
        { opacity: 1, transform: "none" }
      ], { duration: 420, delay: 100 + index * 55, easing: "cubic-bezier(.2,.75,.2,1)", fill: "both" }))
    ]);
    this.veil?.classList.remove("is-active");
    document.documentElement.classList.remove("is-transitioning");
    this.sharedClone?.remove();
    this.sharedClone = null;
    window.dispatchEvent(new CustomEvent("cinematic:warp", { detail: { active: false, nextPage } }));
  }

  createSharedClone(shared) {
    this.sharedClone = shared.source.cloneNode(true);
    Object.assign(this.sharedClone.style, {
      position: "fixed",
      zIndex: "1002",
      left: `${shared.rect.left}px`,
      top: `${shared.rect.top}px`,
      width: `${shared.rect.width}px`,
      margin: "0",
      pointerEvents: "none",
      color: "var(--ink-bright)",
      transformOrigin: "left top"
    });
    this.sharedClone.classList.add("shared-title-clone");
    document.body.appendChild(this.sharedClone);
  }

  async animateSharedTitle(target, duration) {
    const targetRect = target.getBoundingClientRect();
    const sourceRect = this.sharedClone.getBoundingClientRect();
    target.style.visibility = "hidden";
    await animate(this.sharedClone, [
      { transform: "translate3d(0,0,0) scale(1)", opacity: 1 },
      {
        transform: `translate3d(${targetRect.left - sourceRect.left}px,${targetRect.top - sourceRect.top}px,0) scale(${targetRect.width / Math.max(sourceRect.width, 1)})`,
        opacity: .95
      }
    ], { duration, easing: "cubic-bezier(.2,.72,.18,1)", fill: "forwards" });
    target.style.visibility = "";
  }

  reset() {
    this.veil?.classList.remove("is-active");
    document.documentElement.classList.remove("is-transitioning");
    this.sharedClone?.remove();
    this.sharedClone = null;
  }
}
