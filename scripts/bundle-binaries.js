'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { downloadFile } = require('../lib/download');

const root = path.join(__dirname, '..');

const SOURCES = {
  mac: {
    ytDlp: {
      url: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos',
      dest: path.join(root, 'bin', 'mac', 'yt-dlp'),
    },
    ffmpeg: [
      {
        arch: 'arm64',
        ffmpeg: 'https://ffmpeg.martin-riedl.de/redirect/latest/macos/arm64/release/ffmpeg.zip',
        ffprobe: 'https://ffmpeg.martin-riedl.de/redirect/latest/macos/arm64/release/ffprobe.zip',
      },
      {
        arch: 'x64',
        ffmpeg: 'https://ffmpeg.martin-riedl.de/redirect/latest/macos/amd64/release/ffmpeg.zip',
        ffprobe: 'https://ffmpeg.martin-riedl.de/redirect/latest/macos/amd64/release/ffprobe.zip',
      },
    ],
  },
  win: {
    ytDlp: {
      url: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe',
      dest: path.join(root, 'bin', 'win', 'yt-dlp.exe'),
    },
    ffmpegZip: 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip',
  },
};

function parseArgs(argv) {
  const platformFlag = argv.includes('--platform') ? argv[argv.indexOf('--platform') + 1] : 'all';
  if (!['mac', 'win', 'all'].includes(platformFlag)) {
    throw new Error('Use --platform mac, --platform win, or --platform all.');
  }
  return { platform: platformFlag };
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function chmodIfPossible(filePath) {
  try { fs.chmodSync(filePath, 0o755); } catch { /* Windows hosts cannot always chmod. */ }
}

function extractZip(zipPath, destDir) {
  ensureDir(destDir);
  if (process.platform !== 'win32') {
    const unzip = spawnSync('unzip', ['-o', zipPath, '-d', destDir], { encoding: 'utf8' });
    if (unzip.status === 0) return;
  } else {
    const tar = spawnSync('tar', ['-xf', zipPath, '-C', destDir], { encoding: 'utf8' });
    if (tar.status === 0) return;
  }
  const powershell = spawnSync('powershell.exe', [
    '-NoProfile',
    '-Command',
    `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`,
  ], { encoding: 'utf8' });
  if (powershell.status !== 0) {
    throw new Error(`Could not extract ${zipPath}: ${powershell.stderr || 'unzip failed'}`);
  }
}

function findFile(dir, names) {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (wanted.has(entry.name.toLowerCase())) return full;
    }
  }
  return '';
}

function copyIfFound(dir, names, dest) {
  const found = findFile(dir, names);
  if (!found) return false;
  fs.copyFileSync(found, dest);
  chmodIfPossible(dest);
  return true;
}

function writeNotice() {
  const notice = [
    'SonomaDLP bundles static FFmpeg builds for zero-setup installs.',
    '',
    'FFmpeg is licensed under the GNU Lesser General Public License (LGPL) version 2.1 or later,',
    'and some builds are licensed under the GNU General Public License (GPL) because they include GPL components.',
    'See the license files copied next to this notice, and https://ffmpeg.org/legal.html.',
    '',
    'macOS builds: https://ffmpeg.martin-riedl.de/',
    'Windows builds: https://www.gyan.dev/ffmpeg/builds/',
    'yt-dlp builds: https://github.com/yt-dlp/yt-dlp/releases',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(root, 'bin', 'FFMPEG-NOTICE.txt'), notice, 'utf8');
}

