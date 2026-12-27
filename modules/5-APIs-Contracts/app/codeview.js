// A small code viewer/editor: syntax colour, line numbers, spotlight boxes with
// labels, glossary popovers, click-a-line questions, and a plain-text edit mode.
(() => {
  const TERMS = {
    servers: 'The base URL clients send requests to. Every path hangs off it.',
    components: 'Reusable definitions, written once and referenced from anywhere.',
    schemas: 'The data shapes: Product, OrderItem, NewOrder, Order, Error.',
    paths: 'Every URL, and the operations (get, post…) it supports.',
    securitySchemes: 'The ways a caller can prove who they are.',
    security: 'The auth options for this operation. Any one of them is enough.',
    requestBody: 'The typed JSON the client SENDS.',
    responses: 'Every status a caller can get back, and the JSON shape of each.',
    required: 'In a schema: the fields that must be present. On a parameter or body: whether it must be sent.',
    enum: 'The complete list of allowed values.',
    minimum: 'The smallest valid number.',
    minItems: 'The fewest elements the array may have.',
    $ref: 'A pointer to a definition elsewhere in this file. Fix it there, and every use updates.',
    totalCents: 'Money in whole cents, so there are no rounding surprises. The server computes it.',
    'Idempotency-Key': 'A unique string the client picks, so a retry can be recognised as a retry.',
  };

  const RULES = {
    yaml: [[/(^|\s)#.*$/, 'com'], [/^\s*\/\S*(?=:\s*$)/, 'key'], [/^\s*(?:- )?("?[^"#:{}]+"?)(?=:(\s|$))/, 'key'], [/\$ref|[\w-]+(?=:\s)/, 'key'], [/"[^"]*"/, 'str'], [/\b\d+\b/, 'num']],
    json: [[/"(?:[^"\\]|\\.)*"(?=\s*:)/, 'key'], [/"(?:[^"\\]|\\.)*"/, 'str'], [/\b(?:true|false|null)\b/, 'kw'], [/-?\b\d+(\.\d+)?\b/, 'num']],
    clike: [[/"[^"]*"/, 'str'], [/\b(?:interface|enum|record|import)\b|@\w+/, 'kw'], [/\b(?:number|string|String|Integer|List|Object)\b/, 'num']],
    python: [[/#.*$/, 'com'], [/f?"(?:[^"\\]|\\.)*"|f?'(?:[^'\\]|\\.)*'/, 'str'],
      [/\b(?:def|return|if|elif|else|for|in|not|and|or|None|True|False|import|from|raise|try|except|while|is|lambda|with|as|class|pass|break|continue)\b/, 'kw'], [/\b\d+\b/, 'num']],
  };
  const LEX = Object.fromEntries(Object.entries(RULES).map(([lang, rules]) => [lang, rules.map(([re, c]) => [new RegExp(re.source, 'g'), c])]));

  // One class per character. Strings are claimed before comments, so a '#' inside quotes stays a string.
  function classify(line, lang) {
    const cls = new Array(line.length).fill('');
    const rules = LEX[lang] || [];
    const strings = rules.filter(r => r[1] === 'str'), rest = rules.filter(r => r[1] !== 'str');
    let commentAt = line.length;
    if (lang !== 'json') {
      let quote = '';
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; }
        else if (ch === '"' || (ch === "'" && lang === 'python')) quote = ch;
        else if (ch === '#' && (lang === 'python' || i === 0 || /\s/.test(line[i - 1]))) { commentAt = i; break; }
      }
    }
    const paint = ([re, c]) => {
      re.lastIndex = 0;
      for (const m of line.matchAll(re)) for (let i = m.index; i < m.index + m[0].length; i++) if (!cls[i] && i < commentAt) cls[i] = c;
    };
    if (lang === 'python') { strings.forEach(paint); rest.filter(r => r[1] !== 'com').forEach(paint); }
    else { rest.filter(r => r[1] !== 'com').forEach(paint); strings.forEach(paint); }
    for (let i = 0; i < commentAt; i++) if (cls[i] === 'key' && /[\s-]/.test(line[i]) && !line.slice(0, i).trim()) cls[i] = '';
    for (let i = commentAt; i < line.length; i++) cls[i] = 'com';
    return cls;
  }

  // Finds the lines a YAML path covers, e.g. ['paths', '/orders', 'post']. Returns [from, to] (0-based) or null.
  // Tolerates half-edited files, which a real parser would reject.
  function yamlRange(text, path) {
    const lines = text.split('\n'), stack = [];
    let blockIndent = -1;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      if (!raw.trim() || /^\s*#/.test(raw)) continue;
      const indent = raw.search(/\S/);
      if (blockIndent >= 0) { if (indent > blockIndent) continue; blockIndent = -1; }
      const m = raw.match(/^(\s*)("?)([^"#:{}\[\]]+|\/[^":]*)\2:(\s|$)(.*)$/);
      if (!m || m[3].startsWith('- ')) continue;
      while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
      stack.push({ indent, key: m[3] });
      if (/^[>|][+-]?\s*$/.test(m[5])) blockIndent = indent;
      if (stack.length === path.length && stack.every((s, k) => s.key === path[k])) {
        let end = i;
        for (let j = i + 1; j < lines.length; j++) {
          if (!lines[j].trim() || /^\s*#/.test(lines[j])) continue;
          if (lines[j].search(/\S/) <= indent) break;
          end = j;
        }
        return [i, end];
      }
    }
    return null;
  }

  // The key path of one line, for "you clicked X" feedback.
  function yamlPathAt(text, n) {
    const lines = text.split('\n'), out = [];
    if (!lines[n].trim() || /^\s*#/.test(lines[n])) return '';
    let limit = Infinity;
    for (let i = n; i >= 0; i--) {
      if (!lines[i].trim() || /^\s*#/.test(lines[i])) continue;
      const indent = lines[i].search(/[^\s-]/);   // '- name' nests as deep as the keys under it
      const m = lines[i].match(/^\s*"?([^"#:]+)"?:(\s|$)/);
      if (m && indent < limit) { out.unshift(m[1].replace(/^- /, '')); limit = indent; }
    }
    return out.join(' › ');
  }

  class CodeView {
    constructor(host, { lang, label, onEdit, onPick, onRun } = {}) {
      Object.assign(this, { host, lang, onEdit, onPick, onRun, text: '', spots: [], errorLine: null, editable: false, cursor: 0 });
      host.classList.add('cv');
      host.innerHTML = '<div class="cv-inner"><div class="cv-lines"></div><textarea spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" hidden></textarea></div>';
      host.tabIndex = 0;
      host.setAttribute('role', 'region');
      host.setAttribute('aria-label', label);
      this.lines = host.querySelector('.cv-lines');
      this.ta = host.querySelector('textarea');
      this.ta.setAttribute('aria-label', label + ' editor. Press Escape, then Tab, to leave.');
      this.ta.addEventListener('input', () => { this.text = this.ta.value; this.errorLine = null; this.render(); this.onEdit?.(this.text); });
      this.ta.addEventListener('keydown', e => this.key(e));
      this.ta.addEventListener('scroll', () => { this.ta.scrollTop = 0; this.ta.scrollLeft = 0; });
      this.lines.addEventListener('click', e => {
        const ln = e.target.closest('.ln');
        if (this.picking && ln) this.pick(+ln.dataset.i);
      });
      host.addEventListener('keydown', e => {
        if (!this.picking || e.target !== host) return;
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (step) { e.preventDefault(); this.cursor = Math.max(0, Math.min(this.count - 1, this.cursor + step)); this.paintCursor(); }
        if (e.key === 'Enter') { e.preventDefault(); this.pick(this.cursor); }
      });
    }

    key(e) {
      const ta = this.ta, insert = s => document.execCommand('insertText', false, s);
      if (e.key === 'Escape') { this.freeTab = true; return; }
      if (e.key === 'Tab' && !this.freeTab) {
        e.preventDefault();
        const unit = this.lang === 'yaml' ? '  ' : '    ';
        const start = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1;
        if (e.shiftKey || ta.selectionStart !== ta.selectionEnd) {
          const { selectionEnd } = ta;
          const block = ta.value.slice(start, selectionEnd);
          const next = block.split('\n').map(l => e.shiftKey ? (l.startsWith(unit) ? l.slice(unit.length) : l.replace(/^ +/, '')) : unit + l).join('\n');
          if (next === block) return;
          ta.setSelectionRange(start, selectionEnd); insert(next);
          ta.setSelectionRange(start, start + next.length);
        } else insert(unit);
      } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); this.onRun?.(); }
      else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        const line = ta.value.slice(ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1, ta.selectionStart);
        insert('\n' + line.match(/^ */)[0] + (this.lang === 'python' && /:\s*$/.test(line) ? '    ' : ''));
      }
      if (e.key !== 'Tab' && e.key !== 'Shift') this.freeTab = false;
    }

    setText(text) { this.text = text; if (this.ta.value !== text) this.ta.value = text; this.errorLine = null; this.render(); }
    setEditable(on) {
      this.editable = on; this.ta.hidden = !on; this.host.tabIndex = on ? -1 : 0;
      this.host.classList.toggle('editing', on);
    }
    setPicking(on) {
      this.picking = on; this.host.classList.toggle('picking', on);
      if (on) this.cursor = Math.min(this.cursor, this.count - 1);
      this.paintCursor();
    }
    paintCursor() {
      this.lines.querySelector('.cursor')?.classList.remove('cursor');
      if (!this.picking) return;
      const el = this.lines.children[this.cursor];
      el?.classList.add('cursor');
      if (document.activeElement === this.host) el?.scrollIntoView({ block: 'nearest' });
    }
    pick(i) { this.cursor = i; this.paintCursor(); this.onPick?.(i); }

    // spots: [{ path|find|lines, label, tone, mark, dim, head, pin }]. head: only the key's own line.
    // pin: keep it in view at the top while scrolling. Recomputed on every render, so boxes follow edits.
    setSpots(spots, { scroll = true } = {}) {
      this.spots = spots || []; this.render();
      if (scroll) this.scrollToSpot();
      return this.resolved.some(Boolean);
    }
    setError(line) { this.errorLine = line; this.render(); if (line) this.lines.children[line - 1]?.scrollIntoView({ block: 'center' }); }

    resolve(s) {
      if (s.lines) return s.lines;
      if (s.path) { const r = yamlRange(this.text, s.path.split('|')); return r && s.head ? [r[0], r[0]] : r; }
      if (s.find) { const i = this.text.split('\n').findIndex(l => l.includes(s.find)); return i < 0 ? null : [i, i + (s.more || 0)]; }
      return null;
    }

    scrollToSpot() {
      const hit = this.resolved.find(Boolean);
      if (!hit || !this.host.clientHeight) return;
      const first = this.lines.children[hit[0]], h = first.offsetHeight * (hit[1] - hit[0] + 1);
      const top = first.offsetTop - Math.max(48, (this.host.clientHeight - h) / 2.5);
      this.host.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }

    render() {
      const lines = this.text.split('\n');
      this.count = lines.length;
      this.resolved = this.spots.map(s => this.resolve(s));
      const at = lines.map(() => null);
      this.resolved.forEach((r, k) => { if (r) for (let i = r[0]; i <= Math.min(r[1], lines.length - 1); i++) at[i] = k; });
      const dim = this.spots.some((s, k) => this.resolved[k] && s.dim !== false) && !this.editable;
      const frag = document.createDocumentFragment();
      lines.forEach((line, i) => {
        const div = document.createElement('div');
        div.className = 'ln'; div.dataset.i = i; div.dataset.n = i + 1;
        const k = at[i];
        if (k !== null) {
          const s = this.spots[k];
          div.classList.add('hl', 'tone-' + (s.tone || 'a'));
          if (s.pin) div.classList.add('pin');
          if (at[i - 1] !== k) div.classList.add('first');
          if (at[i + 1] !== k) div.classList.add('last');
          if (s.label && i === this.resolved[k][0]) {
            const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = s.label; div.append(tag);
          }
        } else if (dim) div.classList.add('dim');
        if (this.errorLine === i + 1) div.classList.add('err');
        this.paintLine(div, line, k !== null ? this.spots[k].mark : null);
        frag.append(div);
      });
      this.lines.replaceChildren(frag);
      this.paintCursor();
    }

    paintLine(div, line, mark) {
      const cls = classify(line, this.lang), marks = new Array(line.length).fill('');
      [].concat(mark || []).forEach((m, n) => {
        const text = typeof m === 'string' ? m : m.t, i = typeof m === 'string' ? line.indexOf(m) : (m.last ? line.lastIndexOf(text) : line.indexOf(text));
        if (i >= 0) for (let j = i; j < i + text.length; j++) marks[j] = 'm' + n;
      });
      for (let i = 0; i < line.length;) {
        let j = i + 1;
        while (j < line.length && cls[j] === cls[i] && marks[j] === marks[i]) j++;
        const text = line.slice(i, j), span = document.createElement(marks[i] ? 'mark' : 'span');
        span.className = [cls[i] && 't-' + cls[i], marks[i]].filter(Boolean).join(' ');
        span.textContent = text;
        const word = text.trim().replace(/^- |"/g, '');
        if (this.lang === 'yaml' && cls[i] === 'key' && Object.hasOwn(TERMS, word) && !this.editable) { span.classList.add('term'); span.dataset.tip = TERMS[word]; }
        div.append(span); i = j;
      }
      if (!line) div.append('\u200b');
    }
  }
  Object.assign(window, { CodeView, yamlRange, yamlPathAt });
})();
