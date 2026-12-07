import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFile, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_URI = "ui://media-player/app.html";
const HTML_PATH = path.join(__dirname, "dist", "app.html");
const CACHE_DIR = path.join(os.tmpdir(), "agy-media-player-cache");
const REGISTRY_PATH = path.join(CACHE_DIR, "registry.json");
const SESSION_PATH = path.join(CACHE_DIR, "session.json");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const VIDEO_EXTS = new Set([".mp4", ".m4v", ".mov", ".webm", ".mkv", ".avi", ".mxf"]);
const AUDIO_EXTS = new Set([".wav", ".mp3", ".m4a", ".ogg", ".flac", ".aac", ".opus"]);
const STUDIO_CODECS = new Set([
  "qtrle",
  "prores",
  "dnxhd",
  "cfhd",
  "ffv1",
  "utvideo",
  "rawvideo",
  "png",
  "r210",
  "v210",
]);

const MIME_MAP = {
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".aac": "audio/aac",
  ".opus": "audio/opus",
};

const sessionState = {
  title: "Media Player",
  items: [],
  byId: new Map(),
  byPath: new Map(),
  activeIndex: 0,
  inFlightTranscodes: new Map(),
  cachedFiles: new Map(),
  activeChildren: new Set(),
  streamOrigin: "",
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 100 ? 0 : 1)} ${units[i]}`;
}

function parseFps(rateStr) {
  if (!rateStr || rateStr === "0/0") return 24;
  const parts = String(rateStr).split("/");
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (den > 0 && Number.isFinite(num / den)) return num / den;
  }
  const n = Number(rateStr);
  return Number.isFinite(n) && n > 0 ? n : 24;
}

async function probeMedia(filePath) {
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const kind = AUDIO_EXTS.has(ext) ? "audio" : "video";
  let codec = ext.replace(".", "");
  let pixFmt = "";
  let width = 0;
  let height = 0;
  let fps = 24;
  let duration = 0;

  try {
    const { stdout } = await execFileAsync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "stream=codec_type,codec_name,pix_fmt,width,height,r_frame_rate:format=duration",
        "-of",
        "json",
        filePath,
      ],
      { timeout: 6000, windowsHide: true }
    );
    const parsed = JSON.parse(stdout || "{}");
    const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
    const vStream = streams.find((s) => s.codec_type === "video");
    const aStream = streams.find((s) => s.codec_type === "audio");
    const primary = kind === "audio" ? aStream || vStream : vStream || aStream;
    if (primary) {
      codec = primary.codec_name || codec;
      pixFmt = primary.pix_fmt || "";
      width = Number(primary.width || 0);
      height = Number(primary.height || 0);
      fps = parseFps(primary.r_frame_rate);
    }
    duration = Number(parsed.format?.duration || 0);
  } catch (err) {
    console.error(`[media-player] ffprobe warning for ${filePath}: ${err.message}`);
  }

  const hasAlpha =
    kind === "video" &&
    (/(?:rgba|argb|bgra|abgr|yuva|gbrap)/i.test(pixFmt) || codec === "qtrle" || codec === "png");
  const needsTranscode =
    kind === "video" &&
    (hasAlpha ||
      STUDIO_CODECS.has(codec.toLowerCase()) ||
      ext === ".mkv" ||
      ext === ".avi" ||
      ext === ".mxf");

  return {
    name: path.basename(filePath),
    path: filePath,
    ext,
    sizeBytes: stat.size,
    sizeLabel: formatBytes(stat.size),
    mtimeMs: stat.mtimeMs,
    kind,
    codec,
    pixFmt,
    width,
    height,
    fps,
    duration,
    hasAlpha,
    needsTranscode,
  };
}

function expandInputPaths(rawPaths) {
  const resolved = [];
  for (const raw of rawPaths) {
    if (!raw || typeof raw !== "string") continue;
    const cleaned = path.resolve(raw.trim().replace(/^["']|["']$/g, ""));
    if (!fs.existsSync(cleaned)) continue;
    const st = fs.statSync(cleaned);
    if (st.isFile()) {
      const ext = path.extname(cleaned).toLowerCase();
      if (VIDEO_EXTS.has(ext) || AUDIO_EXTS.has(ext)) resolved.push(cleaned);
    } else if (st.isDirectory()) {
      const entries = fs.readdirSync(cleaned, { withFileTypes: true });
      const files = entries
        .filter((e) => e.isFile())
        .map((e) => path.join(cleaned, e.name))
        .filter((fp) => {
          const ext = path.extname(fp).toLowerCase();
          return VIDEO_EXTS.has(ext) || AUDIO_EXTS.has(ext);
        })
        .sort((a, b) => a.localeCompare(b));
      resolved.push(...files.slice(0, 40));
    }
  }
  return [...new Set(resolved)];
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(filePath, data) {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data), "utf-8");
    fs.renameSync(tmp, filePath);
  } catch (err) {
    console.error(`[media-player] failed to persist ${path.basename(filePath)}: ${err.message}`);
  }
}

function hydrateItem(meta) {
  return {
    ...meta,
    directUrl: `${sessionState.streamOrigin}/media/${meta.id}`,
    prepareUrl: `${sessionState.streamOrigin}/prepare/${meta.id}`,
    liveUrl: `${sessionState.streamOrigin}/live/${meta.id}`,
  };
}

function persistRegistryEntries(items) {
  if (!items || items.length === 0) return;
  const reg = readJsonSafe(REGISTRY_PATH, {});
  for (const it of items) {
    const { directUrl, prepareUrl, liveUrl, ...meta } = it;
    reg[it.id] = meta;
  }
  // Keep registry bounded to the most recent 500 entries
  const keys = Object.keys(reg);
  if (keys.length > 500) {
    for (const k of keys.slice(0, keys.length - 500)) delete reg[k];
  }
  writeJsonSafe(REGISTRY_PATH, reg);
}

function saveSessionState() {
  writeJsonSafe(SESSION_PATH, {
    title: sessionState.title,
    activeIndex: sessionState.activeIndex,
    paths: sessionState.items.map((it) => it.path),
  });
}

function restoreLastSession() {
  const saved = readJsonSafe(SESSION_PATH, null);
  if (!saved || !Array.isArray(saved.paths) || saved.paths.length === 0) return;
  const reg = readJsonSafe(REGISTRY_PATH, {});
  if (saved.title) sessionState.title = saved.title;
  for (const fp of saved.paths) {
    if (!fp || typeof fp !== "string" || !fs.existsSync(fp)) continue;
    const key = fp.toLowerCase();
    const id = crypto.createHash("sha1").update(key).digest("hex").slice(0, 14);
    const meta = reg[id];
    if (!meta) continue;
    const item = hydrateItem(meta);
    sessionState.items.push(item);
    sessionState.byId.set(id, item);
    sessionState.byPath.set(key, item);
  }
  sessionState.activeIndex = Math.max(
    0,
    Math.min(Number(saved.activeIndex || 0), Math.max(0, sessionState.items.length - 1))
  );
}

async function resolveMediaItem(id, pathHint) {
  const inMem = sessionState.byId.get(id);
  if (inMem && fs.existsSync(inMem.path)) return inMem;

  const reg = readJsonSafe(REGISTRY_PATH, {});
  const fromReg = reg[id];
  if (fromReg && fromReg.path && fs.existsSync(fromReg.path)) {
    const item = hydrateItem(fromReg);
    sessionState.byId.set(id, item);
    sessionState.byPath.set(item.path.toLowerCase(), item);
    return item;
  }

  if (pathHint && typeof pathHint === "string") {
    const cleaned = path.resolve(pathHint.trim().replace(/^["']|["']$/g, ""));
    if (fs.existsSync(cleaned) && fs.statSync(cleaned).isFile()) {
      await registerPaths([cleaned], { replace: false });
      return sessionState.byId.get(id) || sessionState.byPath.get(cleaned.toLowerCase()) || null;
    }
  }
  return null;
}

async function registerPaths(rawPaths, { replace = false, title } = {}) {
  if (title) sessionState.title = title;
  const files = expandInputPaths(rawPaths);
  if (replace && files.length > 0) {
    sessionState.items = [];
    sessionState.byId.clear();
    sessionState.byPath.clear();
  }

  let firstAddedIdx = -1;
  const addedItems = [];
  for (const fp of files) {
    const key = fp.toLowerCase();
    if (sessionState.byPath.has(key)) {
      const existing = sessionState.byPath.get(key);
      if (firstAddedIdx === -1) {
        firstAddedIdx = sessionState.items.findIndex((x) => x.id === existing.id);
      }
      continue;
    }
    const meta = await probeMedia(fp);
    const id = crypto.createHash("sha1").update(key).digest("hex").slice(0, 14);
    const item = hydrateItem({ id, ...meta });
    sessionState.items.push(item);
    sessionState.byId.set(id, item);
    sessionState.byPath.set(key, item);
    addedItems.push(item);
    if (firstAddedIdx === -1) firstAddedIdx = sessionState.items.length - 1;
  }

  persistRegistryEntries(addedItems);
  saveSessionState();
  return { addedCount: files.length, firstAddedIdx };
}

function buildAlphaFilter(bg, maxWidth = 1920) {
  const scaleExpr = `scale='min(${maxWidth},iw)':-2:flags=lanczos`;
  if (bg === "checker") {
    return `[0:v]${scaleExpr},format=rgba[fg];color=c=#2d2f36:s=1920x1080[base];[base]drawgrid=w=48:h=48:t=24:c=#1f2127@1[grid];[grid][fg]scale2ref[bg2][fg2];[bg2][fg2]overlay=0:0:shortest=1,format=yuv420p`;
  }
  const colorMap = {
    dark: "#141210",
    warm: "#c7b9a5",
    light: "#e8e8ec",
  };
  const hex = colorMap[bg] || colorMap.dark;
  return `[0:v]${scaleExpr},format=rgba[fg];color=c=${hex}:s=1920x1080[base];[base][fg]scale2ref[bg2][fg2];[bg2][fg2]overlay=0:0:shortest=1,format=yuv420p`;
}

