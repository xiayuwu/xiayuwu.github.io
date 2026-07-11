export const mountGeneric = (root, scope, services) => {
  const items = [...root.querySelectorAll("[data-reveal]")];
  if (!services.profile.allows("scrollAnimation") || !("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-revealed"));
    return;
  }
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("is-revealed");
    observer.unobserve(entry.target);
  }), { threshold: .08, rootMargin: "0px 0px -8%" });
  scope.observe(observer, items);
};
