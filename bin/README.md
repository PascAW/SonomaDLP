# Bundled binaries

Release packages include standalone `yt-dlp` and static `ffmpeg`/`ffprobe` builds so end users do not need Python, Homebrew, or a separate media-tool install.

Expected layout after `npm run bundle:mac` or `npm run bundle:win`:

- `bin/mac/yt-dlp` (from the official `yt-dlp_macos` universal binary)
- `bin/mac/ffmpeg`, `bin/mac/ffprobe` (universal binaries when `lipo` is available; otherwise small launchers that run `ffmpeg-arm64`/`ffmpeg-x64` and `ffprobe-arm64`/`ffprobe-x64`)
- `bin/win/yt-dlp.exe`, `bin/win/ffmpeg.exe`, `bin/win/ffprobe.exe`
- `bin/FFMPEG-NOTICE.txt` and the upstream ffmpeg license files

These binaries are gitignored. The runtime resolver checks, in order:

1. Paths configured in Settings
2. Writable `userData/bin/` (used when yt-dlp is updated in place)
3. This bundled folder
4. The system PATH, including common macOS Homebrew locations such as `/opt/homebrew/bin` and `/usr/local/bin`