function transcodeToCache(item, bg) {
  const cacheKey = crypto
    .createHash("sha1")
    .update(`${item.path}|${item.mtimeMs}|${bg}`)
    .digest("hex")
    .slice(0, 16);
  const outMp4 = path.join(CACHE_DIR, `${cacheKey}.mp4`);

  if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 1024) {
    sessionState.cachedFiles.set(cacheKey, outMp4);
    return Promise.resolve({ cacheKey, outMp4, elapsedMs: 0 });
  }
  if (sessionState.inFlightTranscodes.has(cacheKey)) {
    return sessionState.inFlightTranscodes.get(cacheKey);
  }

  const startMs = Date.now();
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const promise = new Promise((resolve, reject) => {
    const tmpMp4 = `${outMp4}.part.mp4`;
    const args = ["-hide_banner", "-loglevel", "error", "-y", "-i", item.path];
    if (item.hasAlpha) {
      args.push("-filter_complex", buildAlphaFilter(bg, 1920));
    } else {
      args.push("-vf", "scale='min(1920,iw)':-2,format=yuv420p");
    }
    args.push(
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "20",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      tmpMp4
    );

    const child = spawn("ffmpeg", args, { windowsHide: true });
    sessionState.activeChildren.add(child);
    let stderrBuf = "";
    child.stderr.on("data", (d) => {
      stderrBuf += d.toString();
    });
    child.on("close", (code) => {
      sessionState.activeChildren.delete(child);
      sessionState.inFlightTranscodes.delete(cacheKey);
      if (code === 0 && fs.existsSync(tmpMp4)) {
        fs.renameSync(tmpMp4, outMp4);
        sessionState.cachedFiles.set(cacheKey, outMp4);
        resolve({ cacheKey, outMp4, elapsedMs: Date.now() - startMs });
      } else {
        try {
          if (fs.existsSync(tmpMp4)) fs.unlinkSync(tmpMp4);
        } catch {}
        reject(new Error(`ffmpeg exited ${code}: ${stderrBuf.slice(-300)}`));
      }
    });
    child.on("error", (err) => {
      sessionState.activeChildren.delete(child);
      sessionState.inFlightTranscodes.delete(cacheKey);
      reject(err);
    });
  });

  sessionState.inFlightTranscodes.set(cacheKey, promise);
  return promise;
}