async function bundleMac() {
  const destDir = path.join(root, 'bin', 'mac');
  ensureDir(destDir);
  console.log('Downloading yt-dlp_macos…');
  await downloadFile(SOURCES.mac.ytDlp.url, SOURCES.mac.ytDlp.dest);
  chmodIfPossible(SOURCES.mac.ytDlp.dest);

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sonomadlp-mac-'));
  for (const build of SOURCES.mac.ffmpeg) {
    console.log(`Downloading macOS ${build.arch} ffmpeg/ffprobe…`);
    const ffmpegZip = path.join(tmpRoot, `ffmpeg-${build.arch}.zip`);
    const ffprobeZip = path.join(tmpRoot, `ffprobe-${build.arch}.zip`);
    await downloadFile(build.ffmpeg, ffmpegZip);
    await downloadFile(build.ffprobe, ffprobeZip);
    const ffmpegDir = path.join(tmpRoot, `ffmpeg-${build.arch}`);
    const ffprobeDir = path.join(tmpRoot, `ffprobe-${build.arch}`);
    extractZip(ffmpegZip, ffmpegDir);
    extractZip(ffprobeZip, ffprobeDir);
    const ffmpegDest = path.join(destDir, `ffmpeg-${build.arch}`);
    const ffprobeDest = path.join(destDir, `ffprobe-${build.arch}`);
    if (!copyIfFound(ffmpegDir, ['ffmpeg'], ffmpegDest)) {
      throw new Error(`ffmpeg binary missing from macOS ${build.arch} archive`);
    }
    if (!copyIfFound(ffprobeDir, ['ffprobe'], ffprobeDest)) {
      throw new Error(`ffprobe binary missing from macOS ${build.arch} archive`);
    }
    copyIfFound(ffmpegDir, ['LICENSE', 'LICENSE.txt', 'COPYING.LGPLv2.1', 'COPYING.GPLv2'], path.join(root, 'bin', `FFMPEG-LICENSE-mac-${build.arch}.txt`));
  }

  const lipo = spawnSync('lipo', ['-create', path.join(destDir, 'ffmpeg-arm64'), path.join(destDir, 'ffmpeg-x64'), '-output', path.join(destDir, 'ffmpeg')], { encoding: 'utf8' });
  if (lipo.status === 0) {
    spawnSync('lipo', ['-create', path.join(destDir, 'ffprobe-arm64'), path.join(destDir, 'ffprobe-x64'), '-output', path.join(destDir, 'ffprobe')]);
    chmodIfPossible(path.join(destDir, 'ffmpeg'));
    chmodIfPossible(path.join(destDir, 'ffprobe'));
    console.log('Created universal macOS ffmpeg/ffprobe with lipo.');
  } else {
    writeMacArchWrapper(path.join(destDir, 'ffmpeg'), 'ffmpeg');
    writeMacArchWrapper(path.join(destDir, 'ffprobe'), 'ffprobe');
    console.log('lipo is unavailable on this host; packaged arch-specific macOS binaries with ffmpeg/ffprobe launchers.');
  }
}

function writeMacArchWrapper(destPath, baseName) {
  const script = `#!/bin/sh
dir=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
arch=$(uname -m)
case "$arch" in
  arm64|aarch64) exec "$dir/${baseName}-arm64" "$@" ;;
  *) exec "$dir/${baseName}-x64" "$@" ;;
esac
`;
  fs.writeFileSync(destPath, script, { mode: 0o755 });
  chmodIfPossible(destPath);
}

async function bundleWin() {
  const destDir = path.join(root, 'bin', 'win');
  ensureDir(destDir);
  console.log('Downloading yt-dlp.exe…');
  await downloadFile(SOURCES.win.ytDlp.url, SOURCES.win.ytDlp.dest);

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sonomadlp-win-'));
  const zipPath = path.join(tmpRoot, 'ffmpeg.zip');
  console.log('Downloading Windows static ffmpeg…');
  await downloadFile(SOURCES.win.ffmpegZip, zipPath);
  extractZip(zipPath, tmpRoot);
  if (!copyIfFound(tmpRoot, ['ffmpeg.exe'], path.join(destDir, 'ffmpeg.exe'))) {
    throw new Error('ffmpeg.exe missing from Windows archive');
  }
  if (!copyIfFound(tmpRoot, ['ffprobe.exe'], path.join(destDir, 'ffprobe.exe'))) {
    throw new Error('ffprobe.exe missing from Windows archive');
  }
  copyIfFound(tmpRoot, ['LICENSE', 'LICENSE.txt', 'COPYING.GPLv3'], path.join(root, 'bin', 'FFMPEG-LICENSE-win.txt'));
}

async function main() {
  const { platform } = parseArgs(process.argv.slice(2));
  ensureDir(path.join(root, 'bin', 'mac'));
  ensureDir(path.join(root, 'bin', 'win'));
  if (platform === 'mac' || platform === 'all') await bundleMac();
  if (platform === 'win' || platform === 'all') await bundleWin();
  writeNotice();
  console.log('Bundled binaries are ready.');
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  });
}

module.exports = {
  parseArgs,
  SOURCES,
};
