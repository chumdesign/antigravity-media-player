import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

interface MediaItem {
  id: string;
  name: string;
  path: string;
  sizeBytes: number;
  sizeLabel: string;
  kind: "video" | "audio";
  codec: string;
  pixFmt: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  hasAlpha: boolean;
  needsTranscode: boolean;
  directUrl: string;
  prepareUrl: string;
  liveUrl: string;
}

interface PlaylistPayload {
  streamOrigin: string;
  title: string;
  items: MediaItem[];
  activeIndex: number;
  autoplay: boolean;
}

// Inline geometric SVG icon library — uniform optical alignment across platforms
const ICONS = {
  play: `<svg class="ico ico-play" viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M5.2 3.35a.85.85 0 0 1 1.28-.73l8.65 5.65a.85.85 0 0 1 0 1.46l-8.65 5.65a.85.85 0 0 1-1.28-.73V3.35Z"/></svg>`,
  pause: `<svg class="ico" viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><rect x="4" y="3" width="3.5" height="12" rx="1.1" fill="currentColor"/><rect x="10.5" y="3" width="3.5" height="12" rx="1.1" fill="currentColor"/></svg>`,
  volHigh: `<svg class="ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.8h2.6l3.6-3.1v10.6l-3.6-3.1H3a.8.8 0 0 1-.8-.8V7.6a.8.8 0 0 1 .8-.8Z" fill="currentColor" stroke="none"/><path d="M12.1 6.3a3.9 3.9 0 0 1 0 5.4"/><path d="M14.3 4.2a6.8 6.8 0 0 1 0 9.6"/></svg>`,
  volLow: `<svg class="ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.8h2.6l3.6-3.1v10.6l-3.6-3.1H3a.8.8 0 0 1-.8-.8V7.6a.8.8 0 0 1 .8-.8Z" fill="currentColor" stroke="none"/><path d="M12.1 6.3a3.9 3.9 0 0 1 0 5.4"/></svg>`,
  volMute: `<svg class="ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.8h2.6l3.6-3.1v10.6l-3.6-3.1H3a.8.8 0 0 1-.8-.8V7.6a.8.8 0 0 1 .8-.8Z" fill="currentColor" stroke="none"/><path d="m12 6.8 4 4.4M16 6.8l-4 4.4"/></svg>`,
  fsEnter: `<svg class="ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5V3.8a.8.8 0 0 1 .8-.8H6.5M11.5 3h2.7a.8.8 0 0 1 .8.8v2.7M15 11.5v2.7a.8.8 0 0 1-.8.8h-2.7M6.5 15H3.8a.8.8 0 0 1-.8-.8v-2.7"/></svg>`,
  fsExit: `<svg class="ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3v2.7a.8.8 0 0 1-.8.8H3M15 6.5h-2.7a.8.8 0 0 1-.8-.8V3M11.5 15v-2.7a.8.8 0 0 1 .8-.8H15M3 11.5h2.7a.8.8 0 0 1 .8.8V15"/></svg>`,
  closeSm: `<svg class="ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/></svg>`,
  playSmall: `<svg class="ico" viewBox="0 0 14 14" width="11" height="11" aria-hidden="true"><path fill="currentColor" d="M3.8 2.4a.7.7 0 0 1 1.05-.6l6.7 4.6a.7.7 0 0 1 0 1.2l-6.7 4.6a.7.7 0 0 1-1.05-.6V2.4Z"/></svg>`,
} as const;

const state: {
  streamOrigin: string;
  title: string;
  items: MediaItem[];
  activeIndex: number;
  bg: "dark" | "checker" | "warm" | "light";
  syncAB: boolean;
  loop: boolean;
  playbackRate: number;
  volume: number;
  muted: boolean;
  lastNonZeroVol: number;
  liveOffset: number;
  isLiveMode: boolean;
  currentSrcMode: "direct" | "cached" | "live";
  loadingToken: number;
  isScrubbing: boolean;
  scrubDragSec: number;
  isVolDragging: boolean;
  addDrawerManual: boolean | null;
} = {
  streamOrigin: "",
  title: "Media Player",
  items: [],
  activeIndex: 0,
  bg: "dark",
  syncAB: false,
  loop: false,
  playbackRate: 1,
  volume: 1,
  muted: false,
  lastNonZeroVol: 1,
  liveOffset: 0,
  isLiveMode: false,
  currentSrcMode: "direct",
  loadingToken: 0,
  isScrubbing: false,
  scrubDragSec: 0,
  isVolDragging: false,
  addDrawerManual: null,
};

const isStandaloneHttp =
  window.location.protocol === "http:" || window.location.protocol === "https:";

async function callBackend(
  action: "add" | "get" | "remove" | "open",
  arg?: string
): Promise<PlaylistPayload | undefined> {
  if (isStandaloneHttp) {
    const base = window.location.origin;
    if (action === "open" && arg) {
      const r = await fetch(`${base}/api/open?path=${encodeURIComponent(arg)}`);
      return (await r.json()) as PlaylistPayload;
    }
    if (action === "add" && arg) {
      const r = await fetch(`${base}/api/add?path=${encodeURIComponent(arg)}`);
      return (await r.json()) as PlaylistPayload;
    }
    if (action === "remove" && arg) {
      const r = await fetch(`${base}/api/remove?id=${encodeURIComponent(arg)}`);
      return (await r.json()) as PlaylistPayload;
    }
    const r = await fetch(`${base}/api/playlist`);
    return (await r.json()) as PlaylistPayload;
  }

  if (action === "add" && arg) {
    const res = await app.callServerTool({
      name: "add_media_path",
      arguments: { path: arg },
    });
    return res.structuredContent as unknown as PlaylistPayload;
  }
  if (action === "remove" && arg) {
    const res = await app.callServerTool({
      name: "remove_media_item",
      arguments: { id: arg },
    });
    return res.structuredContent as unknown as PlaylistPayload;
  }
  const res = await app.callServerTool({ name: "get_playlist", arguments: {} });
  return res.structuredContent as unknown as PlaylistPayload;
}