function serveFileWithRange(req, res, filePath, contentType) {
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const range = req.headers.range;

  const baseHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Range",
    "Access-Control-Expose-Headers": "Content-Range, Content-Length, Accept-Ranges",
    "Accept-Ranges": "bytes",
    "Content-Type": contentType,
    "Cache-Control": "no-store",
  };

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (!match) {
      res.writeHead(416, { ...baseHeaders, "Content-Range": `bytes */${total}` });
      res.end();
      return;
    }
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(Number(match[2]), total - 1) : Math.min(start + 4 * 1024 * 1024 - 1, total - 1);
    if (start >= total || start > end) {
      res.writeHead(416, { ...baseHeaders, "Content-Range": `bytes */${total}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      ...baseHeaders,
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": end - start + 1,
    });
    const stream = fs.createReadStream(filePath, { start, end });
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  } else {
    res.writeHead(200, { ...baseHeaders, "Content-Length": total });
    const stream = fs.createReadStream(filePath);
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  }
}

function startStreamServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Range, Content-Type",
        });
        res.end();
        return;
      }

      const url = new URL(req.url || "/", "http://127.0.0.1");
      const parts = url.pathname.split("/").filter(Boolean);

      if (url.pathname === "/" || url.pathname === "/index.html") {
        const html = fs.readFileSync(HTML_PATH, "utf-8");
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end(html);
        return;
      }

      if (url.pathname === "/health") {
        res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ ok: true, origin: sessionState.streamOrigin, items: sessionState.items.length }));
        return;
      }

      if (url.pathname === "/api/playlist") {
        res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify(makePayload(false)));
        return;
      }

      if (url.pathname === "/api/open") {
        const rawPath = url.searchParams.get("path") || "";
        const rawPaths = rawPath.split("|").map((s) => s.trim()).filter(Boolean);
        const { firstAddedIdx } = await registerPaths(rawPaths, { replace: false });
        if (firstAddedIdx >= 0) sessionState.activeIndex = firstAddedIdx;
        res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify(makePayload(true)));
        return;
      }

      if (url.pathname === "/api/add") {
        const rawPath = url.searchParams.get("path") || "";
        const { firstAddedIdx } = await registerPaths([rawPath], { replace: false });
        if (firstAddedIdx >= 0) sessionState.activeIndex = firstAddedIdx;
        res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify(makePayload(true)));
        return;
      }

      if (url.pathname === "/api/remove") {
        const id = url.searchParams.get("id") || "";
        const idx = sessionState.items.findIndex((it) => it.id === id);
        if (idx >= 0) {
          const [removed] = sessionState.items.splice(idx, 1);
          sessionState.byId.delete(removed.id);
          sessionState.byPath.delete(removed.path.toLowerCase());
          sessionState.activeIndex = Math.max(0, Math.min(sessionState.activeIndex, sessionState.items.length - 1));
          saveSessionState();
        }
        res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify(makePayload(false)));
        return;
      }

      if (url.pathname === "/api/popout") {
        const idx = Math.max(0, Number(url.searchParams.get("idx") ?? sessionState.activeIndex) || 0);
        const t = Math.max(0, Number(url.searchParams.get("t") || 0) || 0);
        const bg = url.searchParams.get("bg") || "dark";
        const launchedUrl = launchPopoutWindow({ idx, t, bg });
        res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ ok: true, url: launchedUrl }));
        return;
      }

      if (url.pathname === "/api/reveal") {
        const id = url.searchParams.get("id") || "";
        const pathHint = url.searchParams.get("path") || "";
        const item = id ? await resolveMediaItem(id, pathHint) : null;
        const targetPath = item?.path || (pathHint ? path.resolve(pathHint.trim().replace(/^["']|["']$/g, "")) : "");
        if (!targetPath || !fs.existsSync(targetPath)) {
          res.writeHead(404, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
          res.end(JSON.stringify({ ok: false, error: "File not found" }));
          return;
        }
        revealInFileManager(targetPath);
        res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ ok: true, path: targetPath }));
        return;
      }

      if (url.pathname === "/api/pick") {
        const picked = await pickLocalMediaFiles();
        const payload = picked.length > 0 ? await addPathsAndBuildPayload(picked) : makePayload(false);
        res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
        res.end(JSON.stringify({ ok: true, canceled: picked.length === 0, payload }));
        return;
      }

      // 1. Direct zero-copy HTTP 206 byte-range streaming
      if (parts[0] === "media" && parts[1]) {
        const item = await resolveMediaItem(parts[1], url.searchParams.get("path"));
        if (!item) {
          res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
          res.end("Unknown media id");
          return;
        }
        const mime = MIME_MAP[item.ext] || "application/octet-stream";
        serveFileWithRange(req, res, item.path, mime);
        return;
      }

      // 2. Prepare fast H.264 stream (cached <= 120s, live > 120s)
      if (parts[0] === "prepare" && parts[1]) {
        const item = await resolveMediaItem(parts[1], url.searchParams.get("path"));
        if (!item) {
          res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
          res.end("Unknown media id");
          return;
        }
        const bg = url.searchParams.get("bg") || "dark";
        if (item.duration > 0 && item.duration <= 120) {
          try {
            const { cacheKey, elapsedMs } = await transcodeToCache(item, bg);
            res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
            res.end(
              JSON.stringify({
                mode: "cached",
                streamUrl: `${sessionState.streamOrigin}/cached/${cacheKey}`,
                elapsedMs,
              })
            );
          } catch (err) {
            res.writeHead(500, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
            res.end(JSON.stringify({ error: err.message }));
          }
        } else {
          const liveUrl = new URL(`${sessionState.streamOrigin}/live/${item.id}`);
          liveUrl.searchParams.set("path", item.path);
          res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
          res.end(
            JSON.stringify({
              mode: "live",
              streamUrl: liveUrl.toString(),
            })
          );
        }
        return;
      }

      // 3. Cached transcoded MP4 with full HTTP 206 seeking
      if (parts[0] === "cached" && parts[1]) {
        const fp = sessionState.cachedFiles.get(parts[1]) || path.join(CACHE_DIR, `${parts[1]}.mp4`);
        serveFileWithRange(req, res, fp, "video/mp4");
        return;
      }

      // 4. Live fragmented MP4 FFmpeg stream for huge non-browser codecs (> 120s)
      if (parts[0] === "live" && parts[1]) {
        const item = await resolveMediaItem(parts[1], url.searchParams.get("path"));
        if (!item) {
          res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
          res.end("Unknown media id");
          return;
        }
        const bg = url.searchParams.get("bg") || "dark";
        const seekSec = Math.max(0, Number(url.searchParams.get("t") || 0));
        const args = ["-hide_banner", "-loglevel", "error"];
        if (seekSec > 0) args.push("-ss", seekSec.toFixed(2));
        args.push("-i", item.path);
        if (item.hasAlpha) {
          args.push("-filter_complex", buildAlphaFilter(bg, 1280));
        } else {
          args.push("-vf", "scale='min(1280,iw)':-2,format=yuv420p");
        }
        args.push(
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-tune",
          "zerolatency",
          "-crf",
          "23",
          "-c:a",
          "aac",
          "-b:a",
          "160k",
          "-f",
          "mp4",
          "-movflags",
          "frag_keyframe+empty_moov+default_base_moof",
          "pipe:1"
        );

        res.writeHead(200, {
          "Access-Control-Allow-Origin": "*",
          "Content-Type": "video/mp4",
          "Cache-Control": "no-store",
        });

        const child = spawn("ffmpeg", args, { windowsHide: true });
        sessionState.activeChildren.add(child);
        child.stdout.pipe(res);
        const cleanup = () => {
          if (sessionState.activeChildren.has(child)) {
            sessionState.activeChildren.delete(child);
            try {
              child.kill("SIGKILL");
            } catch {}
          }
        };
        req.on("close", cleanup);
        child.on("close", () => {
          sessionState.activeChildren.delete(child);
          if (!res.writableEnded) res.end();
        });
        return;
      }

      res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
      res.end("Not found");
    });

    const preferredPort = Number(process.env.AGY_MEDIA_PLAYER_PORT || 47821);
    const onListening = () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : preferredPort;
      sessionState.streamOrigin = `http://127.0.0.1:${port}`;
      resolve({ server, port });
    };
    server.once("error", (err) => {
      if (err && err.code === "EADDRINUSE") {
        server.listen(0, "127.0.0.1", onListening);
      } else {
        throw err;
      }
    });
    server.listen(preferredPort, "127.0.0.1", onListening);
  });
}

