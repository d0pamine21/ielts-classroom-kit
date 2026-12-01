/* Speaking: random Part 1 topics, Part 2 cue cards with prep/talk countdown, linked Part 3 questions, and a voice recorder. */
(function () {
  const { $, $$, esc, fmt, beep, head, shuffle } = Kit;
  let el, card, p1, phase = 'idle', endAt = 0, tick = null, rec = null, chunks = [], recStart = 0, recTick = null, audioUrl = null;
  let deck = [], deckPos = 0, p1Deck = [], p1Pos = 0;

  function nextCard() { if (deckPos >= deck.length) { deck = shuffle(IELTS.cards); deckPos = 0; } return deck[deckPos++]; }
  function nextP1() { if (p1Pos >= p1Deck.length) { p1Deck = shuffle(IELTS.part1); p1Pos = 0; } return p1Deck[p1Pos++]; }

  function render(root) {
    el = root;
    card = card || nextCard();
    p1 = p1 || nextP1();
    root.innerHTML = head('mic', 'Speaking Cards', 'Draw a Part 2 cue card, run the 1-minute prep and 2-minute talk, then follow up with Part 3.',
      `<button class="btn primary" id="s-new">${Kit.icon('dice')} New cue card</button>`) + `
      <div class="grid split-60">
        <div class="stack">
          <section class="cue" id="s-card" aria-live="polite"></section>
          <section class="card">
            <div class="card-head"><h2>Part 2 timing</h2><span class="pill" id="s-phase">Ready</span></div>
            <div class="clock md" id="s-clock" role="timer">01:00</div>
            <div class="controls">
              <button class="btn primary wide" id="s-start">Start 1-min prep</button>
              <button class="btn" id="s-talk">Skip to talk</button>
              <button class="btn ghost" id="s-stop">Stop</button>
            </div>
          </section>
          <section class="card">
            <div class="card-head"><h2>Part 3 · Discussion</h2><span class="pill navy">Follows this card</span></div>
            <ol class="qlist" id="s-p3"></ol>
          </section>
        </div>
        <div class="stack">
          <section class="card">
            <div class="card-head"><h2>Part 1 · <span id="s-p1t"></span></h2><button class="btn sm" id="s-p1n">Next topic ${Kit.icon('right', 'sm')}</button></div>
            <ol class="qlist" id="s-p1"></ol>
          </section>
          <section class="card">
            <h2>Record an answer</h2>
            <p class="muted small" style="margin-bottom:12px">The recording stays on this device. Play it back to check fluency and pronunciation.</p>
            <div class="row"><button class="btn" id="s-rec">${Kit.icon('rec', 'sm')} Record</button><span id="s-recst" class="muted small" aria-live="polite"></span></div>
            <div id="s-play"></div>
          </section>
          <section class="card">
            <label class="f" for="s-notes" style="font:600 18px var(--font-head);color:var(--ink);margin-bottom:12px">Notes for the prep minute</label>
            <textarea id="s-notes" rows="5" placeholder="Key words only: who / what / when / why…"></textarea>
          </section>
        </div>
      </div>`;
    $('#s-new', root).onclick = () => { card = nextCard(); stopTimer(); $('#s-notes').value = ''; drawCard(); };
    $('#s-p1n', root).onclick = () => { p1 = nextP1(); drawP1(); };
    $('#s-start', root).onclick = () => startPhase('prep');
    $('#s-talk', root).onclick = () => startPhase('talk');
    $('#s-stop', root).onclick = stopTimer;
    $('#s-rec', root).onclick = toggleRec;
    drawCard(); drawP1(); drawTimer(60);
    if (audioUrl) showAudio();
  }

  function drawCard() {
    $('#s-card', el).innerHTML = `<span class="pill">Part 2 · Cue card</span>
      <h2>${esc(card.title)}</h2>
      <div class="lead">You should say:</div>
      <ul>${card.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      <div class="lead">${esc(card.explain)}</div>
      <p class="note">You will have to talk about the topic for 1 to 2 minutes. You have one minute to think about what you are going to say.</p>`;
    $('#s-p3', el).innerHTML = card.p3.map(q => `<li>${esc(q)}</li>`).join('');
  }
  function drawP1() {
    $('#s-p1t', el).textContent = p1.topic;
    $('#s-p1', el).innerHTML = p1.qs.map(q => `<li>${esc(q)}</li>`).join('');
  }

  function startPhase(p) {
    clearInterval(tick); phase = p;
    endAt = Date.now() + (p === 'prep' ? 60 : 120) * 1000;
    tick = setInterval(update, 200); update();
  }
  function update() {
    const left = (endAt - Date.now()) / 1000;
    if (left <= 0) {
      beep(phase === 'prep' ? 2 : 3);
      if (phase === 'prep') return startPhase('talk');
      clearInterval(tick); phase = 'done'; drawTimer(0); return;
    }
    drawTimer(left);
  }
  function stopTimer() { clearInterval(tick); phase = 'idle'; drawTimer(60); }
  function drawTimer(left) {
    const c = el && $('#s-clock', el); if (!c) return;
    c.textContent = fmt(left);
    c.classList.toggle('low', phase === 'talk' && left <= 30 && left > 0);
    const label = { idle: 'Ready', prep: 'Preparing…', talk: 'Speaking…', done: 'Time is up' }[phase];
    $('#s-phase', el).textContent = label;
  }

  async function toggleRec() {
    const btn = $('#s-rec', el), st = $('#s-recst', el);
    if (rec && rec.state === 'recording') { rec.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop()); clearInterval(recTick);
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        audioUrl = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
        const b = el && $('#s-rec', el); if (b) { b.innerHTML = Kit.icon('rec', 'sm') + ' Record'; $('#s-recst', el).textContent = ''; showAudio(); }
      };
      rec.start(); recStart = Date.now();
      btn.innerHTML = Kit.icon('stop', 'sm') + ' Stop'; st.innerHTML = '<span class="rec-dot"></span> 00:00';
      recTick = setInterval(() => { const s = $('#s-recst', el); if (s) s.innerHTML = '<span class="rec-dot"></span> ' + fmt((Date.now() - recStart) / 1000); }, 500);
    } catch (err) {
      st.textContent = 'Microphone not available (' + (err.name || 'blocked') + ').';
    }
  }
  function showAudio() {
    $('#s-play', el).innerHTML = `<audio controls src="${audioUrl}"></audio><a class="btn sm" style="margin-top:8px" download="speaking-answer.webm" href="${audioUrl}">${Kit.icon('download', 'sm')} Download</a>`;
  }

  Kit.tool('speaking', { title: 'Speaking Cards', render, stop() { clearInterval(tick); phase = 'idle'; if (rec && rec.state === 'recording') rec.stop(); } });
})();
