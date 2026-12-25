'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function killProcessTree(child, platform = process.platform) {
  if (!child || child.killed || child.exitCode != null) return Promise.resolve();

  return new Promise((resolve) => {
    const pid = child.pid;
    if (!pid) {
      resolve();
      return;
    }

    if (platform === 'win32') {
      const killer = spawn('taskkill', ['/PID', String(pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
      });
      killer.on('exit', () => resolve());
      killer.on('error', () => {
        try { child.kill(); } catch { /* ignore */ }
        resolve();
      });
      return;
    }

    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      try { child.kill('SIGTERM'); } catch { /* ignore */ }
    }

    const timer = setTimeout(() => {
      try { process.kill(-pid, 'SIGKILL'); } catch {
        try { child.kill('SIGKILL'); } catch { /* ignore */ }
      }
      resolve();
    }, 1500);

    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

function spawnCaptured(command, args, options = {}) {
  const child = spawn(command, args, {
    windowsHide: true,
    detached: options.platform !== 'win32' && options.detached !== false,
    env: options.env || process.env,
    cwd: options.cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stdout = '';
  let stderr = '';

  child.stdout.on('data', (chunk) => {
    const text = chunk.toString('utf8');
    stdout += text;
    if (options.onStdout) options.onStdout(text);
  });
  child.stderr.on('data', (chunk) => {
    const text = chunk.toString('utf8');
    stderr += text;
    if (options.onStderr) options.onStderr(text);
  });

  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code, signal) => {
      resolve({ code, signal, stdout, stderr, child });
    });
  });

  return { child, done };
}

function collectPartialFiles(downloadDir, hints = []) {
  const found = new Set();
  for (const hint of hints) {
    if (!hint) continue;
    found.add(hint);
    found.add(`${hint}.part`);
    found.add(`${hint}.ytdl`);
  }

  if (downloadDir && fs.existsSync(downloadDir)) {
    for (const name of fs.readdirSync(downloadDir)) {
      if (name.endsWith('.part') || name.endsWith('.ytdl') || name.endsWith('.temp')) {
        const matchesHint = hints.some((hint) => hint && name.includes(path.basename(hint).replace(/\.part$/, '')));
        if (!hints.length || matchesHint) {
          found.add(path.join(downloadDir, name));
        }
      }
    }
  }

  return Array.from(found);
}

function cleanupFiles(filePaths) {
  const removed = [];
  for (const filePath of filePaths) {
    try {
      if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        fs.unlinkSync(filePath);
        removed.push(filePath);
      }
    } catch {
      // Best-effort cleanup of partial downloads.
    }
  }
  return removed;
}

module.exports = {
  killProcessTree,
  spawnCaptured,
  collectPartialFiles,
  cleanupFiles,
};
