export const mountNotFound = (root, scope) => {
  window.dispatchEvent(new CustomEvent("cinematic:scene", { detail: { tone: .88, density: .92 } }));
  const data = root.querySelector("[data-random-posts]");
  let posts = [];
  try { posts = JSON.parse(data?.textContent || "[]"); } catch (_) {}
  const button = root.querySelector("[data-random-post]");
  scope.listen(button, "click", () => {
    if (!posts.length) return;
    const target = posts[Math.floor(Math.random() * posts.length)];
    window.dispatchEvent(new CustomEvent("cinematic:navigate", { detail: { url: target.url, trigger: button } }));
  });
};
