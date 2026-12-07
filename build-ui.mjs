import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "dist");
fs.mkdirSync(outDir, { recursive: true });

const built = await esbuild.build({
  entryPoints: [path.join(__dirname, "ui-src", "app.ts")],
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2022",
  write: false,
});

const jsBundle = built.outputFiles[0].text.replace(/<\/script>/gi, "<\\/script>");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%231b1d24'/%3E%3Cpath d='M12 9.5a1.2 1.2 0 0 1 1.85-1l9.4 6.1a1.2 1.2 0 0 1 0 2l-9.4 6.1A1.2 1.2 0 0 1 12 21.7V9.5Z' fill='%23f0a63b'/%3E%3C/svg%3E" />
<title>Media Player</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    /* Studio Precision Dark Palette (OKLCH tinted slate neutrals + warm amber) */
    --bg: var(--color-background-primary, oklch(14.5% 0.008 260));
    --surface: var(--color-background-secondary, oklch(18.5% 0.009 260));
    --surface-2: var(--color-background-tertiary, oklch(23% 0.011 260));
    --surface-hover: oklch(26.5% 0.012 260);
    --stage-bg: oklch(10.5% 0.007 260);

    --fg: var(--color-text-primary, oklch(93% 0.006 250));
    --muted: var(--color-text-secondary, oklch(68% 0.012 255));
    --muted-2: oklch(54% 0.011 255);

    --border: var(--color-border-primary, oklch(29% 0.013 260 / 0.72));
    --hairline: oklch(30% 0.012 260 / 0.42);
    --track-bg: oklch(32% 0.012 260 / 0.7);
    --track-buf: oklch(46% 0.013 260 / 0.65);

    --accent: oklch(76% 0.145 72);
    --accent-bright: oklch(82% 0.15 74);
    --accent-ink: oklch(16% 0.025 70);
    --accent-soft: oklch(76% 0.145 72 / 0.14);
    --accent-wash: oklch(76% 0.145 72 / 0.075);
    --accent-border: oklch(76% 0.145 72 / 0.48);

    --ok: var(--color-text-success, oklch(76% 0.13 158));
    --err: var(--color-text-danger, oklch(69% 0.17 24));

    --popover-bg: oklch(17% 0.01 260 / 0.96);
    --shadow-pop: 0 12px 32px oklch(5% 0.01 260 / 0.55), 0 1px 0 oklch(100% 0 0 / 0.04) inset;

    --font: var(--font-sans, "Inter", "Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif);
    --mono: var(--font-mono, ui-monospace, "Cascadia Mono", "JetBrains Mono", Consolas, monospace);

    --ease-ui-out: cubic-bezier(0.23, 1, 0.32, 1);
    --ease-ui-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  }

  /* Clean adaptation when Antigravity IDE is running in Light theme */
  [data-theme="light"] {
    --bg: var(--color-background-primary, oklch(97.5% 0.004 250));
    --surface: var(--color-background-secondary, oklch(99.2% 0.003 250));
    --surface-2: var(--color-background-tertiary, oklch(94.5% 0.006 250));
    --surface-hover: oklch(91.5% 0.008 250);
    --stage-bg: oklch(11.5% 0.008 260);

    --fg: var(--color-text-primary, oklch(20% 0.012 260));
    --muted: var(--color-text-secondary, oklch(48% 0.012 255));
    --muted-2: oklch(60% 0.01 255);

    --border: var(--color-border-primary, oklch(85% 0.008 255));
    --hairline: oklch(88% 0.007 255);
    --track-bg: oklch(84% 0.01 255);
    --track-buf: oklch(72% 0.012 255);

    --accent: oklch(63% 0.155 62);
    --accent-bright: oklch(68% 0.16 64);
    --accent-ink: oklch(98% 0.006 70);
    --accent-soft: oklch(63% 0.155 62 / 0.12);
    --accent-wash: oklch(63% 0.155 62 / 0.07);
    --accent-border: oklch(63% 0.155 62 / 0.45);

    --popover-bg: oklch(99% 0.003 250 / 0.97);
    --shadow-pop: 0 12px 28px oklch(20% 0.01 260 / 0.16), 0 0 0 1px var(--border);
  }

  html, body {
    background: var(--bg);
    color: var(--fg);
    font-family: var(--font);
    font-size: 13px;
    line-height: 1.45;
    width: 100%;
    overflow-x: hidden;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  button, input {
    font-family: inherit;
    color: inherit;
  }

  .ico {
    display: block;
    flex-shrink: 0;
  }
  .ico-play {
    transform: translateX(0.5px);
  }

  /* Focus accessibility across all interactive controls */
  button:focus-visible,
  [role="slider"]:focus-visible,
  [role="button"]:focus-visible,
  input:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .shell {
    display: flex;
    flex-direction: column;
    gap: 11px;
    padding: 12px 16px 18px;
    max-width: 1080px;
    margin: 0 auto;
  }

  /* ── Top Studio Header ───────────────────────────────────────── */
  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 30px;
  }
  .title-wrap {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    flex: 1;
  }
  .brand-mark {
    width: 8px;
    height: 8px;
    border-radius: 99px;
    background: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
    flex-shrink: 0;
  }
  #player-title {
    font-weight: 600;
    font-size: 13.5px;
    letter-spacing: -0.015em;
    color: var(--fg);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .topbar-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
  #status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 26px;
    padding: 0 9px;
    border-radius: 99px;
    background: var(--surface);
    border: 1px solid var(--border);
    font-size: 11px;
    font-weight: 500;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  #status-dot {
    width: 6px;
    height: 6px;
    border-radius: 99px;
    background: var(--muted-2);
    flex-shrink: 0;
  }
  #status-pill[data-tone="ok"] #status-dot { background: var(--ok); }
  #status-pill[data-tone="ok"] { color: var(--fg); }
  #status-pill[data-tone="busy"] #status-dot { background: var(--accent); }
  #status-pill[data-tone="busy"] { color: var(--accent); }
  #status-pill[data-tone="err"] #status-dot { background: var(--err); }
  #status-pill[data-tone="err"] { color: var(--err); }

  .open-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 28px;
    padding: 0 10px;
    border-radius: 7px;
    background: var(--surface);
    border: 1px solid var(--border);
    font-size: 12px;
    font-weight: 550;
    color: var(--fg);
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 140ms var(--ease-ui-out), border-color 140ms var(--ease-ui-out), color 140ms var(--ease-ui-out), transform 120ms var(--ease-ui-out);
  }
  .open-toggle.active {
    background: var(--accent-soft);
    border-color: var(--accent-border);
    color: var(--accent);
  }
  .open-toggle:active { transform: scale(0.96); }

  /* ── Collapsible Add Path Drawer ─────────────────────────────── */
  #add-drawer {
    display: grid;
    grid-template-rows: 0fr;
    opacity: 0;
    margin-top: -11px;
    pointer-events: none;
    transition: grid-template-rows 180ms var(--ease-ui-out), opacity 150ms var(--ease-ui-out), margin-top 180ms var(--ease-ui-out);
  }
  #add-drawer[data-open="true"] {
    grid-template-rows: 1fr;
    opacity: 1;
    margin-top: 0;
    pointer-events: auto;
  }
  .add-drawer-inner {
    overflow: hidden;
  }
  .add-row {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 9px;
  }
  #path-input {
    flex: 1;
    min-width: 0;
    height: 30px;
    background: transparent;
    color: var(--fg);
    border: none;
    padding: 0 8px;
    font-size: 12.5px;
    outline: none;
  }
  #path-input::placeholder { color: var(--muted-2); }
  #path-input:focus-visible { outline: none; }
  .add-row:focus-within { border-color: var(--accent-border); }

  .btn-load {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 30px;
    padding: 0 13px;
    border-radius: 6px;
    border: none;
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: filter 130ms var(--ease-ui-out), transform 120ms var(--ease-ui-out);
  }
  .btn-load:active { transform: scale(0.96); }

  /* ── Unified Cinema Monitor Chassis ──────────────────────────── */
  .player-area {
    display: flex;
    flex-direction: column;
    width: 100%;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    position: relative;
  }

  .stage-box {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    max-height: min(64vh, 590px);
    background: var(--stage-bg);
    border-radius: 11px 11px 0 0;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  #video-stage, #audio-stage, #empty-stage {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  #video-el {
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: transparent;
    cursor: pointer;
    display: block;
  }

  /* Brief centered play/pause click feedback */
  #stage-flash {
    position: absolute;
    inset: 0;
    margin: auto;
    width: 54px;
    height: 54px;
    border-radius: 99px;
    background: oklch(14% 0.008 260 / 0.72);
    border: 1px solid oklch(100% 0 0 / 0.14);
    color: oklch(95% 0.005 250);
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    opacity: 0;
    transform: scale(0.86);
    z-index: 3;
  }
  #stage-flash .ico { width: 22px; height: 22px; }
  #stage-flash.show {
    animation: stage-flash-pop 340ms var(--ease-ui-out) forwards;
  }
  @keyframes stage-flash-pop {
    0% { opacity: 0; transform: scale(0.84); }
    24% { opacity: 1; transform: scale(1); }
    100% { opacity: 0; transform: scale(1.12); }
  }

  /* Studio Audio Console View */
  #audio-stage {
    flex-direction: column;
    gap: 16px;
    padding: 28px 24px;
    background:
      radial-gradient(ellipse 68% 58% at 50% 42%, oklch(76% 0.145 72 / 0.11), transparent 72%),
      var(--stage-bg);
  }
  .audio-emblem {
    width: 68px;
    height: 68px;
    border-radius: 99px;
    background: oklch(17% 0.01 260);
    border: 1px solid oklch(34% 0.015 260 / 0.7);
    box-shadow: 0 0 0 8px oklch(76% 0.145 72 / 0.05);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .audio-eq {
    display: inline-flex;
    align-items: flex-end;
    gap: 3.5px;
    height: 22px;
  }
  .audio-eq span {
    width: 3px;
    border-radius: 2px;
    background: var(--accent);
    height: 8px;
    transform-origin: bottom;
    opacity: 0.78;
    transition: opacity 180ms var(--ease-ui-out);
  }
  .audio-eq span:nth-child(1) { height: 10px; }
  .audio-eq span:nth-child(2) { height: 18px; }
  .audio-eq span:nth-child(3) { height: 13px; }
  .audio-eq span:nth-child(4) { height: 21px; }
  .audio-eq span:nth-child(5) { height: 9px; }

  #audio-stage.is-playing .audio-eq span {
    opacity: 1;
    animation: eq-bar 950ms var(--ease-ui-in-out) infinite alternate;
  }
  #audio-stage.is-playing .audio-eq span:nth-child(2) { animation-delay: 140ms; animation-duration: 780ms; }
  #audio-stage.is-playing .audio-eq span:nth-child(3) { animation-delay: 280ms; animation-duration: 1050ms; }
  #audio-stage.is-playing .audio-eq span:nth-child(4) { animation-delay: 90ms; animation-duration: 840ms; }
  #audio-stage.is-playing .audio-eq span:nth-child(5) { animation-delay: 220ms; animation-duration: 920ms; }
  @keyframes eq-bar {
    0% { transform: scaleY(0.35); }
    100% { transform: scaleY(1); }
  }
  .audio-meta {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    max-width: 88%;
  }
  #audio-title {
    font-size: 14.5px;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: oklch(94% 0.006 250);
    text-align: center;
    word-break: break-word;
  }
  #audio-sub {
    font-family: var(--mono);
    font-size: 11.5px;
    color: oklch(68% 0.012 255);
    font-variant-numeric: tabular-nums;
  }

  #empty-stage {
    flex-direction: column;
    gap: 8px;
    color: oklch(65% 0.012 255);
    font-size: 12.5px;
    padding: 24px;
    text-align: center;
  }
  #empty-stage strong { color: oklch(90% 0.008 250); font-weight: 550; }

  #stage-overlay {
    position: absolute;
    inset: 0;
    display: none;
    align-items: center;
    justify-content: center;
    gap: 10px;
    background: oklch(11% 0.008 260 / 0.8);
    color: oklch(94% 0.02 75);
    font-size: 12.5px;
    font-weight: 500;
    backdrop-filter: blur(6px);
    z-index: 4;
  }
  .spinner {
    width: 15px;
    height: 15px;
    border-radius: 99px;
    border: 2px solid oklch(76% 0.145 72 / 0.25);
    border-top-color: var(--accent);
    animation: spin 750ms linear infinite;
    flex-shrink: 0;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* ── Docked Studio Transport Bar ─────────────────────────────── */
  .controls {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px 12px 10px;
    border-top: 1px solid var(--hairline);
    border-radius: 0 0 11px 11px;
    background: var(--surface);
    position: relative;
  }

  /* Custom Precision Timeline Scrubber */
  #scrub-wrap {
    position: relative;
    width: 100%;
    height: 20px;
    display: flex;
    align-items: center;
    cursor: pointer;
    touch-action: none;
    user-select: none;
  }
  .scrub-track {
    position: relative;
    width: 100%;
    height: 4px;
    border-radius: 99px;
    background: var(--track-bg);
    overflow: hidden;
    transition: height 140ms var(--ease-ui-out);
  }
  #scrub-wrap.is-dragging .scrub-track { height: 6px; }
  #scrub-buffered, #scrub-fill {
    position: absolute;
    inset: 0;
    transform-origin: left center;
    transform: scaleX(0);
    will-change: transform;
  }
  #scrub-buffered { background: var(--track-buf); }
  #scrub-fill { background: var(--accent); }

  #scrub-thumb {
    position: absolute;
    top: 50%;
    left: 0%;
    width: 12px;
    height: 12px;
    margin-left: -6px;
    margin-top: -6px;
    border-radius: 99px;
    background: var(--accent-bright);
    box-shadow: 0 0 0 2px var(--surface), 0 1px 4px oklch(5% 0.01 260 / 0.5);
    transform: scale(0.88);
    pointer-events: none;
    transition: transform 140ms var(--ease-ui-out);
  }
  #scrub-wrap.is-dragging #scrub-thumb {
    transform: scale(1.22);
  }
  #scrub-tooltip {
    position: absolute;
    bottom: 24px;
    left: 0;
    transform: translateX(-50%);
    padding: 3px 7px;
    border-radius: 6px;
    background: var(--popover-bg);
    border: 1px solid var(--border);
    box-shadow: var(--shadow-pop);
    font-family: var(--mono);
    font-variant-numeric: tabular-nums;
    font-size: 11px;
    font-weight: 500;
    color: var(--fg);
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    transition: opacity 110ms var(--ease-ui-out);
    z-index: 12;
  }

  /* Transport Row — Every Control Locked to Exact 32px Grid */
  .ctrl-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .ctrl-left, .ctrl-right {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  /* Primary Amber Play/Pause Button */
  .btn-play {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 32px;
    border-radius: 7px;
    border: none;
    background: var(--accent);
    color: var(--accent-ink);
    cursor: pointer;
    flex-shrink: 0;
    transition: filter 130ms var(--ease-ui-out), transform 120ms var(--ease-ui-out);
  }
  .btn-play:active { transform: scale(0.95); }

  /* Unified Segmented Nudge Rail (-5s, -1f, +1f, +5s) */
  .seg-group {
    display: inline-flex;
    align-items: center;
    height: 32px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 7px;
    overflow: hidden;
    flex-shrink: 0;
  }
  .seg-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 31px;
    height: 30px;
    border: none;
    background: transparent;
    color: var(--muted);
    cursor: pointer;
    position: relative;
    transition: background-color 130ms var(--ease-ui-out), color 130ms var(--ease-ui-out), transform 110ms var(--ease-ui-out);
  }
  .seg-btn + .seg-btn {
    border-left: 1px solid var(--hairline);
  }
  .seg-btn:active { transform: scale(0.93); }

  /* Studio Timecode Readout */
  #tc-readout {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 32px;
    padding: 0 4px;
    font-family: var(--mono);
    font-variant-numeric: tabular-nums;
    font-size: 12px;
    letter-spacing: 0.01em;
    white-space: nowrap;
    user-select: none;
  }
  #tc-cur { color: var(--fg); font-weight: 550; }
  .tc-sep { color: var(--muted-2); }
  #tc-dur { color: var(--muted); }

  /* Uniform 32px Tool Buttons (Icon & Pill Toggles) */
  .tool-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 32px;
    min-width: 32px;
    padding: 0;
    border-radius: 7px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--muted);
    font-size: 12px;
    font-weight: 550;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition: background-color 140ms var(--ease-ui-out), border-color 140ms var(--ease-ui-out), color 140ms var(--ease-ui-out), transform 120ms var(--ease-ui-out);
  }
  .tool-btn.pill {
    padding: 0 9px;
    background: var(--surface-2);
    border-color: var(--border);
    color: var(--fg);
  }
  .tool-btn.active {
    background: var(--accent-soft);
    border-color: var(--accent-border);
    color: var(--accent);
  }
  .tool-btn.is-muted {
    color: var(--err);
  }
  .tool-btn:active { transform: scale(0.95); }

  .ctrl-divider {
    width: 1px;
    height: 16px;
    background: var(--hairline);
    margin: 0 1px;
    flex-shrink: 0;
  }

  /* Custom Speed Popover */
  .speed-wrap, .help-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
  }
  #speed-label {
    font-family: var(--mono);
    font-variant-numeric: tabular-nums;
    font-size: 11.5px;
  }
  .popover {
    position: absolute;
    bottom: calc(100% + 8px);
    right: 0;
    background: var(--popover-bg);
    border: 1px solid var(--border);
    border-radius: 9px;
    box-shadow: var(--shadow-pop);
    backdrop-filter: blur(12px);
    transform-origin: bottom right;
    opacity: 0;
    transform: scale(0.96) translateY(4px);
    pointer-events: none;
    z-index: 30;
    transition: opacity 140ms var(--ease-ui-out), transform 160ms var(--ease-ui-out);
  }
  .popover[data-open="true"] {
    opacity: 1;
    transform: scale(1) translateY(0);
    pointer-events: auto;
  }
  #speed-menu {
    padding: 4px;
    min-width: 82px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .speed-opt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 28px;
    padding: 0 9px;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--fg);
    font-family: var(--mono);
    font-variant-numeric: tabular-nums;
    font-size: 11.5px;
    cursor: pointer;
    text-align: left;
    transition: background-color 120ms var(--ease-ui-out), color 120ms var(--ease-ui-out);
  }
  .speed-opt.active {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .speed-opt.active::after {
    content: "";
    width: 5px;
    height: 5px;
    border-radius: 99px;
    background: var(--accent);
  }

  /* Custom Volume Cluster */
  .vol-group {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  #vol-wrap {
    position: relative;
    width: 62px;
    height: 24px;
    display: flex;
    align-items: center;
    cursor: pointer;
    touch-action: none;
    user-select: none;
  }
  .vol-track {
    position: relative;
    width: 100%;
    height: 4px;
    border-radius: 99px;
    background: var(--track-bg);
    overflow: hidden;
  }
  #vol-fill {
    position: absolute;
    inset: 0;
    background: var(--accent);
    transform-origin: left center;
    transform: scaleX(1);
    will-change: transform;
  }
  #vol-thumb {
    position: absolute;
    top: 50%;
    left: 100%;
    width: 10px;
    height: 10px;
    margin-left: -5px;
    margin-top: -5px;
    border-radius: 99px;
    background: var(--fg);
    box-shadow: 0 1px 3px oklch(5% 0.01 260 / 0.5);
    pointer-events: none;
    transition: transform 130ms var(--ease-ui-out), background-color 130ms var(--ease-ui-out);
  }
  #vol-wrap.is-dragging #vol-thumb {
    transform: scale(1.22);
    background: var(--accent-bright);
  }

  /* Shortcuts Help Popover */
  #help-popover {
    width: 244px;
    padding: 10px 12px;
  }
  .help-title {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
    margin-bottom: 8px;
  }
  .help-grid {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .help-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 12px;
    color: var(--fg);
  }
  .help-row span { color: var(--muted); }
  kbd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 5px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-family: var(--mono);
    font-size: 10.5px;
    color: var(--fg);
    white-space: nowrap;
  }

  /* ── Fullscreen & Theater Mode ───────────────────────────────── */
  .player-area:fullscreen,
  body.theater-fs .player-area {
    position: fixed;
    inset: 0;
    z-index: 9999;
    width: 100vw;
    height: 100vh;
    border: none;
    border-radius: 0;
    background: var(--stage-bg);
    justify-content: space-between;
  }
  .player-area:fullscreen .stage-box,
  body.theater-fs .stage-box {
    flex: 1;
    max-height: none;
    aspect-ratio: auto;
    height: 100%;
    border-radius: 0;
  }
  .player-area:fullscreen .controls,
  body.theater-fs .controls {
    border-radius: 0;
    background: oklch(14% 0.008 260 / 0.92);
    backdrop-filter: blur(14px);
    padding: 8px 18px 14px;
  }

  /* ── Clean Technical Metadata & Alpha Backdrop Strip ─────────── */
  .meta-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
    padding: 2px 2px 0;
  }
  #meta-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex: 1;
    min-width: 0;
    flex-wrap: wrap;
  }
  .meta-primary {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .file-title {
    font-weight: 600;
    font-size: 13px;
    letter-spacing: -0.01em;
    color: var(--fg);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .spec-chip.alpha {
    display: inline-flex;
    align-items: center;
    height: 20px;
    padding: 0 7px;
    border-radius: 5px;
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    color: var(--accent);
    font-size: 10.5px;
    font-weight: 650;
    letter-spacing: 0.04em;
    flex-shrink: 0;
  }
  .meta-specs {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-family: var(--mono);
    font-variant-numeric: tabular-nums;
    font-size: 11.5px;
    color: var(--muted);
    white-space: nowrap;
  }
  .spec-dot { opacity: 0.45; }
  .meta-empty { font-size: 12px; color: var(--muted); }

  #alpha-bg-row {
    display: none;
    align-items: center;
    gap: 8px;
    padding-left: 12px;
    border-left: 1px solid var(--hairline);
    font-size: 11.5px;
    color: var(--muted);
  }
  .alpha-seg {
    display: inline-flex;
    align-items: center;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 2px;
    gap: 2px;
  }
  .bg-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 24px;
    padding: 0 8px;
    border-radius: 5px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--muted);
    font-size: 11.5px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 130ms var(--ease-ui-out), color 130ms var(--ease-ui-out), border-color 130ms var(--ease-ui-out);
  }
  .bg-btn.active {
    background: var(--surface-2);
    border-color: var(--accent-border);
    color: var(--fg);
  }
  .swatch {
    width: 9px;
    height: 9px;
    border-radius: 99px;
    border: 1px solid oklch(55% 0.01 260 / 0.5);
    flex-shrink: 0;
  }
  .swatch.dark { background: #14161b; }
  .swatch.checker {
    background: conic-gradient(#777 90deg, #ccc 90deg 180deg, #777 180deg 270deg, #ccc 270deg);
  }
  .swatch.warm { background: #8f6b47; }
  .swatch.light { background: #e8e6e1; }

  /* ── Flat Hairline-Divided Studio Queue (No Card Hell) ───────── */
  .pl-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 2px;
  }
  .pl-hdr {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 2px;
  }
  .pl-hdr-left {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }
  .pl-label {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  #playlist-count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 18px;
    padding: 0 6px;
    border-radius: 99px;
    background: var(--surface-2);
    font-family: var(--mono);
    font-variant-numeric: tabular-nums;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--muted);
  }
  .pl-hint {
    font-size: 11px;
    color: var(--muted-2);
  }
  #playlist {
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    max-height: 232px;
    overflow-y: auto;
  }
  .pl-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px 8px 12px;
    background: transparent;
    cursor: pointer;
    position: relative;
    transition: background-color 130ms var(--ease-ui-out);
  }
  .pl-row + .pl-row {
    border-top: 1px solid var(--hairline);
  }
  .pl-row.active {
    background: var(--accent-wash);
    box-shadow: inset 2.5px 0 0 var(--accent);
  }
  .pl-num {
    width: 18px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--mono);
    font-size: 11px;
    font-weight: 550;
    color: var(--muted-2);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .pl-row.active .pl-num { color: var(--accent); }
  .pl-main { flex: 1; min-width: 0; }
  .pl-name {
    font-size: 12.5px;
    font-weight: 550;
    color: var(--fg);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .pl-sub {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    margin-top: 1px;
  }
  .pl-tag {
    font-family: var(--mono);
    font-size: 10.5px;
    font-weight: 550;
    padding: 2px 7px;
    border-radius: 5px;
    background: var(--surface-2);
    color: var(--muted);
    flex-shrink: 0;
  }
  .pl-tag.is-alpha {
    background: var(--accent-soft);
    color: var(--accent);
  }
  .pl-del {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--muted-2);
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 130ms var(--ease-ui-out), color 130ms var(--ease-ui-out), opacity 130ms var(--ease-ui-out), transform 110ms var(--ease-ui-out);
  }
  .pl-del:active { transform: scale(0.92); }
  .empty-list {
    color: var(--muted);
    font-size: 12px;
    padding: 14px 12px;
  }
  .empty-list strong { color: var(--fg); font-weight: 600; }

  /* ── Hover Effects Gated for Fine-Pointer Devices Only ───────── */
  @media (hover: hover) and (pointer: fine) {
    .open-toggle:hover {
      background: var(--surface-2);
      border-color: var(--accent-border);
    }
    .btn-load:hover,
    .btn-play:hover {
      filter: brightness(1.07);
    }
    .seg-btn:hover {
      background: var(--surface-hover);
      color: var(--fg);
    }
    .tool-btn:hover {
      background: var(--surface-2);
      color: var(--fg);
    }
    .tool-btn.pill:hover {
      background: var(--surface-hover);
      border-color: oklch(40% 0.015 260 / 0.8);
    }
    .tool-btn.active:hover {
      background: oklch(76% 0.145 72 / 0.2);
      color: var(--accent-bright);
    }
    .speed-opt:hover {
      background: var(--surface-2);
    }
    .bg-btn:hover {
      color: var(--fg);
      background: var(--surface-2);
    }
    #scrub-wrap:hover .scrub-track { height: 6px; }
    #scrub-wrap:hover #scrub-thumb { transform: scale(1.1); }
    #vol-wrap:hover #vol-thumb { transform: scale(1.16); background: var(--accent-bright); }
    .pl-row:hover { background: var(--surface-2); }
    .pl-row.active:hover { background: oklch(76% 0.145 72 / 0.11); }
    .pl-del { opacity: 0.55; }
    .pl-row:hover .pl-del, .pl-del:focus-visible { opacity: 1; }
    .pl-del:hover {
      color: var(--err);
      background: oklch(69% 0.17 24 / 0.12);
    }
  }

  /* ── Compact / Antigravity Side-Pane Fit (<= 640px) ──────────── */
  @media (max-width: 640px) {
    .shell { padding: 10px 10px 14px; gap: 9px; }
    .stage-box { max-height: 290px; }
    .controls { padding: 6px 10px 9px; }
    .ctrl-row { gap: 7px; }
    .ctrl-left {
      width: 100%;
      justify-content: space-between;
    }
    .ctrl-right {
      width: 100%;
      justify-content: space-between;
      padding-top: 6px;
      border-top: 1px solid var(--hairline);
    }
    .ctrl-divider { display: none; }
    #vol-wrap { width: 52px; }
    #status-pill { max-width: 145px; }
    #status-text { overflow: hidden; text-overflow: ellipsis; }
    .meta-strip { gap: 6px; }
    .meta-specs { font-size: 11px; }
    #alpha-bg-row { padding-left: 0; border-left: none; }
    .pl-hint { display: none; }
    #help-popover { right: -34px; }
  }

  @media (max-width: 400px) {
    #vol-wrap { display: none; }
    .open-label { display: none; }
    .open-toggle { width: 28px; padding: 0; }
  }

  /* ── Reduced Motion Safeguard ────────────────────────────────── */
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 80ms !important;
    }
    .popover,
    .btn-play:active,
    .seg-btn:active,
    .tool-btn:active,
    .open-toggle:active,
    .btn-load:active {
      transform: none !important;
    }
    .spinner {
      animation: none !important;
      border-color: var(--accent);
    }
  }
