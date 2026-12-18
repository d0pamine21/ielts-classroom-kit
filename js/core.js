/* Core: routing, storage, helpers, icons, theme, sound. Each tool registers itself with Kit.tool(name, {title, render(el), stop?}). */
window.Kit = (function () {
  const tools = {};
  let current = null;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const fmt = secs => { secs = Math.max(0, Math.ceil(secs)); const m = Math.floor(secs / 60), s = secs % 60; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
  const icon = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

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

  // Today's absences, shared by Pairs & Groups and the activities (not saved between visits).
  const absent = new Set();
  const present = () => roster.get().filter(n => !absent.has(n));
  // Renders tappable name chips into `box`; tapping toggles absent and calls onChange().
  function attendance(box, onChange) {
    box.innerHTML = roster.get().map(n => `<button type="button" class="${absent.has(n) ? 'out' : ''}" data-n="${esc(n)}" aria-pressed="${absent.has(n)}" aria-label="${esc(n)}${absent.has(n) ? ', absent' : ''}">${esc(n)}</button>`).join('');
    [...box.querySelectorAll('button')].forEach(b => b.onclick = () => {
      const n = b.dataset.n; absent.has(n) ? absent.delete(n) : absent.add(n);
      const out = absent.has(n); b.classList.toggle('out', out); b.setAttribute('aria-pressed', out); b.setAttribute('aria-label', n + (out ? ', absent' : ''));
      onChange && onChange();
    });
  }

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

  // Page header: icon tile + title + subtitle, with optional controls on the right.
  function head(iconName, title, sub, right = '') {
    return `<header class="head"><div class="head-title"><span class="head-icon">${icon(iconName, 'lg')}</span>
      <div><h1>${title}</h1><p>${sub}</p></div></div>${right ? `<div class="row">${right}</div>` : ''}</header>`;
  }

  // Theme: explicit choice wins, otherwise follow the system setting.
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const theme = () => document.documentElement.dataset.theme || (mq.matches ? 'dark' : 'light');
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    const btn = $('#theme-btn');
    if (btn) {
      btn.innerHTML = icon(t === 'dark' ? 'sun' : 'moon') + `<span>${t === 'dark' ? 'Light mode' : 'Dark mode'}</span>`;
      btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
    const meta = $('meta[name=theme-color]'); if (meta) meta.content = t === 'dark' ? '#0a111a' : '#14263f';
    window.dispatchEvent(new Event('themechange'));
  }

  function route() {
    const name = (location.hash || '#home').slice(1);
    const key = tools[name] ? name : 'home';
    const t = tools[key];
    if (current && current.stop) current.stop();
    current = t;
    $$('#nav a').forEach(a => {
      const on = a.dataset.tool === key;
      a.classList.toggle('on', on);
      on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
      if (on && window.innerWidth <= 860) a.scrollIntoView({ inline: 'center', block: 'nearest' });
    });
    const view = $('#view');
    view.innerHTML = '';
    document.title = (key === 'home' ? '' : t.title + ' · ') + 'IELTS Classroom Kit';
    t.render(view);
    window.scrollTo(0, 0);
  }

  return {
    $, $$, esc, shuffle, pick, fmt, icon, store, roster, absent, present, attendance, beep, head, theme,
    tool(name, def) { tools[name] = def; },
    start() {
      applyTheme(theme());
      $('#theme-btn').onclick = () => { const t = theme() === 'dark' ? 'light' : 'dark'; store.set('theme', t); applyTheme(t); };
      $('#wipe-btn').onclick = () => {
        if (!confirm('Delete the class list, your word sets, writing drafts and settings saved in this browser? This cannot be undone.')) return;
        try { Object.keys(localStorage).filter(k => k.startsWith('ik.')).forEach(k => localStorage.removeItem(k)); } catch { /* storage blocked */ }
        location.reload();
      };
      mq.addEventListener && mq.addEventListener('change', () => { if (!store.get('theme', null)) applyTheme(mq.matches ? 'dark' : 'light'); });
      window.addEventListener('hashchange', route);
      route();
    }
  };
})();
