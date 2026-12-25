'use strict';

const fs = require('fs');
const path = require('path');
const { PLUGIN_ID } = require('./constants');
const { maybeAsync, resolveCall } = require('./async');

class ResolveBridge {
  constructor({ pluginDir, pluginId = PLUGIN_ID } = {}) {
    this.pluginDir = pluginDir;
    this.pluginId = pluginId;
    this.workflow = null;
    this.resolve = null;
    this.connected = false;
    this.mode = 'standalone';
    this.lastError = '';
  }

  status() {
    return {
      connected: this.connected,
      mode: this.mode,
      lastError: this.lastError,
      pluginId: this.pluginId,
    };
  }

  async connect() {
    const nativePath = path.join(this.pluginDir, 'WorkflowIntegration.node');
    if (!fs.existsSync(nativePath)) {
      this.mode = 'standalone';
      this.connected = false;
      this.lastError = 'WorkflowIntegration.node was not found. Running in standalone preview mode.';
      return this.status();
    }

    try {
      // Native addon supplied by the installed DaVinci Resolve Studio developer package.
      // eslint-disable-next-line import/no-dynamic-require, global-require
      this.workflow = require(nativePath);
      const initialized = await maybeAsync(
        typeof this.workflow.InitializePromise === 'function'
          ? this.workflow.InitializePromise(this.pluginId)
          : this.workflow.Initialize(this.pluginId)
      );
      if (!initialized) {
        throw new Error('WorkflowIntegration.Initialize returned false.');
      }
      this.resolve = await maybeAsync(
        typeof this.workflow.GetResolvePromise === 'function'
          ? this.workflow.GetResolvePromise()
          : this.workflow.GetResolve()
      );
      if (!this.resolve) {
        throw new Error('Resolve scripting object was not available.');
      }
      this.connected = true;
      this.mode = 'resolve';
      this.lastError = '';
    } catch (error) {
      this.workflow = null;
      this.resolve = null;
      this.connected = false;
      this.mode = 'standalone';
      this.lastError = error && error.message ? error.message : String(error);
    }

    return this.status();
  }

  async getMediaPool() {
    if (!this.connected || !this.resolve) {
      throw new Error('DaVinci Resolve is not connected.');
    }
    const projectManager = await resolveCall(this.resolve, 'GetProjectManager');
    const project = await resolveCall(projectManager, 'GetCurrentProject');
    if (!project) throw new Error('Open a project in DaVinci Resolve before importing media.');
    const mediaPool = await resolveCall(project, 'GetMediaPool');
    if (!mediaPool) throw new Error('Could not access the current Media Pool.');
    return { project, mediaPool };
  }

  async importMedia(filePath, { appendToTimeline = false } = {}) {
    if (!this.connected) {
      return {
        imported: false,
        appended: false,
        skipped: true,
        reason: 'Standalone mode: skipped Resolve import.',
      };
    }

    const { project, mediaPool } = await this.getMediaPool();
    const clips = await resolveCall(mediaPool, 'ImportMedia', [filePath]);
    if (!clips || !clips.length) {
      throw new Error(`Resolve could not import ${filePath}`);
    }

    let appended = false;
    if (appendToTimeline) {
      const timeline = await resolveCall(project, 'GetCurrentTimeline');
      if (!timeline) {
        return {
          imported: true,
          appended: false,
          clips,
          reason: 'Imported into the Media Pool. No current timeline was available to append to.',
        };
      }
      const items = await resolveCall(mediaPool, 'AppendToTimeline', clips);
      appended = Boolean(items && items.length);
    }

    return { imported: true, appended, clips };
  }

  cleanup() {
    if (this.workflow && typeof this.workflow.CleanUp === 'function') {
      try { this.workflow.CleanUp(); } catch { /* ignore */ }
    }
    this.workflow = null;
    this.resolve = null;
    this.connected = false;
  }
}

module.exports = {
  ResolveBridge,
};
