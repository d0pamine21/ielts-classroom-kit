/* Classroom activities that run in timed rounds: Speed Dating, Station Rotation and Gallery Walk.
   They share one round timer: each round starts with a short "move" phase, then the work phase(s). */
(function () {
  const { $, $$, esc, fmt, beep, head, icon, shuffle, store, attendance, present } = Kit;
  const COLORS = ['#c2410c', '#1e5aa8', '#0f766e', '#7c3aed', '#b45309', '#be123c', '#4d7c0f', '#0e7490', '#9333ea', '#a16207'];
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lines = t => t.split('\n').map(s => s.trim()).filter(Boolean);

  /* ---------- Round timer ----------
     cfg: { id, rounds(): number, phases(round): [[label, secs, kind]], onRound(): redraw round content } */
  function RoundTimer(cfg) {
    const t = { round: 0, phase: 0, remaining: 0, running: false, done: false };
    let endAt = 0, tick = null;
    const phases = () => cfg.phases(t.round);
    const cur = () => phases()[t.phase] || ['', 0, 'work'];
    const q = id => document.getElementById(cfg.id + '-' + id);

    function signal(kind) { if (kind === 'move') beep(3, 660, 0.14); else if (kind === 'half') beep(2, 880); else beep(1, 990, 0.25); }
    function enterPhase(sound) {
      t.remaining = cur()[1];
      if (t.running) endAt = Date.now() + t.remaining * 1000;
      if (sound) signal(cur()[2]);
    }
    function advance(sound) {
      if (t.phase < phases().length - 1) { t.phase++; enterPhase(sound); }
      else if (t.round < cfg.rounds() - 1) { t.round++; t.phase = 0; enterPhase(sound); cfg.onRound(); }
      else { t.done = true; t.remaining = 0; t.pause(); if (sound) beep(4, 520, 0.2); }
      draw();
    }
    function update() {
      t.remaining = (endAt - Date.now()) / 1000;
      if (t.remaining <= 0) advance(true); else draw();
    }

    t.play = () => {
      if (!cfg.rounds()) return;
      if (t.done) t.reset();
      t.running = true; endAt = Date.now() + t.remaining * 1000;
      clearInterval(tick); tick = setInterval(update, 200); draw();
    };
    t.pause = () => { if (t.running) t.remaining = Math.max(0, (endAt - Date.now()) / 1000); t.running = false; clearInterval(tick); draw(); };
    t.toggle = () => t.running ? t.pause() : t.play();
    t.reset = () => { t.pause(); t.round = 0; t.phase = 0; t.done = false; t.remaining = cur()[1]; cfg.onRound(); draw(); };
    t.goRound = r => { r = Math.max(0, Math.min(cfg.rounds() - 1, r)); t.round = r; t.phase = 0; t.done = false; enterPhase(false); cfg.onRound(); draw(); };
    t.skipPhase = () => advance(true);
    t.refresh = () => { if (!t.running) t.remaining = cur()[1]; draw(); }; // after a duration change

    function draw() {
      const c = q('clock'); if (!c) return;
      const total = cur()[1] || 1, n = cfg.rounds(), kind = cur()[2];
      c.textContent = fmt(t.remaining);
      c.classList.toggle('low', !t.done && t.remaining > 0 && t.remaining <= Math.min(30, total * 0.25));
      c.classList.toggle('done', t.done);
      c.classList.toggle('moving', kind === 'move' && !t.done);
      q('phase').innerHTML = t.done ? 'Activity finished' : `<span class="phase-tag ${kind === 'move' ? 'move' : ''}">${kind === 'move' ? 'Move' : 'Work'}</span> ${esc(cur()[0])}`;
      q('round').textContent = n ? `Round ${t.round + 1} of ${n}` : 'No rounds yet';
      q('bar').style.width = (t.done ? 100 : 100 * (1 - t.remaining / total)) + '%';
      q('go').innerHTML = t.running ? 'Pause' : (t.done ? 'Start again' : (t.remaining < total ? 'Resume' : 'Start'));
      q('prev').disabled = t.round === 0;
      q('next').disabled = !n || t.round >= n - 1;
      const dots = q('dots');
      if (dots) dots.innerHTML = Array.from({ length: n }, (_, i) => `<span class="${i < t.round || (t.done && i === t.round) ? 'past' : i === t.round ? 'now' : ''}"></span>`).join('');
    }
    t.draw = draw;
    t.bind = () => {
      q('go').onclick = t.toggle;
      q('prev').onclick = () => t.goRound(t.round - 1);
      q('next').onclick = () => t.goRound(t.round + 1);
      q('skip').onclick = t.skipPhase;
      q('reset').onclick = t.reset;
      q('fs').onclick = () => { const s = q('live'); document.fullscreenElement ? document.exitFullscreen() : s.requestFullscreen && s.requestFullscreen(); };
      draw();
    };
    t.stop = () => { if (t.running) t.pause(); };
    return t;
  }

  // Shared markup for the live panel (timer + round content).
  const liveHTML = (id, extraHead = '') => `
    <section class="card act-live" id="${id}-live">
      <div class="card-head"><div><h2 id="${id}-round"></h2><div class="round-dots" id="${id}-dots" aria-hidden="true"></div></div>
        <div class="row">${extraHead}<button class="btn sm" id="${id}-fs">${icon('expand', 'sm')} Projector view</button></div></div>
      <div class="act-timer">
        <div class="stage" id="${id}-phase"></div>
        <div class="clock md" id="${id}-clock" role="timer">00:00</div>
        <div class="bar" aria-hidden="true"><i id="${id}-bar"></i></div>
        <div class="controls">
          <button class="btn icon" id="${id}-prev" aria-label="Previous round">${icon('left')}</button>
          <button class="btn primary wide" id="${id}-go">Start</button>
          <button class="btn icon" id="${id}-next" aria-label="Next round">${icon('right')}</button>
          <button class="btn" id="${id}-skip">Skip phase ${icon('skip', 'sm')}</button>
          <button class="btn ghost" id="${id}-reset">Reset</button>
        </div>
      </div>
      <div id="${id}-view" class="act-view" aria-live="polite"></div>
    </section>`;

  const timingHTML = (id, s, workLabel) => `
    <div class="grid g2" style="gap:12px">
      <div><label class="f" for="${id}-mins">${workLabel} (min)</label><input type="number" id="${id}-mins" min="0.5" max="60" step="0.5" inputmode="decimal" value="${s.mins}"></div>
      <div><label class="f" for="${id}-move">Move time (sec)</label><input type="number" id="${id}-move" min="5" max="300" step="5" inputmode="numeric" value="${s.move}"></div>
    </div>`;
  function bindTiming(id, s, key, timer) {
    $('#' + id + '-mins').onchange = e => { s.mins = Math.max(0.5, Math.min(60, +e.target.value || 1)); store.set(key, s); timer.refresh(); };
    $('#' + id + '-move').onchange = e => { s.move = Math.max(5, Math.min(300, Math.round(+e.target.value || 15))); store.set(key, s); timer.refresh(); };
  }
  const attendanceCard = id => `
    <section class="card">
      <div class="card-head"><h2>Who is here?</h2><span class="muted small" id="${id}-count"></span></div>
      <p class="muted tiny" style="margin:-6px 0 10px">Tap a name to mark them absent. Edit the class list in Name Picker.</p>
      <div class="namechips" id="${id}-names"></div>
    </section>`;

  /* ======================= Speed Dating ======================= */
  (function () {
    const ID = 'sd', KEY = 'act.speed';
    const s = Object.assign({ mins: 2, move: 20, swap: true, source: 'p1', custom: '' }, store.get(KEY, {}));
    let plan = null, prompts = [];

    function build() {
      const people = shuffle(present());
      if (people.length < 2) { plan = { A: [], B: [], n: 0 }; return; }
      if (people.length % 2) people.push(null); // odd number: one seat rests (or partners with the teacher)
      const n = people.length / 2;
      plan = { A: people.slice(0, n), B: people.slice(n), n };
      buildPrompts();
    }
    function buildPrompts() {
      const n = plan ? plan.n : 0;
      if (s.source === 'p1') { const l = shuffle(IELTS.part1); prompts = Array.from({ length: n }, (_, i) => ({ title: 'Part 1 · ' + l[i % l.length].topic, qs: l[i % l.length].qs })); }
      else if (s.source === 'p3') { const l = shuffle(IELTS.cards); prompts = Array.from({ length: n }, (_, i) => ({ title: 'Discussion · ' + l[i % l.length].title.replace(/^Describe /, '').replace(/\.$/, ''), qs: l[i % l.length].p3 })); }
      else if (s.source === 'custom') { const l = lines(s.custom); prompts = l.length ? Array.from({ length: n }, (_, i) => ({ title: 'Question ' + (i % l.length + 1), qs: [l[i % l.length]] })) : []; }
      else prompts = [];
    }

    const timer = RoundTimer({
      id: ID,
      rounds: () => plan ? plan.n : 0,
      phases: r => {
        const talk = s.mins * 60;
        return [[r === 0 ? 'Find your seat' : 'Outer row: move one seat down', s.move, 'move'],
          ...(s.swap ? [['Inner row speaks first', Math.round(talk / 2), 'work'], ['Swap: outer row speaks', Math.round(talk / 2), 'half']] : [['Talk with your partner', talk, 'work']])];
      },
      onRound: drawRound
    });

    function drawRound() {
      const v = $('#' + ID + '-view'); if (!v || !plan) return;
      if (!plan.n) { v.innerHTML = `<div class="empty">Mark at least two students present to make seats.</div>`; return; }
      const r = timer.round, p = prompts[r];
      const nm = x => x == null ? '<span class="muted">Rest seat</span>' : esc(x);
      v.innerHTML = `
        ${p ? `<div class="act-prompt"><span class="pill">${esc(p.title)}</span><ul>${p.qs.map(q => `<li>${esc(q)}</li>`).join('')}</ul></div>` : ''}
        <p class="act-note">${icon('arrow', 'sm')}<span>Inner row stays seated. After each round the <b>outer row</b> moves down one seat (seat 1 moves to seat ${plan.n}).</span></p>
        <div class="seats">${plan.A.map((a, i) => { const b = plan.B[(i + r) % plan.n]; return `
          <div class="seat"><span class="seat-no">Seat ${i + 1}</span>
            <div class="seat-pair"><span class="in" title="Inner row">${nm(a)}</span><span class="link" aria-label="with">${icon('swap', 'sm')}</span><span class="out" title="Outer row">${nm(b)}</span></div></div>`; }).join('')}</div>
        <p class="muted tiny" style="margin-top:10px"><span class="key in"></span> Inner row (stays) &nbsp; <span class="key out"></span> Outer row (moves)</p>`;
    }

    function render(root) {
      if (!plan) build();
      root.innerHTML = head('chat', 'Speed Dating', 'Students sit in two rows facing a partner. Each round the outer row moves one seat, so everyone talks to someone new.') + `
        <div class="grid split-60">
          ${liveHTML(ID)}
          <div class="stack">
            <section class="card">
              <h2>Set up</h2>
              ${timingHTML(ID, s, 'Talk time')}
              <label class="check"><input type="checkbox" id="sd-swap" ${s.swap ? 'checked' : ''}> Swap speakers halfway (beep tells them)</label>
              <label class="f" for="sd-src" style="margin-top:6px">Questions for each round</label>
              <select id="sd-src">
                <option value="p1">Speaking Part 1 topics</option><option value="p3">Part 3 discussion questions</option>
                <option value="custom">My own questions</option><option value="none">No questions</option>
              </select>
              <div id="sd-custombox" style="margin-top:12px"><label class="f" for="sd-custom">My questions (one per round)</label>
                <textarea id="sd-custom" rows="5" placeholder="What did you do last weekend?&#10;Describe your favourite place in your city.">${esc(s.custom)}</textarea></div>
              <button class="btn block" id="sd-shuffle" style="margin-top:14px">${icon('shuffle', 'sm')} New seating plan</button>
            </section>
            ${attendanceCard(ID)}
          </div>
        </div>`;
      $('#sd-src').value = s.source;
      const showCustom = () => $('#sd-custombox').style.display = s.source === 'custom' ? '' : 'none';
      showCustom();
      $('#sd-swap').onchange = e => { s.swap = e.target.checked; store.set(KEY, s); timer.reset(); };
      $('#sd-src').onchange = e => { s.source = e.target.value; store.set(KEY, s); showCustom(); buildPrompts(); drawRound(); };
      $('#sd-custom').onchange = e => { s.custom = e.target.value; store.set(KEY, s); buildPrompts(); drawRound(); };
      $('#sd-shuffle').onclick = () => { build(); timer.reset(); };
      bindTiming(ID, s, KEY, timer);
      const names = () => { attendance($('#sd-names'), () => { build(); timer.reset(); names(); }); $('#sd-count').textContent = `${present().length} present`; };
      names();
      timer.bind();
      if (!timer.done && !timer.remaining) timer.refresh();
      drawRound();
    }
    Kit.tool('speed', { title: 'Speed Dating', render, stop: timer.stop });
  })();

  /* ============ Rotation engine for Station Rotation & Gallery Walk ============ */
  function rotationTool(o) {
    const ID = o.id, KEY = o.key;
    const s = Object.assign({ mins: o.mins, move: o.move, places: o.places.join('\n') }, o.extraDefaults || {}, store.get(KEY, {}));
    let plan = null;
    const places = () => lines(s.places).slice(0, 10);

    function build() {
      const P = places(), people = shuffle(present());
      const groups = Array.from({ length: P.length }, () => []);
      people.forEach((p, i) => groups[i % P.length].push(p));
      plan = { places: P, groups };
    }
    // group g visits place (g + r) % P in round r
    const placeOf = (g, r) => (g + r) % plan.places.length;
    const groupAt = (pl, r) => ((pl - r) % plan.places.length + plan.places.length) % plan.places.length;

    const timer = RoundTimer({
      id: ID,
      rounds: () => plan && plan.places.length >= 2 ? plan.places.length : 0,
      phases: r => [[r === 0 ? o.firstMove : o.move_label, s.move, 'move'], [o.workLabel, s.mins * 60, 'work']],
      onRound: () => { drawRound(); drawSchedule(); }
    });

    function drawRound() {
      const v = $('#' + ID + '-view'); if (!v || !plan) return;
      if (plan.places.length < 2) { v.innerHTML = `<div class="empty">Add at least two ${o.placeWord}s.</div>`; return; }
      const r = timer.round;
      v.innerHTML = (o.note ? `<p class="act-note">${icon('arrow', 'sm')}<span>${o.note(s)}</span></p>` : '') +
        `<div class="places">${plan.places.map((name, pl) => {
          const g = groupAt(pl, r), members = plan.groups[g];
          return `<div class="place" style="--c:${COLORS[g % COLORS.length]}">
            <div class="place-head"><span class="place-no">${o.placeShort} ${pl + 1}</span><span class="group-tag">Group ${LETTERS[g]}</span></div>
            <h3>${esc(name)}</h3>
            <ul class="members">${members.length ? members.map((m, j) => `<li><span>${esc(m)}</span>${o.role ? o.role(s, j, r) : ''}</li>`).join('') : '<li class="muted">No students</li>'}</ul>
          </div>`;
        }).join('')}</div>`;
    }

    function drawSchedule() {
      const box = $('#' + ID + '-sched'); if (!box || !plan) return;
      const P = plan.places.length;
      if (P < 2) { box.innerHTML = ''; return; }
      box.innerHTML = `<div class="sched-wrap"><table class="t sched"><thead><tr><th>Group</th>${plan.places.map((_, r) => `<th class="${r === timer.round ? 'now' : ''}">R${r + 1}</th>`).join('')}</tr></thead>
        <tbody>${plan.groups.map((g, gi) => `<tr><th><span class="group-dot" style="--c:${COLORS[gi % COLORS.length]}"></span>${LETTERS[gi]} <span class="muted tiny">(${g.length})</span></th>
          ${plan.places.map((_, r) => `<td class="${r === timer.round ? 'now' : ''}" title="${esc(plan.places[placeOf(gi, r)])}">${o.placeShort} ${placeOf(gi, r) + 1}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        ${o.finish ? `<p class="muted tiny" style="margin-top:10px">${o.finish}</p>` : ''}`;
    }

    function render(root) {
      if (!plan) build();
      root.innerHTML = head(o.icon, o.title, o.sub) + `
        <div class="grid split-60">
          <div class="stack">${liveHTML(ID)}
            <section class="card"><div class="card-head"><h2>Rotation plan</h2><span class="muted small">Which ${o.placeWord} each group visits</span></div><div id="${ID}-sched"></div></section>
          </div>
          <div class="stack">
            <section class="card">
              <h2>Set up</h2>
              ${timingHTML(ID, s, o.timeLabel)}
              <label class="f" for="${ID}-places" style="margin-top:14px">${o.placesLabel}</label>
              <textarea id="${ID}-places" rows="${Math.max(4, places().length + 1)}">${esc(s.places)}</textarea>
              <p class="muted tiny" style="margin-top:6px">One per line, 2–10. The class is split into one group per ${o.placeWord}.</p>
              ${o.extraSetup ? o.extraSetup(s) : ''}
              <button class="btn block" id="${ID}-shuffle" style="margin-top:14px">${icon('shuffle', 'sm')} Make new groups</button>
            </section>
            ${attendanceCard(ID)}
          </div>
        </div>`;
      $('#' + ID + '-places').onchange = e => { s.places = e.target.value; store.set(KEY, s); build(); timer.reset(); };
      $('#' + ID + '-shuffle').onclick = () => { build(); timer.reset(); };
      if (o.bindExtra) o.bindExtra(s, () => { store.set(KEY, s); drawRound(); });
      bindTiming(ID, s, KEY, timer);
      const names = () => { attendance($('#' + ID + '-names'), () => { build(); timer.reset(); names(); }); $('#' + ID + '-count').textContent = `${present().length} present`; };
      names();
      timer.bind();
      if (!timer.done && !timer.remaining) timer.refresh();
      drawRound(); drawSchedule();
    }
    Kit.tool(ID, { title: o.title, render, stop: timer.stop });
  }

  /* ======================= Station Rotation ======================= */
  rotationTool({
    id: 'stations', key: 'act.stations', icon: 'rotate', title: 'Station Rotation',
    sub: 'Split the class into groups that rotate around skill stations. Everyone visits every station once.',
    mins: 10, move: 60, placeWord: 'station', placeShort: 'Station', placesLabel: 'Stations',
    timeLabel: 'Station time', workLabel: 'Work at your station',
    firstMove: 'Go to your first station', move_label: 'Move to the next station',
    places: ['Listening: Section 1 form completion', 'Reading: True / False / Not Given', 'Speaking: Part 2 cue cards in pairs', 'Writing: plan a Task 2 essay'],
    note: () => 'When the move beep sounds, every group moves to the <b>next station number</b> (the last station goes back to station 1).',
    finish: 'Each group visits each station once.'
  });

  /* ======================= Gallery Walk ======================= */
  const DEFAULT_ROLES = 'Reader, Note-taker, Questioner, Timekeeper';
  rotationTool({
    id: 'gallery', key: 'act.gallery', icon: 'frame', title: 'Gallery Walk',
    sub: 'Put posters or essays around the room. Groups walk from one to the next, read, and leave feedback.',
    mins: 4, move: 30, placeWord: 'poster', placeShort: 'Poster', placesLabel: 'Posters on the walls',
    timeLabel: 'Poster time', workLabel: 'Read and leave feedback',
    firstMove: 'Go to your first poster', move_label: 'Walk to the next poster',
    places: ['Task 2: Should university be free?', 'Task 2: Living alone in cities', 'Task 1: Internet access chart', 'Task 1: Recycling process diagram', 'Task 2: Working from home'],
    extraDefaults: { task: 'Read the poster together. On a sticky note, write one strength ✓, one thing to improve → and one question ?', roles: DEFAULT_ROLES, rotateRoles: true },
    extraSetup: st => `
      <label class="f" for="gallery-task" style="margin-top:14px">Task at each poster</label>
      <textarea id="gallery-task" rows="3">${esc(st.task)}</textarea>
      <label class="f" for="gallery-roles" style="margin-top:14px">Roles in each group</label>
      <input type="text" id="gallery-roles" value="${esc(st.roles)}" placeholder="${DEFAULT_ROLES}">
      <label class="check"><input type="checkbox" id="gallery-rot" ${st.rotateRoles ? 'checked' : ''}> Give each student a new role every round</label>`,
    bindExtra: (st, save) => {
      $('#gallery-task').onchange = e => { st.task = e.target.value; save(); };
      $('#gallery-roles').onchange = e => { st.roles = e.target.value; save(); };
      $('#gallery-rot').onchange = e => { st.rotateRoles = e.target.checked; save(); };
    },
    role: (st, j, r) => {
      const roles = st.roles.split(',').map(x => x.trim()).filter(Boolean);
      if (!roles.length) return '';
      return `<span class="role">${esc(roles[(j + (st.rotateRoles ? r : 0)) % roles.length])}</span>`;
    },
    note: st => esc(st.task),
    finish: 'After the last round, send each group back to its first poster to read the feedback it collected.'
  });
})();
