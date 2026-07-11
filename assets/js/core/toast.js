let timer = 0;

export const showToast = (message, { tone = "info", duration = 2600 } = {}) => {
  const region = document.querySelector("[data-toast-region]");
  const toast = region?.querySelector("[data-toast]");
  if (!region || !toast) return;
  window.clearTimeout(timer);
  toast.textContent = message;
  toast.dataset.tone = tone;
  region.classList.add("is-visible");
  timer = window.setTimeout(() => region.classList.remove("is-visible"), duration);
};
