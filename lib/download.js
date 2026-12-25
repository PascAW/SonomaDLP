'use strict';

const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');

async function downloadFile(url, destPath, { onProgress, headers } = {}) {
  const response = await fetch(url, {
    redirect: 'follow',
    headers: {
      'User-Agent': 'SonomaDLP',
      Accept: 'application/octet-stream',
      ...(headers || {}),
    },
  });
  if (!response.ok) {
    throw new Error(`Download failed (${response.status}) for ${url}`);
  }

  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const total = Number(response.headers.get('content-length')) || 0;
  let received = 0;
  const tempPath = `${destPath}.download`;

  const nodeStream = Readable.fromWeb(response.body);
  nodeStream.on('data', (chunk) => {
    received += chunk.length;
    if (typeof onProgress === 'function') {
      onProgress({
        received,
        total,
        percent: total ? Math.min(100, (received / total) * 100) : 0,
      });
    }
  });

  await pipeline(nodeStream, fs.createWriteStream(tempPath));
  fs.renameSync(tempPath, destPath);
  return destPath;
}

async function fetchJson(url, headers = {}) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'SonomaDLP',
      Accept: 'application/vnd.github+json',
      ...headers,
    },
  });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}) for ${url}`);
  }
  return response.json();
}

module.exports = {
  downloadFile,
  fetchJson,
};
