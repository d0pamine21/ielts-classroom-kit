/* Name picker: spinning wheel over the shared class list, optional "remove after pick". */
(function () {
  const { $, esc, head, roster, store, beep } = Kit;
  const COLORS = ['#1e3a5f', '#c2410c', '#0f766e', '#7c3aed', '#b45309', '#be123c', '#2563eb', '#4d7c0f'];
  let el, angle = 0, spinning = false, picked = [], lastWinner = null, removeMode = store.get('picker.remove', true);

  // The latest winner stays on the wheel (under the pointer) until the next spin, so the result stays visible.
  const pool = () => roster.get().filter(n => !(removeMode && picked.includes(n) && n !== lastWinner));

  function render(root) {
    el = root;
    root.innerHTML = head('wheel', 'Name Picker', 'Spin the wheel to choose who speaks next.',
      `<label class="check"><input type="checkbox" id="p-rm" ${removeMode ? 'checked' : ''}> Remove a name once it is picked</label>`) + `
      <div class="grid split-60">
        <section class="card">
          <div class="winner" id="p-win" aria-live="polite"></div>
          <div class="wheel-wrap"><canvas id="p-wheel" width="1000" height="1000" role="img" aria-label="Name wheel"></canvas><div class="pointer" aria-hidden="true"></div></div>
          <div class="controls">
            <button class="btn primary wide" id="p-spin">Spin</button>
            <button class="btn" id="p-reset">${Kit.icon('flip', 'sm')} Put everyone back</button>
          </div>
        </section>
        <section class="card">
          <label class="f" for="p-list" style="font:600 18px var(--font-head);color:var(--ink);margin-bottom:12px">Class list</label>
          <textarea id="p-list" rows="12" placeholder="One name per line"></textarea>
          <div class="row spread" style="margin-top:10px"><span class="muted small" id="p-count"></span><button class="btn sm" id="p-save">Save list</button></div>
          <h3 style="margin-top:20px">Already picked</h3>
          <div class="namechips" id="p-picked"></div>
        </section>
      </div>`;
    $('#p-list', root).value = roster.get().join('\n');
    $('#p-save', root).onclick = () => { roster.set(roster.parse($('#p-list').value)); picked = picked.filter(n => roster.get().includes(n)); draw(); };
    $('#p-rm', root).onchange = e => { removeMode = e.target.checked; store.set('picker.remove', removeMode); draw(); };
    $('#p-reset', root).onclick = () => { picked = []; lastWinner = null; $('#p-win').textContent = ''; draw(); };
    $('#p-spin', root).onclick = spin;
    draw();
  }

  function draw() {
    const names = pool(), cv = $('#p-wheel', el); if (!cv) return;
    const ctx = cv.getContext('2d'), r = 240, c = 250, css = getComputedStyle(document.documentElement);
    ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, 500, 500);
    if (!names.length) {
      ctx.fillStyle = css.getPropertyValue('--surface-2').trim(); ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = css.getPropertyValue('--muted').trim(); ctx.font = '600 20px Outfit, system-ui'; ctx.textAlign = 'center'; ctx.fillText('Everyone has been picked', c, c + 6);
    }
    const seg = Math.PI * 2 / Math.max(1, names.length);
    names.forEach((n, i) => {
      const a0 = angle + i * seg;
      ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, r, a0, a0 + seg); ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length]; if (names.length % COLORS.length === 1 && i === names.length - 1 && i) ctx.fillStyle = COLORS[3];
      ctx.fill(); ctx.strokeStyle = css.getPropertyValue('--surface').trim(); ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.translate(c, c); ctx.rotate(a0 + seg / 2);
      ctx.fillStyle = '#fff'; ctx.font = `600 ${names.length > 24 ? 13 : names.length > 14 ? 16 : 19}px Outfit, system-ui`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(n.length > 16 ? n.slice(0, 15) + '…' : n, r - 14, 0); ctx.restore();
    });
    ctx.beginPath(); ctx.arc(c, c, 28, 0, Math.PI * 2); ctx.fillStyle = css.getPropertyValue('--surface').trim(); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = css.getPropertyValue('--line-strong').trim(); ctx.stroke();
    $('#p-count', el).textContent = `${roster.get().length} students · ${names.length} on the wheel`;
    $('#p-picked', el).innerHTML = picked.length ? picked.map(n => `<span>${esc(n)}</span>`).join('') : '<span class="muted small" style="background:none;padding-left:0">Nobody yet</span>';
    $('#p-spin', el).disabled = spinning || !names.length;
  }

  function spin() {
    if (spinning) return;
    lastWinner = null;
    const names = pool(); if (!names.length) { draw(); return; }
    spinning = true; $('#p-win').textContent = ''; $('#p-win').classList.remove('pop');
    const seg = Math.PI * 2 / names.length, target = Math.floor(Math.random() * names.length);
    // Pointer sits at angle 0 (right side). Land the middle of the target segment there, with a little jitter.
    const jitter = (Math.random() - 0.5) * seg * 0.7;
    let finalAngle = -(target * seg + seg / 2) + jitter;
    finalAngle += Math.PI * 2 * (6 + Math.floor(Math.random() * 3));
    while (finalAngle < angle + Math.PI * 8) finalAngle += Math.PI * 2;
    const start = angle, dur = 4200, t0 = performance.now();
    let lastSeg = -1;
    (function frame(now) {
      const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 4);
      angle = start + (finalAngle - start) * e;
      const segUnder = Math.floor((((-angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / seg);
      if (segUnder !== lastSeg) { lastSeg = segUnder; if (t < 0.97) beep(1, 1400, 0.02); }
      draw();
      if (t < 1 && el && $('#p-wheel', el)) requestAnimationFrame(frame);
      else {
        spinning = false; angle %= Math.PI * 2;
        const name = names[target];
        if (!picked.includes(name)) picked.push(name);
        lastWinner = name;
        const w = $('#p-win'); if (w) { w.textContent = name; void w.offsetWidth; w.classList.add('pop'); beep(2, 990); }
        draw();
      }
    })(t0);
  }

  window.addEventListener('themechange', () => draw());
  Kit.tool('picker', { title: 'Name Picker', render });
})();