const app = new App({ name: "Media Player", version: "1.1.0" }, {});

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function fmtTime(sec: number, fps = 24): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const totalSec = Math.floor(sec);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const frames = Math.floor((sec - totalSec) * (fps > 0 ? fps : 24));
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(
    frames
  ).padStart(2, "0")}`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setStatus(text: string, tone: "normal" | "busy" | "ok" | "err" = "normal") {
  const pill = $<HTMLSpanElement>("status-pill");
  const label = $<HTMLSpanElement>("status-text");
  label.textContent = text;
  pill.dataset.tone = tone;
}

function getActiveItem(): MediaItem | null {
  return state.items[state.activeIndex] ?? null;
}

function getActiveMediaEl(): HTMLMediaElement | null {
  const item = getActiveItem();
  if (!item) return null;
  return item.kind === "audio"
    ? $<HTMLAudioElement>("audio-el")
    : $<HTMLVideoElement>("video-el");
}

function getActiveDuration(): number {
  const item = getActiveItem();
  if (!item) return 0;
  const el = getActiveMediaEl();
  if (item.duration > 0) return item.duration;
  return el && Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
}

function getEffectiveTime(): number {
  const item = getActiveItem();
  if (!item) return 0;
  const el = getActiveMediaEl();
  return (state.isLiveMode ? state.liveOffset : 0) + (el?.currentTime || 0);
}

function syncAddDrawer() {
  const drawer = $<HTMLDivElement>("add-drawer");
  const btn = $<HTMLButtonElement>("btn-toggle-add");
  const shouldOpen =
    state.addDrawerManual !== null ? state.addDrawerManual : state.items.length === 0;
  drawer.dataset.open = shouldOpen ? "true" : "false";
  drawer.setAttribute("aria-hidden", shouldOpen ? "false" : "true");
  btn.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
  btn.classList.toggle("active", shouldOpen);
}

function toggleAddDrawer(force?: boolean) {
  const currentlyOpen = $<HTMLDivElement>("add-drawer").dataset.open === "true";
  const next = typeof force === "boolean" ? force : !currentlyOpen;
  state.addDrawerManual = next;
  syncAddDrawer();
  if (next) {
    requestAnimationFrame(() => $<HTMLInputElement>("path-input").focus());
  }
}

let flashTimer: number | null = null;
function triggerStageFlash(iconSvg: string) {
  const el = $<HTMLDivElement>("stage-flash");
  el.innerHTML = iconSvg;
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
  if (flashTimer !== null) window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    el.classList.remove("show");
    flashTimer = null;
  }, 340);
}

function closePopovers() {
  const speedMenu = $<HTMLDivElement>("speed-menu");
  const speedBtn = $<HTMLButtonElement>("btn-speed");
  speedMenu.dataset.open = "false";
  speedBtn.setAttribute("aria-expanded", "false");

  const helpPop = $<HTMLDivElement>("help-popover");
  const helpBtn = $<HTMLButtonElement>("btn-help");
  helpPop.dataset.open = "false";
  helpBtn.setAttribute("aria-expanded", "false");
  helpBtn.classList.remove("active");
}

function syncSpeedUI() {
  const label = $<HTMLSpanElement>("speed-label");
  label.textContent = `${state.playbackRate}×`;
  document.querySelectorAll<HTMLButtonElement>(".speed-opt").forEach((opt) => {
    const isSel = Number(opt.dataset.rate) === state.playbackRate;
    opt.classList.toggle("active", isSel);
    opt.setAttribute("aria-checked", isSel ? "true" : "false");
  });
}

function setPlaybackRate(rate: number) {
  state.playbackRate = rate;
  $<HTMLVideoElement>("video-el").playbackRate = rate;
  $<HTMLAudioElement>("audio-el").playbackRate = rate;
  syncSpeedUI();
}

function syncVolumeUI() {
  const effectiveVol = state.muted ? 0 : state.volume;
  const muteBtn = $<HTMLButtonElement>("btn-mute");
  const volFill = $<HTMLDivElement>("vol-fill");
  const volThumb = $<HTMLDivElement>("vol-thumb");
  const volWrap = $<HTMLDivElement>("vol-wrap");

  if (effectiveVol <= 0.001) {
    muteBtn.innerHTML = ICONS.volMute;
    muteBtn.setAttribute("aria-label", "Unmute (M)");
    muteBtn.title = "Unmute (M)";
    muteBtn.setAttribute("aria-pressed", "true");
    muteBtn.classList.add("is-muted");
  } else if (effectiveVol < 0.5) {
    muteBtn.innerHTML = ICONS.volLow;
    muteBtn.setAttribute("aria-label", "Mute (M)");
    muteBtn.title = "Mute (M)";
    muteBtn.setAttribute("aria-pressed", "false");
    muteBtn.classList.remove("is-muted");
  } else {
    muteBtn.innerHTML = ICONS.volHigh;
    muteBtn.setAttribute("aria-label", "Mute (M)");
    muteBtn.title = "Mute (M)";
    muteBtn.setAttribute("aria-pressed", "false");
    muteBtn.classList.remove("is-muted");
  }

  volFill.style.transform = `scaleX(${effectiveVol})`;
  volThumb.style.left = `${effectiveVol * 100}%`;
  volWrap.setAttribute("aria-valuenow", String(Math.round(effectiveVol * 100)));
}

function setVolume(vol: number) {
  const clamped = Math.max(0, Math.min(1, vol));
  state.volume = clamped;
  state.muted = clamped <= 0.001;
  if (clamped > 0.01) state.lastNonZeroVol = clamped;
  const v = $<HTMLVideoElement>("video-el");
  const a = $<HTMLAudioElement>("audio-el");
  v.volume = clamped;
  a.volume = clamped;
  v.muted = state.muted;
  a.muted = state.muted;
  syncVolumeUI();
}

function toggleMute() {
  if (state.muted || state.volume <= 0.001) {
    const restore = state.lastNonZeroVol > 0.05 ? state.lastNonZeroVol : 1;
    setVolume(restore);
  } else {
    state.lastNonZeroVol = state.volume;
    state.muted = true;
    $<HTMLVideoElement>("video-el").muted = true;
    $<HTMLAudioElement>("audio-el").muted = true;
    syncVolumeUI();
  }
}

function syncToggleButtons() {
  const loopBtn = $<HTMLButtonElement>("btn-loop");
  loopBtn.classList.toggle("active", state.loop);
  loopBtn.setAttribute("aria-pressed", state.loop ? "true" : "false");

  const abBtn = $<HTMLButtonElement>("btn-ab");
  abBtn.classList.toggle("active", state.syncAB);
  abBtn.setAttribute("aria-pressed", state.syncAB ? "true" : "false");
}

function renderHeaderAndMeta() {
  $<HTMLSpanElement>("player-title").textContent = state.title || "Media Player";
  const item = getActiveItem();
  const metaBar = $<HTMLDivElement>("meta-bar");
  const bgRow = $<HTMLDivElement>("alpha-bg-row");
  const revealBtn = $<HTMLButtonElement>("btn-reveal");
  revealBtn.disabled = !item;
  revealBtn.style.opacity = item ? "1" : "0.45";
  revealBtn.style.pointerEvents = item ? "auto" : "none";

  syncAddDrawer();

  if (!item) {
    metaBar.innerHTML = `<span class="meta-empty">Paste a local file or folder path to stream 4K MP4, ProRes/MOV, or WAV directly with zero size cap.</span>`;
    bgRow.style.display = "none";
    return;
  }

  const specs: string[] = [item.sizeLabel];
  if (item.kind === "video" && item.width > 0) {
    specs.push(`${item.width}×${item.height}`);
    specs.push(`${item.fps.toFixed(2)} fps`);
  } else {
    specs.push("Audio");
  }
  specs.push(item.codec.toUpperCase());

  const alphaChip = item.hasAlpha ? `<span class="spec-chip alpha">ALPHA</span>` : "";

  metaBar.innerHTML = `
    <div class="meta-primary">
      <span class="file-title" title="${escapeHtml(item.path)}">${escapeHtml(item.name)}</span>
      ${alphaChip}
    </div>
    <div class="meta-specs">${specs.map((s) => `<span>${escapeHtml(s)}</span>`).join('<span class="spec-dot" aria-hidden="true">·</span>')}</div>
  `;

  bgRow.style.display = item.hasAlpha ? "inline-flex" : "none";
  document.querySelectorAll<HTMLButtonElement>(".bg-btn").forEach((btn) => {
    const isAct = btn.dataset.bg === state.bg;
    btn.classList.toggle("active", isAct);
    btn.setAttribute("aria-pressed", isAct ? "true" : "false");
  });
}

function renderPlaylist() {
  const list = $<HTMLDivElement>("playlist");
  const countEl = $<HTMLSpanElement>("playlist-count");
  countEl.textContent = `${state.items.length}`;

  if (state.items.length === 0) {
    list.innerHTML = `<div class="empty-list">Queue is empty. Click <strong>+ Open</strong> above to load any local media file or folder.</div>`;
    return;
  }

  list.innerHTML = state.items
    .map((it, idx) => {
      const isActive = idx === state.activeIndex;
      const tag =
        it.kind === "audio" ? "AUD" : it.hasAlpha ? "MOV α" : `${it.height || ""}p`;
      const numContent = isActive ? ICONS.playSmall : `${idx + 1}`;
      return `
        <div class="pl-row ${isActive ? "active" : ""}" data-idx="${idx}" role="button" tabindex="0" aria-current="${isActive ? "true" : "false"}">
          <span class="pl-num">${numContent}</span>
          <div class="pl-main">
            <div class="pl-name" title="${escapeHtml(it.path)}">${escapeHtml(it.name)}</div>
            <div class="pl-sub">${escapeHtml(it.sizeLabel)} <span class="spec-dot">·</span> ${escapeHtml(it.codec)} <span class="spec-dot">·</span> ${fmtTime(it.duration, it.fps)}</div>
          </div>
          <span class="pl-tag ${it.hasAlpha ? "is-alpha" : ""}">${escapeHtml(tag)}</span>
          <button class="pl-del" type="button" data-del="${escapeHtml(it.id)}" title="Remove from queue" aria-label="Remove ${escapeHtml(it.name)}">${ICONS.closeSm}</button>
        </div>
      `;
    })
    .join("");

  const selectRow = (idx: number) => {
    if (Number.isFinite(idx) && idx !== state.activeIndex) {
      const prevTime = state.syncAB ? getEffectiveTime() : 0;
      state.activeIndex = idx;
      void loadActiveMedia(true, prevTime);
    }
  };

  list.querySelectorAll<HTMLDivElement>(".pl-row").forEach((row) => {
    row.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest(".pl-del")) return;
      selectRow(Number(row.dataset.idx));
    });
    row.addEventListener("keydown", (e) => {
      if ((e.target as HTMLElement).closest(".pl-del")) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectRow(Number(row.dataset.idx));
      }
    });
  });

  list.querySelectorAll<HTMLButtonElement>(".pl-del").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.dataset.del;
      if (!id) return;
      try {
        const payload = await callBackend("remove", id);
        applyPayload(payload, false);
      } catch (err) {
        setStatus(`Remove failed: ${String(err)}`, "err");
      }
    });
  });
}

function buildStreamUrl(baseUrl: string, item: MediaItem, params: Record<string, string> = {}): string {
  const u = new URL(baseUrl);
  u.searchParams.set("path", item.path);
  for (const [k, v] of Object.entries(params)) {
    u.searchParams.set(k, v);
  }
  return u.toString();
}

async function recoverMediaItem(item: MediaItem): Promise<MediaItem | null> {
  if (!item.path) return null;
  try {
    const payload = await callBackend("add", item.path);
    if (!payload || !Array.isArray(payload.items)) return null;
    if (payload.streamOrigin) state.streamOrigin = payload.streamOrigin;
    const match = payload.items.find(
      (it) => it.id === item.id || it.path.toLowerCase() === item.path.toLowerCase()
    );
    if (match) {
      const idx = state.items.findIndex((it) => it.id === item.id);
      if (idx >= 0) state.items[idx] = match;
      return match;
    }
  } catch {}
  return null;
}

async function loadActiveMedia(autoplay = true, startTime = 0, retried = false) {
  const token = ++state.loadingToken;
  const item = getActiveItem();
  const videoEl = $<HTMLVideoElement>("video-el");
  const audioEl = $<HTMLAudioElement>("audio-el");
  const audioStage = $<HTMLDivElement>("audio-stage");
  const videoStage = $<HTMLDivElement>("video-stage");
  const emptyStage = $<HTMLDivElement>("empty-stage");
  const overlayMsg = $<HTMLDivElement>("stage-overlay");
  const overlayText = $<HTMLSpanElement>("stage-overlay-text");

  videoEl.pause();
  audioEl.pause();
  audioStage.classList.remove("is-playing");
  renderHeaderAndMeta();
  renderPlaylist();

  if (!item) {
    videoStage.style.display = "none";
    audioStage.style.display = "none";
    emptyStage.style.display = "flex";
    overlayMsg.style.display = "none";
    setStatus("Idle", "normal");
    updateTimelineUI();
    return;
  }

  emptyStage.style.display = "none";
  state.liveOffset = 0;
  state.isLiveMode = false;

  if (item.kind === "audio") {
    videoStage.style.display = "none";
    overlayMsg.style.display = "none";
    audioStage.style.display = "flex";
    $<HTMLDivElement>("audio-title").textContent = item.name;
    $<HTMLDivElement>("audio-sub").textContent = `${item.sizeLabel} · ${item.codec.toUpperCase()} · ${fmtTime(item.duration, 24)}`;
    state.currentSrcMode = "direct";
    setStatus(`Direct 206 · ${item.sizeLabel}`, "ok");
    audioEl.src = buildStreamUrl(item.directUrl, item);
    audioEl.playbackRate = state.playbackRate;
    audioEl.loop = state.loop;
    audioEl.volume = state.volume;
    audioEl.muted = state.muted;
    audioEl.load();
    audioEl.addEventListener(
      "error",
      async () => {
        if (token !== state.loadingToken || retried) return;
        const recovered = await recoverMediaItem(item);
        if (recovered && token === state.loadingToken) {
          await loadActiveMedia(autoplay, startTime, true);
        }
      },
      { once: true }
    );
    if (startTime > 0) {
      audioEl.addEventListener(
        "loadedmetadata",
        () => {
          if (token === state.loadingToken) {
            audioEl.currentTime = Math.min(startTime, item.duration || startTime);
          }
        },
        { once: true }
      );
    }
    if (autoplay) {
      audioEl.play().catch(() => {});
    }
    updateTimelineUI();
    return;
  }

  audioStage.style.display = "none";
  videoStage.style.display = "flex";
  videoEl.playbackRate = state.playbackRate;
  videoEl.loop = state.loop;
  videoEl.volume = state.volume;
  videoEl.muted = state.muted;

  if (!item.needsTranscode) {
    overlayMsg.style.display = "none";
    state.currentSrcMode = "direct";
    setStatus(`Direct 206 · ${item.sizeLabel}`, "ok");
    videoEl.src = buildStreamUrl(item.directUrl, item);
    videoEl.load();

    const onError = async () => {
      if (token !== state.loadingToken) return;
      if (!retried) {
        const recovered = await recoverMediaItem(item);
        if (recovered && token === state.loadingToken) {
          await loadActiveMedia(autoplay, startTime, true);
          return;
        }
      }
      await loadTranscodedVideo(item, token, autoplay, startTime, retried);
    };
    videoEl.addEventListener("error", onError, { once: true });

    if (startTime > 0) {
      videoEl.addEventListener(
        "loadedmetadata",
        () => {
          if (token === state.loadingToken) {
            videoEl.currentTime = Math.min(startTime, item.duration || startTime);
          }
        },
        { once: true }
      );
    }
    if (autoplay) {
      videoEl.play().catch(() => {});
    }
    updateTimelineUI();
    return;
  }

  await loadTranscodedVideo(item, token, autoplay, startTime, retried);
}

async function loadTranscodedVideo(
  item: MediaItem,
  token: number,
  autoplay: boolean,
  startTime: number,
  retried = false
) {
  const videoEl = $<HTMLVideoElement>("video-el");
  const overlayMsg = $<HTMLDivElement>("stage-overlay");
  const overlayText = $<HTMLSpanElement>("stage-overlay-text");
  overlayMsg.style.display = "flex";
  overlayText.textContent = item.hasAlpha
    ? `Preparing ${item.codec} alpha preview (${state.bg} backdrop)…`
    : `Preparing fast H.264 stream for ${item.codec}…`;
  setStatus("Preparing stream…", "busy");

  try {
    const resp = await fetch(buildStreamUrl(item.prepareUrl, item, { bg: state.bg }));
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      mode: "cached" | "live";
      streamUrl: string;
      elapsedMs?: number;
    };
    if (token !== state.loadingToken) return;

    overlayMsg.style.display = "none";
    if (data.mode === "cached") {
      state.isLiveMode = false;
      state.liveOffset = 0;
      state.currentSrcMode = "cached";
      const secs = data.elapsedMs ? ` (${(data.elapsedMs / 1000).toFixed(1)}s)` : "";
      setStatus(`Studio Preview${secs} · 206`, "ok");
      videoEl.src = data.streamUrl;
      videoEl.playbackRate = state.playbackRate;
      videoEl.load();
      if (startTime > 0) {
        videoEl.addEventListener(
          "loadedmetadata",
          () => {
            if (token === state.loadingToken) {
              videoEl.currentTime = Math.min(startTime, item.duration || startTime);
            }
          },
          { once: true }
        );
      }
      if (autoplay) videoEl.play().catch(() => {});
    } else {
      state.isLiveMode = true;
      state.liveOffset = Math.max(0, startTime);
      state.currentSrcMode = "live";
      setStatus(`Live FFmpeg · ${item.sizeLabel}`, "ok");
      videoEl.src = buildStreamUrl(item.liveUrl, item, {
        bg: state.bg,
        t: state.liveOffset.toFixed(2),
      });
      videoEl.playbackRate = state.playbackRate;
      videoEl.load();
      if (autoplay) videoEl.play().catch(() => {});
    }
  } catch (err) {
    if (token !== state.loadingToken) return;
    if (!retried) {
      const recovered = await recoverMediaItem(item);
      if (recovered && token === state.loadingToken) {
        await loadTranscodedVideo(recovered, token, autoplay, startTime, true);
        return;
      }
    }
    overlayMsg.style.display = "flex";
    overlayText.textContent = `Stream error: ${String(err)}`;
    setStatus("Playback error", "err");
  }
  updateTimelineUI();
}

function seekTo(targetSec: number) {
  const item = getActiveItem();
  if (!item) return;
  const dur = getActiveDuration();
  const clamped = Math.max(0, Math.min(targetSec, dur || targetSec));
  if (item.kind === "audio") {
    $<HTMLAudioElement>("audio-el").currentTime = clamped;
    updateTimelineUI();
    return;
  }
  const videoEl = $<HTMLVideoElement>("video-el");
  if (state.isLiveMode) {
    state.liveOffset = clamped;
    videoEl.src = buildStreamUrl(item.liveUrl, item, {
      bg: state.bg,
      t: clamped.toFixed(2),
    });
    videoEl.load();
    videoEl.play().catch(() => {});
  } else {
    videoEl.currentTime = clamped;
  }
  updateTimelineUI();
}

function updateTimelineUI() {
  const item = getActiveItem();
  const tcCur = $<HTMLSpanElement>("tc-cur");
  const tcDur = $<HTMLSpanElement>("tc-dur");
  const fill = $<HTMLDivElement>("scrub-fill");
  const bufferedEl = $<HTMLDivElement>("scrub-buffered");
  const thumb = $<HTMLDivElement>("scrub-thumb");
  const scrubWrap = $<HTMLDivElement>("scrub-wrap");
  const playBtn = $<HTMLButtonElement>("btn-play");
  const audioStage = $<HTMLDivElement>("audio-stage");

  if (!item) {
    tcCur.textContent = "00:00.00";
    tcDur.textContent = "00:00.00";
    fill.style.transform = "scaleX(0)";
    bufferedEl.style.transform = "scaleX(0)";
    thumb.style.left = "0%";
    scrubWrap.setAttribute("aria-valuemax", "0");
    scrubWrap.setAttribute("aria-valuenow", "0");
    playBtn.innerHTML = ICONS.play;
    playBtn.setAttribute("aria-label", "Play (Space)");
    audioStage.classList.remove("is-playing");
    return;
  }

  const el = getActiveMediaEl()!;
  const dur = getActiveDuration();
  const cur = state.isScrubbing ? state.scrubDragSec : getEffectiveTime();
  const ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;

  tcCur.textContent = fmtTime(cur, item.fps);
  tcDur.textContent = fmtTime(dur, item.fps);

  // Direct transform update avoids layout thrash during playback and scrubbing
  fill.style.transform = `scaleX(${ratio})`;
  thumb.style.left = `${ratio * 100}%`;
  scrubWrap.setAttribute("aria-valuemax", String(Math.round(dur)));
  scrubWrap.setAttribute("aria-valuenow", String(Math.round(cur)));

  // Buffered range indicator
  let bufRatio = 0;
  if (dur > 0 && el.buffered && el.buffered.length > 0) {
    const bufEnd = (state.isLiveMode ? state.liveOffset : 0) + el.buffered.end(el.buffered.length - 1);
    bufRatio = Math.max(0, Math.min(1, bufEnd / dur));
  }
  bufferedEl.style.transform = `scaleX(${bufRatio})`;

  const isPlaying = !el.paused && !el.ended;
  playBtn.innerHTML = isPlaying ? ICONS.pause : ICONS.play;
  playBtn.setAttribute("aria-label", isPlaying ? "Pause (Space)" : "Play (Space)");
  playBtn.title = isPlaying ? "Pause (Space)" : "Play (Space)";
  audioStage.classList.toggle("is-playing", item.kind === "audio" && isPlaying);
}

function togglePlay(withStageFlash = false) {
  const item = getActiveItem();
  if (!item) return;
  const el = getActiveMediaEl()!;
  if (el.paused) {
    el.play().catch(() => {});
    if (withStageFlash && item.kind === "video") triggerStageFlash(ICONS.play);
  } else {
    el.pause();
    if (withStageFlash && item.kind === "video") triggerStageFlash(ICONS.pause);
  }
  updateTimelineUI();
}

function applyPayload(payload: PlaylistPayload | undefined, shouldAutoplay = true) {
  if (!payload) return;
  state.streamOrigin = payload.streamOrigin || state.streamOrigin;
  state.title = payload.title || "Media Player";
  state.items = Array.isArray(payload.items) ? payload.items : [];
  state.activeIndex = Math.max(
    0,
    Math.min(payload.activeIndex ?? 0, Math.max(0, state.items.length - 1))
  );
  if (state.items.length > 0 && state.addDrawerManual === null) {
    state.addDrawerManual = false;
  }
  void loadActiveMedia(shouldAutoplay && (payload.autoplay ?? true), 0);
}

function syncFullscreenButton() {
  const isNativeFs = Boolean(document.fullscreenElement);
  const isTheater = document.body.classList.contains("theater-fs");
  const active = isNativeFs || isTheater;
  const btn = $<HTMLButtonElement>("btn-fs");
  btn.innerHTML = active ? ICONS.fsExit : ICONS.fsEnter;
  btn.title = active ? "Exit Fullscreen (F / Esc)" : "Fullscreen (F / Double-click)";
  btn.setAttribute("aria-label", active ? "Exit Fullscreen" : "Enter Fullscreen");
  btn.setAttribute("aria-pressed", active ? "true" : "false");
  btn.classList.toggle("active", active);
}

async function toggleFullscreen() {
  const playerArea = $<HTMLDivElement>("player-area");
  if (document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {}
    document.body.classList.remove("theater-fs");
    syncFullscreenButton();
    return;
  }
  if (document.body.classList.contains("theater-fs")) {
    document.body.classList.remove("theater-fs");
    syncFullscreenButton();
    return;
  }
  try {
    if (playerArea.requestFullscreen) {
      await playerArea.requestFullscreen();
      syncFullscreenButton();
      return;
    }
  } catch {
    // Embedded webview/iframe blocked native fullscreen -> fall back cleanly to 100% viewport Theater Fullscreen
  }
  document.body.classList.add("theater-fs");
  syncFullscreenButton();
}

document.addEventListener("fullscreenchange", syncFullscreenButton);

function wireScrubber() {
  const scrubWrap = $<HTMLDivElement>("scrub-wrap");
  const tooltip = $<HTMLDivElement>("scrub-tooltip");
  const videoEl = $<HTMLVideoElement>("video-el");
  const audioEl = $<HTMLAudioElement>("audio-el");

  const ratioFromClientX = (clientX: number) => {
    const rect = scrubWrap.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const updateTooltip = (clientX: number) => {
    const item = getActiveItem();
    const dur = getActiveDuration();
    if (!item || dur <= 0) {
      tooltip.style.opacity = "0";
      return;
    }
    const r = ratioFromClientX(clientX);
    const hoverSec = r * dur;
    tooltip.textContent = fmtTime(hoverSec, item.fps);
    const rect = scrubWrap.getBoundingClientRect();
    const halfTip = Math.max(28, tooltip.offsetWidth / 2);
    const clampedPx = Math.max(halfTip, Math.min(rect.width - halfTip, r * rect.width));
    tooltip.style.left = `${clampedPx}px`;
    tooltip.style.opacity = "1";
  };

  scrubWrap.addEventListener("pointermove", (e) => {
    updateTooltip(e.clientX);
    if (!state.isScrubbing) return;
    const item = getActiveItem();
    const dur = getActiveDuration();
    if (!item || dur <= 0) return;
    const targetSec = ratioFromClientX(e.clientX) * dur;
    state.scrubDragSec = targetSec;
    if (!state.isLiveMode) {
      const el = item.kind === "audio" ? audioEl : videoEl;
      el.currentTime = targetSec;
    }
    updateTimelineUI();
  });

  scrubWrap.addEventListener("pointerleave", () => {
    if (!state.isScrubbing) tooltip.style.opacity = "0";
  });

  scrubWrap.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const item = getActiveItem();
    const dur = getActiveDuration();
    if (!item || dur <= 0) return;
    e.preventDefault();
    scrubWrap.setPointerCapture(e.pointerId);
    state.isScrubbing = true;
    scrubWrap.classList.add("is-dragging");
    const targetSec = ratioFromClientX(e.clientX) * dur;
    state.scrubDragSec = targetSec;
    updateTooltip(e.clientX);
    if (!state.isLiveMode) {
      const el = item.kind === "audio" ? audioEl : videoEl;
      el.currentTime = targetSec;
    }
    updateTimelineUI();
  });

  const finishScrub = (e: PointerEvent) => {
    if (!state.isScrubbing) return;
    state.isScrubbing = false;
    scrubWrap.classList.remove("is-dragging");
    if (scrubWrap.hasPointerCapture(e.pointerId)) {
      scrubWrap.releasePointerCapture(e.pointerId);
    }
    tooltip.style.opacity = "0";
    seekTo(state.scrubDragSec);
  };

  scrubWrap.addEventListener("pointerup", finishScrub);
  scrubWrap.addEventListener("pointercancel", finishScrub);

  scrubWrap.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      seekTo(getEffectiveTime() - 5);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      seekTo(getEffectiveTime() + 5);
    } else if (e.key === "Home") {
      e.preventDefault();
      seekTo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      seekTo(getActiveDuration());
    }
  });
}

function wireVolumeSlider() {
  const volWrap = $<HTMLDivElement>("vol-wrap");

  const volFromClientX = (clientX: number) => {
    const rect = volWrap.getBoundingClientRect();
    if (rect.width <= 0) return 1;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  volWrap.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    volWrap.setPointerCapture(e.pointerId);
    state.isVolDragging = true;
    volWrap.classList.add("is-dragging");
    setVolume(volFromClientX(e.clientX));
  });

  volWrap.addEventListener("pointermove", (e) => {
    if (!state.isVolDragging) return;
    setVolume(volFromClientX(e.clientX));
  });

  const endVol = (e: PointerEvent) => {
    if (!state.isVolDragging) return;
    state.isVolDragging = false;
    volWrap.classList.remove("is-dragging");
    if (volWrap.hasPointerCapture(e.pointerId)) {
      volWrap.releasePointerCapture(e.pointerId);
    }
  };

  volWrap.addEventListener("pointerup", endVol);
  volWrap.addEventListener("pointercancel", endVol);

  volWrap.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      setVolume((state.muted ? 0 : state.volume) - 0.1);
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      setVolume((state.muted ? 0 : state.volume) + 0.1);
    }
  });
}

function wireControls() {
  const videoEl = $<HTMLVideoElement>("video-el");
  const audioEl = $<HTMLAudioElement>("audio-el");

  for (const el of [videoEl, audioEl]) {
    el.addEventListener("timeupdate", updateTimelineUI);
    el.addEventListener("progress", updateTimelineUI);
    el.addEventListener("play", updateTimelineUI);
    el.addEventListener("pause", updateTimelineUI);
    el.addEventListener("ended", updateTimelineUI);
    el.addEventListener("loadedmetadata", updateTimelineUI);
  }

  // Distinguish single-click play/pause vs double-click fullscreen cleanly
  let clickTimer: number | null = null;
  videoEl.addEventListener("click", () => {
    if (clickTimer !== null) {
      window.clearTimeout(clickTimer);
      clickTimer = null;
      return;
    }
    clickTimer = window.setTimeout(() => {
      clickTimer = null;
      togglePlay(true);
    }, 180);
  });
  videoEl.addEventListener("dblclick", () => {
    if (clickTimer !== null) {
      window.clearTimeout(clickTimer);
      clickTimer = null;
    }
    void toggleFullscreen();
  });

  $<HTMLButtonElement>("btn-play").addEventListener("click", () => togglePlay(false));
  $<HTMLButtonElement>("btn-fs").addEventListener("click", () => void toggleFullscreen());
  $<HTMLButtonElement>("btn-back5").addEventListener("click", () => seekTo(getEffectiveTime() - 5));
  $<HTMLButtonElement>("btn-fwd5").addEventListener("click", () => seekTo(getEffectiveTime() + 5));
  $<HTMLButtonElement>("btn-prevf").addEventListener("click", () => {
    const it = getActiveItem();
    if (!it) return;
    const step = 1 / (it.fps > 0 ? it.fps : 24);
    videoEl.pause();
    seekTo(getEffectiveTime() - step);
  });
  $<HTMLButtonElement>("btn-nextf").addEventListener("click", () => {
    const it = getActiveItem();
    if (!it) return;
    const step = 1 / (it.fps > 0 ? it.fps : 24);
    videoEl.pause();
    seekTo(getEffectiveTime() + step);
  });

  wireScrubber();
  wireVolumeSlider();

  $<HTMLButtonElement>("btn-mute").addEventListener("click", toggleMute);

  $<HTMLButtonElement>("btn-loop").addEventListener("click", () => {
    state.loop = !state.loop;
    videoEl.loop = state.loop;
    audioEl.loop = state.loop;
    syncToggleButtons();
  });

  $<HTMLButtonElement>("btn-ab").addEventListener("click", () => {
    state.syncAB = !state.syncAB;
    syncToggleButtons();
  });

  // Custom Speed Menu Popover
  const speedBtn = $<HTMLButtonElement>("btn-speed");
  const speedMenu = $<HTMLDivElement>("speed-menu");
  speedBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = speedMenu.dataset.open === "true";
    closePopovers();
    if (!isOpen) {
      speedMenu.dataset.open = "true";
      speedBtn.setAttribute("aria-expanded", "true");
    }
  });
  speedMenu.querySelectorAll<HTMLButtonElement>(".speed-opt").forEach((opt) => {
    opt.addEventListener("click", (e) => {
      e.stopPropagation();
      const rate = Number(opt.dataset.rate) || 1;
      setPlaybackRate(rate);
      closePopovers();
    });
  });

  // Keyboard Shortcuts Popover
  const helpBtn = $<HTMLButtonElement>("btn-help");
  const helpPop = $<HTMLDivElement>("help-popover");
  helpBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = helpPop.dataset.open === "true";
    closePopovers();
    if (!isOpen) {
      helpPop.dataset.open = "true";
      helpBtn.setAttribute("aria-expanded", "true");
      helpBtn.classList.add("active");
    }
  });
  helpPop.addEventListener("click", (e) => e.stopPropagation());

  document.addEventListener("click", closePopovers);

  // Alpha backdrop selector
  document.querySelectorAll<HTMLButtonElement>(".bg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextBg = btn.dataset.bg as typeof state.bg;
      if (!nextBg || nextBg === state.bg) return;
      const t = getEffectiveTime();
      state.bg = nextBg;
      void loadActiveMedia(true, t);
    });
  });

  // Reveal in Explorer / Finder button
  $<HTMLButtonElement>("btn-reveal").addEventListener("click", async () => {
    const item = getActiveItem();
    if (!item) return;
    const origin = state.streamOrigin || "http://127.0.0.1:47821";
    const q = new URLSearchParams({ id: item.id, path: item.path });
    setStatus("Opening folder…", "busy");
    if (!isStandaloneHttp) {
      try {
        await app.callServerTool({
          name: "reveal_in_folder",
          arguments: { id: item.id, path: item.path },
        });
        setStatus("Folder opened", "ok");
        return;
      } catch {
        // Fallback to HTTP endpoint if MCP server hasn't reloaded yet
      }
    }
    try {
      const resp = await fetch(`${origin}/api/reveal?${q.toString()}`);
      if (resp.ok) {
        setStatus("Folder opened", "ok");
      } else {
        setStatus(`Folder error: HTTP ${resp.status}`, "err");
      }
    } catch (err) {
      setStatus(`Folder error: ${String(err)}`, "err");
    }
  });

  // Popout Full Monitor button (hidden when already in standalone browser window)
  const popoutBtn = $<HTMLButtonElement>("btn-popout");
  if (isStandaloneHttp) {
    popoutBtn.style.display = "none";
  } else {
    popoutBtn.addEventListener("click", async () => {
      const t = getEffectiveTime();
      const idx = state.activeIndex;
      const bg = state.bg;
      videoEl.pause();
      audioEl.pause();
      const origin = state.streamOrigin || "http://127.0.0.1:47821";
      const q = new URLSearchParams({
        idx: String(idx),
        t: t.toFixed(2),
        bg,
        fs: "1",
      });
      const fallbackUrl = `${origin}/?${q.toString()}`;
      setStatus("Opening full monitor…", "busy");
      try {
        await app.callServerTool({
          name: "popout_player",
          arguments: { idx, t, bg },
        });
        setStatus("Opened in Chrome", "ok");
        return;
      } catch {
        // Fallback if MCP server process hasn't reloaded yet
      }
      try {
        const resp = await fetch(`${origin}/api/popout?${q.toString()}`);
        if (resp.ok) {
          setStatus("Opened in Chrome", "ok");
          return;
        }
      } catch {}
      try {
        await app.openLink({ url: fallbackUrl });
        setStatus("Opened in browser", "ok");
      } catch {
        window.open(fallbackUrl, "_blank", "noopener");
        setStatus("Opened in browser", "ok");
      }
    });
  }

  // Collapsible Open Path drawer
  $<HTMLButtonElement>("btn-toggle-add").addEventListener("click", () => toggleAddDrawer());
  $<HTMLButtonElement>("btn-close-add").addEventListener("click", () => toggleAddDrawer(false));

  const pathInput = $<HTMLInputElement>("path-input");
  const addBtn = $<HTMLButtonElement>("btn-add-path");
  const pickLocalMedia = async (): Promise<{ ok: boolean; canceled?: boolean; payload?: PlaylistPayload }> => {
    if (!isStandaloneHttp) {
      try {
        const res = await app.callServerTool({ name: "pick_local_media", arguments: {} });
        const sc = res?.structuredContent as { ok?: boolean; canceled?: boolean; payload?: PlaylistPayload } | undefined;
        if (sc?.ok) return { ok: true, canceled: sc.canceled, payload: sc.payload };
      } catch {
        // Fall through to HTTP origin fallback
      }
    }
    const origin = isStandaloneHttp ? window.location.origin : state.streamOrigin;
    if (!origin) throw new Error("Local server not ready");
    const resp = await fetch(`${origin}/api/pick`);
    return (await resp.json()) as { ok: boolean; canceled?: boolean; payload?: PlaylistPayload };
  };
  const doAddPath = async () => {
    const raw = pathInput.value.trim().replace(/^["']|["']$/g, "");
    if (!raw) {
      setStatus("Choose file(s)…", "busy");
      try {
        const res = await pickLocalMedia();
        if (res.canceled || !res.payload) {
          setStatus(state.items[state.activeIndex]?.name || "Ready", "ok");
          return;
        }
        state.addDrawerManual = false;
        applyPayload(res.payload, true);
      } catch (err) {
        setStatus(`Browse failed: ${String(err)}`, "err");
      }
      return;
    }
    setStatus("Loading path…", "busy");
    try {
      const payload = await callBackend("add", raw);
      pathInput.value = "";
      state.addDrawerManual = false;
      applyPayload(payload, true);
    } catch (err) {
      setStatus(`Add failed: ${String(err)}`, "err");
    }
  };
  addBtn.addEventListener("click", () => void doAddPath());
  pathInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") void doAddPath();
    if (e.key === "Escape") toggleAddDrawer(false);
  });

  window.addEventListener("keydown", (e) => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;

    if (e.key === "Escape") {
      const anyPopOpen =
        $<HTMLDivElement>("help-popover").dataset.open === "true" ||
        $<HTMLDivElement>("speed-menu").dataset.open === "true";
      if (anyPopOpen) {
        closePopovers();
        return;
      }
      if (document.body.classList.contains("theater-fs")) {
        document.body.classList.remove("theater-fs");
        syncFullscreenButton();
        return;
      }
      if ($<HTMLDivElement>("add-drawer").dataset.open === "true" && state.items.length > 0) {
        toggleAddDrawer(false);
      }
      return;
    }

    if (e.code === "Space") {
      e.preventDefault();
      togglePlay(false);
    } else if (e.key === "f" || e.key === "F" || e.key === "а" || e.key === "А") {
      e.preventDefault();
      void toggleFullscreen();
    } else if (e.key === "m" || e.key === "M" || e.key === "ь" || e.key === "Ь") {
      e.preventDefault();
      toggleMute();
    } else if (e.key === "l" || e.key === "L" || e.key === "д" || e.key === "Д") {
      e.preventDefault();
      state.loop = !state.loop;
      videoEl.loop = state.loop;
      audioEl.loop = state.loop;
      syncToggleButtons();
    } else if (e.key === "?") {
      e.preventDefault();
      const helpPop = $<HTMLDivElement>("help-popover");
      const helpBtn = $<HTMLButtonElement>("btn-help");
      const next = helpPop.dataset.open !== "true";
      closePopovers();
      if (next) {
        helpPop.dataset.open = "true";
        helpBtn.setAttribute("aria-expanded", "true");
        helpBtn.classList.add("active");
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      seekTo(getEffectiveTime() - 5);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      seekTo(getEffectiveTime() + 5);
    } else if (e.key === ",") {
      const it = getActiveItem();
      if (it) {
        videoEl.pause();
        seekTo(getEffectiveTime() - 1 / (it.fps || 24));
      }
    } else if (e.key === ".") {
      const it = getActiveItem();
      if (it) {
        videoEl.pause();
        seekTo(getEffectiveTime() + 1 / (it.fps || 24));
      }
    } else if (e.key >= "1" && e.key <= "9") {
      const idx = Number(e.key) - 1;
      if (idx < state.items.length && idx !== state.activeIndex) {
        const prevT = state.syncAB ? getEffectiveTime() : 0;
        state.activeIndex = idx;
        void loadActiveMedia(true, prevT);
      }
    }
  });

  // Initial icon hydration
  $<HTMLButtonElement>("btn-play").innerHTML = ICONS.play;
  syncVolumeUI();
  syncSpeedUI();
  syncToggleButtons();
  syncFullscreenButton();
  syncAddDrawer();
}

// Register MCP App lifecycle handlers BEFORE connect()
app.ontoolinput = () => {
  setStatus("Loading media…", "busy");
};

app.ontoolresult = (result) => {
  const payload = result?.structuredContent as unknown as PlaylistPayload | undefined;
  applyPayload(payload, true);
};

app.onhostcontextchanged = (ctx) => {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

wireControls();

(async () => {
  if (isStandaloneHttp) {
    try {
      const params = new URLSearchParams(window.location.search);
      const openTarget = params.get("open");
      const bgParam = params.get("bg");
      const idxParam = params.get("idx");
      const tParam = params.get("t");
      const fsParam = params.get("fs");
      if (
        bgParam === "dark" ||
        bgParam === "checker" ||
        bgParam === "warm" ||
        bgParam === "light"
      ) {
        state.bg = bgParam;
      }
      if (fsParam === "1" || fsParam === "true") {
        document.body.classList.add("theater-fs");
        syncFullscreenButton();
      }
      const payload = openTarget
        ? await callBackend("open", openTarget)
        : await callBackend("get");
      if (payload) {
        if (idxParam !== null && Number.isFinite(Number(idxParam))) {
          payload.activeIndex = Math.max(
            0,
            Math.min(Number(idxParam), Math.max(0, payload.items.length - 1))
          );
        }
        const startSec = tParam !== null && Number.isFinite(Number(tParam)) ? Math.max(0, Number(tParam)) : 0;
        if (startSec > 0) {
          state.streamOrigin = payload.streamOrigin || state.streamOrigin;
          state.title = payload.title || state.title;
          state.items = payload.items || [];
          state.activeIndex = payload.activeIndex;
          if (state.items.length > 0 && state.addDrawerManual === null) {
            state.addDrawerManual = false;
          }
          void loadActiveMedia(true, startSec);
        } else {
          applyPayload(payload, true);
        }
      }
    } catch (err) {
      setStatus(`Load error: ${String(err)}`, "err");
    }
    return;
  }

  try {
    await app.connect();
    const ctx = app.getHostContext();
    if (ctx?.theme) applyDocumentTheme(ctx.theme);
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

    if (state.items.length === 0) {
      const payload = await callBackend("get");
      if (payload && payload.items.length > 0) {
        applyPayload(payload, false);
      }
    }
  } catch (err) {
    setStatus(`Connect error: ${String(err)}`, "err");
  }
})();
