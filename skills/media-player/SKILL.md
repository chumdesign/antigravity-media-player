---
name: media-player
description: Open and stream large local video/audio files (>20 MB, 4K MP4, WAV, ProRes/qtrle MOV overlays) directly inside Antigravity using the built-in Media Player MCP App without hitting the 20 MB file viewer limit.
---

# Media Player (Zero-Limit Local Streaming inside Antigravity)

Use this skill whenever the user wants to watch, listen to, compare, or preview local video or audio files — **AND proactively at the end of any task that renders, exports, muxes, or downloads a video/audio file (`> 20 MB`, `4K MP4`, `WAV`, `ProRes`/`qtrle` `.mov` overlays)** that Antigravity's built-in `file:///` viewer refuses to open (`File exceeds display limit`).

Never hand the user a bare `[video.mp4](file:///...)` link for files `> 20 MB` as the primary way to inspect them — format the path in backticks (`` `H:/path/to/file.mp4` ``) and call `open_media_player` directly.

## Usage
Call the MCP tool `open_media_player` from the `media-player_player` server:
- `paths`: array of absolute local file paths or folder paths (e.g. `["/path/to/renders/final_4k.mp4", "/path/to/renders/soundtrack.wav"]`).
- `title`: optional descriptive playlist title.
- `activeIndex`: optional 0-based index of the item to start playing.
- `autoplay`: boolean (default `true`).

## Notes
- `.mp4`, `.webm`, `.wav`, `.mp3`, `.m4a`, `.flac` stream instantaneously over local `127.0.0.1` HTTP `206 Partial Content` (Byte-Range) with zero transcoding and no size cap.
- Studio codecs (`.mov` ProRes / `qtrle` with alpha, or unsupported 10-bit HEVC) automatically fall back to on-demand FFmpeg H.264 preview/live streaming with selectable Dark / Checkerboard / Warm alpha background.
