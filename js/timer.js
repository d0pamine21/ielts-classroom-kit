/* Exam timer: single presets and multi-stage sequences that run one after another. */
(function () {
  const { $, $$, esc, fmt, beep, head } = Kit;

  const PRESETS = [
    { group: 'Speaking', name: 'Full Speaking test', note: 'Part 1 → 2 → 3', steps: [['Part 1 · Interview', 300], ['Part 2 · Preparation', 60], ['Part 2 · Long turn', 120], ['Part 3 · Discussion', 300]] },
    { group: 'Speaking', name: 'Part 2 long turn', note: '1 min prep + 2 min talk', steps: [['Preparation', 60], ['Speak', 120]] },
    { group: 'Speaking', name: 'Part 1', note: '4–5 minutes', steps: [['Part 1 · Interview', 300]] },
    { group: 'Speaking', name: 'Part 3', note: '4–5 minutes', steps: [['Part 3 · Discussion', 300]] },
    { group: 'Writing', name: 'Full Writing test', note: '60 minutes', steps: [['Task 1', 1200], ['Task 2', 2400]] },
    { group: 'Writing', name: 'Task 1', note: '20 minutes', steps: [['Writing Task 1', 1200]] },
    { group: 'Writing', name: 'Task 2', note: '40 minutes', steps: [['Writing Task 2', 2400]] },
    { group: 'Reading', name: 'Full Reading test', note: '60 min · 3 passages', steps: [['Passage 1', 1200], ['Passage 2', 1200], ['Passage 3', 1200]] },
    { group: 'Reading', name: 'One passage', note: '20 minutes', steps: [['Reading passage', 1200]] },
    { group: 'Listening', name: 'Paper-based test', note: '≈30 min + 10 min transfer', steps: [['Listening', 1800], ['Transfer answers', 600]] },
    { group: 'Listening', name: 'Computer-delivered', note: '≈30 min + 2 min check', steps: [['Listening', 1800], ['Check answers', 120]] }
  ];

  let steps = [['Custom', 300]], idx = 0, remaining = 300, endAt = 0, running = false, tick = null, warned = false;
  let el;

  function render(root) {
    el = root;
    const groups = [...new Set(PRESETS.map(p => p.group))];
    root.innerHTML = head('Exam Timer', 'Real IELTS timings for every paper. Sequences move to the next stage on their own.',
      `<button class="btn" id="t-fs">⛶ Fullscreen</button>`) + `
      <div class="grid g2" style="grid-template-columns:1.5fr 1fr">
        <section class="card timer-stage" id="t-stage">
          <div class="stage" id="t-label"></div>
          <div class="clock" id="t-clock">05:00</div>
          <div class="bar"><i id="t-bar"></i></div>
          <div class="steps" id="t-steps"></div>
          <div class="row" style="justify-content:center;margin-top:16px">
            <button class="btn sm" data-add="-60">−1 min</button>
            <button class="btn sm" data-add="-10">−10 s</button>
            <button class="btn primary" id="t-go" style="min-width:120px">Start</button>
            <button class="btn" id="t-reset">Reset</button>
            <button class="btn" id="t-skip" title="Next stage">Skip ▸</button>
            <button class="btn sm" data-add="10">+10 s</button>
            <button class="btn sm" data-add="60">+1 min</button>
          </div>
          <p class="muted small" style="text-align:center;margin:12px 0 0">Space = start/pause · R = reset · N = next stage. One beep at 1 minute left, three at the end of each stage.</p>
        </section>
        <section class="card">
          ${groups.map(g => `<h3>${g}</h3><div class="presets" style="margin-bottom:14px">${PRESETS.map((p, i) => p.group === g ?
            `<button class="btn preset" data-p="${i}"><b>${esc(p.name)}</b><small>${esc(p.note)}</small></button>` : '').join('')}</div>`).join('')}
          <h3>Custom</h3>
          <div class="row"><input type="number" id="t-min" min="0" max="180" value="5" style="width:90px"> <span class="muted">min</span>
            <button class="btn" id="t-set">Set</button></div>
        </section>
      </div>`;

    $$('[data-p]', root).forEach(b => b.onclick = () => load(PRESETS[b.dataset.p].steps, b));
    $$('[data-add]', root).forEach(b => b.onclick = () => add(+b.dataset.add));
    $('#t-go', root).onclick = toggle;
    $('#t-reset', root).onclick = reset;
    $('#t-skip', root).onclick = next;
    $('#t-set', root).onclick = () => { const m = Math.max(0, +$('#t-min', root).value || 0); load([['Custom', Math.round(m * 60)]]); };
    $('#t-fs', root).onclick = () => { const s = $('#t-stage'); document.fullscreenElement ? document.exitFullscreen() : s.requestFullscreen && s.requestFullscreen(); };
    document.addEventListener('keydown', onKey);
    draw();
  }

  function onKey(e) {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.key === 'r' || e.key === 'R') reset();
    else if (e.key === 'n' || e.key === 'N') next();
  }

  function load(s, btn) {
    pause();
    steps = s.map(x => x.slice()); idx = 0; remaining = steps[0][1]; warned = false;
    $$('[data-p]', el).forEach(b => b.classList.toggle('on', b === btn));
    draw();
  }

  function toggle() { running ? pause() : play(); }
  function play() {
    if (remaining <= 0) { if (idx < steps.length - 1) next(); else return; }
    running = true; endAt = Date.now() + remaining * 1000;
    clearInterval(tick); tick = setInterval(update, 200); draw();
  }
  function pause() { if (running) remaining = (endAt - Date.now()) / 1000; running = false; clearInterval(tick); draw(); }
  function reset() { pause(); idx = 0; remaining = steps[0][1]; warned = false; draw(); }
  function next() {
    const was = running; pause();
    if (idx < steps.length - 1) { idx++; remaining = steps[idx][1]; warned = false; if (was) play(); }
    else remaining = 0;
    draw();
  }
  function add(s) {
    if (running) { endAt += s * 1000; remaining = (endAt - Date.now()) / 1000; } else remaining = Math.max(0, remaining + s);
    if (remaining > 60) warned = false;
    draw();
  }

  function update() {
    remaining = (endAt - Date.now()) / 1000;
    if (!warned && remaining <= 60 && steps[idx][1] > 120) { warned = true; beep(1, 660); }
    if (remaining <= 0) {
      remaining = 0; beep(3);
      if (idx < steps.length - 1) { idx++; remaining = steps[idx][1]; warned = false; endAt = Date.now() + remaining * 1000; }
      else { running = false; clearInterval(tick); }
    }
    draw();
  }

  function draw() {
    if (!el || !$('#t-clock', el)) return;
    const total = steps[idx][1] || 1;
    const c = $('#t-clock', el);
    c.textContent = fmt(remaining);
    c.classList.toggle('low', remaining > 0 && remaining <= (total > 120 ? 60 : 10));
    c.classList.toggle('done', remaining <= 0 && idx === steps.length - 1 && steps[idx][1] > 0);
    $('#t-label', el).textContent = steps[idx][0];
    $('#t-bar', el).style.width = (100 * (1 - remaining / total)) + '%';
    $('#t-go', el).textContent = running ? 'Pause' : (remaining < total && remaining > 0 ? 'Resume' : 'Start');
    $('#t-skip', el).disabled = steps.length < 2;
    $('#t-steps', el).innerHTML = steps.length > 1 ? steps.map((s, i) =>
      `<span class="${i === idx ? 'now' : i < idx ? 'past' : ''}">${esc(s[0])} · ${Math.round(s[1] / 60)}′</span>`).join('') : '';
  }

  Kit.tool('timer', {
    title: 'Exam Timer', render,
    stop() { document.removeEventListener('keydown', onKey); } // keeps running state; clock redraws when you come back
  });
})();
