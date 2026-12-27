// Two small simulations for the "Demo" tab. Each takes a host element and returns { stop, set }.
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
  window.DEMOS = { versioning, realtime };
})();
