export const mountArchive = (root, scope, services) => {
  window.dispatchEvent(new CustomEvent("cinematic:scene", { detail: { tone: .46, density: .62 } }));
  const filters = [...root.querySelectorAll("[data-archive-filter]")];
  const items = [...root.querySelectorAll("[data-archive-item]")];
  const years = [...root.querySelectorAll("[data-archive-year]")];
  const search = root.querySelector("[data-archive-search]");
  const count = root.querySelector("[data-archive-count]");
  let activeFilter = "all";
  let query = "";

  const apply = () => {
    let visible = 0;
    items.forEach((item) => {
      const matchesFilter = activeFilter === "all" || item.dataset.category === activeFilter;
      const matchesQuery = !query || item.dataset.searchText.toLocaleLowerCase("zh-CN").includes(query);
      item.hidden = !(matchesFilter && matchesQuery);
      if (!item.hidden) visible += 1;
    });
    years.forEach((year) => { year.hidden = !year.querySelector("[data-archive-item]:not([hidden])"); });
    filters.forEach((button) => {
      const active = button.dataset.archiveFilter === activeFilter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    if (count) count.textContent = `当前显示 ${visible} 篇`;
  };

  filters.forEach((button) => scope.listen(button, "click", () => {
    activeFilter = button.dataset.archiveFilter;
    history.replaceState(history.state, "", activeFilter === "all" ? location.pathname : `#${activeFilter}`);
    apply();
  }));
  scope.listen(search, "input", () => { query = search.value.trim().toLocaleLowerCase("zh-CN"); apply(); });
  const hash = location.hash.slice(1);
  if (filters.some((button) => button.dataset.archiveFilter === hash)) activeFilter = hash;
  apply();

  const view = root.querySelector("[data-archive-stream]");
  root.querySelectorAll("[data-archive-view]").forEach((button) => scope.listen(button, "click", () => {
    const mode = button.dataset.archiveView;
    view.dataset.view = mode;
    root.querySelectorAll("[data-archive-view]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
  }));

  if (services.profile.allows("scrollAnimation") && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-revealed");
      observer.unobserve(entry.target);
    }), { rootMargin: "0px 0px -8%", threshold: .06 });
    scope.observe(observer, items);
  } else items.forEach((item) => item.classList.add("is-revealed"));
};
