'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pluginId = 'com.sonomadlp.resolve';
const distDir = path.join(root, 'dist');
const stageDir = path.join(distDir, pluginId);
const zipPath = path.join(distDir, `${pluginId}.zip`);

const include = [
  'manifest.xml',
  'package.json',
  'main.js',
  'preload.js',
  'index.html',
  'styles.css',
  'renderer.js',
  'README.md',
  'lib',
  'assets',
  'bin',
  'install-mac.sh',
  'install-win.ps1',
];

fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });

for (const name of include) {
  const from = path.join(root, name);
  const to = path.join(stageDir, name);
  if (fs.existsSync(from)) fs.cpSync(from, to, { recursive: true });
}

const native = path.join(root, 'WorkflowIntegration.node');
if (fs.existsSync(native)) {
  fs.copyFileSync(native, path.join(stageDir, 'WorkflowIntegration.node'));
}

fs.rmSync(zipPath, { force: true });
const zip = spawnSync('zip', ['-r', zipPath, pluginId], { cwd: distDir, encoding: 'utf8' });
if (zip.status !== 0) {
  process.stderr.write(zip.stderr || zip.stdout || 'zip failed\n');
  process.exit(1);
}

console.log(`Wrote ${zipPath}`);
