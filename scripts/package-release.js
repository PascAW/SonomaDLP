'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pluginId = 'com.sonomadlp.resolve';
const distDir = path.join(root, 'dist');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;

const shared = [
  'manifest.xml',
  'package.json',
  'main.js',
  'preload.js',
  'index.html',
  'styles.css',
  'renderer.js',
  'README.md',
  'LICENSE',
  'lib',
  'assets',
  'install-mac.sh',
  'install-win.ps1',
];

function parseArgs(argv) {
  const platformFlag = argv.includes('--platform') ? argv[argv.indexOf('--platform') + 1] : 'all';
  if (!['mac', 'win', 'all'].includes(platformFlag)) {
    throw new Error('Use --platform mac, --platform win, or --platform all.');
  }
  return {
    platform: platformFlag,
    skipBundle: argv.includes('--skip-bundle'),
  };
}

function copyShared(stageDir) {
  fs.mkdirSync(stageDir, { recursive: true });
  for (const name of shared) {
    const from = path.join(root, name);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(stageDir, name), { recursive: true });
  }
  const native = path.join(root, 'WorkflowIntegration.node');
  if (fs.existsSync(native)) {
    fs.copyFileSync(native, path.join(stageDir, 'WorkflowIntegration.node'));
  }
}

function copyBinPlatform(stageDir, platform) {
  const from = path.join(root, 'bin', platform);
  const to = path.join(stageDir, 'bin', platform);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (fs.existsSync(from)) fs.cpSync(from, to, { recursive: true });
  for (const name of ['README.md', 'FFMPEG-NOTICE.txt', 'FFMPEG-LICENSE-win.txt', 'FFMPEG-LICENSE-mac-arm64.txt', 'FFMPEG-LICENSE-mac-x64.txt']) {
    const license = path.join(root, 'bin', name);
    if (fs.existsSync(license)) {
      fs.mkdirSync(path.join(stageDir, 'bin'), { recursive: true });
      fs.copyFileSync(license, path.join(stageDir, 'bin', name));
    }
  }
}

function zipDir(stageParent, folderName, zipPath) {
  fs.rmSync(zipPath, { force: true });
  if (process.platform === 'win32') {
    const tar = spawnSync('tar', ['-a', '-c', '-f', zipPath, folderName], { cwd: stageParent, encoding: 'utf8' });
    if (tar.status === 0) return;
    const powershell = spawnSync('powershell.exe', [
      '-NoProfile',
      '-Command',
      `Compress-Archive -LiteralPath '${path.join(stageParent, folderName).replace(/'/g, "''")}' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`,
    ], { encoding: 'utf8' });
    if (powershell.status !== 0) {
      throw new Error(powershell.stderr || tar.stderr || `Failed to write ${zipPath}`);
    }
    return;
  }

  const zip = spawnSync('zip', ['-r', zipPath, folderName], { cwd: stageParent, encoding: 'utf8' });
  if (zip.status !== 0) {
    throw new Error(zip.stderr || zip.stdout || `Failed to write ${zipPath}`);
  }
}

function requireBinary(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`${label} is missing. Run npm run bundle:mac and npm run bundle:win first.`);
  }
}

async function main() {
  const { platform, skipBundle } = parseArgs(process.argv.slice(2));
  if (!skipBundle) {
    const bundlePlatform = platform === 'all' ? 'all' : platform;
    const bundle = spawnSync(process.execPath, [path.join(__dirname, 'bundle-binaries.js'), '--platform', bundlePlatform], {
      cwd: root,
      stdio: 'inherit',
    });
    if (bundle.status !== 0) process.exit(bundle.status || 1);
  }

  fs.mkdirSync(distDir, { recursive: true });

  if (platform === 'mac' || platform === 'all') {
    requireBinary(path.join(root, 'bin', 'mac', 'yt-dlp'), 'bin/mac/yt-dlp');
    const macFfmpeg = ['ffmpeg', 'ffmpeg-arm64', 'ffmpeg-x64']
      .some((name) => fs.existsSync(path.join(root, 'bin', 'mac', name)));
    if (!macFfmpeg) throw new Error('macOS ffmpeg binaries are missing. Run npm run bundle:mac first.');

    const macStageParent = path.join(distDir, 'mac');
    const macStage = path.join(macStageParent, pluginId);
    fs.rmSync(macStageParent, { recursive: true, force: true });
    copyShared(macStage);
    copyBinPlatform(macStage, 'mac');
    const macZip = path.join(distDir, `SonomaDLP-${version}-macOS.zip`);
    zipDir(macStageParent, pluginId, macZip);
    console.log(`Wrote ${macZip}`);
  }

  if (platform === 'win' || platform === 'all') {
    requireBinary(path.join(root, 'bin', 'win', 'yt-dlp.exe'), 'bin/win/yt-dlp.exe');
    requireBinary(path.join(root, 'bin', 'win', 'ffmpeg.exe'), 'bin/win/ffmpeg.exe');

    const winStageParent = path.join(distDir, 'win');
    const winStage = path.join(winStageParent, pluginId);
    fs.rmSync(winStageParent, { recursive: true, force: true });
    copyShared(winStage);
    copyBinPlatform(winStage, 'win');
    const winZip = path.join(distDir, `SonomaDLP-${version}-Windows.zip`);
    zipDir(winStageParent, pluginId, winZip);
    console.log(`Wrote ${winZip}`);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  });
}
