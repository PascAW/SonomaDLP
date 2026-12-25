'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  parseYtDlpLine,
  applyProgressEvent,
  createLineBuffer,
} = require('../lib/progress');

describe('yt-dlp progress parsing', () => {
  it('parses classic download progress lines', () => {
    const event = parseYtDlpLine('[download]   8.0% of  10.00MiB at  110.42MiB/s ETA 00:03');
    assert.equal(event.type, 'progress');
    assert.equal(event.percent, 8);
    assert.equal(event.speed, '110.42MiB/s');
    assert.equal(event.eta, '00:03');
  });

  it('parses progress-template lines', () => {
    const event = parseYtDlpLine('PROGRESS|  42.5%|  12.00MiB/s|00:11|downloading');
    assert.equal(event.type, 'progress');
    assert.equal(event.percent, 42.5);
    assert.equal(event.speed, '12.00MiB/s');
    assert.equal(event.eta, '00:11');
    assert.equal(event.status, 'downloading');
  });

  it('parses destination, merger, extract-audio, and FILEPATH lines', () => {
    assert.equal(
      parseYtDlpLine('[download] Destination: /tmp/Clip [abc].f137.mp4').path,
      '/tmp/Clip [abc].f137.mp4'
    );
    assert.equal(
      parseYtDlpLine('[Merger] Merging formats into "/Users/me/Clip [abc].mp4"').path,
      '/Users/me/Clip [abc].mp4'
    );
    assert.equal(
      parseYtDlpLine('[ExtractAudio] Destination: C:\\Media\\Song [xyz].mp3').path,
      'C:\\Media\\Song [xyz].mp3'
    );
    assert.equal(
      parseYtDlpLine('FILEPATH:/Users/me/Clip [abc].mp4').path,
      '/Users/me/Clip [abc].mp4'
    );
  });

  it('parses already-downloaded and finished lines', () => {
    const already = parseYtDlpLine('[download] /tmp/Clip.mp4 has already been downloaded');
    assert.equal(already.type, 'filepath');
    assert.equal(already.path, '/tmp/Clip.mp4');

    const finished = parseYtDlpLine('[download] 100% of  10.00MiB in 00:00:05');
    assert.equal(finished.percent, 100);
  });

  it('applies progress events onto job state', () => {
    let state = { percent: 0, speed: '', eta: '', stage: 'queued', filePath: '', partialPaths: [] };
    state = applyProgressEvent(state, parseYtDlpLine('[download] Destination: /tmp/a.mp4'));
    state = applyProgressEvent(state, parseYtDlpLine('PROGRESS|  10%|1MiB/s|00:09|downloading'));
    state = applyProgressEvent(state, parseYtDlpLine('FILEPATH:/tmp/a.mp4'));
    assert.equal(state.percent, 10);
    assert.equal(state.filePath, '/tmp/a.mp4');
    assert.ok(state.partialPaths.includes('/tmp/a.mp4.part'));
  });

  it('buffers chunked stdout into lines', () => {
    const lines = [];
    const buffer = createLineBuffer((line) => lines.push(line));
    buffer.push('PROGRESS|  1%|1MiB/s|00:10|down');
    buffer.push('loading\nFILEPATH:/tmp/a.mp4\n');
    buffer.flush();
    assert.deepEqual(lines, [
      'PROGRESS|  1%|1MiB/s|00:10|downloading',
      'FILEPATH:/tmp/a.mp4',
    ]);
  });
});
