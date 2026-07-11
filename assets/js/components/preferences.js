export class PreferencePanel {
  constructor(profile, theme) {
    this.profile = profile;
    this.theme = theme;
    this.dialog = document.querySelector("[data-preferences]");
    this.openers = [...document.querySelectorAll("[data-preferences-open]")];
    this.closeButton = this.dialog?.querySelector("[data-preferences-close]");
    this.openers.forEach((button) => button.addEventListener("click", () => this.open(button)));
    this.closeButton?.addEventListener("click", () => this.dialog.close());
    this.dialog?.addEventListener("click", (event) => { if (event.target === this.dialog) this.dialog.close(); });
    this.dialog?.querySelectorAll("[data-motion-level]").forEach((button) => {
      button.addEventListener("click", () => {
        this.profile.setMotion(button.dataset.motionLevel);
        this.sync();
      });
    });
    this.dialog?.querySelectorAll("[data-theme-choice]").forEach((button) => {
      button.addEventListener("click", () => this.theme.set(button.dataset.themeChoice, { origin: button, animate: true }));
    });
    this.sync();
  }

  open(origin) {
    if (!this.dialog) return;
    this.returnFocus = origin;
    this.dialog.showModal();
    this.dialog.querySelector("[data-motion-level].is-active, button")?.focus();
  }

  sync() {
    this.dialog?.querySelectorAll("[data-motion-level]").forEach((button) => {
      const active = button.dataset.motionLevel === this.profile.userMotion;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }
}
