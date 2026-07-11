const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
  catch (_) { return fallback; }
};

const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch (_) { return false; }
};

export const LocalLibrary = {
  favorites() {
    return read("xiayu-favorite-posts", []);
  },

  isFavorite(url = location.pathname) {
    return this.favorites().some((item) => item.url === url);
  },

  toggleFavorite(post) {
    const favorites = this.favorites();
    const index = favorites.findIndex((item) => item.url === post.url);
    let favorite = false;
    if (index >= 0) favorites.splice(index, 1);
    else {
      favorites.unshift({ ...post, savedAt: Date.now() });
      favorite = true;
    }
    write("xiayu-favorite-posts", favorites.slice(0, 100));
    window.dispatchEvent(new CustomEvent("cinematic:library", { detail: { type: "favorite", favorite, post } }));
    return favorite;
  },

  recent() {
    return read("xiayu-recent-posts", []);
  },

  addRecent(post) {
    const recent = this.recent().filter((item) => item.url !== post.url);
    recent.unshift({ ...post, visitedAt: Date.now() });
    write("xiayu-recent-posts", recent.slice(0, 12));
    window.dispatchEvent(new CustomEvent("cinematic:library", { detail: { type: "recent", post } }));
  },

  progress(url = location.pathname) {
    const map = read("xiayu-reading-progress", {});
    return map[url] || null;
  },

  saveProgress(url, progress) {
    const map = read("xiayu-reading-progress", {});
    map[url] = { ...progress, updatedAt: Date.now() };
    const entries = Object.entries(map).sort((a, b) => b[1].updatedAt - a[1].updatedAt).slice(0, 60);
    write("xiayu-reading-progress", Object.fromEntries(entries));
  }
};
