export const mountAbout = (root, scope, services) => {
  window.dispatchEvent(new CustomEvent("cinematic:scene", { detail: { tone: .68, density: .48 } }));
  const fragments = [...root.querySelectorAll("[data-memory-fragment]")];
  if (!services.profile.allows("scrollAnimation") || !("IntersectionObserver" in window)) {
    fragments.forEach((fragment) => fragment.classList.add("is-revealed"));
    return;
  }
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("is-revealed");
    observer.unobserve(entry.target);
  }), { rootMargin: "0px 0px -10%", threshold: .1 });
  scope.observe(observer, fragments);
};
