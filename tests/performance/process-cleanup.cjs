function hasExited(child) {
  return !child || child.exitCode !== null && child.exitCode !== undefined || child.signalCode !== null && child.signalCode !== undefined;
}

function waitForState(lifecycle, predicate, timeoutMs) {
  if (predicate(lifecycle.state)) return Promise.resolve(true);
  return new Promise(resolve => {
    let settled = false;
    const waiter = () => finish(predicate(lifecycle.state));
    const finish = (result, deadlineReached = false) => {
      if (settled) return;
      if (!result && lifecycle.state.closed && lifecycle.state.exited) result = predicate(lifecycle.state);
      if (!result && !deadlineReached) return;
      settled = true;
      clearTimeout(timer);
      lifecycle.waiters.delete(waiter);
      resolve(result);
    };
    const timer = setTimeout(() => finish(predicate(lifecycle.state), true), timeoutMs);
    lifecycle.waiters.add(waiter);
    waiter();
  });
}

function notifyWaiters(lifecycle) {
  for (const waiter of [...lifecycle.waiters]) waiter();
}

function createProcessLifecycle(child) {
  const state = {
    exited: hasExited(child),
    closed: false,
    exitCode: child?.exitCode ?? null,
    exitSignal: child?.signalCode ?? null,
    forcedShutdown: false,
  };
  const lifecycle = { child, state, waiters: new Set(), stopPromise: null };
  const onExit = (code, signal) => {
    if (state.exited) return;
    state.exited = true;
    state.exitCode = code ?? null;
    state.exitSignal = signal ?? null;
    notifyWaiters(lifecycle);
  };
  const onClose = () => {
    if (state.closed) return;
    state.closed = true;
    notifyWaiters(lifecycle);
    child.removeListener('exit', onExit);
    child.removeListener('close', onClose);
  };
  child.on('exit', onExit);
  child.on('close', onClose);
  lifecycle.waitForExit = timeoutMs => waitForState(lifecycle, value => value.exited, timeoutMs);
  lifecycle.waitForClose = timeoutMs => waitForState(lifecycle, value => value.closed, timeoutMs);
  lifecycle.waitForCompleteClose = timeoutMs => waitForState(lifecycle, value => value.exited && value.closed, timeoutMs);
  lifecycle.dispose = () => {
    if (!state.closed) return false;
    child.removeListener('exit', onExit);
    child.removeListener('close', onClose);
    return true;
  };
  return lifecycle;
}

function signalChild(child, signal) {
  if (hasExited(child)) return false;
  try { child.kill(signal); } catch { /* Event state, not kill()'s return value, confirms termination. */ }
  return true;
}

async function stopChildProcess(child, options = {}) {
  if (!child) return true;
  const lifecycle = options.lifecycle || createProcessLifecycle(child);
  if (lifecycle.stopPromise) return lifecycle.stopPromise;
  lifecycle.stopPromise = stopChildProcessOnce(child, lifecycle, options).finally(() => {
    lifecycle.stopPromise = null;
  });
  return lifecycle.stopPromise;
}

async function stopChildProcessOnce(child, lifecycle, options) {
  const { state } = lifecycle;
  const termTimeoutMs = options.termTimeoutMs ?? 8000;
  const killTimeoutMs = options.killTimeoutMs ?? 3000;
  const closeTimeoutMs = options.closeTimeoutMs ?? 3000;

  if (state.closed && !state.exited) return false;
  if (state.exited && !state.closed) {
    await lifecycle.waitForClose(closeTimeoutMs);
    return state.exited && state.closed;
  }
  if (state.exited && state.closed) return true;

  signalChild(child, 'SIGTERM');
  if (await lifecycle.waitForCompleteClose(termTimeoutMs)) return true;
  if (state.closed && !state.exited) return false;
  if (state.exited) {
    await lifecycle.waitForClose(closeTimeoutMs);
    return state.exited && state.closed;
  }

  state.forcedShutdown = true;
  signalChild(child, 'SIGKILL');
  if (await lifecycle.waitForCompleteClose(killTimeoutMs)) return true;
  if (state.exited && !state.closed) {
    await lifecycle.waitForClose(closeTimeoutMs);
    return state.exited && state.closed;
  }
  return state.exited && state.closed;
}

function timeout(promise, timeoutMs, timeoutValue = false) {
  let timer;
  return Promise.race([
    promise,
    new Promise(resolve => { timer = setTimeout(() => resolve(timeoutValue), timeoutMs); }),
  ]).finally(() => clearTimeout(timer));
}

