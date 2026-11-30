// C안 디자인 시스템 (site/system/, tools/system.py): the frame's behaviour, after 민규님's weact.chopchoo.com/system/ —
// the menu on small screens, the tabs on component pages, the examples in frames, the pins on their parts, the
// easing curves, and moving between pages without a reload (a page is fetched once and swapped into the frame).
// The examples are C pages, which only lay out for wide screens from 1024 × 560: each frame is opened at C's own
// frame (1280 × 720, or a 390 phone) and scaled to the column, cropped to the example's own height.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ROOT = new URL('../system/', document.currentScript.src);   // this file is site/assets/sys.js
  const FRAME = { pc: [1280, 720], phone: [390, 760] };

  // ── the menu (small screens): the sections and this section's pages, over the page
  function bindMenu() {
    const m = $('.s-menu'), side = $('#s-side');
    if (!m || !side) return;
    m.addEventListener('click', () => { const on = side.classList.toggle('on'); m.setAttribute('aria-expanded', String(on)); });
  }

  // ── one example: a frame at C's size, scaled down to the column. Pins (anatomy) sit on the real elements inside.
  function mount(fig) {
    const anat = fig.classList.contains('anat-demo');
    const pins = anat ? JSON.parse(fig.dataset.pins || '[]') : [];
    const box = document.createElement('div');
    box.className = 'frames';
    const vp = document.createElement('div');
    vp.className = 'vp';
    const ifr = document.createElement('iframe');
    ifr.title = fig.dataset.label || '예시';
    ifr.loading = 'lazy';
    ifr.src = fig.dataset.src;
    vp.append(ifr);
    if (!anat) {
      // on a phone the 1280 frame would shrink to a third: open the example as a phone there (the pins stay wide)
      if (!fig.dataset.mode && innerWidth < 760) fig.dataset.mode = 'phone';
      const sz = document.createElement('div');
      sz.className = 'sizes';
      sz.setAttribute('role', 'group');
      sz.setAttribute('aria-label', '예시 화면 크기');
      const ph = fig.dataset.mode === 'phone';
      sz.innerHTML = `<button type="button" data-m="pc" aria-pressed="${!ph}">PC</button><button type="button" data-m="phone" aria-pressed="${ph}">폰</button>`;
      sz.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        fig.dataset.mode = b.dataset.m;
        sz.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        fit();
      });
      box.append(sz);
    }
    box.append(vp);
    fig.prepend(box);
    let layer = null, busy = false;

    function fit() {
      if (busy) return;
      busy = true;
      const phone = fig.dataset.mode === 'phone';
      const [W, minH] = FRAME[phone ? 'phone' : 'pc'];
      const s = Math.min(1, box.clientWidth / W) || 1;
      const fixed = +(phone ? fig.dataset.hm || fig.dataset.h : fig.dataset.h) || 0;
      ifr.style.width = W + 'px';
      let h = fixed;
      if (!h) {
        let root = null;
        try { root = ifr.contentDocument && ifr.contentDocument.querySelector('.demo-root'); } catch (e) {}
        h = root ? Math.ceil(root.getBoundingClientRect().height) : minH;
      }
      ifr.style.height = (fixed || Math.max(minH, h)) + 'px';
      ifr.style.transform = s < 1 ? `scale(${s})` : '';
      vp.style.width = Math.round(W * s) + 'px';
      vp.style.height = Math.round(h * s) + 'px';
      if (anat) place(s);
      busy = false;
    }

    function place(s) {
      if (layer) layer.remove();
      let doc;
      try { doc = ifr.contentDocument; } catch (e) { return; }
      if (!doc || !doc.body) return;
      layer = document.createElement('div');
      layer.className = 'pins';
      const W = vp.clientWidth, H = vp.clientHeight;
      pins.forEach((sel, i) => {
        let el = null;
        try { el = doc.querySelector(sel); } catch (e) {}
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) return;
        const p = document.createElement('span');
        p.className = 'pin';
        p.textContent = String(i + 1);
        p.style.left = Math.max(13, Math.min(W - 13, (r.left + Math.min(r.width / 2, 14)) * s)) + 'px';
        p.style.top = Math.max(13, Math.min(H - 13, r.top * s)) + 'px';
        layer.append(p);
      });
      vp.append(layer);
    }

    ifr.addEventListener('load', () => {
      ifr.classList.add('is-ready');
      try {
        const w = ifr.contentWindow, doc = ifr.contentDocument;
        const root = doc.querySelector('.demo-root') || doc.body;
        if (w.ResizeObserver) new w.ResizeObserver(() => requestAnimationFrame(fit)).observe(root);
        if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fit);
        if (anat) w.addEventListener('scroll', () => requestAnimationFrame(fit), { passive: true });
        setTimeout(fit, 600);   // pictures and a dialog that opens on load
      } catch (e) {}
      fit();
    });
    if ('ResizeObserver' in window) new ResizeObserver(() => fit()).observe(box);
    fit();
  }

  // ── what one page brings: tabs, frames, curves
  function setup() {
    const main = $('main');
    // tabs on component pages: 개요, 구조, 스펙, 가이드라인, 접근성, one at a time, kept in the address
    const tabs = $$('[data-tab]', main);
    if (tabs.length) {
      const bar = document.createElement('div');
      bar.className = 's-tabbar';
      bar.setAttribute('role', 'tablist');
      bar.innerHTML = tabs.map((t) => `<button type="button" role="tab" id="tab-${t.dataset.tab}" aria-controls="${t.id}">${t.dataset.label}</button>`).join('');
      tabs[0].before(bar);
      tabs.forEach((t) => { t.setAttribute('role', 'tabpanel'); t.setAttribute('aria-labelledby', `tab-${t.dataset.tab}`); });
      const show = (id, keep) => {
        const want = tabs.find((t) => t.id === id) || tabs[0];
        tabs.forEach((t) => { t.hidden = t !== want; });
        bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.getAttribute('aria-controls') === want.id)));
        if (!keep) history.replaceState(history.state, '', `#${want.id}`);
        // a frame mounted while its tab was hidden had no width: measure it now
        want.querySelectorAll('.demo').forEach((f) => window.dispatchEvent(new Event('resize')));
      };
      bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.getAttribute('aria-controls')); });
      bar.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const bs = [...bar.querySelectorAll('button')], i = bs.indexOf(document.activeElement); if (i < 0) return;
        const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
        bs[j].focus(); show(bs[j].getAttribute('aria-controls'));
      });
      show(location.hash.slice(1), true);
    }
    // frames: mounted when they come near, so a page of many examples does not open them all at once
    const figs = $$('.demo[data-src]', main);
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); mount(e.target); } }), { rootMargin: '400px 0px' });
      figs.forEach((f) => io.observe(f));
    } else figs.forEach(mount);
    // an easing curve, drawn from its cubic-bezier
    $$('[data-curve]', main).forEach((el) => {
      const [x1, y1, x2, y2] = el.dataset.curve.split(',').map(Number);
      const W = 200, H = 120, top = 18, Y = (v) => (top + (1 - v) * (H - top - 10)).toFixed(1);
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="cubic-bezier(${el.dataset.curve})"><line x1="0" y1="${Y(0)}" x2="${W}" y2="${Y(0)}" stroke="#c9d3d4" stroke-dasharray="3 3"/><line x1="0" y1="${Y(1)}" x2="${W}" y2="${Y(1)}" stroke="#c9d3d4" stroke-dasharray="3 3"/><path d="M0,${Y(0)} C${(x1 * W).toFixed(1)},${Y(y1)} ${(x2 * W).toFixed(1)},${Y(y2)} ${W},${Y(1)}" fill="none" stroke="#0b6e78" stroke-width="3" stroke-linecap="round"/></svg>`;
    });
  }
  bindMenu();
  setup();

  // ── moving between pages without a reload: a page is fetched once (when the pointer, a finger or the focus reaches
  // its link) and kept for the visit; a click swaps the bar, the side list and the page into place
  const pages = new Map();
  const ours = (a) => a && a.origin === location.origin && a.pathname.startsWith(ROOT.pathname) && !a.pathname.includes('/demo/')
    && !a.target && !a.hasAttribute('download') && !(a.pathname === location.pathname && a.hash);
  const load = (path) => {
    if (!pages.has(path)) {
      pages.set(path, fetch(path, { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
        .catch((err) => { pages.delete(path); throw err; }));
    }
    return pages.get(path);
  };
  const warm = (e) => { const a = e.target.closest && e.target.closest('a[href]'); if (ours(a)) load(a.pathname).catch(() => {}); };
  document.addEventListener('pointerover', warm, { passive: true });
  document.addEventListener('touchstart', warm, { passive: true });
  document.addEventListener('focusin', warm);

  async function go(path, hash, push) {
    let html;
    try { html = await load(path); } catch (e) { location.href = path + hash; return; }
    const next = new DOMParser().parseFromString(html, 'text/html');
    const top = next.querySelector('.s-top'), side = next.querySelector('#s-side'), main = next.querySelector('main');
    if (!top || !side || !main) { location.href = path + hash; return; }
    if (push) {
      history.replaceState({ y: scrollY }, '');
      history.pushState({ y: 0 }, '', path + hash);   // first: the new page's relative links resolve from its own address
    }
    document.title = next.title;
    document.body.className = next.body.className;
    $('.s-top').replaceWith(document.importNode(top, true));
    $('#s-side').replaceWith(document.importNode(side, true));
    $('main').replaceWith(document.importNode(main, true));
    bindMenu();
    setup();
    const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (target && !target.hasAttribute('data-tab')) target.scrollIntoView();
    else window.scrollTo(0, push ? 0 : (history.state && history.state.y) || 0);
    const m = $('main');
    m.setAttribute('tabindex', '-1');
    m.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!ours(a) || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (a.pathname === location.pathname && !a.hash) { window.scrollTo(0, 0); return; }
    go(a.pathname, a.hash, true);
  });
  let cur = location.pathname;
  const was = go;
  go = async (path, hash, push) => { cur = path; return was(path, hash, push); };
  window.addEventListener('popstate', () => { if (location.pathname !== cur) go(location.pathname, location.hash, false); });
  history.scrollRestoration = 'manual';
})();
