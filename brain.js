// 每次思考独占任务。重开、悔棋、进入后台时用 Brain.cancel() 停掉未完成的计算。
(function (global) {
  'use strict';
  let active = null;
  let worker = null;
  let serial = 0;
  const inlineWorker = global.location?.protocol === 'file:';
  let canUseWorker = (!inlineWorker ||
    (typeof global.Blob === 'function' && typeof global.URL?.createObjectURL === 'function')) &&
    typeof global.Worker === 'function';
  let objectUrl = '';

  function releaseUrl() {
    if (!objectUrl) return;
    global.URL.revokeObjectURL(objectUrl);
    objectUrl = '';
  }

  function createWorker() {
    if (!inlineWorker) return new global.Worker('./engine.js');
    // 复用本页静态引擎，不向磁盘或网络再发送资源请求。
    const source = global.GomokuEngine.workerSource();
    objectUrl = global.URL.createObjectURL(new global.Blob([source], { type: 'text/javascript' }));
    return new global.Worker(objectUrl);
  }

  function stopWorker() {
    releaseUrl();
    if (!worker) return;
    worker.onmessage = worker.onerror = worker.onmessageerror = null;
    worker.terminate();
    worker = null;
  }

  function settle(task, value, error) {
    if (active !== task) return;
    clearTimeout(task.timer);
    active = null;
    if (error) task.reject(error);
    else task.resolve(value);
  }

  function cancel() {
    if (!active) return;
    stopWorker();
    settle(active, null);
  }

  function notify(task, progress) {
    if (active !== task || !task.onProgress) return;
    try { task.onProgress(progress); } catch (_) { /* UI 回调不影响落子 */ }
  }

  function fallback(task) {
    if (active !== task || task.local) return;
    canUseWorker = false;
    stopWorker();
    clearTimeout(task.timer);
    task.local = true;
    let search;
    function next() {
      if (active !== task) return;
      try {
        if (!search) {
          // 棋型表只在首次降级时构造，另起一帧再搜索。
          search = global.GomokuEngine.start(task.job, true);
        } else {
          const step = search.next();
          if (step.done) return settle(task, step.value);
          if (step.value) notify(task, step.value);
        }
        if (active === task) task.timer = setTimeout(next, 0);
      } catch (error) {
        settle(task, null, error);
      }
    }
    task.timer = setTimeout(next, 0);
  }

  function start(task) {
    if (!canUseWorker) return fallback(task);
    try {
      if (!worker) {
        const instance = createWorker();
        worker = instance;
        instance.onmessage = ({ data }) => {
          const task = active;
          if (worker !== instance || !task || !data || data.id !== task.job.id) return;
          releaseUrl();
          if (data.type === 'result') settle(task, data.data);
          else if (data.type === 'progress') notify(task, data.data);
          else if (data.type === 'ready') {
            clearTimeout(task.timer);
            task.timer = setTimeout(() => fallback(task), task.job.level === 2 ? 5600 : 1600);
          }
        };
        instance.onerror = instance.onmessageerror = (event) => {
          if (event && event.preventDefault) event.preventDefault();
          if (worker !== instance) return;
          if (active) fallback(active);
          else stopWorker();
        };
      }
      // 某些 WebView 对被拦截的 Worker 不报错也不响应。
      task.timer = setTimeout(() => fallback(task), 1500);
      worker.postMessage(task.job);
    } catch (_) {
      fallback(task);
    }
  }

  async function think({ board, color, level = 1, onProgress }) {
    if (!board || board.length !== 225 || (color !== 1 && color !== 2) ||
        !Number.isInteger(level) || level < 0 || level > 2) {
      throw new TypeError('棋盘、执子颜色或难度无效');
    }
    const copy = new Int8Array(225);
    for (let i = 0; i < board.length; ++i) {
      const stone = board[i];
      if (stone !== 0 && stone !== 1 && stone !== 2) throw new TypeError('无效棋子');
      copy[i] = stone;
    }
    cancel();
    return new Promise((resolve, reject) => {
      active = { job: { id: ++serial, board: copy, color, level }, onProgress, resolve, reject };
      start(active);
    });
  }

  global.Brain = Object.freeze({ think, cancel });
})(typeof self !== 'undefined' ? self : globalThis);
