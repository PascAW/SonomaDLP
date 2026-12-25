'use strict';

(function (root) {
  function latestJobFor(jobs, match = {}) {
    const list = Array.isArray(jobs) ? jobs : [];
    for (let index = list.length - 1; index >= 0; index -= 1) {
      const job = list[index];
      if (!job) continue;
      if (match.jobId && job.id === match.jobId) return job;
      if (match.videoId && job.videoId && job.videoId === match.videoId) return job;
      if (match.url && job.url && job.url === match.url) return job;
    }
    return null;
  }

  function cardPhase(job) {
    if (!job) return 'idle';
    if (job.status === 'queued' || job.status === 'running') return 'active';
    if (job.status === 'done') return 'done';
    if (job.status === 'failed' || job.status === 'canceled') return 'retry';
    return 'idle';
  }

  function trayJobs(jobs, limit = 3) {
    const list = Array.isArray(jobs) ? jobs : [];
    const active = list.filter((job) => job.status === 'running' || job.status === 'queued');
    const recentDone = list.filter((job) => job.status === 'done').slice(-2);
    const combined = [...active];
    for (const job of recentDone) {
      if (!combined.some((item) => item.id === job.id)) combined.push(job);
    }
    return combined.slice(0, Math.max(1, Number(limit) || 3));
  }

  function queueBadgeCount(jobs) {
    return (Array.isArray(jobs) ? jobs : []).filter((job) => job.status === 'running' || job.status === 'queued').length;
  }

  function progressLabel(job) {
    if (!job) return '';
    if (job.status === 'queued') return 'Waiting in queue';
    if (job.status === 'done') return 'Ready to drag';
    if (job.status === 'failed') return job.error || 'Failed';
    if (job.status === 'canceled') return 'Canceled';
    const percent = `${Math.round(job.percent || 0)}%`;
    const speed = job.speed || '—';
    const eta = job.eta || '—';
    return `${percent} · ${speed} · ETA ${eta}`;
  }

  const api = {
    latestJobFor,
    cardPhase,
    trayJobs,
    queueBadgeCount,
    progressLabel,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.SonomaQueueView = api;
  }
}(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this)));
