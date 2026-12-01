/* Writing pad: prompt, live word count against the task minimum, built-in timer and quick style checks. */
(function () {
  const { $, $$, esc, fmt, beep, head, pick, store } = Kit;
  const TASKS = { t1: { name: 'Task 1', min: 150, secs: 1200 }, t2: { name: 'Task 2', min: 250, secs: 2400 } };
  const LINKERS = ['however', 'moreover', 'furthermore', 'in addition', 'therefore', 'consequently', 'as a result', 'whereas', 'while', 'although', 'on the other hand', 'in contrast', 'for example', 'for instance', 'in conclusion', 'to sum up', 'overall', 'nevertheless', 'similarly', 'firstly', 'secondly', 'finally', 'meanwhile', 'thus', 'hence', 'despite', 'because', 'since'];
  const INFORMAL = ['a lot of', 'lots of', 'kids', 'stuff', 'things', 'thing', 'gonna', 'wanna', 'really', 'very', 'big', 'okay', 'ok', 'get', 'got', 'nowadays'];
  const STOP = new Set('the a an and or but of to in on at for with by from is are was were be been being it this that these those as which who whom their there they them he she his her we our you your i my me not no do does did have has had can could will would should may might also more most than such so if into about over its'.split(' '));

  let el, task = 't1', endAt = 0, running = false, left = TASKS.t1.secs, tick = null;
  let prompts = store.get('writing.prompts', { t1: IELTS.writingTasks.t1[0], t2: IELTS.writingTasks.t2[0] });
  let texts = store.get('writing.texts', { t1: '', t2: '' });

  const words = t => (t.match(/[^\s]+/g) || []).filter(w => /[\p{L}\p{N}]/u.test(w));

  function render(root) {
    el = root;
    const I = Kit.icon;
    root.innerHTML = head('pen', 'Writing Pad', 'Type or paste an answer to see the word count and quick style checks. Work is saved in this browser.',
      `<div class="seg" id="w-seg" role="group" aria-label="Task">${Object.entries(TASKS).map(([k, t]) => `<button data-t="${k}" aria-pressed="false">${t.name}</button>`).join('')}</div>`) + `
      <div class="grid split-60">
        <div class="stack">
          <section class="card">
            <div class="card-head" style="margin-bottom:0"><span class="pill navy" id="w-label"></span>
              <div class="row"><button class="btn sm" id="w-newp">${I('dice', 'sm')} New prompt</button><button class="btn sm" id="w-editp">${I('edit', 'sm')} Use my own</button></div></div>
            <p id="w-prompt" class="prompt"></p>
          </section>
          <label class="sr" for="w-text">Your answer</label>
          <textarea id="w-text" class="wpad" spellcheck="true" placeholder="Start writing here…"></textarea>
          <div class="row"><button class="btn" id="w-copy">${I('copy', 'sm')} Copy</button><button class="btn" id="w-dl">${I('download', 'sm')} Download .txt</button><button class="btn ghost" id="w-clear">Clear</button><span class="muted small" id="w-saved" aria-live="polite"></span></div>
        </div>
        <div class="stack">
          <section class="card">
            <div class="card-head"><h2>Timer</h2><span class="muted small" id="w-tlabel"></span></div>
            <div class="clock md" id="w-clock" role="timer">20:00</div>
            <div class="controls"><button class="btn primary wide" id="w-go">Start</button><button class="btn" id="w-reset">Reset</button></div>
          </section>
          <section class="card">
            <div class="stats">
              <div class="stat"><b id="w-wc">0</b><small>words</small></div>
              <div class="stat"><b id="w-para">0</b><small>paragraphs</small></div>
              <div class="stat"><b id="w-sent">0</b><small>sentences</small></div>
              <div class="stat"><b id="w-avg">0</b><small>words / sentence</small></div>
            </div>
            <div class="bar" aria-hidden="true"><i id="w-bar"></i></div>
            <div class="small" id="w-min" aria-live="polite"></div>
          </section>
          <section class="card">
            <h2>Quick checks</h2>
            <ul class="flags" id="w-flags"></ul>
            <p class="muted tiny" style="margin-top:12px">These are hints, not a band score. A teacher should still mark the four criteria.</p>
          </section>
        </div>
      </div>`;

    $$('[data-t]', root).forEach(b => b.onclick = () => setTask(b.dataset.t));
    $('#w-text', root).addEventListener('input', e => { texts[task] = e.target.value; store.set('writing.texts', texts); analyse(); });
    $('#w-newp', root).onclick = () => {
      const list = IELTS.writingTasks[task].filter(p => p !== prompts[task]);
      prompts[task] = pick(list.length ? list : IELTS.writingTasks[task]); store.set('writing.prompts', prompts); drawPrompt();
    };
    $('#w-editp', root).onclick = () => {
      const v = prompt('Paste your own prompt:', prompts[task]);
      if (v && v.trim()) { prompts[task] = v.trim(); store.set('writing.prompts', prompts); drawPrompt(); }
    };
    $('#w-copy', root).onclick = () => navigator.clipboard && navigator.clipboard.writeText(texts[task]).then(() => { $('#w-saved').textContent = 'Copied'; setTimeout(() => { const x = $('#w-saved'); if (x) x.textContent = ''; }, 1500); });
    $('#w-dl', root).onclick = () => {
      const blob = new Blob([`IELTS Writing ${TASKS[task].name}\n\n${prompts[task]}\n\n---\n\n${texts[task]}\n\n(${words(texts[task]).length} words)`], { type: 'text/plain' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ielts-writing-${task}.txt`; a.click(); URL.revokeObjectURL(a.href);
    };
    $('#w-clear', root).onclick = () => { if (confirm('Clear this answer?')) { texts[task] = ''; store.set('writing.texts', texts); $('#w-text').value = ''; analyse(); } };
    $('#w-go', root).onclick = () => running ? pause() : play();
    $('#w-reset', root).onclick = () => { pause(); left = TASKS[task].secs; drawClock(); };
    setTask(task, true);
  }

  function setTask(t, keepTimer) {
    const changed = t !== task; task = t;
    if (changed || !keepTimer) { pause(); left = TASKS[t].secs; }
    $$('[data-t]', el).forEach(b => { b.classList.toggle('on', b.dataset.t === t); b.setAttribute('aria-pressed', b.dataset.t === t); });
    $('#w-text', el).value = texts[t] || '';
    drawPrompt(); analyse(); drawClock();
  }
  function drawPrompt() {
    $('#w-label', el).textContent = `${TASKS[task].name} · at least ${TASKS[task].min} words · ${TASKS[task].secs / 60} minutes`;
    $('#w-prompt', el).textContent = prompts[task];
    $('#w-tlabel', el).textContent = `${TASKS[task].secs / 60} min recommended`;
  }

  function play() { if (left <= 0) left = TASKS[task].secs; running = true; endAt = Date.now() + left * 1000; clearInterval(tick); tick = setInterval(() => {
    left = (endAt - Date.now()) / 1000; if (left <= 0) { left = 0; pause(); beep(3); } drawClock(); }, 250); drawClock(); }
  function pause() { if (running) left = Math.max(0, (endAt - Date.now()) / 1000); running = false; clearInterval(tick); drawClock(); }
  function drawClock() {
    const c = el && $('#w-clock', el); if (!c) return;
    c.textContent = fmt(left); c.classList.toggle('low', left > 0 && left <= 300); c.classList.toggle('done', left <= 0);
    $('#w-go', el).textContent = running ? 'Pause' : (left < TASKS[task].secs && left > 0 ? 'Resume' : 'Start');
  }

  function analyse() {
    const text = texts[task] || '';
    const w = words(text), wc = w.length, min = TASKS[task].min;
    const paras = text.split(/\n\s*\n|\n/).filter(p => words(p).length > 0);
    const sents = text.split(/(?<=[.!?])\s+/).filter(s => words(s).length > 0);
    $('#w-wc', el).textContent = wc;
    $('#w-wc', el).className = wc >= min ? 'ok' : wc > 0 ? 'warn' : '';
    $('#w-para', el).textContent = paras.length;
    $('#w-sent', el).textContent = sents.length;
    $('#w-avg', el).textContent = sents.length ? Math.round(wc / sents.length) : 0;
    $('#w-bar', el).style.width = Math.min(100, wc / min * 100) + '%';
    $('#w-bar', el).style.background = wc >= min ? 'var(--ok)' : 'var(--accent)';
    $('#w-min', el).innerHTML = wc >= min ? `<span class="ok">Minimum of ${min} words reached.</span>` : `<span class="muted">${min - wc} more words to reach ${min}.</span>`;

    const flags = [];
    if (!wc) { $('#w-flags', el).innerHTML = '<li class="muted">Start writing to see checks.</li>'; return; }
    const lower = ' ' + text.toLowerCase().replace(/[’]/g, "'") + ' ';
    const has = phrase => (lower.match(new RegExp(`[^a-z']${phrase.replace(/ /g, '\\s+')}[^a-z']`, 'g')) || []).length;

    const linkUsed = LINKERS.filter(l => has(l)).map(l => `${l} ×${has(l)}`);
    flags.push(linkUsed.length >= 4 ? `<span class="ok">✓</span> Linking words: ${esc(linkUsed.join(', '))}`
      : `<span class="warn">!</span> Few linking words${linkUsed.length ? ' (' + esc(linkUsed.join(', ')) + ')' : ''}. Try <i>however, as a result, in contrast</i>.`);

    const contractions = (text.match(/\b\w+'(t|s|re|ve|ll|d|m)\b/gi) || []).filter(c => !/'s$/i.test(c) || /^(it|that|there|he|she|what|who)'s$/i.test(c));
    if (contractions.length) flags.push(`<span class="bad">✗</span> Contractions (use full forms): ${esc([...new Set(contractions)].join(', '))}`);

    const inf = INFORMAL.filter(x => has(x));
    if (inf.length) flags.push(`<span class="warn">!</span> Informal or vague words: ${esc(inf.join(', '))}`);

    const counts = {};
    w.map(x => x.toLowerCase().replace(/[^\p{L}'-]/gu, '')).filter(x => x.length > 3 && !STOP.has(x)).forEach(x => counts[x] = (counts[x] || 0) + 1);
    const reps = Object.entries(counts).filter(([, n]) => n >= Math.max(4, wc / 50)).sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (reps.length) flags.push(`<span class="warn">!</span> Repeated words (paraphrase some): ${esc(reps.map(([k, n]) => `${k} ×${n}`).join(', '))}`);

    if (task === 't2' && paras.length < 4 && wc > 120) flags.push(`<span class="warn">!</span> Only ${paras.length} paragraph(s). Most Task 2 essays use 4–5 (intro, 2–3 body, conclusion).`);
    if (task === 't1' && paras.length < 3 && wc > 80) flags.push(`<span class="warn">!</span> Only ${paras.length} paragraph(s). Try intro, overview, then 1–2 detail paragraphs.`);
    if (task === 't1' && !/\b(overall|in general|it is clear that|it is evident)\b/i.test(text)) flags.push(`<span class="warn">!</span> No clear overview sentence found (e.g. "Overall, …").`);
    if (task === 't1' && /\b(i think|i believe|in my opinion)\b/i.test(text)) flags.push(`<span class="bad">✗</span> Task 1 should report data, not give your opinion.`);
    if (task === 't2' && !/\b(in conclusion|to conclude|to sum up|in summary)\b/i.test(text) && wc > 150) flags.push(`<span class="warn">!</span> No conclusion signal found (e.g. "In conclusion, …").`);

    const long = sents.filter(s => words(s).length > 40).length;
    if (long) flags.push(`<span class="warn">!</span> ${long} very long sentence(s) over 40 words. Check punctuation.`);
    if (flags.length === 1 && flags[0].includes('ok')) flags.push('<span class="ok">✓</span> No style problems spotted.');
    $('#w-flags', el).innerHTML = flags.map(f => { const m = f.match(/^<span class="(ok|warn|bad)">(.)<\/span>\s*([\s\S]*)$/); return m ? `<li class="${m[1]}"><span class="tag" aria-hidden="true">${m[2]}</span><span><span class="sr">${{ ok: 'Good: ', warn: 'Check: ', bad: 'Fix: ' }[m[1]]}</span>${m[3]}</span></li>` : `<li>${f}</li>`; }).join('');
  }

  Kit.tool('writing', { title: 'Writing Pad', render, stop() { pause(); } });
})();
