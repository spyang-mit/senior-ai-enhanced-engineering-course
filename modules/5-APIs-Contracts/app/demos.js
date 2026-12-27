// Small interactive panels for the "Demo" tab. Each takes a host element and returns { stop, set }.
(() => {
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

  function versioning(host) {
    const v1 = { id: 1, totalCents: 1000 }, v2 = { id: 1, total: { amount: 1000, currency: 'USD' } };
    const MODES = {
      today: { name: 'Today', note: 'Both apps read totalCents from /orders.', old: ['/orders', v1], fresh: ['/orders', v1] },
      inplace: { name: 'Change it in place', note: 'You renamed the field on /orders. The new app was updated the same day. The old one is on phones you do not control.', old: ['/orders', v2], fresh: ['/orders', v2] },
      v2: { name: 'Ship it as /v2', note: 'The old shape stays at /v1. The new shape lives beside it at /v2.', old: ['/v1/orders', v1], fresh: ['/v2/orders', v2] },
    };
    const dollars = c => '$' + (c / 100).toFixed(2);
    function draw(mode) {
      const m = MODES[mode];
      const card = (title, sub, [path, data], total) => `<div class="client ${total ? '' : 'broken'}"><h3>${title}</h3><p class="crumb">${sub}</p><div class="big">Total: ${total || '$NaN'}</div>
        <p class="crumb">GET ${path}/1 returned</p><pre>${JSON.stringify(data, null, 1)}</pre></div>`;
      host.innerHTML = `<div class="seg" role="group" aria-label="How to ship the change">${Object.entries(MODES).map(([k, x]) => `<button type="button" data-m="${k}" aria-pressed="${k === mode}">${x.name}</button>`).join('')}</div>
        <p>${m.note}</p><div class="clients">
        ${card('Old mobile app', 'Shipped last year. Reads totalCents.', m.old, m.old[1].totalCents && dollars(m.old[1].totalCents))}
        ${card('New web app', mode === 'today' ? 'Reads totalCents, for now.' : 'Updated. Reads total.amount.', m.fresh, dollars(m.fresh[1].totalCents || m.fresh[1].total.amount))}</div>`;
    }
    const click = e => { const b = e.target.closest('[data-m]'); if (b) { draw(b.dataset.m); host.querySelector(`[data-m=${b.dataset.m}]`).focus(); } };
    host.addEventListener('click', click);
    draw('today');
    return { stop: () => host.removeEventListener('click', click), set: draw };
  }

  function realtime(host, { cut }) {
    const CYCLE = ['pending', 'paid', 'shipped'], SPAN = 24000;
    const now = () => performance.now();
    let i = 0, every = 2000, online = true, nextChange = now() + 2500, nextPoll = now() + 500;
    const server = [], polls = [], pushes = [];
    const seen = { poll: 'pending', ws: 'pending' };
    const n = { polls: 0, wasted: 0, pushes: 0, missed: 0 };
    host.replaceChildren(el(`<div>
      <div class="lane"><h3>Server: order 1 <span class="pill" data-s="server"></span></h3><p>The status really changed at each mark.</p><svg data-l="server" aria-hidden="true"></svg></div>
      <div class="lane"><h3>Polling client <span class="pill" data-s="poll"></span></h3><p data-c="poll"></p><svg data-l="poll" aria-hidden="true"></svg>
        <label class="check">Ask every <input type="range" min="0.5" max="8" step="0.5" value="2" id="every"> <span id="everyOut">2 s</span></label></div>
      <div class="lane"><h3>Websocket client <span class="pill" data-s="ws"></span></h3><p data-c="ws"></p><svg data-l="ws" aria-hidden="true"></svg>
        <div class="row" ${cut ? '' : 'hidden'}><button type="button" class="btn" id="cut">Drop the connection</button><button type="button" class="btn" id="refetch">Re-fetch over REST</button></div></div>
    </div>`));
    const $ = s => host.querySelector(s);
    $('#every').oninput = e => { every = e.target.value * 1000; nextPoll = Math.min(nextPoll, now() + every); $('#everyOut').textContent = e.target.value + ' s'; };
    $('#cut').onclick = () => { online = !online; $('#cut').textContent = online ? 'Drop the connection' : 'Reconnect'; draw(); };
    $('#refetch').onclick = () => { seen.ws = CYCLE[i]; pushes.push({ t: now(), c: 'var(--b)' }); draw(); };

    function draw() {
      const t = now(), status = CYCLE[i];
      for (const [k, list] of [['server', server], ['poll', polls], ['ws', pushes]]) {
        while (list.length && list[0].t < t - SPAN) list.shift();
        host.querySelector(`[data-l=${k}]`).innerHTML = list.map(e => `<rect x="${(100 - (t - e.t) / SPAN * 100).toFixed(2)}%" y="${e.small ? 11 : 5}" width="4" height="${e.small ? 12 : 24}" rx="2" fill="${e.c}"/>`).join('');
      }
      const pill = (k, v) => { const p = host.querySelector(`[data-s=${k}]`); p.textContent = v + (v === status ? '' : ' (stale)'); p.classList.toggle('stale', v !== status); };
      pill('server', status); pill('poll', seen.poll); pill('ws', seen.ws);
      host.querySelector('[data-c=poll]').textContent = `${n.polls} requests sent, ${n.wasted} found nothing new.`;
      host.querySelector('[data-c=ws]').textContent = `${online ? 'Connected' : 'DISCONNECTED'}. ${n.pushes} pushes received` + (cut ? `, ${n.missed} missed.` : ', no requests sent.');
    }
    const timer = setInterval(() => {
      const t = now();
      if (t >= nextChange) {
        i = (i + 1) % CYCLE.length; nextChange = t + 2500 + Math.random() * 3500;
        server.push({ t, c: 'var(--ink)' });
        if (online) { seen.ws = CYCLE[i]; n.pushes++; pushes.push({ t, c: 'var(--ok-border)' }); }
        else { n.missed++; pushes.push({ t, c: 'var(--no-border)' }); }
      }
      if (t >= nextPoll) {
        const changed = seen.poll !== CYCLE[i];
        seen.poll = CYCLE[i]; n.polls++; if (!changed) n.wasted++;
        polls.push({ t, c: changed ? 'var(--ok-border)' : 'var(--muted)', small: !changed }); nextPoll = t + every;
      }
      draw();
    }, 100);
    draw();
    return { stop: () => clearInterval(timer), set() {} };
  }
  // Opening lesson: a vague wiki page vs. a contract, a short history, and live code generation.
  function why(host, { contract }) {
    const seg = (items, on, label) => `<div class="seg" role="group" aria-label="${label}">${Object.entries(items).map(([k, name]) => `<button type="button" data-k="${k}" aria-pressed="${k === on}">${name}</button>`).join('')}</div>`;
    let mode = 'wiki', given = 'wiki', lang = 'typescript', added = false;

    const QUESTIONS = [
      ['Is <code>qty</code> a number or text?', 'A whole number', 'components|schemas|OrderItem|properties|qty'],
      ['Can I order zero of something?', 'No, the minimum is 1', 'components|schemas|OrderItem|properties|qty'],
      ['Is the total in dollars or cents?', 'Cents: the field is <code>totalCents</code>', 'components|schemas|Order|properties|totalCents'],
      ['What are the possible statuses?', 'pending, paid, shipped, cancelled', 'components|schemas|Order|properties|status'],
      ['What comes back if my order is invalid?', 'A 400, with an <code>error</code> message', 'paths|/orders|post|responses|400'],
      ['Do I have to log in?', 'Yes, with a bearer token', 'paths|/orders|post|security'],
    ];
    function drawWiki() {
      const spec = given === 'spec';
      host.innerHTML = `${seg({ wiki: 'A wiki page', spec: 'An OpenAPI contract' }, given, 'What you were given')}
        ${spec ? '<div class="sheet" id="excerpt"></div>' : `<div class="lane wiki"><h3>Orders API</h3><p>Last edited 2 years ago</p>
          <div>To make an order, POST to /orders with the items. You'll get the order back, with the total and status.</div><div>Example: <code>{"items": [{"productId": 1, "qty": 2}]}</code></div><div>TODO: add the error cases. Ask Dave if stuck.</div></div>`}
        <h3 class="sub">What a client developer needs to know</h3>
        <table><tbody>${QUESTIONS.map(([q, a], i) => `<tr><td>${q}</td><td>${spec ? `<button type="button" class="spot tone-ok" data-q="${i}">${a}</button>` : `<span class="flag">${i === 0 || i === 5 ? 'you have to guess' : 'the page doesn’t say'}</span>`}</td></tr>`).join('')}</tbody></table>
        ${spec ? '<p class="crumb">Click an answer to see the lines it comes from.</p>' : ''}`;
      if (spec) {
        const v = new CodeView(host.querySelector('#excerpt'), { lang: 'yaml', label: 'The contract' });
        v.setText(CONTRACT_SEED);
        const go = i => v.setSpots([{ path: QUESTIONS[i][2], label: 'answered here', tone: 'ok' }]);
        host.querySelectorAll('[data-q]').forEach(b => { b.onclick = e => { e.stopPropagation(); go(+b.dataset.q); }; });
        go(0);
      }
    }

    const ERAS = [
      ['2000', 'REST gets its name', 'Roy Fielding describes it in his PhD dissertation. It is a style for building on HTTP, with no format for describing an API.', ''],
      ['2001', 'SOAP services get WSDL', 'An XML contract that tools can turn into client code. Powerful, but heavy and hard to read.', 'has'],
      ['2000s', 'REST and JSON take over', 'Far simpler to use. But the contract is now a web page, a wiki, or somebody’s memory.', 'none'],
      ['2009', 'WADL is submitted to the W3C', 'An XML contract for REST. It never catches on widely.', 'has'],
      ['~2011', 'Swagger', 'Started at Wordnik, an online dictionary. A readable contract for REST, with interactive docs and generated clients.', 'has'],
      ['2015', 'Swagger becomes OpenAPI', 'The specification moves to a vendor-neutral group under the Linux Foundation.', 'has'],
      ['Today', 'A mix', 'OpenAPI is the best-known standard for REST, but a great many APIs still have no contract.', ''],
    ];
    const TAGS = { has: '<span class="pill">machine-readable contract</span>', none: '<span class="pill stale">usually no contract</span>', '': '' };
    function drawHistory() {
      host.innerHTML = `<ol class="eras">${ERAS.map(([when, what, text, tag]) => `<li class="${tag}"><b>${when}</b><div><h3>${what}</h3><p>${text}</p>${TAGS[tag]}</div></li>`).join('')}</ol>`;
    }

    // A deliberately small generator: OrderItem and Order, as types. Real tools also write the HTTP calls.
    const LANGS = { typescript: 'TypeScript', javascript: 'JavaScript', python: 'Python', java: 'Java' };
    const cap = s => s[0].toUpperCase() + s.slice(1);
    function generate(doc) {
      const names = ['OrderItem', 'Order'];
      const type = (p, key) => {
        if (p.$ref) return p.$ref.split('/').pop();
        if (p.type === 'array') return ({ typescript: t => t + '[]', javascript: t => t + '[]', python: t => `list[${t}]`, java: t => `List<${t}>` })[lang](type(p.items || {}, key));
        if (p.enum) return ({ typescript: p.enum.map(x => `"${x}"`).join(' | '), javascript: p.enum.map(x => `"${x}"`).join('|'), python: `Literal[${p.enum.map(x => `"${x}"`).join(', ')}]`, java: cap(key) })[lang];
        const T = { typescript: { integer: 'number', string: 'string' }, javascript: { integer: 'number', string: 'string' }, python: { integer: 'int', string: 'str' }, java: { integer: 'Integer', string: 'String' } }[lang];
        return T[p.type] || { typescript: 'unknown', javascript: '*', python: 'object', java: 'Object' }[lang];
      };
      const out = names.map(n => {
        const s = doc.components.schemas[n], must = s.required || [];
        // required fields first: a Python dataclass insists on it
        const f = Object.entries(s.properties).map(([k, p]) => ({ k, t: type(p, k), opt: !must.includes(k), e: p.enum })).sort((a, b) => a.opt - b.opt);
        if (lang === 'typescript') return `interface ${n} {\n${f.map(x => `  ${x.k}${x.opt ? '?' : ''}: ${x.t};`).join('\n')}\n}`;
        if (lang === 'javascript') return `/**\n * @typedef {Object} ${n}\n${f.map(x => ` * @property {${x.t}} ${x.opt ? `[${x.k}]` : x.k}`).join('\n')}\n */`;
        if (lang === 'python') return `@dataclass\nclass ${n}:\n${f.map(x => `    ${x.k}: ${x.t}${x.opt ? ' | None = None' : ''}`).join('\n')}`;
        return f.filter(x => x.e).map(x => `enum ${cap(x.k)} { ${x.e.map(v => v.toUpperCase()).join(', ')} }\n\n`).join('') + `record ${n}(\n${f.map(x => `    ${x.t} ${x.k}`).join(',\n')}\n) {}`;
      });
      const head = { python: 'from dataclasses import dataclass\nfrom typing import Literal\n\n\n', java: 'import java.util.List;\n\n' }[lang] || '';
      return head + out.join(lang === 'python' ? '\n\n\n' : '\n\n');
    }
    function source() {   // the learner's own contract, if it is usable
      for (const text of [contract(), CONTRACT_SEED]) {
        try {
          const lines = text.split('\n'), r = yamlRange(text, ['components', 'schemas', 'Order', 'properties', 'userId']);
          if (added) lines.splice(r[1] + 1, 0, '        couponCode: { type: string }');
          const now = lines.join('\n'), doc = jsyaml.load(now);
          return { text: now, code: generate(doc) };
        } catch { /* half-edited: fall back to the original */ }
      }
    }
    function drawCodegen() {
      const { text, code } = source();
      const part = n => { const r = yamlRange(text, ['components', 'schemas', n]); return text.split('\n').slice(r[0], r[1] + 1).map(l => l.slice(4)).join('\n'); };
      host.innerHTML = `<h3 class="sub">From the contract</h3><div class="sheet" id="from"></div>
        <div class="row"><button type="button" class="btn" id="addField">${added ? 'Remove the field again' : 'Add a field to the contract'}</button></div>
        <h3 class="sub">Generated ${seg(LANGS, lang, 'Language')}</h3><div class="sheet" id="to"></div>
        <p class="crumb">Simplified, and only the types. Real generators also write the code that sends the requests. The added field is just for this demo; it isn't saved to your contract.</p>`;
      const mark = v => v.setSpots(added ? [{ find: 'couponCode', label: 'new', tone: 'ok', dim: false }] : []);
      const a = new CodeView(host.querySelector('#from'), { lang: 'yaml', label: 'Order in the contract' }); a.setText(part('Order')); mark(a);
      const b = new CodeView(host.querySelector('#to'), { lang: lang === 'python' ? 'python' : 'clike', label: 'Generated ' + LANGS[lang] }); b.setText(code); mark(b);
    }

    const draw = () => ({ wiki: drawWiki, history: drawHistory, codegen: drawCodegen })[mode]();
    const click = e => {
      const b = e.target.closest('.seg [data-k], #addField'); if (!b) return;
      if (b.id) added = !added; else if (mode === 'wiki') given = b.dataset.k; else lang = b.dataset.k;
      draw(); host.querySelector(b.id ? '#addField' : `[data-k=${b.dataset.k}]`).focus();
    };
    host.addEventListener('click', click);
    draw();
    return { stop: () => host.removeEventListener('click', click), set: m => { if (m !== mode) { mode = m; host.scrollTop = 0; draw(); } } };
  }
  window.DEMOS = { why, versioning, realtime };
})();
