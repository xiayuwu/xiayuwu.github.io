import { showToast } from "../core/toast.js";

const normalize = (value) => String(value || "").toLocaleLowerCase("zh-CN");

export class SearchPalette {
  constructor() {
    this.dialog = document.querySelector("[data-search-palette]");
    this.input = this.dialog?.querySelector("[data-search-input]");
    this.results = this.dialog?.querySelector("[data-search-results]");
    this.summary = this.dialog?.querySelector("[data-search-summary]");
    this.data = [];
    this.loading = null;
    this.activeIndex = -1;
    this.lastTrigger = null;
    this.openers = [...document.querySelectorAll("[data-search-open]")];
    this.openers.forEach((button) => button.addEventListener("click", () => this.open(button)));
    this.dialog?.querySelector("[data-search-close]")?.addEventListener("click", () => this.close());
    this.dialog?.addEventListener("click", (event) => { if (event.target === this.dialog) this.close(); });
    this.dialog?.addEventListener("close", () => this.lastTrigger?.focus({ preventScroll: true }));
    this.input?.addEventListener("input", () => this.render(this.input.value));
    this.input?.addEventListener("keydown", (event) => this.onInputKey(event));
    document.addEventListener("keydown", (event) => this.onGlobalKey(event));
    window.addEventListener("cinematic:route-before", () => this.close());
  }

  async load() {
    if (this.data.length) return this.data;
    if (this.loading) return this.loading;
    this.loading = fetch(this.dialog?.dataset.indexUrl || "/search.json", { headers: { Accept: "application/json" } })
      .then((response) => {
        if (!response.ok) throw new Error(`Search index ${response.status}`);
        return response.json();
      })
      .then((data) => {
        this.data = Array.isArray(data) ? data : [];
        return this.data;
      })
      .catch((error) => {
        console.error(error);
        showToast("搜索索引暂时没有回应", { tone: "error" });
        return [];
      })
      .finally(() => { this.loading = null; });
    return this.loading;
  }

  async open(trigger) {
    if (!this.dialog || this.dialog.open) return;
    this.lastTrigger = trigger;
    this.dialog.showModal();
    this.input.value = "";
    this.results.replaceChildren();
    this.summary.textContent = "正在连接文章星图…";
    this.input.focus();
    await this.load();
    this.summary.textContent = `可搜索 ${this.data.length} 篇文章 · Ctrl / ⌘ + K`;
  }

  close() {
    if (this.dialog?.open) this.dialog.close();
  }

  onGlobalKey(event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "k") {
      event.preventDefault();
      this.dialog?.open ? this.close() : this.open(document.querySelector("[data-search-open]"));
    }
    if (event.key === "Escape" && this.dialog?.open) this.close();
  }

  onInputKey(event) {
    const links = [...this.results.querySelectorAll("[data-search-result]")];
    if (!links.length) return;
    if (!["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Enter") {
      if (this.activeIndex < 0) this.activeIndex = 0;
      links[this.activeIndex]?.click();
      return;
    }
    this.activeIndex = event.key === "ArrowDown"
      ? (this.activeIndex + 1) % links.length
      : (this.activeIndex - 1 + links.length) % links.length;
    links.forEach((link, index) => {
      link.classList.toggle("is-active", index === this.activeIndex);
      link.setAttribute("aria-selected", String(index === this.activeIndex));
    });
    links[this.activeIndex].scrollIntoView({ block: "nearest" });
  }

  render(query) {
    this.results.replaceChildren();
    this.activeIndex = -1;
    const keyword = normalize(query).trim();
    if (!keyword) {
      this.summary.textContent = `可搜索 ${this.data.length} 篇文章 · 输入标题、正文、标签或分类`;
      return;
    }
    const tokens = keyword.split(/\s+/).filter(Boolean);
    const matches = this.data
      .map((item) => {
        const haystack = normalize(`${item.title} ${item.description} ${item.content} ${(item.tags || []).join(" ")} ${item.category}`);
        const score = tokens.reduce((total, token) => {
          if (!haystack.includes(token)) return -1000;
          if (normalize(item.title).includes(token)) return total + 8;
          if (normalize(item.category).includes(token) || normalize((item.tags || []).join(" ")).includes(token)) return total + 4;
          return total + 1;
        }, 0);
        return { item, score };
      })
      .filter((entry) => entry.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
    this.summary.textContent = matches.length ? `找到 ${matches.length} 个相关信号` : "这片星域里暂时没有相关内容";
    matches.forEach(({ item }, index) => this.results.appendChild(this.createResult(item, tokens, index)));
  }

  createResult(item, tokens, index) {
    const link = document.createElement("a");
    link.href = item.url;
    link.id = `search-result-${index}`;
    link.className = "palette-result";
    link.dataset.searchResult = "";
    link.dataset.articleLink = "";
    link.setAttribute("role", "option");
    link.setAttribute("aria-selected", "false");
    const meta = document.createElement("div");
    meta.className = "palette-result-meta";
    const time = document.createElement("time");
    time.textContent = item.date;
    const category = document.createElement("span");
    category.textContent = item.category || "星海随笔";
    meta.append(time, category);
    const copy = document.createElement("div");
    const title = document.createElement("strong");
    this.appendHighlighted(title, item.title, tokens);
    const description = document.createElement("p");
    this.appendHighlighted(description, item.description || "一则尚未展开的星海短笺。", tokens);
    copy.append(title, description);
    const arrow = document.createElement("b");
    arrow.textContent = "↗";
    link.append(meta, copy, arrow);
    return link;
  }

  appendHighlighted(target, text, tokens) {
    const source = String(text || "");
    if (!tokens.length) {
      target.textContent = source;
      return;
    }
    const pattern = new RegExp(`(${tokens.map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "ig");
    source.split(pattern).forEach((part) => {
      if (tokens.some((token) => normalize(part) === token)) {
        const mark = document.createElement("mark");
        mark.textContent = part;
        target.appendChild(mark);
      } else target.appendChild(document.createTextNode(part));
    });
  }
}
