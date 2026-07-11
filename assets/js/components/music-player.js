import { showToast } from "../core/toast.js";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const formatTime = (seconds) => {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(Math.floor(safe % 60)).padStart(2, "0")}`;
};

export class MusicPlayer {
  constructor(profile) {
    this.profile = profile;
    this.root = document.querySelector("[data-music-player]");
    this.playlistNode = this.root?.querySelector("[data-music-playlist]");
    this.tracks = this.readPlaylist();
    this.index = 0;
    this.audio = null;
    this.expanded = false;
    this.mutedVolume = .56;
    this.elements = {};
    if (!this.root || !this.tracks.length) return;
    this.cacheElements();
    this.restorePreferences();
    this.bind();
    this.renderTrack();
    this.renderState();
  }

  readPlaylist() {
    try { return JSON.parse(this.playlistNode?.textContent || "[]"); }
    catch (_) { return []; }
  }

  cacheElements() {
    const find = (selector) => this.root.querySelector(selector);
    this.elements = {
      toggles: [...this.root.querySelectorAll("[data-music-toggle]")],
      quick: document.querySelector("[data-music-quick]"),
      expand: find("[data-music-expand]"),
      previous: find("[data-music-previous]"),
      next: find("[data-music-next]"),
      mute: find("[data-music-mute]"),
      volume: find("[data-music-volume]"),
      seek: find("[data-music-seek]"),
      progress: find("[data-music-progress]"),
      current: find("[data-music-current]"),
      duration: find("[data-music-duration]"),
      title: find("[data-music-title]"),
      artist: find("[data-music-artist]"),
      cover: find("[data-music-cover]"),
      state: find("[data-music-state]")
    };
  }

  restorePreferences() {
    try {
      this.expanded = localStorage.getItem("xiayu-player-expanded") === "1";
      this.index = clamp(Number(localStorage.getItem("xiayu-track-index") || 0), 0, this.tracks.length - 1);
      const volume = clamp(Number(localStorage.getItem("xiayu-volume") || this.root.dataset.defaultVolume || .56), 0, 1);
      this.elements.volume.value = String(Math.round(volume * 100));
      this.mutedVolume = volume || .56;
    } catch (_) {}
  }

  ensureAudio() {
    if (this.audio) return this.audio;
    this.audio = new Audio();
    this.audio.preload = "none";
    this.audio.volume = Number(this.elements.volume.value) / 100;
    this.audio.addEventListener("play", () => this.renderState());
    this.audio.addEventListener("pause", () => this.renderState());
    this.audio.addEventListener("timeupdate", () => this.renderProgress());
    this.audio.addEventListener("loadedmetadata", () => this.renderProgress());
    this.audio.addEventListener("ended", () => this.next());
    this.audio.addEventListener("waiting", () => this.setStatus("正在接收音频信号…"));
    this.audio.addEventListener("playing", () => this.setStatus("正在播放"));
    this.audio.addEventListener("error", () => {
      this.setStatus("音频加载失败");
      showToast("音乐信号暂时中断，请稍后重试", { tone: "error" });
    });
    this.loadTrack(false);
    return this.audio;
  }

  bind() {
    this.elements.toggles.forEach((button) => button.addEventListener("click", () => this.toggle()));
    this.elements.quick?.addEventListener("click", () => this.toggle());
    this.elements.expand?.addEventListener("click", () => this.setExpanded(!this.expanded));
    this.elements.previous?.addEventListener("click", () => this.previous());
    this.elements.next?.addEventListener("click", () => this.next());
    this.elements.mute?.addEventListener("click", () => this.toggleMute());
    this.elements.volume?.addEventListener("input", () => this.setVolume(Number(this.elements.volume.value) / 100));
    this.elements.seek?.addEventListener("pointerdown", (event) => this.seekFromPointer(event));
    this.elements.seek?.addEventListener("keydown", (event) => this.seekFromKeyboard(event));
    window.addEventListener("pagehide", () => this.rememberPosition());
  }

  async toggle() {
    const audio = this.ensureAudio();
    try {
      if (audio.paused) await audio.play();
      else audio.pause();
    } catch (error) {
      console.warn(error);
      showToast("浏览器暂时阻止了播放，请再点一次", { tone: "error" });
    }
  }

  previous() {
    if (this.tracks.length === 1) {
      const audio = this.ensureAudio();
      audio.currentTime = 0;
      return;
    }
    this.changeTrack((this.index - 1 + this.tracks.length) % this.tracks.length);
  }

  next() {
    if (this.tracks.length === 1) {
      const audio = this.ensureAudio();
      audio.currentTime = 0;
      if (!audio.paused) audio.play().catch(() => {});
      return;
    }
    this.changeTrack((this.index + 1) % this.tracks.length);
  }

  async changeTrack(index) {
    const wasPlaying = this.audio && !this.audio.paused;
    this.index = index;
    try { localStorage.setItem("xiayu-track-index", String(index)); } catch (_) {}
    this.renderTrack();
    this.loadTrack(wasPlaying);
    if (wasPlaying) {
      try { await this.audio.play(); } catch (_) {}
    }
  }

  loadTrack(autoplay) {
    const audio = this.ensureAudio();
    const track = this.tracks[this.index];
    if (audio.src !== new URL(track.src, location.href).href) {
      audio.src = track.src;
      audio.load();
    }
    if (autoplay) audio.play().catch(() => {});
  }

  renderTrack() {
    const track = this.tracks[this.index];
    this.root.dataset.trackIndex = String(this.index);
    this.elements.title.textContent = track.title;
    this.elements.artist.textContent = track.artist;
    this.elements.cover.src = track.cover;
    this.elements.cover.alt = `${track.title} 封面`;
    this.elements.duration.textContent = formatTime(Number(track.duration));
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.artist, artwork: [{ src: track.cover }] });
      navigator.mediaSession.setActionHandler("play", () => this.toggle());
      navigator.mediaSession.setActionHandler("pause", () => this.toggle());
      navigator.mediaSession.setActionHandler("previoustrack", () => this.previous());
      navigator.mediaSession.setActionHandler("nexttrack", () => this.next());
    }
  }

  renderState() {
    const playing = Boolean(this.audio && !this.audio.paused);
    this.root.classList.toggle("is-playing", playing);
    this.elements.toggles.forEach((button) => {
      button.setAttribute("aria-pressed", String(playing));
      button.setAttribute("aria-label", playing ? "暂停背景音乐" : "播放背景音乐");
    });
    this.elements.quick?.setAttribute("aria-pressed", String(playing));
    this.elements.quick?.setAttribute("aria-label", playing ? "暂停背景音乐" : "播放背景音乐");
    this.setStatus(playing ? "正在播放" : "音乐已暂停");
    this.setExpanded(this.expanded, false);
  }

  renderProgress() {
    if (!this.audio) return;
    const fallback = Number(this.tracks[this.index].duration || 1);
    const duration = Number.isFinite(this.audio.duration) ? this.audio.duration : fallback;
    const ratio = clamp(this.audio.currentTime / Math.max(duration, 1), 0, 1);
    this.elements.progress.style.transform = `scaleX(${ratio})`;
    this.elements.seek.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
    this.elements.seek.setAttribute("aria-valuetext", `${formatTime(this.audio.currentTime)} / ${formatTime(duration)}`);
    this.elements.current.textContent = formatTime(this.audio.currentTime);
    this.elements.duration.textContent = formatTime(duration);
  }

  seekFromPointer(event) {
    const audio = this.ensureAudio();
    const rect = this.elements.seek.getBoundingClientRect();
    const ratio = clamp((event.clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
    const duration = Number.isFinite(audio.duration) ? audio.duration : Number(this.tracks[this.index].duration || 0);
    audio.currentTime = ratio * duration;
  }

  seekFromKeyboard(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const audio = this.ensureAudio();
    const duration = Number.isFinite(audio.duration) ? audio.duration : Number(this.tracks[this.index].duration || 0);
    if (event.key === "Home") audio.currentTime = 0;
    else if (event.key === "End") audio.currentTime = duration;
    else audio.currentTime = clamp(audio.currentTime + (event.key === "ArrowRight" ? 5 : -5), 0, duration);
  }

  setVolume(value) {
    const volume = clamp(value, 0, 1);
    if (this.audio) this.audio.volume = volume;
    if (volume > 0) this.mutedVolume = volume;
    this.elements.volume.value = String(Math.round(volume * 100));
    this.elements.mute?.setAttribute("aria-label", volume === 0 ? "恢复音乐音量" : "静音");
    try { localStorage.setItem("xiayu-volume", String(volume)); } catch (_) {}
  }

  toggleMute() {
    const current = Number(this.elements.volume.value) / 100;
    this.setVolume(current > 0 ? 0 : this.mutedVolume || .56);
  }

  setExpanded(expanded, remember = true) {
    this.expanded = Boolean(expanded);
    this.root.classList.toggle("is-expanded", this.expanded);
    this.root.classList.toggle("is-collapsed", !this.expanded);
    this.elements.expand?.setAttribute("aria-expanded", String(this.expanded));
    this.elements.expand?.setAttribute("aria-label", this.expanded ? "收起音乐播放器" : "展开音乐播放器");
    if (remember) {
      try { localStorage.setItem("xiayu-player-expanded", this.expanded ? "1" : "0"); } catch (_) {}
    }
  }

  setStatus(message) {
    if (this.elements.state) this.elements.state.textContent = message;
  }

  rememberPosition() {
    if (!this.audio) return;
    try { sessionStorage.setItem(`xiayu-audio-position:${this.index}`, String(this.audio.currentTime)); } catch (_) {}
  }
}
