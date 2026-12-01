/* Band calculator: raw score → band for Listening/Reading, criteria → band for Writing/Speaking, and overall band. */
(function () {
  const { $, $$, head, store } = Kit;

  // [minimum raw score, band]. Commonly published conversion tables; exact cut-offs vary slightly between test versions.
  const TABLES = {
    listening: [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [3, 2], [2, 1.5], [1, 1], [0, 0]],
    academic: [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [3, 2], [2, 1.5], [1, 1], [0, 0]],
    general: [[40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6], [27, 5.5], [23, 5], [19, 4.5], [15, 4], [12, 3.5], [9, 3], [6, 2.5], [4, 2], [2, 1.5], [1, 1], [0, 0]]
  };
  const W_CRIT = ['Task Achievement / Response', 'Coherence & Cohesion', 'Lexical Resource', 'Grammatical Range & Accuracy'];
  const S_CRIT = ['Fluency & Coherence', 'Lexical Resource', 'Grammatical Range & Accuracy', 'Pronunciation'];

  const rawToBand = (raw, table) => { for (const [min, b] of TABLES[table]) if (raw >= min) return b; return 0; };
  const downHalf = x => Math.floor(x * 2 + 1e-9) / 2;
  // Overall band: .25 rounds up to .5, .75 rounds up to the next whole band.
  const overallRound = x => { const f = x - Math.floor(x); return Math.floor(x) + (f >= 0.75 - 1e-9 ? 1 : f >= 0.25 - 1e-9 ? 0.5 : 0); };
  const bandOpts = sel => Array.from({ length: 19 }, (_, i) => 9 - i * 0.5).map(b => `<option ${b === sel ? 'selected' : ''}>${b.toFixed(1)}</option>`).join('');

  let s = store.get('bands', { lis: 30, read: 30, rtype: 'academic', w1: [6, 6, 6, 6], w2: [6, 6, 6, 6], sp: [6, 6, 6, 6] });
  let el;

  function render(root) {
    el = root;
    const crit = (id, names, vals) => names.map((n, i) => `<div><label class="f" for="c-${id}-${i}">${n}</label><select id="c-${id}-${i}" data-c="${id}" data-i="${i}">${bandOpts(vals[i])}</select></div>`).join('');
    const sh = (ic, t) => `<div class="skill-h"><span class="head-icon">${Kit.icon(ic, 'sm')}</span><h2 style="margin:0">${t}</h2></div>`;
    root.innerHTML = head('target', 'Band Calculator', 'Convert raw scores to bands and work out the overall result.', '<span class="pill">Estimates for practice use</span>') + `
      <section class="card overall" style="margin-bottom:18px" aria-live="polite">
        <div class="row spread">
          <div><h2 style="margin:0">Overall band</h2><p class="muted small" style="margin-top:6px" id="b-calc"></p></div>
          <div class="band-big" id="b-overall"></div>
        </div>
      </section>
      <div class="grid g2">
        <section class="card">
          <div class="card-head">${sh('headphones', 'Listening')}</div>
          <label class="f" for="b-lis">Correct answers (out of 40)</label>
          <input type="number" class="num-big" id="b-lis" min="0" max="40" inputmode="numeric" value="${s.lis}">
          <div class="band-out"><span class="band-big" id="b-lisb"></span><span class="muted">band</span></div>
        </section>
        <section class="card">
          <div class="card-head">${sh('book', 'Reading')}
            <div class="seg" id="b-rtype" role="group" aria-label="Reading test type"><button data-r="academic">Academic</button><button data-r="general">General</button></div></div>
          <label class="f" for="b-read">Correct answers (out of 40)</label>
          <input type="number" class="num-big" id="b-read" min="0" max="40" inputmode="numeric" value="${s.read}">
          <div class="band-out"><span class="band-big" id="b-readb"></span><span class="muted">band</span></div>
        </section>
        <section class="card">
          <div class="card-head">${sh('pen', 'Writing')}</div>
          <h3 class="muted">Task 1</h3><div class="grid g2" style="gap:12px">${crit('w1', W_CRIT, s.w1)}</div>
          <h3 class="muted" style="margin-top:16px">Task 2 <span class="tiny">(counts double)</span></h3><div class="grid g2" style="gap:12px">${crit('w2', W_CRIT, s.w2)}</div>
          <div class="band-out"><span class="band-big" id="b-wb"></span><span class="muted small" id="b-wnote"></span></div>
        </section>
        <section class="card">
          <div class="card-head">${sh('mic', 'Speaking')}</div>
          <div class="grid g2" style="gap:12px">${crit('sp', S_CRIT, s.sp)}</div>
          <div class="band-out"><span class="band-big" id="b-sb"></span><span class="muted small">band · average of four criteria</span></div>
        </section>
      </div>
      <details class="card" style="margin-top:18px"><summary>How it is calculated</summary>
        <ul class="small">
          <li>Listening and Reading use the commonly published 40-question conversion tables. Real cut-offs can shift by a mark between test versions.</li>
          <li>Writing: each task is the average of its four criteria. Task 2 is weighted twice as much as Task 1, and the result is rounded down to the nearest half band.</li>
          <li>Speaking: the average of the four criteria, rounded down to the nearest half band.</li>
          <li>Overall: the average of the four skills. An average ending in .25 rounds up to .5, and one ending in .75 rounds up to the next whole band.</li>
        </ul>
        <div class="grid g3">${['listening', 'academic', 'general'].map(t => `<div><h3>${{ listening: 'Listening', academic: 'Academic Reading', general: 'GT Reading' }[t]}</h3>
          <table class="t"><tr><th>Raw</th><th>Band</th></tr>${TABLES[t].filter(r => r[1] >= 4).map((r, i, a) => `<tr><td>${r[0]}${i === 0 ? '–40' : '–' + (a[i - 1][0] - 1)}</td><td>${r[1]}</td></tr>`).join('')}</table></div>`).join('')}</div>
      </details>`;

    $('#b-lis', root).oninput = e => { s.lis = clamp(e.target.value); calc(); };
    $('#b-read', root).oninput = e => { s.read = clamp(e.target.value); calc(); };
    $$('[data-r]', root).forEach(b => b.onclick = () => { s.rtype = b.dataset.r; calc(); });
    $$('[data-c]', root).forEach(sel => sel.onchange = () => { s[sel.dataset.c][+sel.dataset.i] = +sel.value; calc(); });
    calc();
  }
  const clamp = v => Math.max(0, Math.min(40, Math.round(+v || 0)));

  function calc() {
    store.set('bands', s);
    $$('[data-r]', el).forEach(b => { b.classList.toggle('on', b.dataset.r === s.rtype); b.setAttribute('aria-pressed', b.dataset.r === s.rtype); });
    const L = rawToBand(s.lis, 'listening'), R = rawToBand(s.read, s.rtype);
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
    const t1 = avg(s.w1), t2 = avg(s.w2);
    const W = downHalf((t1 + 2 * t2) / 3), S = downHalf(avg(s.sp));
    const mean = (L + R + W + S) / 4, O = overallRound(mean);
    $('#b-lisb', el).textContent = L.toFixed(1);
    $('#b-readb', el).textContent = R.toFixed(1);
    $('#b-wb', el).textContent = W.toFixed(1);
    $('#b-wnote', el).textContent = `band · Task 1 ${t1.toFixed(2)}, Task 2 ${t2.toFixed(2)}`;
    $('#b-sb', el).textContent = S.toFixed(1);
    $('#b-overall', el).textContent = O.toFixed(1);
    $('#b-calc', el).textContent = `(${L} + ${R} + ${W} + ${S}) ÷ 4 = ${mean.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} → ${O.toFixed(1)}`;
  }

  Kit.tool('bands', { title: 'Band Calculator', render });
})();
