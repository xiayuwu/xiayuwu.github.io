const waitForImage = async (image) => {
  if (image.complete && image.naturalWidth) return;
  await new Promise((resolve, reject) => {
    image.addEventListener("load", resolve, { once: true });
    image.addEventListener("error", reject, { once: true });
  }).catch(() => {});
  await image.decode?.().catch(() => {});
};

export class CinematicLightbox {
  constructor(profile) {
    this.profile = profile;
    this.dialog = document.querySelector("[data-lightbox]");
    this.image = this.dialog?.querySelector("[data-lightbox-image]");
    this.caption = this.dialog?.querySelector("[data-lightbox-caption]");
    this.indexLabel = this.dialog?.querySelector("[data-lightbox-index]");
    this.items = [];
    this.index = 0;
    this.source = null;
    this.clone = null;
    this.closing = false;
    this.touchStart = null;
    if (!this.dialog) return;
    document.addEventListener("click", (event) => this.handleClick(event));
    document.addEventListener("keydown", (event) => this.handleKey(event));
    this.dialog.addEventListener("cancel", (event) => { event.preventDefault(); this.close(); });
    this.dialog.addEventListener("click", (event) => { if (event.target === this.dialog) this.close(); });
    this.dialog.querySelector("[data-lightbox-close]")?.addEventListener("click", () => this.close());
    this.dialog.querySelector("[data-lightbox-previous]")?.addEventListener("click", () => this.show(this.index - 1, -1));
    this.dialog.querySelector("[data-lightbox-next]")?.addEventListener("click", () => this.show(this.index + 1, 1));
    this.dialog.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch") this.touchStart = { x: event.clientX, y: event.clientY };
    }, { passive: true });
    this.dialog.addEventListener("pointerup", (event) => this.handleSwipe(event), { passive: true });
    window.addEventListener("cinematic:route-before", () => this.close(true));
  }

  handleClick(event) {
    const trigger = event.target.closest("[data-gallery-item], .post-content img");
    if (!trigger) return;
    event.preventDefault();
    const gallery = trigger.closest("[data-gallery]");
    const nodes = gallery
      ? [...gallery.querySelectorAll("[data-gallery-item]")]
      : [...trigger.closest("[data-post-content]")?.querySelectorAll("img") || [trigger]];
    this.items = nodes.map((node) => {
      const image = node.matches("img") ? node : node.querySelector("img");
      return {
        node,
        image,
        src: node.dataset.lightboxSrc || image?.dataset.fullSrc || image?.currentSrc || image?.src,
        title: node.dataset.lightboxTitle || image?.alt || "星海记忆"
      };
    }).filter((item) => item.src);
    const index = this.items.findIndex((item) => item.node === trigger || item.image === trigger);
    this.open(Math.max(0, index));
  }

  async open(index) {
    if (!this.items.length) return;
    this.index = index;
    this.source = this.items[index].image;
    this.dialog.showModal();
    document.documentElement.classList.add("lightbox-open");
    await this.show(index, 0, true);
    this.dialog.querySelector("[data-lightbox-close]")?.focus({ preventScroll: true });
  }

  async show(index, direction = 0, opening = false) {
    if (!this.items.length) return;
    this.index = (index + this.items.length) % this.items.length;
    const item = this.items[this.index];
    const previousSource = this.source;
    this.source = item.image;
    const oldImage = this.image.cloneNode();
    if (!opening && this.image.src) {
      oldImage.className = "lightbox-ghost-image";
      this.image.parentElement.appendChild(oldImage);
      oldImage.animate([
        { opacity: 1, transform: "translateX(0)" },
        { opacity: 0, transform: `translateX(${direction < 0 ? 34 : -34}px)` }
      ], { duration: 260, easing: "ease", fill: "forwards" }).finished.finally(() => oldImage.remove());
    }
    this.image.style.opacity = "0";
    this.image.src = item.src;
    this.image.alt = item.title;
    this.caption.textContent = item.title;
    this.indexLabel.textContent = `${String(this.index + 1).padStart(2, "0")} / ${String(this.items.length).padStart(2, "0")}`;
    await waitForImage(this.image);
    if (opening && previousSource && this.profile.allows("complexTransition")) await this.sharedOpen(previousSource);
    else await this.image.animate([
      { opacity: 0, transform: `translateX(${direction * 32}px) scale(.985)` },
      { opacity: 1, transform: "none" }
    ], { duration: 360, easing: "cubic-bezier(.2,.75,.2,1)", fill: "forwards" }).finished.catch(() => {});
    this.image.style.opacity = "";
    this.preload(this.index + 1);
    this.preload(this.index - 1);
  }

  async sharedOpen(source) {
    const from = source.getBoundingClientRect();
    const to = this.image.getBoundingClientRect();
    this.clone = source.cloneNode(true);
    this.clone.alt = "";
    this.clone.setAttribute("aria-hidden", "true");
    this.clone.className = "lightbox-shared-clone";
    Object.assign(this.clone.style, {
      left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`
    });
    document.body.appendChild(this.clone);
    this.image.style.visibility = "hidden";
    await this.clone.animate([
      { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, borderRadius: getComputedStyle(source).borderRadius },
      { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius: "2px" }
    ], { duration: 520, easing: "cubic-bezier(.2,.75,.2,1)", fill: "forwards" }).finished.catch(() => {});
    this.image.style.visibility = "";
    this.image.style.opacity = "1";
    this.clone.remove();
    this.clone = null;
  }

  async close(immediate = false) {
    if (!this.dialog.open || this.closing) return;
    this.closing = true;
    const sourceConnected = this.source?.isConnected;
    if (!immediate && sourceConnected && this.profile.allows("complexTransition")) {
      const from = this.image.getBoundingClientRect();
      const to = this.source.getBoundingClientRect();
      const clone = this.image.cloneNode(true);
      clone.alt = "";
      clone.setAttribute("aria-hidden", "true");
      clone.className = "lightbox-shared-clone";
      Object.assign(clone.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
      document.body.appendChild(clone);
      this.image.style.opacity = "0";
      await clone.animate([
        { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, opacity: 1 },
        { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, opacity: .75 }
      ], { duration: 420, easing: "cubic-bezier(.45,0,.2,1)", fill: "forwards" }).finished.catch(() => {});
      clone.remove();
    }
    this.dialog.close();
    this.image.removeAttribute("src");
    this.image.style.opacity = "";
    document.documentElement.classList.remove("lightbox-open");
    (this.source?.closest?.("button, a, [tabindex]") || this.source)?.focus?.({ preventScroll: true });
    this.closing = false;
  }

  handleKey(event) {
    if (!this.dialog.open) return;
    if (event.key === "ArrowLeft") { event.preventDefault(); this.show(this.index - 1, -1); }
    if (event.key === "ArrowRight") { event.preventDefault(); this.show(this.index + 1, 1); }
    if (event.key === "Escape") { event.preventDefault(); this.close(); }
  }

  handleSwipe(event) {
    if (!this.touchStart || event.pointerType !== "touch") return;
    const dx = event.clientX - this.touchStart.x;
    const dy = event.clientY - this.touchStart.y;
    this.touchStart = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    this.show(this.index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  }

  preload(index) {
    if (!this.items.length) return;
    const item = this.items[(index + this.items.length) % this.items.length];
    const image = new Image();
    image.src = item.src;
  }
}