function revealInFileManager(targetPath) {
  const resolved = path.resolve(targetPath);
  if (process.platform === "win32") {
    const child = spawn("explorer.exe", [`/select,"${resolved}"`], {
      detached: true,
      stdio: "ignore",
      windowsVerbatimArguments: true,
    });
    child.unref();
  } else if (process.platform === "darwin") {
    spawn("open", ["-R", resolved], { detached: true, stdio: "ignore" }).unref();
  } else {
    const dir = fs.statSync(resolved).isDirectory() ? resolved : path.dirname(resolved);
    spawn("xdg-open", [dir], { detached: true, stdio: "ignore" }).unref();
  }
}

async function addPathsAndBuildPayload(pathsList) {
  if (pathsList.length > 0) {
    const { firstAddedIdx } = await registerPaths(pathsList, { replace: false });
    if (firstAddedIdx >= 0) sessionState.activeIndex = firstAddedIdx;
  }
  return makePayload(true);
}

async function pickLocalMediaFiles() {
  const allExts = [...VIDEO_EXTS, ...AUDIO_EXTS].map((e) => `*${e}`).join(";");
  if (process.platform === "win32") {
    const psScript = [
      "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
      "Add-Type -AssemblyName System.Windows.Forms",
      "$owner = New-Object System.Windows.Forms.Form",
      "$owner.TopMost = $true",
      "$owner.StartPosition = 'Manual'",
      "$owner.Location = New-Object System.Drawing.Point(-32000, -32000)",
      "$owner.Size = New-Object System.Drawing.Size(1, 1)",
      "$owner.ShowInTaskbar = $false",
      "$dlg = New-Object System.Windows.Forms.OpenFileDialog",
      "$dlg.Title = 'Open Local Media File(s)'",
      `$dlg.Filter = 'Media Files (${allExts})|${allExts}|All Files (*.*)|*.*'`,
      "$dlg.Multiselect = $true",
      "$res = $dlg.ShowDialog($owner)",
      "$owner.Dispose()",
      "if ($res -eq [System.Windows.Forms.DialogResult]::OK) { ConvertTo-Json -InputObject @($dlg.FileNames) -Compress } else { '[]' }",
    ].join("; ");
    const { stdout } = await execFileAsync(
      "powershell.exe",
      ["-NoProfile", "-STA", "-Command", psScript],
      { timeout: 120000, windowsHide: true }
    );
    const parsed = JSON.parse((stdout || "[]").trim() || "[]");
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  }
  if (process.platform === "darwin") {
    try {
      const { stdout } = await execFileAsync("osascript", [
        "-e",
        'set chosen to choose file with prompt "Open Local Media File(s)" with multiple selections allowed\nset out to ""\nrepeat with f in chosen\nset out to out & POSIX path of f & linefeed\nend repeat\nreturn out',
      ]);
      return stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    } catch {
      return [];
    }
  }
  try {
    const { stdout } = await execFileAsync("zenity", [
      "--file-selection",
      "--multiple",
      "--separator=\n",
      "--title=Open Local Media File(s)",
    ]);
    return stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function launchPopoutWindow({ idx = 0, t = 0, bg = "dark" } = {}) {
  const q = new URLSearchParams({
    idx: String(idx),
    t: t.toFixed(2),
    bg,
    fs: "1",
  });
  const targetUrl = `${sessionState.streamOrigin}/?${q.toString()}`;
  if (process.platform === "win32") {
    const chromeCandidates = [
      path.join(process.env["ProgramFiles"] || "C:\\Program Files", "Google", "Chrome", "Application", "chrome.exe"),
      path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Google", "Chrome", "Application", "chrome.exe"),
      path.join(process.env["LOCALAPPDATA"] || "", "Google", "Chrome", "Application", "chrome.exe"),
      path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Microsoft", "Edge", "Application", "msedge.exe"),
    ];
    const browserExe = chromeCandidates.find((p) => p && fs.existsSync(p));
    if (browserExe) {
      const child = spawn(browserExe, [`--app=${targetUrl}`, "--start-fullscreen"], {
        detached: true,
        stdio: "ignore",
        windowsHide: false,
      });
      child.unref();
    } else {
      const child = spawn("cmd.exe", ["/c", "start", "", targetUrl], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      });
      child.unref();
    }
  } else if (process.platform === "darwin") {
    spawn("open", [targetUrl], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [targetUrl], { detached: true, stdio: "ignore" }).unref();
  }
  return targetUrl;
}

function makePayload(autoplay = true) {
  return {
    streamOrigin: sessionState.streamOrigin,
    title: sessionState.title,
    items: sessionState.items.map(({ mtimeMs, ext, ...pub }) => pub),
    activeIndex: sessionState.activeIndex,
    autoplay,
  };
}

const { server: httpServer } = await startStreamServer();
restoreLastSession();

const mcp = new McpServer({
  name: "media-player",
  version: "1.1.0",
});

const resourceMeta = {
  ui: {
    prefersBorder: false,
    csp: {
      resourceDomains: [sessionState.streamOrigin],
      connectDomains: [sessionState.streamOrigin],
    },
  },
};

registerAppResource(mcp, "Media Player", APP_URI, { _meta: resourceMeta }, async () => {
  const html = fs.readFileSync(HTML_PATH, "utf-8");
  return {
    contents: [
      {
        uri: APP_URI,
        mimeType: RESOURCE_MIME_TYPE,
        text: html,
        _meta: resourceMeta,
      },
    ],
  };
});

registerAppTool(
  mcp,
  "open_media_player",
  {
    title: "Media Player",
    description:
      "Open Antigravity's built-in streaming Media Player for local video and audio files of any size (>20 MB, 4K MP4, WAV, ProRes/qtrle MOV alpha overlays). Streams via local HTTP 206 Byte-Range with zero 20 MB cap.",
    inputSchema: z.object({
      paths: z
        .array(z.string())
        .optional()
        .describe("Optional array of absolute local file or folder paths to load into the playlist."),
      title: z.string().optional().describe("Optional playlist title shown in the player header."),
      activeIndex: z.number().int().min(0).optional().describe("Optional 0-based index of item to focus first."),
      autoplay: z.boolean().optional().describe("Whether to start playback automatically (default true)."),
    }),
    _meta: {
      ui: { resourceUri: APP_URI },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "Media Player" },
          { type: "global", title: "Media Player" },
        ],
      },
    },
  },
  async (args = {}) => {
    const inputPaths = Array.isArray(args.paths) ? args.paths : [];
    if (inputPaths.length > 0) {
      await registerPaths(inputPaths, { replace: true, title: args.title || "Media Player" });
      sessionState.activeIndex = Math.max(
        0,
        Math.min(args.activeIndex ?? 0, Math.max(0, sessionState.items.length - 1))
      );
    } else if (args.title) {
      sessionState.title = args.title;
    }

    const payload = makePayload(args.autoplay ?? true);
    const summary =
      payload.items.length > 0
        ? `Opened Media Player (${payload.title}) with ${payload.items.length} file(s): ` +
          payload.items.map((it) => `${it.name} [${it.sizeLabel}]`).join(", ")
        : "Opened empty Media Player. Paste any local video, audio, or folder path to stream immediately.";

    return {
      content: [{ type: "text", text: summary }],
      structuredContent: payload,
    };
  }
);

