'use strict';

const fs = require('fs');
const path = require('path');
const { spawnCaptured } = require('./process');
const {
  needsResolveSafeTranscode,
  buildResolveSafeFfmpegArgs,
} = require('./formats');

function parseProbeJson(stdout) {
  try {
    return JSON.parse(stdout);
  } catch {
    return null;
  }
}

async function probeMedia(ffprobePath, filePath, env) {
  if (!ffprobePath || !filePath || !fs.existsSync(filePath)) return null;
  const { done } = spawnCaptured(ffprobePath, [
    '-v', 'error',
    '-show_streams',
    '-show_format',
    '-of', 'json',
    filePath,
  ], { env, detached: false });
  const result = await done;
  if (result.code !== 0) return null;
  return parseProbeJson(result.stdout);
}

function replaceExtension(filePath, ext) {
  const parsed = path.parse(filePath);
  return path.join(parsed.dir, `${parsed.name}${ext}`);
}

async function ensureResolveSafeFile({
  filePath,
  plan,
  ffmpegPath,
  ffprobePath,
  env,
  onLog,
}) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error('Downloaded file is missing.');
  }
  if (!plan || plan.kind !== 'video') return filePath;
  if (!ffmpegPath) {
    if (onLog) onLog('ffmpeg is missing, so the file was left in the format yt-dlp produced.');
    return filePath;
  }

  const probe = await probeMedia(ffprobePath, filePath, env);
  if (!needsResolveSafeTranscode(probe, plan)) return filePath;

  const outputPath = replaceExtension(filePath, '.resolve.mp4');
  const finalPath = replaceExtension(filePath, '.mp4');
  if (onLog) onLog(`Converting to Resolve-safe H.264/AAC MP4: ${path.basename(finalPath)}`);

  const args = buildResolveSafeFfmpegArgs(filePath, outputPath, probe);
  const { done } = spawnCaptured(ffmpegPath, args, { env, detached: false });
  const result = await done;
  if (result.code !== 0 || !fs.existsSync(outputPath)) {
    throw new Error(`ffmpeg conversion failed: ${(result.stderr || '').trim() || `exit ${result.code}`}`);
  }

  if (path.resolve(filePath) !== path.resolve(finalPath) && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  if (fs.existsSync(finalPath) && path.resolve(finalPath) !== path.resolve(outputPath)) {
    fs.unlinkSync(finalPath);
  }
  fs.renameSync(outputPath, finalPath);
  return finalPath;
}

function parseMetadataJson(stdout) {
  const text = String(stdout || '').trim();
  if (!text) throw new Error('yt-dlp returned no metadata.');
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    try {
      return JSON.parse(lines[i]);
    } catch {
      // Keep scanning upward for the JSON object.
    }
  }
  throw new Error('Could not parse yt-dlp metadata JSON.');
}

function hasUsableMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object') return false;
  const title = String(metadata.title || '').trim();
  if (!title) return false;
  const id = String(metadata.id || metadata.videoId || '').trim();
  const url = String(metadata.webpageUrl || metadata.url || '').trim();
  return Boolean(id || url || title);
}

function summarizeMetadata(info) {
  const durationSeconds = Number(info.duration);
  let duration = info.duration_string || '';
  if (!duration && Number.isFinite(durationSeconds)) {
    const total = Math.max(0, Math.round(durationSeconds));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    duration = hours
      ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      : `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  return {
    id: info.id || '',
    title: info.title || info.fulltitle || 'Untitled',
    uploader: info.uploader || info.channel || info.creator || '',
    duration,
    durationSeconds: Number.isFinite(durationSeconds) ? durationSeconds : null,
    thumbnail: info.thumbnail || '',
    webpageUrl: info.webpage_url || info.original_url || '',
    extractor: info.extractor_key || info.extractor || '',
  };
}

function findNewestMediaFile(downloadDir, videoId) {
  if (!downloadDir || !fs.existsSync(downloadDir)) return '';
  const files = fs.readdirSync(downloadDir)
    .map((name) => path.join(downloadDir, name))
    .filter((filePath) => {
      try {
        return fs.statSync(filePath).isFile();
      } catch {
        return false;
      }
    })
    .filter((filePath) => !/\.(part|ytdl|temp)$/i.test(filePath))
    .filter((filePath) => !videoId || path.basename(filePath).includes(videoId))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return files[0] || '';
}

module.exports = {
  probeMedia,
  ensureResolveSafeFile,
  parseMetadataJson,
  summarizeMetadata,
  hasUsableMetadata,
  findNewestMediaFile,
  replaceExtension,
};
