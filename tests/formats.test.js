'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildFormatPlan,
  buildYtDlpArgs,
  needsResolveSafeTranscode,
  buildResolveSafeFfmpegArgs,
  formatLabel,
} = require('../lib/formats');

describe('format argument generation', () => {
  it('builds Resolve-safe 1080p H.264/AAC arguments', () => {
    const plan = buildFormatPlan('1080p');
    const args = buildYtDlpArgs({
      url: 'https://example.com/watch?v=1',
      outputDir: '/tmp/out',
      plan,
      ffmpegLocation: '/opt/homebrew/bin',
    });

    assert.equal(plan.kind, 'video');
    assert.match(plan.formatSelector, /avc1/);
    assert.match(plan.formatSelector, /mp4a/);
    assert.ok(args.includes('--merge-output-format'));
    assert.ok(args.includes('mp4'));
    assert.ok(args.includes('--no-playlist'));
    assert.ok(args.includes('--no-simulate'));
    assert.ok(args.includes('--progress'));
    assert.ok(args.includes('--no-warnings'));
    assert.ok(args.includes('--concurrent-fragments'));
    assert.equal(args[args.indexOf('--concurrent-fragments') + 1], '4');
    assert.ok(args.includes('--remux-video'));
    assert.equal(args[args.indexOf('--remux-video') + 1], 'mp4');
    assert.ok(args.includes('--ffmpeg-location'));
    assert.equal(args.at(-1), 'https://example.com/watch?v=1');

    const eight = buildYtDlpArgs({
      url: 'https://example.com/watch?v=1',
      outputDir: '/tmp/out',
      plan,
      concurrentFragments: 8,
    });
    assert.equal(eight[eight.indexOf('--concurrent-fragments') + 1], '8');
  });

  it('builds mp3 and wav extraction arguments', () => {
    const mp3 = buildYtDlpArgs({
      url: 'https://example.com/a',
      outputDir: '/tmp/out',
      plan: buildFormatPlan('.mp3'),
    });
    assert.ok(mp3.includes('-x'));
    assert.ok(mp3.includes('--audio-format'));
    assert.ok(mp3.includes('mp3'));

    const wav = buildYtDlpArgs({
      url: 'https://example.com/a',
      outputDir: '/tmp/out',
      plan: buildFormatPlan('wav'),
    });
    assert.ok(wav.includes('wav'));
    assert.equal(formatLabel('wav'), '.wav');
  });

  it('builds custom resolution and custom format-string plans', () => {
    const fourK = buildFormatPlan('custom', { customResolution: '2160', customMode: 'video' });
    assert.match(fourK.formatSelector, /height<=2160/);
    assert.equal(fourK.label, 'Custom · 2160p');

    const custom = buildFormatPlan('custom', { customFormatString: 'bv*+ba/b' });
    assert.equal(custom.formatSelector, 'bv*+ba/b');
    assert.equal(custom.resolveSafe, false);
  });

  it('builds per-item video quality and audio format arguments', () => {
    const video = buildFormatPlan('custom', { mediaType: 'video', quality: '720' });
    assert.equal(video.kind, 'video');
    assert.match(video.formatSelector, /height<=720/);
    assert.equal(video.mergeOutputFormat, 'mp4');
    assert.equal(video.label, '720p');

    const fourK = buildFormatPlan('2160p');
    assert.match(fourK.formatSelector, /height<=2160/);
    assert.equal(fourK.label, '2160p (4K)');

    const m4a = buildFormatPlan('m4a', { audioBitrate: '192' });
    const args = buildYtDlpArgs({
      url: 'https://example.com/a',
      outputDir: '/tmp/out',
      plan: m4a,
    });
    assert.equal(m4a.kind, 'audio');
    assert.ok(args.includes('-x'));
    assert.ok(args.includes('m4a'));
    assert.ok(args.includes('192K'));
  });

  it('detects when a probe is not Resolve-safe and builds ffmpeg args', () => {
    const plan = buildFormatPlan('1080p');
    const unsafe = {
      streams: [
        { codec_type: 'video', codec_name: 'vp9' },
        { codec_type: 'audio', codec_name: 'opus' },
      ],
      format: { format_name: 'webm' },
    };
    assert.equal(needsResolveSafeTranscode(unsafe, plan), true);

    const args = buildResolveSafeFfmpegArgs('/tmp/in.webm', '/tmp/out.mp4', unsafe);
    assert.ok(args.includes('libx264'));
    assert.ok(args.includes('aac'));
    assert.equal(args.at(-1), '/tmp/out.mp4');

    const safe = {
      streams: [
        { codec_type: 'video', codec_name: 'h264' },
        { codec_type: 'audio', codec_name: 'aac' },
      ],
      format: { format_name: 'mov,mp4,m4a,3gp,3g2,mj2' },
    };
    assert.equal(needsResolveSafeTranscode(safe, plan), false);

    const remuxOnly = {
      streams: [
        { codec_type: 'video', codec_name: 'h264' },
        { codec_type: 'audio', codec_name: 'aac' },
      ],
      format: { format_name: 'matroska,webm' },
    };
    assert.equal(needsResolveSafeTranscode(remuxOnly, plan), true);
    const remuxArgs = buildResolveSafeFfmpegArgs('/tmp/in.mkv', '/tmp/out.mp4', remuxOnly);
    assert.equal(remuxArgs[remuxArgs.indexOf('-c:v') + 1], 'copy');
    assert.equal(remuxArgs[remuxArgs.indexOf('-c:a') + 1], 'copy');
  });
});
