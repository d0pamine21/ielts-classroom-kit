/* Vocabulary: topic word sets as flashcards or a multiple-choice quiz. Teachers can add their own sets. */
(function () {
  const { $, $$, esc, head, shuffle, store, beep } = Kit;
  let el, custom = store.get('vocab.custom', {}), setName = store.get('vocab.set', 'Environment'), mode = 'cards';
  let order = [], pos = 0, score = 0, answered = 0, reverse = false;

  const allSets = () => ({ ...IELTS.vocabSets, ...custom });
  const words = () => allSets()[setName] || [];

  function render(root) {
    el = root;
    if (!allSets()[setName]) setName = Object.keys(allSets())[0];
    root.innerHTML = head('book', 'Vocabulary', 'Topic words for Speaking and Writing. Practise with flashcards or a quick quiz.',
      `<div class="seg" id="v-mode" role="group" aria-label="Mode"><button data-v="cards">Flashcards</button><button data-v="quiz">Quiz</button><button data-v="edit">Edit sets</button></div>`) + `
      <div class="grid split-side">
        <section class="card"><h2>Word sets</h2><div class="set-list" id="v-sets"></div>
          <label class="check" style="margin-top:10px"><input type="checkbox" id="v-rev" ${reverse ? 'checked' : ''}> Show meaning first</label></section>
        <section class="card" id="v-main" aria-live="polite"></section>
      </div>`;
    $$('[data-v]', root).forEach(b => b.onclick = () => { mode = b.dataset.v; restart(); });
    $('#v-rev', root).onchange = e => { reverse = e.target.checked; restart(); };
    restart();
  }

  function drawSets() {
    const built = Object.keys(IELTS.vocabSets);
    $('#v-sets', el).innerHTML = Object.keys(allSets()).map(n => `<button class="set-btn ${n === setName ? 'on' : ''}" data-s="${esc(n)}" aria-pressed="${n === setName}"><span>${esc(n)}${built.includes(n) ? '' : ' <span class="tiny" style="opacity:.7">· yours</span>'}</span><span class="count">${allSets()[n].length}</span></button>`).join('');
    $$('[data-s]', el).forEach(b => b.onclick = () => { setName = b.dataset.s; store.set('vocab.set', setName); restart(); });
  }

  function restart() {
    $$('[data-v]', el).forEach(b => { b.classList.toggle('on', b.dataset.v === mode); b.setAttribute('aria-pressed', b.dataset.v === mode); });
    drawSets();
    order = shuffle(words().map((_, i) => i)); pos = 0; score = 0; answered = 0;
    ({ cards: drawCard, quiz: drawQuiz, edit: drawEdit })[mode]();
  }

  const front = w => reverse ? w[1] : w[0];
  const back = w => reverse ? w[0] : w[1];

  function drawCard() {
    const list = words(), m = $('#v-main', el);
    if (!list.length) { m.innerHTML = '<div class="empty">This set is empty.</div>'; return; }
    const w = list[order[pos]];
    const I = Kit.icon;
    m.innerHTML = `<div class="card-head"><h2>${esc(setName)}</h2><span class="pill navy">${pos + 1} / ${list.length}</span></div>
      <button type="button" class="flash" id="v-flash" aria-label="Flip card"><span class="flash-in" style="display:block">
        <span class="face"><span class="${reverse ? 'm' : 'w'}">${esc(front(w))}</span><span class="hint">Tap or press Space to flip</span></span>
        <span class="face back"><span class="${reverse ? 'w' : 'm'}">${esc(back(w))}</span></span></span></button>
      <div class="controls">
        <button class="btn icon" id="v-prev" aria-label="Previous card">${I('left')}</button><button class="btn primary wide" id="v-flip">${I('flip', 'sm')} Flip</button><button class="btn icon" id="v-next" aria-label="Next card">${I('right')}</button><button class="btn ghost" id="v-shuf">${I('shuffle', 'sm')} Shuffle</button></div>
      <p class="kbd-hint"><kbd>Space</kbd> flip · <kbd>←</kbd> <kbd>→</kbd> move</p>`;
    const flip = () => $('#v-flash').classList.toggle('flip');
    $('#v-flash').onclick = flip; $('#v-flip').onclick = flip;
    $('#v-prev').onclick = () => { pos = (pos - 1 + list.length) % list.length; drawCard(); };
    $('#v-next').onclick = () => { pos = (pos + 1) % list.length; drawCard(); };
    $('#v-shuf').onclick = restart;
  }

  function drawQuiz() {
    const list = words(), m = $('#v-main', el);
    if (list.length < 4) { m.innerHTML = '<div class="empty">A quiz needs at least 4 words in the set.</div>'; return; }
    if (pos >= list.length) {
      m.innerHTML = `<div class="empty"><div class="band-big" style="font-size:72px">${score}/${list.length}</div><p style="margin:10px 0 18px;font-size:17px;color:var(--ink)">${score === list.length ? 'Perfect score!' : 'Good effort. Try again to beat it.'}</p>
        <button class="btn primary wide" id="v-again">${Kit.icon('flip', 'sm')} Play again</button></div>`;
      $('#v-again').onclick = restart; return;
    }
    const i = order[pos], w = list[i];
    const opts = shuffle([i, ...shuffle(list.map((_, k) => k).filter(k => k !== i)).slice(0, 3)]);
    m.innerHTML = `<div class="card-head" style="margin-bottom:4px"><h2>${esc(setName)} quiz</h2><span class="pill" id="v-score">Score ${score} / ${answered}</span></div>
      <p class="muted small">Question ${pos + 1} of ${list.length} · choose the ${reverse ? 'word' : 'meaning'}</p>
      <div class="bar" aria-hidden="true" style="margin:10px 0 0"><i style="width:${pos / list.length * 100}%"></i></div>
      <div class="quiz-q"><div class="${reverse ? 'm' : 'w'}" style="${reverse ? 'font-size:20px' : 'font:700 clamp(28px,3.5vw,40px)/1.15 var(--font-head)'}">${esc(front(w))}</div></div>
      <div class="opts">${opts.map(k => `<button class="btn opt" data-o="${k}">${esc(back(list[k]))}</button>`).join('')}</div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary wide" id="v-qnext" style="visibility:hidden">Next ${Kit.icon('right', 'sm')}</button></div>`;
    $$('[data-o]', m).forEach(b => b.onclick = () => {
      if (b.parentNode.dataset.done) return; b.parentNode.dataset.done = 1;
      const ok = +b.dataset.o === i; answered++; if (ok) score++;
      b.classList.add(ok ? 'right' : 'wrong'); beep(1, ok ? 990 : 220, ok ? 0.12 : 0.25);
      $$('[data-o]', m).forEach(x => { if (+x.dataset.o === i) x.classList.add('right'); });
      $('#v-score', m).textContent = `Score ${score} / ${answered}`;
      $('#v-qnext').style.visibility = 'visible';
    });
    $('#v-qnext').onclick = () => { pos++; drawQuiz(); };
  }

  function drawEdit() {
    const m = $('#v-main', el), isBuilt = setName in IELTS.vocabSets && !(setName in custom);
    m.innerHTML = `<h2>${isBuilt ? 'Make your own set' : 'Edit “' + esc(setName) + '”'}</h2>
      <p class="muted small" style="margin-bottom:16px">One word per line: <code>word - meaning</code>. You can also paste two columns from Excel or Google Sheets.</p>
      <label class="f" for="v-name">Set name</label><input type="text" id="v-name" value="${isBuilt ? '' : esc(setName)}" placeholder="e.g. Unit 3 · Health">
      <label class="f" for="v-words" style="margin-top:14px">Words</label>
      <textarea id="v-words" rows="12" placeholder="obesity - the state of being very overweight&#10;sedentary - involving a lot of sitting">${isBuilt ? '' : esc(words().map(w => w.join(' - ')).join('\n'))}</textarea>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="v-save">Save set</button>
        ${isBuilt ? '' : '<button class="btn ghost" id="v-del">Delete set</button>'}<span class="small" id="v-msg" role="status"></span></div>`;
    $('#v-save').onclick = () => {
      const name = $('#v-name').value.trim();
      const list = $('#v-words').value.split('\n').map(l => l.split(/\t| - | – | — |:\s/)).filter(p => p.length >= 2 && p[0].trim() && p[1].trim()).map(p => [p[0].trim(), p.slice(1).join(' - ').trim()]);
      if (!name) return $('#v-msg').textContent = 'Give the set a name.';
      if (IELTS.vocabSets[name]) return $('#v-msg').textContent = 'That name is used by a built-in set.';
      if (!list.length) return $('#v-msg').textContent = 'No “word - meaning” lines found.';
      if (!isBuilt && name !== setName) delete custom[setName];
      custom[name] = list; store.set('vocab.custom', custom); setName = name; store.set('vocab.set', name);
      drawSets(); $('#v-msg').textContent = `Saved ${list.length} words.`;
    };
    const del = $('#v-del');
    if (del) del.onclick = () => { if (!confirm(`Delete “${setName}”?`)) return; delete custom[setName]; store.set('vocab.custom', custom); setName = Object.keys(allSets())[0]; restart(); };
  }

  document.addEventListener('keydown', e => {
    if (location.hash !== '#vocab' || mode !== 'cards' || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); const f = $('#v-flash'); f && f.classList.toggle('flip'); }
    if (e.key === 'ArrowRight') { const b = $('#v-next'); b && b.click(); }
    if (e.key === 'ArrowLeft') { const b = $('#v-prev'); b && b.click(); }
  });

  Kit.tool('vocab', { title: 'Vocabulary', render });
})();
