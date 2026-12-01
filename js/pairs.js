/* Pairs & groups: random speaking pairs with examiner/candidate roles, or groups of a chosen size or count. */
(function () {
  const { $, $$, esc, head, roster, shuffle, store } = Kit;
  let el, mode = store.get('pairs.mode', 'pairs'), size = store.get('pairs.size', 4), absent = new Set(), result = null;

  function render(root) {
    el = root;
    root.innerHTML = head('Pairs & Groups', 'Make random speaking pairs or discussion groups from your class list.', '') + `
      <div class="grid g2" style="grid-template-columns:1fr 2fr">
        <section class="card">
          <h2>Settings</h2>
          <div class="seg" style="margin-bottom:12px">
            <button data-m="pairs">Speaking pairs</button><button data-m="size">Group size</button><button data-m="count">Number of groups</button>
          </div>
          <div id="g-sizebox"><label class="f" id="g-sizel"></label><input type="number" id="g-size" min="2" max="20" value="${size}" style="width:100px"></div>
          <h3 style="margin-top:16px">Who is here today?</h3>
          <p class="muted small" style="margin-top:0">Click a name to mark them absent. Edit the list in Name Picker.</p>
          <div class="namechips" id="g-names" style="cursor:pointer"></div>
          <button class="btn primary" id="g-go" style="margin-top:16px;width:100%">🎲 Make groups</button>
        </section>
        <section class="card"><div id="g-out"><div class="empty">Press “Make groups”.</div></div></section>
      </div>`;
    $$('[data-m]', root).forEach(b => b.onclick = () => { mode = b.dataset.m; store.set('pairs.mode', mode); drawSettings(); });
    $('#g-size', root).oninput = e => { size = Math.max(2, Math.min(20, +e.target.value || 2)); store.set('pairs.size', size); };
    $('#g-go', root).onclick = make;
    drawSettings(); if (result) drawResult();
  }

  function drawSettings() {
    $$('[data-m]', el).forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    $('#g-sizebox', el).style.display = mode === 'pairs' ? 'none' : '';
    $('#g-sizel', el).textContent = mode === 'size' ? 'Students per group' : 'Number of groups';
    $('#g-names', el).innerHTML = roster.get().map(n => `<span class="${absent.has(n) ? 'out' : ''}" data-n="${esc(n)}">${esc(n)}</span>`).join('');
    $$('#g-names span', el).forEach(s => s.onclick = () => { const n = s.dataset.n; absent.has(n) ? absent.delete(n) : absent.add(n); s.classList.toggle('out'); });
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
    $('#g-out', el).innerHTML = `<div class="row spread" style="margin-bottom:12px"><h2 style="margin:0">${groups.length} ${m === 'pairs' ? 'pairs' : 'groups'}</h2>
      ${m === 'pairs' ? '<button class="btn sm" id="g-swap">⇄ Swap roles</button>' : ''}</div>
      <div class="teams">${groups.map((g, i) => `<div class="team"><h3><span>${m === 'pairs' ? 'Pair' : 'Group'} ${i + 1}</span><span class="muted small">${g.length}</span></h3>
        <ol>${g.map((n, j) => `<li>${esc(n)}${m === 'pairs' ? `<span class="role">${j === 0 ? 'Examiner' : 'Candidate'}</span>` : ''}</li>`).join('')}</ol></div>`).join('')}</div>`;
    const sw = $('#g-swap', el);
    if (sw) sw.onclick = () => { result.groups = result.groups.map(g => g.length === 2 ? [g[1], g[0]] : [g[g.length - 1], ...g.slice(0, -1)]); drawResult(); };
  }

  Kit.tool('pairs', { title: 'Pairs & Groups', render });
})();
