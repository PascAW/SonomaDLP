'use strict';

function isPromise(value) {
  return Boolean(value) && typeof value.then === 'function';
}

async function maybeAsync(value) {
  return isPromise(value) ? value : value;
}

async function resolveCall(target, method, ...args) {
  if (!target || typeof target[method] !== 'function') {
    throw new Error(`Resolve API method ${method} is unavailable.`);
  }
  return maybeAsync(target[method](...args));
}

module.exports = {
  isPromise,
  maybeAsync,
  resolveCall,
};
