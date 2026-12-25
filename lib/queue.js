'use strict';

const { JOB_STATUS } = require('./constants');

const TERMINAL = new Set([JOB_STATUS.DONE, JOB_STATUS.FAILED, JOB_STATUS.CANCELED]);

function createId(prefix = 'job') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function cloneJob(job) {
  return {
    ...job,
    partialPaths: [...(job.partialPaths || [])],
  };
}

class DownloadQueue {
  constructor({ concurrency = 1, worker, onUpdate } = {}) {
    if (typeof worker !== 'function') {
      throw new Error('DownloadQueue requires a worker function.');
    }
    this.worker = worker;
    this.onUpdate = typeof onUpdate === 'function' ? onUpdate : () => {};
    this.concurrency = Math.max(1, Number(concurrency) || 1);
    this.jobs = [];
    this.active = new Map();
    this.paused = false;
  }

  setConcurrency(value) {
    this.concurrency = Math.max(1, Number(value) || 1);
    this.pump();
    this.emit();
  }

  snapshot() {
    return this.jobs.map(cloneJob);
  }

  get(id) {
    const job = this.jobs.find((item) => item.id === id);
    return job ? cloneJob(job) : null;
  }

  enqueue(input) {
    const job = {
      id: input.id || createId(),
      url: input.url,
      title: input.title || input.url,
      uploader: input.uploader || '',
      duration: input.duration || '',
      thumbnail: input.thumbnail || '',
      videoId: input.videoId || '',
      preset: input.preset || '1080p',
      formatLabel: input.formatLabel || '1080p',
      custom: input.custom || {},
      source: input.source || 'manual',
      playlistId: input.playlistId || '',
      status: JOB_STATUS.QUEUED,
      percent: 0,
      speed: '',
      eta: '',
      stage: 'queued',
      filePath: '',
      error: '',
      partialPaths: [],
      createdAt: Date.now(),
    };
    this.jobs.push(job);
    this.emit();
    this.pump();
    return cloneJob(job);
  }

  update(id, patch) {
    const job = this.jobs.find((item) => item.id === id);
    if (!job || TERMINAL.has(job.status)) return job ? cloneJob(job) : null;
    Object.assign(job, patch);
    this.emit();
    return cloneJob(job);
  }

  cancel(id) {
    const job = this.jobs.find((item) => item.id === id);
    if (!job || TERMINAL.has(job.status)) return job ? cloneJob(job) : null;

    if (job.status === JOB_STATUS.QUEUED) {
      job.status = JOB_STATUS.CANCELED;
      job.stage = 'canceled';
      job.error = '';
      this.emit();
      return cloneJob(job);
    }

    const active = this.active.get(id);
    job.status = JOB_STATUS.CANCELED;
    job.stage = 'canceled';
    if (active && typeof active.cancel === 'function') {
      active.cancel();
    }
    this.emit();
    return cloneJob(job);
  }

  retry(id) {
    const job = this.jobs.find((item) => item.id === id);
    if (!job || (job.status !== JOB_STATUS.FAILED && job.status !== JOB_STATUS.CANCELED)) {
      return job ? cloneJob(job) : null;
    }
    job.status = JOB_STATUS.QUEUED;
    job.stage = 'queued';
    job.percent = 0;
    job.speed = '';
    job.eta = '';
    job.error = '';
    job.filePath = '';
    this.emit();
    this.pump();
    return cloneJob(job);
  }

  clearFinished() {
    this.jobs = this.jobs.filter((job) => !TERMINAL.has(job.status) || job.status === JOB_STATUS.FAILED);
    this.jobs = this.jobs.filter((job) => job.status !== JOB_STATUS.DONE && job.status !== JOB_STATUS.CANCELED);
    this.emit();
  }

  pump() {
    if (this.paused) return;
    while (this.active.size < this.concurrency) {
      const next = this.jobs.find((job) => job.status === JOB_STATUS.QUEUED);
      if (!next) break;
      this.start(next);
    }
  }

  start(job) {
    job.status = JOB_STATUS.RUNNING;
    job.stage = 'starting';
    job.percent = 0;
    this.emit();

    let canceled = false;
    const handle = {
      cancel() {
        canceled = true;
        if (typeof handle.abort === 'function') handle.abort();
      },
      abort: null,
    };
    this.active.set(job.id, handle);

    Promise.resolve()
      .then(() => this.worker(cloneJob(job), {
        isCanceled: () => canceled || job.status === JOB_STATUS.CANCELED,
        setAbort: (fn) => {
          handle.abort = fn;
        },
        update: (patch) => {
          if (job.status === JOB_STATUS.CANCELED) return;
          Object.assign(job, patch);
          this.emit();
        },
      }))
      .then((result) => {
        if (job.status === JOB_STATUS.CANCELED || canceled) {
          job.status = JOB_STATUS.CANCELED;
          job.stage = 'canceled';
          return;
        }
        job.status = JOB_STATUS.DONE;
        job.stage = 'done';
        job.percent = 100;
        job.speed = '';
        job.eta = '';
        if (result && result.filePath) job.filePath = result.filePath;
      })
      .catch((error) => {
        if (job.status === JOB_STATUS.CANCELED || canceled || (error && error.canceled)) {
          job.status = JOB_STATUS.CANCELED;
          job.stage = 'canceled';
          job.error = '';
          return;
        }
        job.status = JOB_STATUS.FAILED;
        job.stage = 'failed';
        job.error = error && error.message ? error.message : String(error);
      })
      .finally(() => {
        this.active.delete(job.id);
        this.emit();
        this.pump();
      });
  }

  emit() {
    this.onUpdate(this.snapshot());
  }
}

function canTransition(from, to) {
  const allowed = {
    [JOB_STATUS.QUEUED]: [JOB_STATUS.RUNNING, JOB_STATUS.CANCELED],
    [JOB_STATUS.RUNNING]: [JOB_STATUS.DONE, JOB_STATUS.FAILED, JOB_STATUS.CANCELED],
    [JOB_STATUS.DONE]: [],
    [JOB_STATUS.FAILED]: [JOB_STATUS.QUEUED],
    [JOB_STATUS.CANCELED]: [JOB_STATUS.QUEUED],
  };
  return (allowed[from] || []).includes(to);
}

module.exports = {
  DownloadQueue,
  createId,
  canTransition,
  TERMINAL,
};
