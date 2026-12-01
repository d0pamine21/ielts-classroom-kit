/* Pairs & groups: random speaking pairs with examiner/candidate roles, or groups of a chosen size or count. */
(function () {
  const { $, $$, esc, head, roster, shuffle, store } = Kit;
  let el, mode = store.get('pairs.mode', 'pairs'), size = store.get('pairs.size', 4), absent = new Set(), result = null;

  function render(root) {
    el = root;
    root.innerHTML = head('users', 'Pairs & Groups', 'Make random speaking pairs or discussion groups from your class list.') + `
      <div class="grid split-side" style="grid-template-columns:minmax(0,340px) minmax(0,1fr)">
        <section class="card">
          <h2>How to split</h2>
          <div class="seg" role="group" aria-label="Grouping mode" style="margin-bottom:14px;display:flex">
            <button data-m="pairs" style="flex:1">Pairs</button><button data-m="size" style="flex:1">By size</button><button data-m="count" style="flex:1">By count</button>
          </div>
          <div id="g-sizebox"><label class="f" id="g-sizel" for="g-size"></label><input type="number" id="g-size" min="2" max="20" inputmode="numeric" value="${size}" style="width:110px"></div>
          <h3 style="margin-top:18px">Who is here today?</h3>
          <p class="muted tiny" style="margin-bottom:10px">Tap a name to mark them absent. Edit the list in Name Picker.</p>
          <div class="namechips" id="g-names"></div>
          <button class="btn primary block" id="g-go" style="margin-top:18px">${Kit.icon('shuffle', 'sm')} Make groups</button>
        </section>
        <section class="card"><div id="g-out" aria-live="polite"><div class="empty">${Kit.icon('users', 'lg')}<p style="margin-top:8px">Choose how to split the class, then press <b>Make groups</b>.</p></div></div></section>
      </div>`;
    $$('[data-m]', root).forEach(b => b.onclick = () => { mode = b.dataset.m; store.set('pairs.mode', mode); drawSettings(); });
    $('#g-size', root).oninput = e => { size = Math.max(2, Math.min(20, +e.target.value || 2)); store.set('pairs.size', size); };
    $('#g-go', root).onclick = make;
    drawSettings(); if (result) drawResult();
  }

  function drawSettings() {
    $$('[data-m]', el).forEach(b => { b.classList.toggle('on', b.dataset.m === mode); b.setAttribute('aria-pressed', b.dataset.m === mode); });
    $('#g-sizebox', el).style.display = mode === 'pairs' ? 'none' : '';
    $('#g-sizel', el).textContent = mode === 'size' ? 'Students per group' : 'Number of groups';
    $('#g-names', el).innerHTML = roster.get().map(n => `<button type="button" class="${absent.has(n) ? 'out' : ''}" data-n="${esc(n)}" aria-pressed="${absent.has(n)}" aria-label="${esc(n)}${absent.has(n) ? ', absent' : ''}">${esc(n)}</button>`).join('');
    $$('#g-names button', el).forEach(s => s.onclick = () => {
      const n = s.dataset.n; absent.has(n) ? absent.delete(n) : absent.add(n);
      const out = absent.has(n); s.classList.toggle('out', out); s.setAttribute('aria-pressed', out); s.setAttribute('aria-label', n + (out ? ', absent' : ''));
    });
  }

  function make() {
    const here = shuffle(roster.get().filter(n => !absent.has(n)));
    if (here.length < 2) { $('#g-out', el).innerHTML = '<div class="empty">Need at least two students.</div>'; return; }
    let groups;
    if (mode === 'pairs') {
      groups = []; for (let i = 0; i < here.length; i += 2) groups.push(here.slice(i, i + 2));
      if (groups.length > 1 && groups[groups.length - 1].length === 1) groups[groups.length - 2].push(groups.pop()[0]); // odd one out joins a trio
    } else {
      const n = mode === 'size' ? Math.max(1, Math.round(here.length / size)) : Math.min(size, here.length);
      groups = Array.from({ length: n }, () => []);
      here.forEach((name, i) => groups[i % n].push(name));
    }
    result = { mode, groups }; drawResult();
  }

  function drawResult() {
    const { mode: m, groups } = result;
    $('#g-out', el).innerHTML = `<div class="card-head"><h2>${groups.length} ${m === 'pairs' ? 'pairs' : 'groups'}</h2>
      <div class="row">${m === 'pairs' ? `<button class="btn sm" id="g-swap">${Kit.icon('swap', 'sm')} Swap roles</button>` : ''}<button class="btn sm" id="g-again">${Kit.icon('shuffle', 'sm')} Reshuffle</button></div></div>
      <div class="teams">${groups.map((g, i) => `<div class="team"><h3><span>${m === 'pairs' ? 'Pair' : 'Group'} ${i + 1}</span><span class="muted tiny">${g.length} students</span></h3>
        <ol>${g.map((n, j) => `<li><span>${esc(n)}</span>${m === 'pairs' ? `<span class="role ${j ? 'cand' : ''}">${j === 0 ? 'Examiner' : 'Candidate'}</span>` : ''}</li>`).join('')}</ol></div>`).join('')}</div>`;
    $('#g-again', el).onclick = make;
    const sw = $('#g-swap', el);
    if (sw) sw.onclick = () => { result.groups = result.groups.map(g => g.length === 2 ? [g[1], g[0]] : [g[g.length - 1], ...g.slice(0, -1)]); drawResult(); };
  }

  Kit.tool('pairs', { title: 'Pairs & Groups', render });
})();