function createApiLifecycle(child, options = {}) {
  const state = {
    exited: hasExited(child),
    closed: false,
    exitCode: child?.exitCode ?? null,
    exitSignal: child?.signalCode ?? null,
    shutdownAckReceived: false,
    forcedShutdown: false,
    gracefulShutdown: false,
    stageTimingSummary: undefined,
    stageTimingSummaryReceived: false,
    stageTimingSummarySaved: false,
    stageTimingSaveError: false,
  };
  const lifecycle = { child, state, waiters: new Set(), stopPromise: null };
  const onExit = (code, signal) => {
    if (state.exited) return;
    state.exited = true;
    state.exitCode = code ?? null;
    state.exitSignal = signal ?? null;
    notifyWaiters(lifecycle);
  };
  const onClose = (code, signal) => {
    if (state.closed) return;
    state.closed = true;
    if (state.exited) {
      state.exitCode = code ?? state.exitCode;
      state.exitSignal = signal ?? state.exitSignal;
    }
    notifyWaiters(lifecycle);
    child.removeListener('exit', onExit);
    child.removeListener('close', onClose);
    child.removeListener('message', onMessage);
  };
  const onMessage = message => {
    if (message?.type === 'api-shutdown-complete') {
      state.shutdownAckReceived = true;
      return;
    }
    if (message?.type !== 'village-create-stage-timings' || typeof options.validateStageTimingSummary !== 'function') return;
    try {
      const valid = options.validateStageTimingSummary(message.summary);
      if (!valid || state.stageTimingSummaryReceived) return;
      state.stageTimingSummary = valid;
      state.stageTimingSummaryReceived = true;
      state.stageTimingSavePromise = Promise.resolve().then(() => options.onStageTimingSummary?.(valid)).then(
        () => { state.stageTimingSummarySaved = true; },
        () => { state.stageTimingSaveError = true; throw new Error('Stage timing summary save failed.'); },
      );
      // Attach a handler immediately; cleanup awaits the original promise before dropping the database.
      state.stageTimingSavePromise.catch(() => {});
    } catch { /* Invalid diagnostic payloads are ignored; they never affect process shutdown. */ }
  };

  child.on('exit', onExit);
  child.on('close', onClose);
  child.on('message', onMessage);
  lifecycle.waitForExit = timeoutMs => waitForState(lifecycle, value => value.exited, timeoutMs);
  lifecycle.waitForClose = timeoutMs => waitForState(lifecycle, value => value.closed, timeoutMs);
  lifecycle.waitForCompleteClose = timeoutMs => waitForState(lifecycle, value => value.exited && value.closed, timeoutMs);
  lifecycle.waitForStageTimingSave = async () => {
    if (state.stageTimingSavePromise) await state.stageTimingSavePromise;
  };
  lifecycle.dispose = () => {
    if (!state.closed) return false;
    child.removeListener('exit', onExit);
    child.removeListener('close', onClose);
    child.removeListener('message', onMessage);
    return true;
  };
  return lifecycle;
}

function sendShutdownMessage(child, timeoutMs) {
  if (!child || child.connected === false || hasExited(child)) return Promise.resolve(false);
  return timeout(new Promise(resolve => {
    try { child.send('shutdown', error => resolve(!error)); }
    catch { resolve(false); }
  }), timeoutMs);
}

function stopApiProcess(child, options = {}) {
  if (!child) return Promise.resolve({
    exited: true, closed: true, exitCode: null, exitSignal: null,
    gracefulShutdown: false, shutdownAckReceived: false,
    stageTimingSummary: undefined, stageTimingSummaryReceived: false, stageTimingSummarySaved: false,
  });
  const lifecycle = options.lifecycle || createApiLifecycle(child, options);
  if (lifecycle.stopPromise) return lifecycle.stopPromise;
  lifecycle.stopPromise = stopApiProcessOnce(child, lifecycle, options).finally(() => {
    lifecycle.dispose();
    lifecycle.stopPromise = null;
  });
  return lifecycle.stopPromise;
}