</style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="title-wrap">
        <span class="brand-mark" aria-hidden="true"></span>
        <span id="player-title">Media Player</span>
      </div>
      <div class="topbar-right">
        <span id="status-pill" data-tone="normal" role="status" aria-live="polite">
          <span id="status-dot" aria-hidden="true"></span>
          <span id="status-text">Ready</span>
        </span>
        <button id="btn-reveal" class="open-toggle" type="button" title="Show file in Explorer" aria-label="Show file in Explorer" disabled>
          <svg class="ico" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2 4.3a1.3 1.3 0 0 1 1.3-1.3h2.8l1.3 1.5h5.3A1.3 1.3 0 0 1 14 5.8v5.9a1.3 1.3 0 0 1-1.3 1.3H3.3A1.3 1.3 0 0 1 2 11.7V4.3Z"/>
          </svg>
          <span class="open-label">Folder</span>
        </button>
        <button id="btn-popout" class="open-toggle" type="button" title="Open fullscreen on entire monitor (Chrome)" aria-label="Open fullscreen on entire monitor">
          <svg class="ico" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9.5 2.5h4v4M13.5 2.5 8 8"/>
            <path d="M12.5 9.2v3.3a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3.3"/>
          </svg>
          <span class="open-label">Full Monitor</span>
        </button>
        <button id="btn-toggle-add" class="open-toggle" type="button" aria-expanded="false" aria-controls="add-drawer" title="Open local file or folder">
          <svg class="ico" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <path d="M8 3.2v9.6M3.2 8h9.6"/>
          </svg>
          <span class="open-label">Open</span>
        </button>
      </div>
    </header>

    <div id="add-drawer" data-open="false" aria-hidden="true">
      <div class="add-drawer-inner">
        <div class="add-row">
          <input id="path-input" type="text" placeholder="Paste local video, audio, or folder path (e.g. /path/to/renders/final_4k.mp4)…" />
          <button id="btn-add-path" class="btn-load" type="button" title="Load typed path or browse local files">Load</button>
          <button id="btn-close-add" class="tool-btn" type="button" title="Close path bar" aria-label="Close path bar">
            <svg class="ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
              <path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/>
            </svg>
          </button>
        </div>
      </div>
    </div>

    <div id="player-area" class="player-area">
      <div class="stage-box">
        <div id="stage-overlay">
          <span class="spinner" aria-hidden="true"></span>
          <span id="stage-overlay-text">Preparing stream…</span>
        </div>
        <div id="stage-flash" aria-hidden="true"></div>
        <div id="empty-stage">
          <strong>No media selected</strong>
          <span>Click <b>+ Open</b> above to stream 4K MP4, ProRes/MOV, or WAV directly with zero 20 MB cap.</span>
        </div>
        <div id="video-stage" style="display:none;">
          <video id="video-el" playsinline preload="metadata"></video>
        </div>
        <div id="audio-stage" style="display:none;">
          <div class="audio-emblem" aria-hidden="true">
            <div class="audio-eq">
              <span></span><span></span><span></span><span></span><span></span>
            </div>
          </div>
          <div class="audio-meta">
            <div id="audio-title"></div>
            <div id="audio-sub"></div>
          </div>
          <audio id="audio-el" preload="metadata"></audio>
        </div>
      </div>

      <div class="controls">
        <div id="scrub-wrap" role="slider" tabindex="0" aria-label="Timeline" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div id="scrub-tooltip" aria-hidden="true">00:00.00</div>
          <div class="scrub-track">
            <div id="scrub-buffered"></div>
            <div id="scrub-fill"></div>
          </div>
          <div id="scrub-thumb"></div>
        </div>

        <div class="ctrl-row">
          <div class="ctrl-left">
            <button id="btn-play" class="btn-play" type="button" title="Play (Space)" aria-label="Play (Space)"></button>

            <div class="seg-group" role="group" aria-label="Transport step controls">
              <button id="btn-back5" class="seg-btn" type="button" title="Back 5s (←)" aria-label="Back 5 seconds">
                <svg class="ico" viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M8.8 5.2 4.8 9l4 3.8M13.6 5.2 9.6 9l4 3.8"/>
                </svg>
              </button>
              <button id="btn-prevf" class="seg-btn" type="button" title="Previous frame (,)" aria-label="Previous frame">
                <svg class="ico" viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 4.8v8.4"/>
                  <path d="M13 5.3 8.2 9l4.8 3.7V5.3Z" fill="currentColor" stroke="none"/>
                </svg>
              </button>
              <button id="btn-nextf" class="seg-btn" type="button" title="Next frame (.)" aria-label="Next frame">
                <svg class="ico" viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M13 4.8v8.4"/>
                  <path d="M5 5.3 9.8 9 5 12.7V5.3Z" fill="currentColor" stroke="none"/>
                </svg>
              </button>
              <button id="btn-fwd5" class="seg-btn" type="button" title="Forward 5s (→)" aria-label="Forward 5 seconds">
                <svg class="ico" viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4.4 5.2 8.4 9l-4 3.8M9.2 5.2 13.2 9l-4 3.8"/>
                </svg>
              </button>
            </div>

            <div id="tc-readout" aria-label="Timecode">
              <span id="tc-cur">00:00.00</span>
              <span class="tc-sep">/</span>
              <span id="tc-dur">00:00.00</span>
            </div>
          </div>

          <div class="ctrl-right">
            <div class="speed-wrap">
              <button id="btn-speed" class="tool-btn pill" type="button" aria-haspopup="menu" aria-expanded="false" title="Playback speed">
                <span id="speed-label">1×</span>
                <svg class="ico" viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m3 4.6 3 3 3-3"/>
                </svg>
              </button>
              <div id="speed-menu" class="popover" role="menu" data-open="false">
                <button class="speed-opt" type="button" role="menuitemradio" data-rate="0.25">0.25×</button>
                <button class="speed-opt" type="button" role="menuitemradio" data-rate="0.5">0.5×</button>
                <button class="speed-opt" type="button" role="menuitemradio" data-rate="0.75">0.75×</button>
                <button class="speed-opt active" type="button" role="menuitemradio" data-rate="1">1×</button>
                <button class="speed-opt" type="button" role="menuitemradio" data-rate="1.25">1.25×</button>
                <button class="speed-opt" type="button" role="menuitemradio" data-rate="1.5">1.5×</button>
                <button class="speed-opt" type="button" role="menuitemradio" data-rate="2">2×</button>
              </div>
            </div>

            <button id="btn-loop" class="tool-btn" type="button" aria-pressed="false" title="Loop playback (L)" aria-label="Toggle loop">
              <svg class="ico" viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M13 3.5 15.2 5.7 13 7.9"/>
                <path d="M3.2 8.5V7.2a1.5 1.5 0 0 1 1.5-1.5h10.4"/>
                <path d="M5 14.5 2.8 12.3 5 10.1"/>
                <path d="M14.8 9.5v1.3a1.5 1.5 0 0 1-1.5 1.5H2.9"/>
              </svg>
            </button>

            <button id="btn-ab" class="tool-btn pill" type="button" aria-pressed="false" title="A/B Sync: keep exact timestamp when switching playlist files (keys 1–9)" aria-label="Toggle A/B Sync">
              <svg class="ico" viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="2.8" y="3.5" width="12.4" height="11" rx="2"/>
                <path d="M9 3.5v11"/>
              </svg>
              <span>A/B</span>
            </button>

            <span class="ctrl-divider" aria-hidden="true"></span>

            <div class="vol-group">
              <button id="btn-mute" class="tool-btn" type="button" aria-pressed="false" title="Mute (M)" aria-label="Mute"></button>
              <div id="vol-wrap" role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" title="Volume">
                <div class="vol-track">
                  <div id="vol-fill"></div>
                </div>
                <div id="vol-thumb"></div>
              </div>
            </div>

            <div class="help-wrap">
              <button id="btn-help" class="tool-btn" type="button" aria-expanded="false" aria-controls="help-popover" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">
                <svg class="ico" viewBox="0 0 18 18" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="9" cy="9" r="6.5"/>
                  <path d="M7.1 7.1a2 2 0 0 1 3.75.7c0 1.2-1.85 1.6-1.85 2.7"/>
                  <circle cx="9" cy="12.9" r="0.65" fill="currentColor" stroke="none"/>
                </svg>
              </button>
              <div id="help-popover" class="popover" data-open="false" role="dialog" aria-label="Keyboard shortcuts">
                <div class="help-title">Shortcuts</div>
                <div class="help-grid">
                  <div class="help-row"><span>Play / Pause</span><kbd>Space</kbd></div>
                  <div class="help-row"><span>Seek ±5s</span><div><kbd>←</kbd> <kbd>→</kbd></div></div>
                  <div class="help-row"><span>Step ±1 frame</span><div><kbd>,</kbd> <kbd>.</kbd></div></div>
                  <div class="help-row"><span>Mute / Loop</span><div><kbd>M</kbd> <kbd>L</kbd></div></div>
                  <div class="help-row"><span>Fullscreen</span><kbd>F</kbd></div>
                  <div class="help-row"><span>Switch file (A/B)</span><kbd>1–9</kbd></div>
                </div>
              </div>
            </div>

            <button id="btn-fs" class="tool-btn" type="button" aria-pressed="false" title="Fullscreen (F / Double-click)" aria-label="Enter Fullscreen"></button>
          </div>
        </div>
      </div>
    </div>

    <div class="meta-strip">
      <div id="meta-bar"></div>
      <div id="alpha-bg-row" role="group" aria-label="Alpha channel backdrop">
        <span>Backdrop</span>
        <div class="alpha-seg">
          <button class="bg-btn active" type="button" data-bg="dark" aria-pressed="true"><span class="swatch dark"></span>Dark</button>
          <button class="bg-btn" type="button" data-bg="checker" aria-pressed="false"><span class="swatch checker"></span>Checker</button>
          <button class="bg-btn" type="button" data-bg="warm" aria-pressed="false"><span class="swatch warm"></span>Warm</button>
          <button class="bg-btn" type="button" data-bg="light" aria-pressed="false"><span class="swatch light"></span>Light</button>
        </div>
      </div>
    </div>

    <section class="pl-section" aria-label="Playlist queue">
      <div class="pl-hdr">
        <div class="pl-hdr-left">
          <span class="pl-label">Playlist</span>
          <span id="playlist-count">0</span>
        </div>
        <span class="pl-hint">Keys 1–9 to switch · A/B to sync timestamp</span>
      </div>
      <div id="playlist"></div>
    </section>
  </div>

  <script type="module">${jsBundle}</script>
</body>
</html>
`;

const outHtml = path.join(outDir, "app.html");
fs.writeFileSync(outHtml, html, "utf-8");
console.log(`Built ${outHtml} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
