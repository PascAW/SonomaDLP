# SonomaDLP

SonomaDLP is a DaVinci Resolve Studio Workflow Integration plugin. Paste a link or search YouTube, download with bundled `yt-dlp` and `ffmpeg`, then import Resolve-safe files into the current Media Pool bin.

The panel uses a compact macOS Sonoma-style dark UI with the SonomaDLP logo, Download / Search / Queue / Playlists tabs, an always-visible active downloads tray, and Settings for folders, default Video or Audio downloads, and updates.

Only download media you have the right to use. Follow the terms of the source site and local copyright law.

## Features

- Download from YouTube, TikTok, and other sites supported by `yt-dlp`
- Search YouTube and queue results without leaving the panel
- Per-item Video or Audio quality, including 4K, 1080p, `.mp3`, `.wav`, and `.m4a`
- Default download type in Settings, plus a default folder at `Documents/SonomaDLP`
- Resolve-safe H.264/AAC remuxing when a download needs it
- Auto-import into the current Media Pool bin, with optional append-to-timeline
- Drag a finished clip toward the timeline
- Watched playlists that download new items in the background
- Bundled `yt-dlp` and `ffmpeg` in release packages
- GitHub Releases updater for [PascAW/SonomaDLP](https://github.com/PascAW/SonomaDLP)

## Requirements

- DaVinci Resolve **Studio** (Workflow Integrations are not available in the free edition)
- `WorkflowIntegration.node` from your Resolve install (the installers copy this when they can find it)

Packaged macOS and Windows releases include standalone `yt-dlp` and static `ffmpeg`/`ffprobe`, so you do not need Python, Homebrew, or a separate media-tool install.

Resolve does not load Workflow Integration plugins on Linux. You can still run the UI in standalone preview mode there.

## Install without a terminal

Download the latest release from [GitHub Releases](https://github.com/PascAW/SonomaDLP/releases).

### macOS

1. Download `SonomaDLP-1.0.0-macOS.pkg`.
2. Double-click the package and follow the installer screens.
3. Restart DaVinci Resolve Studio.
4. Open **Workspace > Workflow Integrations > SonomaDLP**.

The package installs to:

```text
/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins/com.sonomadlp.resolve/
```

The installer copies `WorkflowIntegration.node` from Resolve Studio when that file is present, marks bundled `yt-dlp` and `ffmpeg` executable, and clears Gatekeeper quarantine on the plugin folder.

### Windows

1. Download `SonomaDLP-1.0.0-Windows.msi`.
2. Double-click the installer and approve the administrator prompt.
3. Restart DaVinci Resolve Studio.
4. Open **Workspace > Workflow Integrations > SonomaDLP**.

The package installs to:

```text
C:\ProgramData\Blackmagic Design\DaVinci Resolve\Support\Workflow Integration Plugins\com.sonomadlp.resolve\
```

The installer copies `WorkflowIntegration.node` from Resolve Studio when that file is present.

Zip archives are also published for in-place updates:

- `SonomaDLP-1.0.0-macOS.zip`
- `SonomaDLP-1.0.0-Windows.zip`

## Copy WorkflowIntegration.node

The native bridge ships with Resolve Studio and is not redistributed in this repository. The installers look for:

- macOS: `/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Workflow Integrations/Examples/SamplePlugin/WorkflowIntegration.node`
- Windows: `%PROGRAMDATA%\Blackmagic Design\DaVinci Resolve\Support\Developer\Workflow Integrations\Examples\SamplePlugin\WorkflowIntegration.node`

If the file is missing after install, copy the `WorkflowIntegration.node` that matches your Resolve version and platform into the plugin folder.

## Using the panel

1. Use **Download** to paste a YouTube, TikTok, or other yt-dlp-supported URL, or **Search** to look up YouTube videos. Press **Enter** to Fetch or Search.
2. Search results show thumbnail, title, channel, and duration.
3. New searches, fetched links, and the Download tab start with the **Default download type** from Settings (`Video` or `Audio`). You can still change Video/Audio and quality on each card.
4. Click **Download**. Progress, speed, and **Cancel** appear on that same card, and the active downloads tray stays under the input bar.
5. When a card finishes, it switches to **Drag to timeline**, **Import**, and **Reveal**. The **Queue** tab keeps the full history.
6. Completed items can auto-import, or you can drag the finished card to the timeline.
7. Open the **Playlists** tab to watch a playlist URL. After the first poll records the current items, later additions download in the background.
8. The **Status** footer shows the latest log line. Click it to expand the log, or **Copy** to copy it.
9. Use **Pin** to keep the panel on top. In Settings, change the download folder, default download type, text size, thumbnail size, logo, and update options.

Downloads go to `Documents/SonomaDLP` unless you pick another folder in Settings. The folder is created the first time it is needed.

### Resolve-safe formats

- **Video** qualities prefer H.264 (`avc1`) video + AAC (`mp4a`) audio in `.mp4`. If the downloaded file is still VP9, AV1, Opus, or another codec Resolve often mishandles, the plugin remuxes or re-encodes with ffmpeg.
- **.mp3**, **.wav**, and **.m4a** extract audio with `yt-dlp -x --audio-format`.
- **Custom** can target 4K/2160p, 1440p, 1080p, 720p, 480p, audio-only, or a custom yt-dlp format string.

## Settings and updates

Settings, watched playlists, and downloaded video IDs are stored in Electron `userData` as `sonomadlp-state.json`.

The runtime binary resolver checks, in order:

1. Paths configured in Settings
2. Writable `userData/bin/`
3. Bundled `bin/mac/` or `bin/win/`
4. The system `PATH`

**Check binaries** reports which `yt-dlp` and `ffmpeg` copies were found.

**Update yt-dlp** runs `yt-dlp -U` when the current binary is writable. If the plugin folder is read-only, SonomaDLP downloads the latest official standalone `yt-dlp` into `userData/bin/` so the update works without extra admin steps. `ffmpeg` stays on the bundled copy or the path you set in Settings.

SonomaDLP checks [GitHub Releases](https://github.com/PascAW/SonomaDLP/releases) at startup when **Automatically check for updates from GitHub Releases** is on. You can also click **Check for Updates**. When a newer version is found, a banner shows the version and a release notes link. **Update** downloads the matching platform asset:

- If the plugin folder is writable, SonomaDLP prefers the `.zip` archive and applies it in place.
- If the plugin lives in a system folder such as `/Library/Application Support/...` or `C:\ProgramData\...`, SonomaDLP downloads the `.pkg` or `.msi` and opens it so the operating system can ask for administrator approval.

Restart DaVinci Resolve after an update so the new plugin version loads.

## Build from source

```bash
git clone https://github.com/PascAW/SonomaDLP.git
cd SonomaDLP
npm install
npm start
```

If `WorkflowIntegration.node` is missing or Resolve is not hosting the plugin, the app starts in standalone preview mode. Downloads, the queue, watched playlists, and Settings still work. Media Pool import is skipped and noted in the status log.

On Linux, use this standalone mode. Resolve Studio plugins themselves run on macOS and Windows.

For local development without a packaged release, either run `npm run bundle:mac` / `npm run bundle:win` or let the resolver fall back to `yt-dlp` and `ffmpeg` on `PATH`.

Maintainers can fetch the official standalone binaries and build ready-to-install packages:

```bash
npm run bundle:mac
npm run bundle:win
npm run package
npm run package:pkg
npm run package:msi
```

`npm run package` writes versioned zip archives. `npm run package:pkg` needs macOS `pkgbuild` and `productbuild`. `npm run package:msi` needs WiX Toolset v4/v5 (`dotnet tool install --global wix`).

## Publish a GitHub Release

From a clean `main` checkout:

```bash
git tag v1.0.0 && git push --tags
```

The **Release SonomaDLP** workflow runs on `v*` tags and on manual dispatch. It builds the macOS `.pkg` and `.zip`, the Windows `.msi` and `.zip`, and attaches all four assets to the GitHub Release on [PascAW/SonomaDLP](https://github.com/PascAW/SonomaDLP).

## Tests

```bash
npm test
npm run check
```

The suite covers progress-line parsing, format argument generation, search and metadata caching, custom logo resolution, About metadata, Sonoma dark-mode tokens, the `Documents/SonomaDLP` default folder, the default Video/Audio setting, GitHub Releases update selection, installer scripts, queue state, watched playlists, branding, binary resolution, and the `yt-dlp` updater.

## License

SonomaDLP is released under the [MIT License](LICENSE). Bundled FFmpeg builds keep their upstream LGPL/GPL licenses; see `bin/FFMPEG-NOTICE.txt` in packaged releases.