async function stopApiProcessOnce(child, lifecycle, options) {
  const { state } = lifecycle;
  const shutdownTimeoutMs = options.shutdownTimeoutMs ?? 8000;
  const ipcSendTimeoutMs = options.ipcSendTimeoutMs ?? 1000;
  const termTimeoutMs = options.termTimeoutMs ?? 8000;
  const killTimeoutMs = options.killTimeoutMs ?? 3000;
  const closeTimeoutMs = options.closeTimeoutMs ?? 3000;
  let ipcSent = false;

  if (!state.closed && !state.exited) {
    ipcSent = await sendShutdownMessage(child, ipcSendTimeoutMs);
    if (ipcSent) await lifecycle.waitForClose(shutdownTimeoutMs);
  } else if (state.exited && !state.closed) {
    await lifecycle.waitForClose(closeTimeoutMs);
  }

  if (!state.closed && !state.exited) {
    state.forcedShutdown = true;
    signalChild(child, 'SIGTERM');
    await lifecycle.waitForCompleteClose(termTimeoutMs);
  }
  if (!state.closed && !state.exited) {
    state.forcedShutdown = true;
    signalChild(child, 'SIGKILL');
    await lifecycle.waitForCompleteClose(killTimeoutMs);
  }
  if (state.exited && !state.closed) await lifecycle.waitForClose(closeTimeoutMs);

  // apiGracefulShutdown requires the server ACK and an unforced clean exit/close.
  state.gracefulShutdown = state.shutdownAckReceived && !state.forcedShutdown && state.exited && state.closed && state.exitCode === 0 && state.exitSignal === null;
  return {
    exited: state.exited || hasExited(child), closed: state.closed,
    exitCode: state.exitCode ?? child.exitCode ?? null,
    exitSignal: state.exitSignal ?? child.signalCode ?? null,
    shutdownAckReceived: state.shutdownAckReceived,
    gracefulShutdown: state.gracefulShutdown,
    stageTimingSummary: state.stageTimingSummary,
    stageTimingSummaryReceived: state.stageTimingSummaryReceived,
    stageTimingSummarySaved: state.stageTimingSummarySaved,
    lifecycle,
  };
}

async function stopBothAndDrop({ k6, k6Lifecycle, api, apiLifecycle, dropDatabase, options, apiOptions = {}, beforeDrop, warn = () => {} }) {
  const observedK6Lifecycle = k6Lifecycle || (k6 ? createProcessLifecycle(k6) : null);
  const outcomes = await Promise.allSettled([
    stopChildProcess(k6, { ...options, lifecycle: observedK6Lifecycle }),
    stopApiProcess(api, { ...apiOptions, lifecycle: apiLifecycle }),
  ]);
  const k6Closed = outcomes[0].status === 'fulfilled' && outcomes[0].value === true;
  const apiResult = outcomes[1].status === 'fulfilled'
    ? outcomes[1].value
    : { exited: false, closed: false, exitCode: null, exitSignal: null, gracefulShutdown: false, shutdownAckReceived: false, stageTimingSummaryReceived: false, stageTimingSummarySaved: false };
  const apiClosed = apiResult.exited && apiResult.closed;
  const result = {
    k6Exited: k6 ? (observedK6Lifecycle?.state.exited ?? false) : true,
    k6Closed: k6 ? (observedK6Lifecycle?.state.closed ?? false) : true,
    apiExited: apiResult.exited, apiClosed: apiResult.closed,
    apiExitCode: apiResult.exitCode, apiExitSignal: apiResult.exitSignal,
    apiGracefulShutdown: apiResult.gracefulShutdown,
    apiShutdownAckReceived: apiResult.shutdownAckReceived,
    stageTimingSummary: apiResult.stageTimingSummary,
    stageTimingSummaryReceived: apiResult.stageTimingSummaryReceived,
    stageTimingSummarySaved: apiResult.stageTimingSummarySaved,
    databaseDropped: false,
  };
  if (!k6Closed || !apiClosed) {
    result.databaseRetainedReason = !observedK6Lifecycle?.state.exited && k6
      ? 'k6_exit_unconfirmed'
      : !k6Closed
        ? 'k6_close_unconfirmed'
        : !apiResult.exited
          ? 'api_exit_unconfirmed'
          : 'api_close_unconfirmed';
    warn(`WARNING: ${result.databaseRetainedReason}; the disposable database was left in place.`);
    return result;
  }
  const lifecycleToAwait = apiResult.lifecycle || apiLifecycle;
  try {
    await lifecycleToAwait?.waitForStageTimingSave();
    result.stageTimingSummarySaved = lifecycleToAwait?.state.stageTimingSummarySaved === true;
    if (beforeDrop) await beforeDrop();
  } catch {
    warn('WARNING: Stage timing summary could not be saved or output could not be flushed; the disposable database was left in place.');
    const error = new Error('Benchmark artifacts could not be finalized; disposable database retained.');
    error.code = lifecycleToAwait?.state.stageTimingSaveError ? 'STAGE_TIMING_SAVE_FAILED' : 'BENCHMARK_LOG_FINALIZE_FAILED';
    throw error;
  }
  const databaseDropped = await dropDatabase();
  result.databaseDropped = databaseDropped === true;
  return result;
}

module.exports = {
  createApiLifecycle, createProcessLifecycle, hasExited, signalChild,
  stopApiProcess, stopBothAndDrop, stopChildProcess,
};
