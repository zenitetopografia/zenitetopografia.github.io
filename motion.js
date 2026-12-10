/* =====================================================================
   motion.js — par do motion.css. Cole no fim do <body>.
   Expõe window.Motion. Sem dependências. Funciona em Apps Script
   (HtmlService), GitHub Pages e APK (WebView/Capacitor).
   ===================================================================== */
(function () {
  'use strict';
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Vibração no toque (APK / Android) ---------- */
  var HAPTIC = { leve: 8, medio: 15, sucesso: [12, 60, 18], erro: [30, 50, 30] };
  function haptic(tipo) {
    if (reduced || window.MOTION_SEM_VIBRACAO) return; // sites: defina window.MOTION_SEM_VIBRACAO = true
    var p = HAPTIC[tipo] || HAPTIC.leve;
    try {
      if (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics) {
        var H = Capacitor.Plugins.Haptics;
        if (tipo === 'sucesso' || tipo === 'erro') H.notification({ type: tipo === 'sucesso' ? 'SUCCESS' : 'ERROR' });
        else H.impact({ style: tipo === 'medio' ? 'MEDIUM' : 'LIGHT' });
        return;
      }
      if (window.AndroidBridge && AndroidBridge.vibrate) { AndroidBridge.vibrate(Array.isArray(p) ? p[0] : p); return; }
      if (navigator.vibrate) navigator.vibrate(p);
    } catch (e) {}
  }

  /* ---------- 2. Origem do toque ---------- */
  document.addEventListener('pointerdown', function (e) {
    var el = e.target.closest && e.target.closest('.m-ripple');
    if (!el || reduced) return;
    var r = el.getBoundingClientRect();
    var dot = document.createElement('span');
    dot.className = 'm-ripple-dot';
    dot.style.setProperty('--x', (e.clientX - r.left) + 'px');
    dot.style.setProperty('--y', (e.clientY - r.top) + 'px');
    el.appendChild(dot);
    setTimeout(function () { dot.remove(); }, 600);
  }, { passive: true });

  /* Vibração automática em elementos com data-haptic="leve|medio|sucesso" */
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-haptic]');
    if (el) haptic(el.getAttribute('data-haptic') || 'leve');
  });

  /* ---------- 5. Toggles .m-switch ---------- */
  document.addEventListener('click', function (e) {
    var sw = e.target.closest && e.target.closest('.m-switch');
    if (!sw) return;
    var on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', on);
    haptic('leve');
    sw.dispatchEvent(new CustomEvent('change', { detail: { checked: on }, bubbles: true }));
  });

  /* Reinicia uma animação de classe (pop, wiggle, squash...) */
  function play(el, cls) {
    if (!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    el.addEventListener('animationend', function f() { el.classList.remove(cls); el.removeEventListener('animationend', f); });
  }

  /* ---------- 3. Escalonamento ---------- */
  function stagger(container) {
    if (!container) return;
    container.setAttribute('data-stagger', '');
    container.classList.remove('m-in');
    Array.prototype.forEach.call(container.children, function (c, i) { c.style.setProperty('--i', Math.min(i, 12)); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { container.classList.add('m-in'); }); });
  }
  // Entra ao aparecer na tela (bom para sites)
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) { if (en.isIntersecting) { stagger(en.target); io.unobserve(en.target); } });
    }, { threshold: .15 });
    var obs = function () { document.querySelectorAll('[data-stagger-auto]').forEach(function (n) { io.observe(n); }); };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', obs) : obs();
  }

  /* ---------- 17. Profundidade + 15. Folha interrompível (arrastar p/ fechar) ---------- */
  var backdrop;
  function ensureBackdrop() {
    if (backdrop) return backdrop;
    backdrop = document.createElement('div'); backdrop.className = 'm-backdrop';
    backdrop.addEventListener('click', function () { closeSheet(); closeModal(); });
    document.body.appendChild(backdrop); return backdrop;
  }
  var openSheetEl = null;
  function openSheet(sheet) {
    sheet = typeof sheet === 'string' ? document.querySelector(sheet) : sheet;
    ensureBackdrop(); openSheetEl = sheet;
    document.body.classList.add('m-sheet-open'); sheet.classList.add('m-open'); haptic('leve');
    if (!sheet._mDrag) enableDrag(sheet);
  }
  function closeSheet() {
    if (!openSheetEl) return;
    openSheetEl.classList.remove('m-open'); openSheetEl.style.transform = '';
    document.body.classList.remove('m-sheet-open'); openSheetEl = null;
  }
  function enableDrag(sheet) {
    sheet._mDrag = true; var y0 = null, dy = 0, t0 = 0;
    sheet.addEventListener('pointerdown', function (e) {
      if (sheet.scrollTop > 0 || e.target.closest('input,textarea,select,button,a')) return;
      y0 = e.clientY; dy = 0; t0 = Date.now(); sheet.classList.add('m-dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (y0 === null) return; dy = Math.max(0, e.clientY - y0);
      sheet.style.transform = 'translateY(' + dy + 'px)';
    });
    window.addEventListener('pointerup', function () {
      if (y0 === null) return; y0 = null; sheet.classList.remove('m-dragging');
      var vel = dy / Math.max(1, Date.now() - t0);
      sheet.style.transform = '';
      if (dy > sheet.offsetHeight * .3 || vel > .6) closeSheet();
    });
  }

  /* ---------- 2. Modal que nasce do botão tocado ---------- */
  var openModalEl = null;
  function openModal(modal, origem) {
    modal = typeof modal === 'string' ? document.querySelector(modal) : modal;
    ensureBackdrop();
    if (origem) {
      var r = origem.getBoundingClientRect(), m = modal.getBoundingClientRect();
      var cx = innerWidth / 2 - m.width / 2, cy = innerHeight / 2 - m.height / 2;
      modal.style.setProperty('--ox', (r.left + r.width / 2 - cx) + 'px');
      modal.style.setProperty('--oy', (r.top + r.height / 2 - cy) + 'px');
    }
    document.body.classList.add('m-sheet-open'); modal.classList.add('m-open'); openModalEl = modal;
  }
  function closeModal() {
    if (!openModalEl) return; openModalEl.classList.remove('m-open');
    document.body.classList.remove('m-sheet-open'); openModalEl = null;
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeSheet(); closeModal(); } });

  /* ---------- 12. Movimento em curva (ex.: item voa até o carrinho/aba) ---------- */
  function flyTo(el, alvo, opts) {
    opts = opts || {};
    var a = el.getBoundingClientRect(), b = alvo.getBoundingClientRect();
    var clone = el.cloneNode(true);
    Object.assign(clone.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px',
      height: a.height + 'px', margin: 0, zIndex: 999, pointerEvents: 'none' });
    document.body.appendChild(clone);
    var dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    var arco = opts.arco != null ? opts.arco : -Math.min(160, Math.abs(dx) * .5 + 60);
    var dur = reduced ? 1 : (opts.dur || 650);
    var frames = [];
    for (var i = 0; i <= 10; i++) {
      var t = i / 10, x = dx * t, y = dy * t + arco * 4 * t * (1 - t); // parábola
      frames.push({ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + (1 - .7 * t) + ')', opacity: i === 10 ? .2 : 1 });
    }
    var anim = clone.animate(frames, { duration: dur, easing: 'cubic-bezier(.45,0,.25,1)' });
    return anim.finished.then(function () { clone.remove(); play(alvo, 'm-squash'); });
  }

  /* ---------- 19. Pico e fim: "✓ Pronto!" ---------- */
  function success(texto, opts) {
    opts = opts || {};
    haptic('sucesso');
    var box = document.createElement('div'); box.className = 'm-success'; box.setAttribute('role', 'status');
    box.innerHTML = '<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="15"/><path d="M8.5 15.5l4.2 4.2 8.8-9"/></svg><span></span>';
    box.querySelector('span').textContent = texto || 'Pronto!';
    document.body.appendChild(box);
    requestAnimationFrame(function () { box.classList.add('m-open'); });
    if (opts.confete !== false && !reduced) confetti();
    setTimeout(function () { box.classList.remove('m-open'); setTimeout(function () { box.remove(); }, 400); }, opts.ms || 1400);
  }
  function confetti(n) {
    var cores = ['#22c55e', '#f59e0b', '#3b82f6', '#ec4899', '#a855f7'];
    for (var i = 0; i < (n || 18); i++) {
      var c = document.createElement('i'); c.className = 'm-confetti';
      c.style.background = cores[i % cores.length];
      c.style.left = innerWidth / 2 + 'px'; c.style.top = innerHeight * .42 + 'px';
      document.body.appendChild(c);
      var ang = Math.random() * Math.PI * 2, dist = 80 + Math.random() * 110;
      c.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: 'translate(' + Math.cos(ang) * dist + 'px,' + (Math.sin(ang) * dist + 120) + 'px) rotate(' + (Math.random() * 540) + 'deg)', opacity: 0 }],
        { duration: 900 + Math.random() * 400, easing: 'cubic-bezier(.2,.8,.3,1)' }).finished.then(function () { this.remove(); }.bind(c));
    }
  }

  /* ---------- 11. Continuidade: trocar de tela/aba ---------- */
  function showView(novo, voltar) {
    novo = typeof novo === 'string' ? document.querySelector(novo) : novo;
    var cls = voltar ? 'm-view-back' : 'm-view';
    var troca = function () {
      Array.prototype.forEach.call(novo.parentElement.children, function (v) { if (v !== novo && v.hasAttribute('data-view')) v.hidden = true; });
      novo.hidden = false; play(novo, cls);
      var lista = novo.querySelector('[data-stagger]'); if (lista) stagger(lista);
    };
    troca();
  }

  /* ---------- 13. Destaque do diferente ---------- */
  function highlight(el) { play(el, 'm-highlight'); }

  window.Motion = {
    reduced: reduced, haptic: haptic, play: play, stagger: stagger,
    openSheet: openSheet, closeSheet: closeSheet, openModal: openModal, closeModal: closeModal,
    flyTo: flyTo, success: success, confetti: confetti, showView: showView, highlight: highlight,
    pop: function (el) { play(el, 'm-pop'); haptic('leve'); },
    wiggle: function (el) { play(el, 'm-wiggle'); },
    squash: function (el) { play(el, 'm-squash'); },
    anticip: function (el) { play(el, 'm-anticip'); },
    erro: function (el) { play(el, 'm-wiggle'); haptic('erro'); }
  };
})();
