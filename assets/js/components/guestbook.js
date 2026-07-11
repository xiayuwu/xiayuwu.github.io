import { showToast } from "../core/toast.js";

const STORAGE_KEY = "xiayu-private-letters-v2";

const readLetters = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch (_) { return []; }
};

export const mountGuestbook = (root, scope) => {
  const form = root.querySelector("[data-letter-form]");
  const list = root.querySelector("[data-saved-letters]");
  const status = root.querySelector("[data-letter-status]");
  if (!form || !list) return;

  const render = () => {
    list.replaceChildren();
    const letters = readLetters().slice(-4).reverse();
    if (!letters.length) {
      const empty = document.createElement("p");
      empty.className = "signal-empty";
      empty.textContent = "还没有本地信件。第一颗星星可以由你点亮。";
      list.appendChild(empty);
      return;
    }
    letters.forEach((letter, index) => {
      const article = document.createElement("article");
      article.className = "saved-signal";
      const number = document.createElement("span");
      number.textContent = String(index + 1).padStart(2, "0");
      const copy = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = letter.name;
      const message = document.createElement("p");
      message.textContent = letter.message;
      copy.append(name, message);
      article.append(number, copy);
      list.appendChild(article);
    });
  };

  scope.listen(form, "submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "匿名旅人").trim();
    const message = String(data.get("message") || "").trim();
    if (!name || !message) return;
    const letters = readLetters();
    letters.push({ name, message, createdAt: Date.now() });
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(letters.slice(-20))); }
    catch (_) { showToast("浏览器没有允许保存这封信", { tone: "error" }); return; }
    form.reset();
    status.textContent = "发送完成：这颗星星只保存在你的浏览器里。";
    showToast("信件已经化作一颗本地星星", { tone: "success" });
    render();
  });
  render();
};
