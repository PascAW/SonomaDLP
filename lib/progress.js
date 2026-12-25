'use strict';

function cleanToken(value) {
  return String(value || '')
    .replace(/\u001b\[[0-9;]*m/g, '')
    .trim();
}

function parsePercent(value) {
  const text = String(value || '').trim();
  const match = text.match(/^(\d+(?:\.\d+)?)\s*%?$/) || text.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) return null;
  const percent = Number(match[1]);
  if (!Number.isFinite(percent)) return null;
  return Math.max(0, Math.min(100, percent));
}

function parseTemplateProgress(line) {
  const text = cleanToken(line);
  if (!text.startsWith('PROGRESS|')) return null;
  const parts = text.split('|');
  return {
    type: 'progress',
    percent: parsePercent(parts[1]),
    speed: cleanToken(parts[2]) || '',
    eta: cleanToken(parts[3]) || '',
    status: cleanToken(parts[4]) || 'downloading',
    raw: text,
  };
}

function parseClassicProgress(line) {
  const text = cleanToken(line);
  const download = text.match(
    /^\[download\]\s+(\d+(?:\.\d+)?)%\s+(?:of\s+~?\s*\S+\s+)?(?:at\s+(\S+)\s+)?(?:ETA\s+(\S+))?/i
  );
  if (download) {
    return {
      type: 'progress',
      percent: parsePercent(`${download[1]}%`),
      speed: cleanToken(download[2] || ''),
      eta: cleanToken(download[3] || ''),
      status: 'downloading',
      raw: text,
    };
  }

  const finished = text.match(/^\[download\]\s+100(?:\.0+)?%\s+of\s+/i);
  if (finished) {
    return {
      type: 'progress',
      percent: 100,
      speed: '',
      eta: '00:00',
      status: 'finished',
      raw: text,
    };
  }

  return null;
}

function unquote(value) {
  const text = cleanToken(value);
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    return text.slice(1, -1);
  }
  return text;
}

function parseDestination(line) {
  const text = cleanToken(line);

  if (text.startsWith('FILEPATH:')) {
    return {
      type: 'filepath',
      path: unquote(text.slice('FILEPATH:'.length)),
      raw: text,
    };
  }

  const destination = text.match(/^\[download\]\s+Destination:\s+(.+)$/i);
  if (destination) {
    return { type: 'destination', path: unquote(destination[1]), raw: text };
  }

  const already = text.match(/^\[download\]\s+(.+?)\s+has already been downloaded/i);
  if (already) {
    return { type: 'filepath', path: unquote(already[1]), raw: text };
  }

  const merger = text.match(/^\[Merger\]\s+Merging formats into\s+(.+)$/i);
  if (merger) {
    return { type: 'merger', path: unquote(merger[1]), raw: text };
  }

  const extract = text.match(/^\[ExtractAudio\]\s+Destination:\s+(.+)$/i);
  if (extract) {
    return { type: 'destination', path: unquote(extract[1]), raw: text };
  }

  const videoConvertor = text.match(/^\[VideoConvertor\]\s+(?:Converting video from \S+ to \S+;\s+)?Destination:\s+(.+)$/i);
  if (videoConvertor) {
    return { type: 'destination', path: unquote(videoConvertor[1]), raw: text };
  }

  return null;
}

function parseStage(line) {
  const text = cleanToken(line);
  if (/^\[Merger\]/i.test(text)) return { type: 'stage', status: 'merging', raw: text };
  if (/^\[ExtractAudio\]/i.test(text)) return { type: 'stage', status: 'extracting audio', raw: text };
  if (/^\[VideoConvertor\]/i.test(text) || /^\[ffmpeg\]/i.test(text)) {
    return { type: 'stage', status: 'converting', raw: text };
  }
  if (/^\[download\]\s+Downloading playlist/i.test(text)) {
    return { type: 'stage', status: 'playlist', raw: text };
  }
  return null;
}

function parseYtDlpLine(line) {
  if (line == null) return null;
  const text = String(line).replace(/\r/g, '').trim();
  if (!text) return null;

  return (
    parseTemplateProgress(text)
    || parseDestination(text)
    || parseClassicProgress(text)
    || parseStage(text)
    || { type: 'log', raw: text }
  );
}

function applyProgressEvent(state, event) {
  const next = { ...state };
  if (!event) return next;

  if (event.type === 'progress') {
    if (event.percent != null) next.percent = event.percent;
    if (event.speed) next.speed = event.speed;
    if (event.eta) next.eta = event.eta;
    if (event.status) next.stage = event.status;
  } else if (event.type === 'destination' || event.type === 'merger' || event.type === 'filepath') {
    if (event.path) {
      next.filePath = event.path;
      if (event.type === 'destination') {
        next.partialPaths = Array.from(new Set([...(next.partialPaths || []), event.path, `${event.path}.part`]));
      }
    }
    if (event.type === 'merger') next.stage = 'merging';
  } else if (event.type === 'stage' && event.status) {
    next.stage = event.status;
  }

  return next;
}

function createLineBuffer(onLine) {
  let buffer = '';
  return {
    push(chunk) {
      buffer += String(chunk).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) onLine(line);
    },
    flush() {
      if (buffer) {
        onLine(buffer);
        buffer = '';
      }
    },
  };
}

module.exports = {
  parsePercent,
  parseTemplateProgress,
  parseClassicProgress,
  parseDestination,
  parseYtDlpLine,
  applyProgressEvent,
  createLineBuffer,
};
