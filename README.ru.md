<p align="center">
  <img src="assets/logo.svg" width="76" height="76" alt="Antigravity Media Player Logo" />
</p>

<h1 align="center">Antigravity Media Player</h1>

<p align="center">
  <strong>Локальный стриминговый медиаплеер без лимита 20 МБ (MCP App плагин) для Google Antigravity IDE.</strong><br/>
  Смотрите 4K-рендеры любого размера (2–10+ ГБ), 24-bit WAV-мастеры и студийные альфа-оверлеи ProRes / QuickTime RLE <code>.mov</code> прямо внутри Antigravity.
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.ru.md"><strong>Русский</strong></a>
</p>

---

<p align="center">
  <img src="docs/preview-dark.png" alt="Antigravity Media Player — Тёмная студийная тема" width="100%" />
</p>

## Зачем нужен этот плагин

Встроенный просмотрщик `file:///` в Google Antigravity не открывает медиафайлы тяжелее **20 МБ**, а браузерный движок не умеет напрямую декодировать студийные кодеки с прозрачностью (`qtrle`, `ProRes 4444`, `DNxHD`).

**Antigravity Media Player** решает эту проблему через встроенный **MCP App** (`open_media_player`) и локальный HTTP-сервер с поддержкой `206 Partial Content` (Byte-Range стриминг на `127.0.0.1:47821`). Видео любого объёма открывается мгновенно и плавно перематывается без загрузки всего файла в память.

## Возможности

- **Без лимита размера (HTTP 206 Byte-Range):** мгновенный стриминг `MP4`, `M4V`, `WebM`, `WAV`, `MP3`, `M4A`, `FLAC`, `OGG`, `AAC`, `OPUS` чанками по 4 МБ без перекодирования.
- **Студийные кодеки и Alpha-канал:** автоматическое определение `qtrle`, `ProRes`, `DNxHD`, `FFV1`, `MKV`, `MXF` с авто-превью через FFmpeg (кэш для роликов ≤ 2 мин, live-стрим для длинных) и **4 подложками для проверки прозрачности** (`Dark`, `Checker`, `Warm`, `Light`).
- **Сравнение A/B Sync:** включите кнопку **A/B** и переключайте файлы клавишами `1`–`9` — плеер **сохранит точный таймкод** (идеально для сравнения цветокора, апскейла или сведения звука «До / После»).
- **Покадровый просмотр:** шаг `±1 кадр` (`,` / `.`) с учётом реального FPS файла (`23.976`, `24`, `30`, `60`), перемотка `±5с`, выбор скорости (`0.25×`–`2×`), повтор (`Loop`) и превью таймкода `MM:SS.ff` при наведении на таймлайн.
- **Полноэкранный и Театральный режимы:** клавиша `F` или двойной клик (если встроенный webview блокирует нативный fullscreen, автоматически включается Theater Mode на 100% окна).
- **Тёмная и светлая темы:** студийный интерфейс на `OKLCH` и геометрических SVG-иконках (`32px`), автоматически подстраивающийся под тему Antigravity и узкую боковую панель.
- **Работает и в IDE, и в браузере:** можно запускать через агента или напрямую открывать `http://127.0.0.1:47821/?open=C:\path\to\video.mp4`.

---

## Быстрая установка

### Требования
- **Node.js 20+** (рекомендуется 22+)
- **FFmpeg / FFprobe** в `PATH` *(опционально — нужны для метаданных и превью ProRes/alpha `.mov`; обычный MP4 и WAV работают и без них)*

### 1. Склонируйте в папку плагинов Antigravity

**Windows (PowerShell):**
```powershell
git clone https://github.com/chumdesign/antigravity-media-player.git "$env:USERPROFILE\.gemini\config\plugins\media-player"
cd "$env:USERPROFILE\.gemini\config\plugins\media-player"
npm install
```

**macOS / Linux:**
```bash
git clone https://github.com/chumdesign/antigravity-media-player.git ~/.gemini/config/plugins/media-player
cd ~/.gemini/config/plugins/media-player
npm install
```

### 2. Включите плагин
1. Откройте **Antigravity → Plugins Manager** (или перезапустите Antigravity).
2. Активируйте **Media Player**.
3. Напишите агенту: *«Открой последний 4K рендер в Media Player»* или откройте `http://127.0.0.1:47821/`.

---

## Горячие клавиши

| Клавиша | Действие |
| --- | --- |
| `Space` | Пауза / Воспроизведение |
| `←` / `→` | Перемотка `-5с` / `+5с` |
| `,` / `.` | Шаг `-1 кадр` / `+1 кадр` |
| `M` | Выключить / включить звук |
| `L` | Зациклить (`Loop`) |
| `F` / Двойной клик | На весь экран |
| `1`–`9` | Переключить файл (с сохранением таймкода при активном `A/B`) |
| `?` | Показать шпаргалку клавиш |
| `Esc` | Закрыть меню / выйти из Theater Mode |

---

## Идеи для развития (PR приветствуются!)

- [ ] **Шторка сравнения A/B** прямо поверх кадра (для сравнения двух версий видео)
- [ ] **Визуализация звуковой волны (Waveform) и LUFS-индикатор** для аудио
- [ ] **Маркеры In / Out** и быстрый экспорт стоп-кадра в PNG / FFmpeg-нарезки
- [ ] **Drag & Drop** локальных файлов прямо в окно плеера

## Лицензия

[MIT](LICENSE) © 2026 ChumDesign
