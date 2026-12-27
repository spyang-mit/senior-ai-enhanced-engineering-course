// Runs learner Python in a web worker, so a runaway loop can be stopped without
// freezing the page. Pyodide is downloaded from the CDN the first time it's needed.
(() => {
  const CDN = 'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/';
  const LIMIT_MS = 6000;
  const WORKER = `
    let api;
    const boot = (async () => {
      importScripts('${CDN}pyodide.js');
      const py = await loadPyodide({ indexURL: '${CDN}' });
      py.runPython(${JSON.stringify(window.HARNESS_PY)});
      api = { check: py.globals.get('check'), live: py.globals.get('live') };
      self.onmessage = e => {
        const { id, op, args } = e.data;
        try { postMessage({ id, result: api[op](...args) }); }
        catch (err) { postMessage({ id, failed: String(err).slice(-400) }); }
      };
      postMessage({ ready: true });
    })().catch(err => postMessage({ bootFailed: String(err) }));
  `;

  class PyRunner {
    constructor(onStatus) { this.onStatus = onStatus; this.status = 'idle'; this.calls = new Map(); this.n = 0; }
    set(s) { this.status = s; this.onStatus(s); }

    load() {
      if (this.ready) return this.ready;
      this.set('loading');
      this.ready = new Promise((resolve, reject) => {
        const fail = () => { this.stop(); this.set('failed'); reject(new Error('Python could not load. The first load needs an internet connection.')); };
        try {
          const w = this.worker = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
          w.onerror = fail;
          w.onmessage = ({ data }) => {
            if (data.ready) { this.set('ready'); return resolve(); }
            if (data.bootFailed) { return fail(); }
            const call = this.calls.get(data.id);
            if (!call) return;
            this.calls.delete(data.id); clearTimeout(call.timer);
            data.failed ? call.reject(new Error(data.failed)) : call.resolve(JSON.parse(data.result));
          };
        } catch { fail(); }
      });
      this.ready.catch(() => {});
      return this.ready;
    }

    stop() {
      this.worker?.terminate(); this.worker = null; this.ready = null;
      this.calls.forEach(c => { clearTimeout(c.timer); c.reject(new Error('Python was restarted.')); });
      this.calls.clear();
    }

    async run(op, ...args) {
      await this.load();
      return new Promise((resolve, reject) => {
        const id = ++this.n;
        const timer = setTimeout(() => {
          this.calls.delete(id); this.stop(); this.load();
          reject(new Error('Your code ran for more than 6 seconds, so it was stopped. Is there a loop that never ends?'));
        }, LIMIT_MS);
        this.calls.set(id, { resolve, reject, timer });
        this.worker.postMessage({ id, op, args });
      });
    }
  }
  window.PyRunner = PyRunner;
})();
