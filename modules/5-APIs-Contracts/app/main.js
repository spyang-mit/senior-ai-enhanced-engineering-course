// Ties it together: lesson steps on the right drive the orders API on the left.
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = c => typeof c === 'number' ? '$' + (c / 100).toFixed(2) : String(c);

  // ---------------------------------------------------------------- saved progress
  const KEY = 'module-5-interactive';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const P = { lesson: 0, step: 0, ok: {}, code: {}, contract: CONTRACT_SEED, ...saved };
  // Progress is keyed by lesson id. Saves from before the opening lesson existed only had a number.
  if ('lesson' in saved) P.lesson = saved.at ? LESSONS.findIndex(l => l.id === saved.at) : saved.lesson + 1;
  if (!LESSONS[P.lesson]) { P.lesson = 0; P.step = 0; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* private mode: progress lasts until the tab closes */ } };

  const isGate = s => s.ask || s.click || s.code || s.contract;
  const stepKey = (l, i) => l.id + '.' + i;
  const lessonDone = l => l.steps.every((s, i) => !isGate(s) || P.ok[stepKey(l, i)]);
  let L, step, ran = {}, cleanup = [];

  // ---------------------------------------------------------------- small UI helpers
  function toast(text, kind = '') {
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text;
    $('toasts').append(t); setTimeout(() => t.remove(), 4200);
  }
  async function copy(text, what) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select();
      ok = document.execCommand('copy'); ta.remove();
    }
    toast(ok ? what : 'Your browser blocked copying.', ok ? 'ok' : 'no');
  }
  const showTip = t => {
    const r = t.getBoundingClientRect(), tip = $('tip');
    tip.textContent = t.dataset.tip; tip.hidden = false;
    tip.style.left = Math.max(8, Math.min(r.left, innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = (r.bottom + tip.offsetHeight + 12 > innerHeight ? r.top - tip.offsetHeight - 6 : r.bottom + 6) + 'px';
  };
  document.addEventListener('pointerover', e => { const t = e.target.closest?.('[data-tip]'); t ? showTip(t) : ($('tip').hidden = true); });
  document.addEventListener('scroll', () => { $('tip').hidden = true; }, true);

  // ---------------------------------------------------------------- tabs
  const TABS = ['contract', 'api', 'code', 'demo'];
  let tab = 'contract';
  function setTab(name, { user = false } = {}) {
    tab = name;
    TABS.forEach(t => { $('pane-' + t).hidden = t !== name; $('tab-' + t).setAttribute('aria-selected', t === name); $('tab-' + t).tabIndex = t === name ? 0 : -1; });
    if (name === 'contract' && !user) contractView.scrollToSpot();
  }
  TABS.forEach(t => { $('tab-' + t).onclick = () => setTab(t, { user: true }); });
  document.querySelector('.tabs').addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    const open = TABS.filter(t => !$('tab-' + t).hidden);
    const next = open[(open.indexOf(tab) + d + open.length) % open.length];
    setTab(next, { user: true }); $('tab-' + next).focus();
  });

  // ---------------------------------------------------------------- contract
  const contractView = new CodeView($('contractView'), { lang: 'yaml', label: 'The contract', onRun: () => runGate?.(),
    onEdit: t => { P.contract = t; save(); }, onPick: i => onPickLine?.(i) });
  let onPickLine = null, runGate = null;
  contractView.setText(P.contract);
  $('contractReset').onclick = () => {
    if (!confirm('Put the contract back to its starting version? Your edits to it will be lost.')) return;
    P.contract = CONTRACT_SEED; save(); contractView.setText(P.contract); toast('Contract reset.');
  };
  $('contractBrief').onclick = () => copy(`Edit this OpenAPI 3.0 contract.\n\nTask: ${L.steps[step].contract.ask}\n\nChange nothing else, and keep the comments and formatting. Reply with the complete updated YAML file only.\n\n${P.contract}`,
    'Brief copied. Paste it to your AI, then paste the YAML back over the contract.');

  const post2xx = p => Object.keys(p?.post?.responses || {}).some(c => c.startsWith('2'));
  const RULES = {
    409: ['POST /orders has a 409 response', d => 409 in (d.paths?.['/orders']?.post?.responses || {})],
    '409desc': ['the 409 has a description', d => d.paths['/orders'].post.responses[409]?.description],
    '409error': ['its body reuses the Error schema', d => /schemas\/Error/.test(JSON.stringify(d.paths['/orders'].post.responses[409] || ''))],
    refundKey: ['it takes the shared Idempotency-Key parameter', d => /IdempotencyKey|Idempotency-Key/.test(JSON.stringify(d.paths['/orders/{id}/refund'] || ''))],
    refundEnum: ['Order.status lists "refunded"', d => d.components?.schemas?.Order?.properties?.status?.enum?.includes('refunded')],
  };
  for (const a of ['cancel', 'refund']) {
    const at = d => d.paths?.[`/orders/{id}/${a}`];
    RULES[a + 'Path'] = [`there is a /orders/{id}/${a} path`, d => at(d)];
    RULES[a + 'Post'] = ['it has a post operation', d => at(d)?.post];
    RULES[a + '2xx'] = ['it has a success (2xx) response', d => post2xx(at(d))];
    RULES[a + 'Id'] = ['it declares the id path parameter', d => [...(at(d)?.parameters || []), ...(at(d)?.post?.parameters || [])].some(p => p?.name === 'id' && p?.in === 'path')];
    RULES[a + 'Auth'] = ['it requires bearerAuth', d => (at(d)?.post?.security || []).some(s => s && 'bearerAuth' in s)];
    RULES[a + '401'] = ['it documents 401 (no token)', d => 401 in (at(d)?.post?.responses || {})];
    RULES[a + '404'] = ['it documents 404 (not your order)', d => 404 in (at(d)?.post?.responses || {})];
  }
  const passes = (id, d) => { try { return !!RULES[id][1](d); } catch { return false; } };

  function checkContract(spec) {
    let doc;
    try { doc = jsyaml.load(P.contract) || {}; } catch (e) {
      const line = (e.mark?.line ?? 0) + 1;
      contractView.setError(line);
      return { ok: false, results: [{ ok: false, desc: `the file is valid YAML`, detail: `line ${line}: ${e.reason || e.message}. This is usually indentation.` }] };
    }
    contractView.setError(null);
    const results = [{ ok: true, desc: 'the file is valid YAML' }, ...spec.need.map(id => ({ ok: passes(id, doc), desc: RULES[id][0] }))];
    const ok = results.every(r => r.ok);
    const tips = ok ? spec.tips.map(id => ({ ok: passes(id, doc), desc: RULES[id][0], tip: true })) : [];
    return { ok, results: [...results, ...tips] };
  }

  // ---------------------------------------------------------------- the API and its console
  const api = new OrdersApi();
  const respView = new CodeView($('respView'), { lang: 'json', label: 'Response body' });
  let mode = 'flawed', epoch = 0, known = new Set(), lastFresh = new Set(), sending = false;

  const ROUTES = {   // which requests each coding lesson's handler answers
    validate: [/^POST \/orders$/], codes: [/^POST \/orders$/, /^GET \/orders\/[^/]+$/], idempotent: [/^POST \/orders$/],
    price: [/^POST \/orders$/], status: [/^POST \/orders$/], auth: [/^GET \/orders\/[^/]+$/], pagination: [/^GET \/orders$/], refund: [/^POST \/orders\/[^/]+\/refund$/],
  };

  const STAGES = [['parse', 'Parse'], ['authenticate', 'Authenticate'], ['authorize', 'Authorize'], ['validate', 'Validate'], ['work', 'Do the work'], ['respond', 'Respond']];
  const SAYS = { ok: 'done', stop: 'stopped here', skipped: 'never checked', na: 'not needed', none: 'not reached', yours: 'up to your handler' };
  function drawLife(stages, status) {
    const s = { ...stages, respond: status ? 'ok' : 'none' };
    $('life').hidden = !stages;
    if (stages) $('life').innerHTML = STAGES.map(([k, name], i) => `<li class="${s[k]}" style="--i:${i}"><b>${name}</b><span>${k === 'respond' && status ? status : SAYS[s[k]]}</span></li>`).join('');
  }

  function flags(o, all) {
    const out = [], watch = L.watch || [], items = Array.isArray(o.items) ? o.items : [];
    const right = items.reduce((n, i) => n + (PRODUCTS[i?.productId]?.priceCents || 0) * (i?.qty || 0), 0);
    if (watch.includes('items') && (!items.length || items.some(i => !PRODUCTS[i?.productId] || !(i.qty >= 1)))) out.push(items.length ? 'corrupt items' : 'no items');
    if (watch.includes('total') && o.totalCents !== right) out.push('should be ' + money(right));
    if (watch.includes('paid') && o.status === 'paid' && o.id > 2) out.push('nobody paid');
    if (watch.includes('dup') && all.some(x => x.id < o.id && x.id > 2 && x.userId === o.userId && JSON.stringify(x.items) === JSON.stringify(o.items))) out.push('duplicate');
    return out;
  }
  function drawStore() {
    const all = Object.values(api.orders).sort((a, b) => a.id - b.id);
    const what = i => PRODUCTS[i?.productId] ? `${i.qty} × ${PRODUCTS[i.productId].name}` : `${i?.qty} × product ${i?.productId} (?)`;
    $('store').innerHTML = all.map(o => `<tr class="${lastFresh.has(o.id) ? 'new' : ''}"><td>${esc(o.id)}</td><td>${esc(o.userId)}</td><td>${esc((Array.isArray(o.items) ? o.items : []).map(what).join(', ') || 'none')}${flags(o, all).map(f => `<span class="flag">${esc(f)}</span>`).join('')}</td><td>${esc(money(o.totalCents))}</td><td>${esc(o.status)}</td></tr>`).join('');
  }
  function resetStore() {
    api.reset(L.seed || 'basic', { keys: L.keys }); epoch++;
    known = new Set(Object.keys(api.orders).map(Number)); lastFresh = new Set(); drawStore();
  }
  function clearResponse() {
    $('respStatus').className = ''; $('respStatus').textContent = ''; $('respNote').textContent = ''; $('respView').hidden = true; drawLife(null);
  }
  $('storeReset').onclick = () => { resetStore(); clearResponse(); };

  function drawAnswering() {
    const a = $('answering');
    if (L.drill) {
      a.innerHTML = `Answering: <span class="seg"><button type="button" data-m="flawed" aria-pressed="${mode === 'flawed'}">Flawed server</button><button type="button" data-m="mine" aria-pressed="${mode === 'mine'}">My handler</button></span>`;
      a.querySelectorAll('button').forEach(b => { b.onclick = () => { setMode(b.dataset.m); a.querySelector(`[data-m=${b.dataset.m}]`).focus(); }; });
    } else a.textContent = L.keys ? 'Answering: a server that supports Idempotency-Key' : 'Answering: the flawed server';
  }
  function setMode(m) { if (m === mode) return; mode = m; drawAnswering(); resetStore(); clearResponse(); }

  // form <-> request
  function fillForm(r, i = 0) {
    $('rMethod').value = r.m; $('rPath').value = r.p; $('rKey').value = r.k || '';
    $('rToken').value = r.u ? r.u + '-token' : '';
    $('rBody').value = r.b === undefined ? '' : JSON.stringify(r.b);
    $('rLose').checked = r.lose === true || (r.lose === 'first' && i === 0);
    syncForm();
  }
  const sq = s => `'${s.replace(/'/g, `'\\''`)}'`;
  function syncForm() {
    const isPost = $('rMethod').value === 'POST';
    $('rBodyWrap').hidden = $('rKeyWrap').hidden = !isPost;
    const parts = ['curl -s -i'];
    if (isPost) parts.push('-X POST');
    parts.push(sq('http://localhost:8080' + $('rPath').value));
    if ($('rToken').value) parts.push('-H ' + sq('Authorization: Bearer ' + $('rToken').value));
    if (isPost && $('rKey').value) parts.push('-H ' + sq('Idempotency-Key: ' + $('rKey').value));
    if (isPost && $('rBody').value.trim()) parts.push('-d ' + sq($('rBody').value));
    $('curl').textContent = parts.join(' \\\n  ');
  }
  $('reqForm').addEventListener('input', syncForm);
  $('reqForm').addEventListener('submit', e => { e.preventDefault(); send(); });

  async function send(mark) {
    if (sending) return false;
    sending = true;
    try {
      const method = $('rMethod').value, path = $('rPath').value.trim(), lose = !$('rLoseWrap').hidden && $('rLose').checked;
      let body, badJson = false;
      if (method === 'POST' && $('rBody').value.trim()) { try { body = JSON.parse($('rBody').value); } catch { badJson = true; } }
      const req = { method, path, token: $('rToken').value, key: method === 'POST' ? $('rKey').value.trim() : '', body };
      const route = method + ' ' + path.split('?')[0];
      const here = L;
      let res;
      if (mode === 'mine' && ROUTES[L.drill].some(r => r.test(route)) && api.user(req)) res = await askHandler(req);
      else { res = api.handle(req); if (method === 'POST') epoch++; }
      if (here !== L) return false;

      const ids = Object.keys(api.orders).map(Number);
      lastFresh = new Set(ids.filter(id => !known.has(id))); known = new Set(ids);
      drawStore();
      $('rLose').checked = false;
      const st = $('respStatus');
      $('respNote').textContent = badJson ? `The body isn't valid JSON, so the server saw an empty one.` : '';
      if (lose) {
        st.textContent = 'timed out'; st.className = 'status s0'; $('respView').hidden = true; drawLife(null);
        $('respNote').textContent = 'No response. This is everything the client knows.';
      } else if (res.error) {
        st.textContent = 'crashed'; st.className = 'status s0'; $('respView').hidden = true; drawLife(null);
        $('respNote').textContent = res.error;
      } else {
        st.textContent = res.status + ' ' + (REASON[res.status] || ''); st.className = 'status s' + String(res.status)[0];
        const text = JSON.stringify(res.body, null, 2) ?? '';
        $('respView').hidden = !text; respView.setText(text);
        const lines = text.split('\n');
        respView.setSpots([].concat(mark || []).flatMap(m => lines.flatMap((l, i) => l.includes(m.includes('"') ? m : `"${m}"`) ? [{ lines: [i, i], dim: false }] : [])));
        drawLife(res.stages, res.status);
        if (innerWidth <= 860) $('life').scrollIntoView({ block: 'start' });
      }
      return true;
    } finally { sending = false; }
  }
  const REASON = { 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 409: 'Conflict', 422: 'Unprocessable', 500: 'Server Error' };

  async function askHandler(req) {
    const [p, qs] = req.path.split('?');
    const id = p.split('/')[2];
    if (id !== undefined && !/^\d+$/.test(id)) return { status: 404, body: { error: 'not found' }, stages: null };
    const payload = { epoch, drill: L.drill, code: codeView.text, user: api.user(req), orders: api.orders, nextId: api.nextId,
      req: { method: req.method, path: p, body: req.body ?? {}, headers: req.key ? { 'Idempotency-Key': req.key } : {}, query: Object.fromEntries(new URLSearchParams(qs || '')), orderId: id === undefined ? null : +id } };
    try {
      const r = await py.run('live', JSON.stringify(payload));
      api.orders = r.orders; api.nextId = r.nextId;
      if (r.error) { codeView.setError(r.line); return { error: r.error }; }
      const stage = { 400: 'validate', 403: 'authorize', 404: 'authorize' }[r.status];
      const stages = { parse: 'ok', authenticate: 'ok', authorize: 'yours', validate: 'yours', work: 'ok' };
      if (stage) { stages[stage] = 'stop'; stages.work = 'none'; if (stage === 'authorize') stages.validate = 'none'; }
      return { status: r.status, body: r.body, stages };
    } catch (e) { epoch++; return { error: e.message }; }
  }

  const pause = ms => new Promise(r => setTimeout(r, ms));
  async function play(r, mark) {   // run a lesson's request in the console, visibly
    setTab('api');
    const here = L;
    for (let i = 0; i < (r.times || 1); i++) {
      if (i) await pause(1100);
      if (here !== L) return false;
      fillForm(r, i);
      await pause(250);
      if (here !== L || !await send(mark)) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- Python handlers
  const PY = { idle: '', loading: 'Loading Python (about 6 MB, first time only)…', ready: 'Python ready', failed: 'Python could not load' };
  const py = new PyRunner(s => { $('pyStatus').textContent = PY[s]; });
  const codeView = new CodeView($('codeView'), { lang: 'python', label: 'Your handler', onRun: () => runGate?.(), onEdit: t => { P.code[L.drill] = t; save(); } });
  codeView.setEditable(true);
  $('codeReset').onclick = () => {
    if (!confirm('Put this file back to its starting version? Your code in it will be lost.')) return;
    delete P.code[L.drill]; save(); codeView.setText(HANDLER_SEEDS[L.drill]); toast('File reset.');
  };
  $('codeBrief').onclick = () => {
    const s = L.steps.find(x => x.code), route = L.drill === 'refund' ? 'paths|/orders/{id}/refund' : L.drill === 'pagination' ? 'paths|/orders|get' : ['auth'].includes(L.drill) ? 'paths|/orders/{id}|get' : 'paths|/orders|post';
    const r = yamlRange(P.contract, route.split('|'));
    copy(`Implement this Python request handler for an orders API. Standard library only.\n\nGoal: ${s.code.goal}\n\nThe file's comments describe the requirements, and what req and ctx provide.` +
      (r ? `\n\nThe OpenAPI contract for this endpoint:\n\n${P.contract.split('\n').slice(r[0], r[1] + 1).join('\n')}` : '') +
      `\n\nReply with the complete updated file only.\n\n${codeView.text}`, 'Brief copied. Paste it to your AI, then paste the code back over the file.');
  };

  // ---------------------------------------------------------------- lesson panel
  const right = $('right');
  const resultsHtml = r => `<ul class="checks">${r.results.map((c, i) => `<li class="${c.ok ? 'pass' : c.tip ? 'tipline' : 'fail'}" style="--i:${i}"><b>${c.ok ? '✓' : c.tip ? '○' : '✗'}</b><span>${esc(c.desc)}${c.tip && !c.ok ? ' <em>(suggested)</em>' : ''}${c.detail ? `<small>${esc(c.detail)}</small>` : ''}</span></li>`).join('')}</ul>`;

  function show(view) {
    if (!view) return;
    if (view.spots) contractView.setSpots(view.spots);
    setTab(view.tab);
    if (view.set) demo?.set(view.set);
  }

  function pass() {
    const first = !lessonDone(L);
    P.ok[stepKey(L, step)] = true; save(); drawProgress();
    if (first && lessonDone(L)) toast(`Lesson ${LESSONS.indexOf(L) + 1} complete.`, 'ok');
    drawNav(); drawWhy();
  }
  function drawWhy() {
    const w = right.querySelector('#why');
    if (w) w.innerHTML = step === L.steps.length - 1 && (!isGate(L.steps[step]) || P.ok[stepKey(L, step)]) ? `<div class="after"><h2>Why it matters</h2><p>${L.why}</p>${L.id === 'capstone' ? '<p>One thing left: the <a href="quizzes/module-5-quiz.html">module quiz</a>, then the <a href="quizzes/module-5-quiz-advanced.html">advanced quiz</a>.</p>' : ''}</div>` : '';
  }

  let demo = null;
  function openLesson(i, at = 0) {
    P.lesson = i; L = LESSONS[i]; P.at = L.id; ran = {};
    demo?.stop(); demo = null; cleanup.forEach(f => f()); cleanup = [];
    mode = 'flawed';
    $('tab-code').hidden = !L.drill; $('tab-demo').hidden = !L.demo; $('rLoseWrap').hidden = !L.net;
    resetStore(); clearResponse(); drawAnswering();
    fillForm(L.steps.find(s => s.req)?.req || { m: 'GET', p: '/products', u: 'alice' });
    if (L.drill) { $('codeName').textContent = L.drill + '.py'; codeView.setText(P.code[L.drill] ?? HANDLER_SEEDS[L.drill]); py.load().catch(() => {}); }
    if (L.demo) demo = DEMOS[L.demo]($('demo'), { cut: L.cut, contract: () => P.contract });
    if (L.tick) {
      const cycle = ['pending', 'paid', 'shipped'];
      const t = setInterval(() => { const o = api.orders[1]; if (o) { o.status = cycle[(cycle.indexOf(o.status) + 1) % 3]; lastFresh = new Set(); drawStore(); } }, 4000);
      cleanup.push(() => clearInterval(t));
    }
    openStep(at);
  }

  function redoLesson() {   // forgets this lesson's answers; code and contract edits stay
    L.steps.forEach((_, k) => { delete P.ok[stepKey(L, k)]; });
    openLesson(LESSONS.indexOf(L));
    right.querySelector('.lesson').focus({ preventScroll: true });
    toast(L.drill || L.steps.some(s => s.contract) ? 'Answers cleared. Your code and contract edits are still here.' : 'Answers cleared.');
  }

  function openStep(i) {
    step = P.step = i; save();
    const s = L.steps[i], ok = P.ok[stepKey(L, i)], n = LESSONS.indexOf(L) + 1;
    onPickLine = null; runGate = null; contractView.setPicking(false);
    contractView.setEditable(!!s.contract); $('contractBrief').hidden = !s.contract; $('contractMode').textContent = s.contract ? 'editable' : 'read-only';
    right.innerHTML = `<div class="lesson" tabindex="-1"><div class="lesson-inner"><p class="crumb">Lesson ${n} of ${LESSONS.length} · ${esc(L.cat)}</p><div class="title"><h1>${esc(L.title)}</h1><button type="button" class="btn small" id="redo">Redo this lesson</button></div>
      <div class="dots">${L.steps.map((_, k) => `<button type="button" data-k="${k}" aria-label="Step ${k + 1}" ${k === i ? 'aria-current="step"' : ''} class="${P.ok[stepKey(L, k)] ? 'done' : ''}"></button>`).join('')}</div>
      ${s.h ? `<h2>${esc(s.h)}</h2>` : ''}<div id="body">${s.html || ''}</div><div id="act"></div><div id="why"></div></div></div><div class="nav"></div>`;
    $('redo').onclick = redoLesson;
    right.querySelectorAll('.dots button').forEach(b => { b.onclick = () => openStep(+b.dataset.k); });
    const act = $('act');
    if (s.show) show(s.show); else if (!s.contract) contractView.setSpots([], { scroll: false });
    if (s.req) reqStep(s, act);
    if (s.ask) { if (s.ask.look || !L.demo) setTab('contract'); askStep(s.ask, act, ok); }
    if (s.click) { setTab('contract'); clickStep(s.click, act, ok); }
    if (s.contract) gateStep(s, act, ok);
    if (s.code) { setTab('code'); gateStep(s, act, ok); }
    drawNav(); drawWhy(); drawProgress();
  }

  function reqStep(s, act) {
    const key = stepKey(L, step);
    fillForm(s.req); setTab('api');
    const draw = () => {
      act.innerHTML = `<div class="row"><button type="button" class="btn ${ran[key] ? '' : 'primary'}">${esc(s.btn)}${ran[key] && !s.again ? ' again' : ''}</button></div>${ran[key] ? `<div class="after">${s.after}</div>` : ''}`;
      const b = act.querySelector('.btn');
      b.onclick = async () => { b.disabled = true; const at = step; const done = await play(s.req, s.mark); if (at !== step || !act.isConnected) return; if (done) ran[key] = true; draw(); drawNav(); act.querySelector('.btn').focus({ preventScroll: true }); act.querySelector('.after')?.scrollIntoView({ block: 'nearest' }); };
    };
    draw();
  }

  function askStep(q, act, ok) {
    act.innerHTML = `<h2 id="q">${esc(q.q)}</h2><div class="opts" role="group" aria-labelledby="q">${q.o.map((o, i) => `<button type="button" class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('')}</div><div id="fb" aria-live="polite"></div>`;
    const btns = [...act.querySelectorAll('.opt')], fb = $('fb');
    const mark = (b, c, m) => { b.classList.add(c); b.disabled = true; b.insertAdjacentHTML('beforeend', `<span class="mark">${m}</span>`); };
    const solved = () => { btns.forEach(b => { b.disabled = true; }); mark(btns[q.a], 'correct', '✓'); fb.innerHTML = `<div class="explain ok"><p>${esc(q.x)}</p></div>`; if (q.look) contractView.setSpots(q.look.map(l => ({ ...l, tone: 'ok' }))); };
    btns.forEach((b, i) => { b.onclick = () => {
      if (i === q.a) { solved(); pass(); right.querySelector('.nav .primary')?.focus({ preventScroll: true }); fb.scrollIntoView({ block: 'nearest' }); return; }
      mark(b, 'wrong', '✗');
      fb.innerHTML = `<div class="explain no"><p>Not that one. Try again.</p>${q.look ? '<p><button type="button" class="btn small">Show me where to look</button></p>' : ''}</div>`;
      fb.querySelector('button')?.addEventListener('click', () => show({ tab: 'contract', spots: q.look }));
    }; });
    if (ok) solved();
  }

  function clickStep(c, act, ok) {
    act.innerHTML = `<h2>${esc(c.q)}</h2><p class="crumb">Click a line in the contract. On a keyboard: focus the contract, use the arrow keys, then Enter.</p><div id="fb" aria-live="polite"></div><div class="row"></div>`;
    const fb = $('fb');
    const solved = () => { contractView.setPicking(false); onPickLine = null; act.querySelector('.row').innerHTML = ''; contractView.setSpots(c.accept.map(path => ({ path, tone: 'ok', label: 'this is it' }))); fb.innerHTML = `<div class="explain ok"><p>${esc(c.x)}</p></div>`; };
    if (ok) return solved();
    contractView.setPicking(true);
    onPickLine = i => {
      const hit = c.accept.some(p => { const r = yamlRange(P.contract, p.split('|')); return r && i >= r[0] && i <= r[1]; });
      if (hit) { solved(); pass(); return; }
      const where = yamlPathAt(P.contract, i);
      fb.innerHTML = `<div class="explain no"><p>${where ? `That's <code>${esc(where)}</code>. ` : ''}${esc(c.miss)}</p></div>`;
    };
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'; b.textContent = 'Show me';
    b.onclick = () => contractView.setSpots(c.accept.map(path => ({ path, label: 'click here' })));
    act.querySelector('.row').append(b);
  }

  // Shared by coding steps (s.code) and contract-writing steps (s.contract).
  function gateStep(s, act, ok) {
    const c = s.code || s.contract; let shown = 0;
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    act.innerHTML = `<div class="goal"><strong>Goal:</strong> ${esc(c.goal)}</div><div class="row"><button type="button" class="btn primary" id="run">Run checks</button><button type="button" class="btn" id="hintBtn">Hint</button></div>
      <p class="crumb">${mac ? '⌘' : 'Ctrl'}+Enter in the editor also runs the checks.</p><div id="hints" aria-live="polite"></div><div id="fb" aria-live="polite"></div>`;
    const fb = $('fb'), run = $('run'), hintBtn = $('hintBtn');
    hintBtn.onclick = () => {
      if (shown < c.hints.length) $('hints').insertAdjacentHTML('beforeend', `<div class="hint">${esc(c.hints[shown++])}</div>`);
      hintBtn.textContent = shown < c.hints.length ? `Another hint (${c.hints.length - shown} left)` : 'No more hints'; hintBtn.disabled = shown >= c.hints.length;
    };
    const success = () => {
      if (s.contract) { contractView.setSpots(c.done); return; }
      fb.insertAdjacentHTML('beforeend', `<div class="after"><p>Your handler can answer the live API now. Try the attack on it.</p><div class="row"><button type="button" class="btn primary" id="replay">${esc(c.replayBtn || 'Replay the request on my handler')}</button></div><div id="replayed"></div></div>`);
      $('replay').onclick = async e => {
        const b = e.currentTarget, at = step; b.disabled = true;
        setMode('mine'); resetStore();
        const done = await play(c.replay, c.mark);
        if (at !== step || !b.isConnected) return;
        b.disabled = false; b.classList.remove('primary');
        if (done && !$('respStatus').classList.contains('s0')) $('replayed').innerHTML = c.after;
        $('replayed').scrollIntoView({ block: 'nearest' });
      };
    };
    let busy = false;
    runGate = async () => {
      if (busy) return; busy = true; run.disabled = true;
      const at = step, here = L; let r;
      if (s.contract) r = checkContract(c);
      else {
        fb.innerHTML = `<p class="crumb">${py.status === 'ready' ? 'Running…' : 'Loading Python. The first time takes a few seconds…'}</p>`;
        try { r = await py.run('check', c.drill, codeView.text); } catch (e) { r = { ok: false, results: [], error: e.message }; }
      }
      busy = false;
      if (at !== step || here !== L) return;
      run.disabled = false;
      if (s.code) codeView.setError(r.ok ? null : r.line);
      const n = r.results.filter(x => !x.ok && !x.tip).length;
      fb.innerHTML = (r.error ? `<div class="explain no"><p><strong>Your handler didn't run.</strong> ${esc(r.error)}${r.line ? ` (line ${r.line})` : ''}</p></div>` : '') + resultsHtml(r) +
        (r.printed ? `<p class="crumb">Printed by your code</p><pre>${esc(r.printed)}</pre>` : '') +
        (r.ok ? `<div class="explain ok"><p>${esc(c.success)}</p></div>` : n ? `<p>${n} check${n > 1 ? 's' : ''} to go.</p>` : '');
      if (r.ok) { success(); pass(); }
      fb.scrollIntoView({ block: 'nearest' });
    };
    run.onclick = () => runGate();
    if (ok) { fb.innerHTML = `<div class="explain ok"><p>${esc(c.success)}</p></div>`; success(); }
  }

  function drawNav() {
    const nav = right.querySelector('.nav'), s = L.steps[step], last = step === L.steps.length - 1, i = LESSONS.indexOf(L), end = last && i === LESSONS.length - 1;
    const ready = isGate(s) ? P.ok[stepKey(L, step)] : s.req ? ran[stepKey(L, step)] : true;
    nav.innerHTML = `<button type="button" class="btn" ${step || i ? '' : 'disabled'}>Back</button><span class="count">Step ${step + 1} of ${L.steps.length}</span>${end ? '' : `<button type="button" class="btn ${ready ? 'primary' : ''}">${ready ? (last ? 'Next lesson' : 'Next') : 'Skip for now'}</button>`}`;
    const [back, next] = nav.querySelectorAll('button');
    const go = (l, k) => { l === i ? openStep(k) : openLesson(l, k); right.querySelector('.lesson').focus({ preventScroll: true }); };
    back.onclick = () => step ? go(i, step - 1) : go(i - 1, LESSONS[i - 1].steps.length - 1);
    if (next) next.onclick = () => last ? go(i + 1, 0) : go(i, step + 1);
  }

  // spotlight links inside lesson text
  right.addEventListener('click', e => {
    const b = e.target.closest('.spot'); if (!b) return;
    right.querySelectorAll('.spot.on').forEach(x => x.classList.remove('on')); b.classList.add('on');
    const { path, label, tone, mark } = b.dataset;
    contractView.setSpots([{ path, label, tone, mark }]); setTab('contract');
    if (!contractView.resolved[0]) toast(`That section isn't in your edited contract.`, 'no');
  });
  // A–D or 1–4 answer a question
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, select') || !$('menu').hidden) return;
    const i = '1234'.includes(e.key) ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase());
    if (e.key.length === 1 && i >= 0) right.querySelectorAll('.opt')[i]?.click();
  });

  // ---------------------------------------------------------------- top bar, menu, divider
  function drawProgress() {
    const n = LESSONS.filter(lessonDone).length;
    $('barFill').style.width = n / LESSONS.length * 100 + '%'; $('doneCount').textContent = `${n} of ${LESSONS.length} lessons done`;
    right.querySelectorAll('.dots button').forEach((b, k) => b.classList.toggle('done', !!P.ok[stepKey(L, k)]));
    $('redo').hidden = !L.steps.some((_, k) => P.ok[stepKey(L, k)]);
    let cat = '';
    $('menu').innerHTML = LESSONS.map((l, i) => (l.cat !== cat ? `<h2>${esc(cat = l.cat)}</h2>` : '') + `<button type="button" data-l="${i}" ${l === L ? 'aria-current="true"' : ''}><span class="n ${lessonDone(l) ? 'done' : ''}">${lessonDone(l) ? '✓' : i + 1}</span><span>${esc(l.title)}</span></button>`).join('') +
      `<div class="foot"><a href="quizzes/module-5-quiz.html">Module quiz</a><a href="quizzes/module-5-quiz-advanced.html">Advanced quiz</a><button type="button" id="startOver">Start over</button></div>`;
  }
  const menu = open => { $('menu').hidden = !open; $('menuBtn').setAttribute('aria-expanded', open); if (open) $('menu').querySelector('[aria-current]')?.focus(); };
  $('menuBtn').onclick = () => menu($('menu').hidden);
  $('menu').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'startOver') {
      if (!confirm('Clear all progress, code and contract edits for this module?')) return;
      try { localStorage.removeItem(KEY); } catch { /* nothing saved */ }
      location.reload(); return;
    }
    menu(false); openLesson(+b.dataset.l);
  });
  document.addEventListener('pointerdown', e => { if (!$('menu').hidden && !e.target.closest('#menu, #menuBtn')) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('menu').hidden) { menu(false); $('menuBtn').focus(); } });

  const split = $('split'), divider = $('divider');
  const setSplit = pct => { P.split = Math.max(30, Math.min(72, pct)); split.style.setProperty('--left', P.split + '%'); divider.setAttribute('aria-valuenow', Math.round(P.split)); };
  setSplit(P.split || 56);
  divider.addEventListener('pointerdown', e => {
    divider.setPointerCapture(e.pointerId);
    const move = ev => setSplit(ev.clientX / innerWidth * 100);
    divider.addEventListener('pointermove', move);
    divider.addEventListener('lostpointercapture', () => { divider.removeEventListener('pointermove', move); save(); }, { once: true });
  });
  divider.addEventListener('keydown', e => { const d = { ArrowLeft: -3, ArrowRight: 3 }[e.key]; if (d) { setSplit(P.split + d); save(); } });

  openLesson(P.lesson, Math.min(P.step, LESSONS[P.lesson].steps.length - 1));
})();
