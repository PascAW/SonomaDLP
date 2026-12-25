'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { DownloadQueue, canTransition } = require('../lib/queue');

function waitFor(predicate, timeoutMs = 1000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      if (predicate()) return resolve();
      if (Date.now() - start > timeoutMs) return reject(new Error('timeout'));
      setTimeout(tick, 10);
    };
    tick();
  });
}

describe('queue state transitions', () => {
  it('allows only valid status changes', () => {
    assert.equal(canTransition('queued', 'running'), true);
    assert.equal(canTransition('queued', 'canceled'), true);
    assert.equal(canTransition('running', 'done'), true);
    assert.equal(canTransition('running', 'failed'), true);
    assert.equal(canTransition('done', 'queued'), false);
    assert.equal(canTransition('failed', 'queued'), true);
  });

  it('runs jobs sequentially and marks them done', async () => {
    const seen = [];
    const queue = new DownloadQueue({
      concurrency: 1,
      worker: async (job, controls) => {
        seen.push(job.id);
        controls.update({ percent: 50, stage: 'downloading' });
        return { filePath: `/tmp/${job.id}.mp4` };
      },
    });

    const first = queue.enqueue({ url: 'https://a', title: 'A' });
    const second = queue.enqueue({ url: 'https://b', title: 'B' });
    await waitFor(() => queue.snapshot().every((job) => job.status === 'done'));

    const jobs = queue.snapshot();
    assert.equal(jobs[0].status, 'done');
    assert.equal(jobs[1].status, 'done');
    assert.equal(jobs[0].filePath, `/tmp/${first.id}.mp4`);
    assert.deepEqual(seen, [first.id, second.id]);
  });

  it('cancels a queued job before it starts', async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const queue = new DownloadQueue({
      concurrency: 1,
      worker: async () => {
        await gate;
        return { filePath: '/tmp/a.mp4' };
      },
    });

    queue.enqueue({ url: 'https://a', title: 'A' });
    const queued = queue.enqueue({ url: 'https://b', title: 'B' });
    const canceled = queue.cancel(queued.id);
    assert.equal(canceled.status, 'canceled');
    release();
    await waitFor(() => queue.get(queued.id).status === 'canceled' && queue.snapshot()[0].status === 'done');
    assert.equal(queue.get(queued.id).status, 'canceled');
  });

  it('cancels a running job through the worker abort hook', async () => {
    const queue = new DownloadQueue({
      concurrency: 1,
      worker: (job, controls) => new Promise((resolve, reject) => {
        controls.setAbort(() => {
          const error = new Error('canceled');
          error.canceled = true;
          reject(error);
        });
      }),
    });

    const job = queue.enqueue({ url: 'https://a', title: 'A' });
    await waitFor(() => queue.get(job.id).status === 'running');
    queue.cancel(job.id);
    await waitFor(() => queue.get(job.id).status === 'canceled');
    assert.equal(queue.get(job.id).status, 'canceled');
  });

  it('marks worker failures as failed and supports retry', async () => {
    let attempts = 0;
    const queue = new DownloadQueue({
      concurrency: 1,
      worker: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('network down');
        return { filePath: '/tmp/ok.mp4' };
      },
    });

    const job = queue.enqueue({ url: 'https://a', title: 'A' });
    await waitFor(() => queue.get(job.id).status === 'failed');
    assert.equal(queue.get(job.id).error, 'network down');
    queue.retry(job.id);
    await waitFor(() => queue.get(job.id).status === 'done');
    assert.equal(queue.get(job.id).filePath, '/tmp/ok.mp4');
  });
});
