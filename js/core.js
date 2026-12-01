/* Core: routing, storage, helpers, sound. Each tool registers itself with Kit.tool(name, {title, render(el), stop?}). */
window.Kit = (function () {
  const tools = {};
  let current = null;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const fmt = secs => { secs = Math.max(0, Math.ceil(secs)); const m = Math.floor(secs / 60), s = secs % 60; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };

  const store = {
    get(key, fallback) { try { const v = localStorage.getItem('ik.' + key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
    set(key, val) { try { localStorage.setItem('ik.' + key, JSON.stringify(val)); } catch { /* storage full or blocked */ } }
  };

  // Class list shared by picker and pairs
  const DEFAULT_CLASS = ['An', 'Bình', 'Chi', 'Dũng', 'Giang', 'Hà', 'Khoa', 'Lan', 'Minh', 'Ngọc', 'Phúc', 'Quân', 'Thảo', 'Trang', 'Vy', 'Yến'];
  const roster = {
    get() { return store.get('roster', DEFAULT_CLASS); },
    set(names) { store.set('roster', names); },
    parse(text) { return text.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean); }
  };

  let audioCtx = null;
  function beep(times = 1, freq = 880, dur = 0.18) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      for (let i = 0; i < times; i++) {
        const t = audioCtx.currentTime + i * (dur + 0.12);
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.frequency.value = freq; o.type = 'sine';
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + dur + 0.02);
      }
    } catch { /* no audio available */ }
  }

  function head(title, sub, right = '') {
    return `<div class="head"><div><h1>${title}</h1><p>${sub}</p></div><div class="row">${right}</div></div>`;
  }

  function route() {
    const name = (location.hash || '#timer').slice(1);
    const t = tools[name] || tools.timer;
    if (current && current.stop) current.stop();
    current = t;
    $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.tool === (tools[name] ? name : 'timer')));
    const view = $('#view');
    view.innerHTML = '';
    document.title = t.title + ' · IELTS Classroom Kit';
    t.render(view);
    window.scrollTo(0, 0);
  }

  return {
    $, $$, esc, shuffle, pick, fmt, store, roster, beep, head,
    tool(name, def) { tools[name] = def; },
    start() { window.addEventListener('hashchange', route); route(); }
  };
})();