mcp.registerTool(
  "add_media_path",
  {
    title: "Add media path",
    description: "App-only tool: register a local media file or folder into the live streaming playlist.",
    inputSchema: z.object({ path: z.string() }),
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ path: inputPath }) => {
    const payload = await addPathsAndBuildPayload([inputPath]);
    return {
      content: [{ type: "text", text: `Loaded ${payload.items.length} items` }],
      structuredContent: payload,
    };
  }
);

mcp.registerTool(
  "get_playlist",
  {
    title: "Get playlist",
    description: "App-only tool: return current session playlist.",
    inputSchema: z.object({}),
    _meta: { ui: { visibility: ["app"] } },
  },
  async () => {
    const payload = makePayload(false);
    return {
      content: [{ type: "text", text: `Playlist has ${payload.items.length} items` }],
      structuredContent: payload,
    };
  }
);

mcp.registerTool(
  "remove_media_item",
  {
    title: "Remove media item",
    description: "App-only tool: remove an item from the playlist.",
    inputSchema: z.object({ id: z.string() }),
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ id }) => {
    const idx = sessionState.items.findIndex((it) => it.id === id);
    if (idx >= 0) {
      const [removed] = sessionState.items.splice(idx, 1);
      sessionState.byId.delete(removed.id);
      sessionState.byPath.delete(removed.path.toLowerCase());
      sessionState.activeIndex = Math.max(0, Math.min(sessionState.activeIndex, sessionState.items.length - 1));
      saveSessionState();
    }
    const payload = makePayload(false);
    return {
      content: [{ type: "text", text: `Removed item ${id}` }],
      structuredContent: payload,
    };
  }
);

mcp.registerTool(
  "popout_player",
  {
    title: "Pop out player fullscreen",
    description: "App-only tool: open the Media Player in a borderless fullscreen browser window on top of the desktop.",
    inputSchema: z.object({
      idx: z.number().int().min(0).optional(),
      t: z.number().min(0).optional(),
      bg: z.string().optional(),
    }),
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ idx = sessionState.activeIndex, t = 0, bg = "dark" } = {}) => {
    const launchedUrl = launchPopoutWindow({ idx, t, bg });
    return {
      content: [{ type: "text", text: `Opened fullscreen monitor window: ${launchedUrl}` }],
      structuredContent: { ok: true, url: launchedUrl },
    };
  }
);

mcp.registerTool(
  "reveal_in_folder",
  {
    title: "Reveal media in folder",
    description: "App-only tool: open the OS file manager (Explorer/Finder) and select the active media file.",
    inputSchema: z.object({
      id: z.string().optional(),
      path: z.string().optional(),
    }),
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ id = "", path: pathHint = "" } = {}) => {
    const item = id ? await resolveMediaItem(id, pathHint) : null;
    const targetPath = item?.path || (pathHint ? path.resolve(pathHint.trim().replace(/^["']|["']$/g, "")) : "");
    if (!targetPath || !fs.existsSync(targetPath)) {
      return {
        isError: true,
        content: [{ type: "text", text: "Media file not found on disk" }],
      };
    }
    revealInFileManager(targetPath);
    return {
      content: [{ type: "text", text: `Revealed in folder: ${targetPath}` }],
      structuredContent: { ok: true, path: targetPath },
    };
  }
);

mcp.registerTool(
  "pick_local_media",
  {
    title: "Pick local media files",
    description: "App-only tool: open native OS file picker to select local video/audio files and add them to the playlist.",
    inputSchema: z.object({}),
    _meta: { ui: { visibility: ["app"] } },
  },
  async () => {
    const picked = await pickLocalMediaFiles();
    const payload = picked.length > 0 ? await addPathsAndBuildPayload(picked) : makePayload(false);
    return {
      content: [
        {
          type: "text",
          text: picked.length > 0 ? `Picked ${picked.length} file(s)` : "File selection canceled",
        },
      ],
      structuredContent: { ok: true, canceled: picked.length === 0, payload },
    };
  }
);

const shutdown = () => {
  for (const ch of sessionState.activeChildren) {
    try {
      ch.kill("SIGKILL");
    } catch {}
  }
  httpServer.close(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.stdin.on("end", shutdown);

const transport = new StdioServerTransport();
await mcp.connect(transport);
