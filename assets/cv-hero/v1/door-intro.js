/* The first look: a guide on the two-desk opener for first-time visitors (door.js decides who: no remembered door,
   no ?door=, not seen before; stored in localStorage "cvh.intro.seen").
   Desktop, in the scene itself:
     1 · Choose  neither desk is lit; in the hero copy's place, "Two ways in. Choose yours."; a light, a pulsing hotspot
                 and a glass tag on each laptop; a step bar above the switch. A scroll before a choice is held once
                 and the hotspots ask for a pick; the next scroll goes in on the lit desk as before.
     2 · Scroll  pointing at a desk (or its tag, or the switch) lights it through door.js: the real hero copy for that
                 edition fades in and the step bar turns to an animated scroll cue. The other desk can still be picked.
     then        the scroll that starts the flight (or a click on the chosen tag) dissolves the guide into it.
   Phones and reduced motion: a bottom sheet with the two doors; door.js holds its automatic pick until one is chosen
   (a scroll still goes straight in, so nothing waits on this file). Skip intro, Esc or the scrim close it for good.
   Pointer, touch and keyboard all work; the guide never covers the header. */
(function () {
  'use strict';
  var D = window.CVH_DOOR;
  if (!D || !D.firstLook || (D.committed() && !D.held())) return;
  var page = document.querySelector('.cvh-door-page'), pin = page && page.querySelector('[data-cvh-hero-pin]');
  if (!page || !pin) return;
  var SEEN = 'cvh.intro.seen';
  var NAMES = { enterprise: 'AiVRIC Enterprise Vision', clients: 'Client Vision' };
  var SHORT = { enterprise: 'Enterprise Vision', clients: 'Client Vision' };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = function () { return !matchMedia('(min-width: 1024px)').matches || reduce; };
  var track = function (action, door) { try { if (window.gtag) window.gtag('event', 'home_first_look', { action: action, door: door || '' }); } catch (e) {} };
  var seen = function () { try { localStorage.setItem(SEEN, '1'); } catch (e) {} };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  var ICON = {
    enterprise: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 21V5.5A1.5 1.5 0 0 1 5.5 4h7A1.5 1.5 0 0 1 14 5.5V21"/><path d="M14 9h4.5A1.5 1.5 0 0 1 20 10.5V21"/><path d="M3 21h18M7.5 8h3M7.5 12h3M7.5 16h3M16.5 13h1M16.5 17h1"/></svg>',
    clients: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="8" cy="8.5" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M2.5 19.5c.6-3.2 2.9-5 5.5-5s4.9 1.8 5.5 5"/><path d="M13.6 15.2c.9-.8 1.9-1.2 2.9-1.2 2.2 0 4 1.6 4.5 4.5"/></svg>',
  };

  // wait for both pre-loaders to finish, then a beat, so the guide arrives on a settled scene
  function whenReady(fn) {
    var t0 = Date.now();
    (function poll() {
      var busy = document.getElementById('aivric-pl') || document.body.classList.contains('is-preloading');
      if (!busy || Date.now() - t0 > 6000) setTimeout(fn, 280); else setTimeout(poll, 90);
    })();
  }
  whenReady(function () { if (D.committed() && !D.held()) return; phone() ? sheet() : scene(); });

  /* ================================ desktop: in the scene ================================ */
  function scene() {
    var step = 1, chosen = null, nudged = false, done = false;
    var root = document.createElement('div');
    root.className = 'cvi';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', 'How to choose your Vision');
    root.innerHTML =
      '<div class="cvi-veil" aria-hidden="true"></div>' +
      ['enterprise', 'clients'].map(function (d) { return '<div class="cvi-light" data-for="' + d + '" aria-hidden="true"></div>'; }).join('') +
      '<div class="cvi-copy"><p class="cvh-eyebrow">Welcome to AiVRIC</p>' +
        '<h2 class="cvh-h1 cvi-h">Two ways in. <span class="cvi-grad">Choose&nbsp;yours.</span></h2>' +
        '<p class="cvh-sub">One app for your company, one for the clients you serve. Point at a desk to preview it, then scroll to step inside.</p></div>' +
      ['enterprise', 'clients'].map(function (d) {
        return '<button type="button" class="cvi-spot" data-door="' + d + '" aria-label="Preview ' + NAMES[d] + '">' +
          '<span class="cvi-ring" aria-hidden="true"><i></i><i></i><i></i></span>' +
          '<span class="cvi-tag"><span class="cvi-ic">' + ICON[d] + '</span><span class="cvi-tag-t"><small>' + (d === 'enterprise' ? 'For your company' : 'For your clients') + '</small><b>' + SHORT[d] + '</b></span>' +
          '<span class="cvi-tag-cta" data-cta>Preview</span></span></button>';
      }).join('') +
      '<div class="cvi-steps" aria-live="polite">' +
        '<span class="cvi-step is-on" data-step="1"><b>1</b><span>Choose a side</span></span>' +
        '<span class="cvi-step-line" aria-hidden="true"><i></i></span>' +
        '<span class="cvi-step" data-step="2"><b>2</b><span class="cvi-mouse" aria-hidden="true"><i></i></span><span data-scroll-text>Scroll to step inside</span></span>' +
      '</div>' +
      '<p class="cvi-nudge" aria-live="assertive"></p>' +
      '<button type="button" class="cvi-skip">Skip intro <span aria-hidden="true">×</span></button>';
    pin.appendChild(root);
    var copySlot = root.querySelector('.cvi-copy'), inner = page.querySelector('.cvh-hero-inner');

    // everything is placed from the real geometry: the laptops (door.js), the hero copy's box and the switch
    function place() {
      ['enterprise', 'clients'].forEach(function (d) {
        var p = D.point(d, 0.572); if (!p) return;
        var pr = pin.getBoundingClientRect();
        var x = p.x - pr.left, y = p.y - pr.top;
        root.style.setProperty('--' + d + '-x', x.toFixed(1) + 'px');
        root.style.setProperty('--' + d + '-y', y.toFixed(1) + 'px');
        root.style.setProperty('--s', Math.max(0.7, Math.min(1.4, p.scale)).toFixed(3));
      });
      // the copy box starts under the header and pads its text down: line up with where the real eyebrow line sits
      var ir = (inner || copySlot).getBoundingClientRect(), pr2 = pin.getBoundingClientRect();
      var eb = inner && inner.querySelector('.cvh-eyebrow'), padTop = inner ? parseFloat(getComputedStyle(inner).paddingTop) || 0 : 0;
      var top = eb ? eb.getBoundingClientRect().top - pr2.top : ir.top - pr2.top + padTop;
      if (page.getAttribute('data-cvi-step') === '1' && eb) top -= 10;      // the real copy is lifted 10px down while the guide is up
      copySlot.style.top = top + 'px';
      copySlot.style.left = (ir.left - pr2.left) + 'px';
      copySlot.style.width = ir.width + 'px';
      var sw = page.querySelector('.cvh-doors'); if (sw) root.style.setProperty('--switch-top', (sw.getBoundingClientRect().top - pr2.top) + 'px');
    }
    place();
    addEventListener('resize', place);
    if (window.ResizeObserver) new ResizeObserver(place).observe(pin);

    page.classList.add('cvi-on');
    page.setAttribute('data-cvi-step', '1');
    // step 1 hides the real hero copy on screen; hide it from screen readers too, so only the guide's headline is read
    var heroCopy = page.querySelector('.cvh-hero-content');
    if (heroCopy) heroCopy.setAttribute('aria-hidden', 'true');
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('is-in'); }); });
    track('shown');

    function choose(d, how) {
      if (done || !NAMES[d]) return;
      if (d !== D.lit()) D.light(d);
      if (chosen === d && step === 2) return;
      chosen = d; step = 2;
      page.setAttribute('data-cvi-step', '2');
      if (heroCopy) heroCopy.removeAttribute('aria-hidden');
      root.setAttribute('data-chosen', d);
      root.querySelector('[data-scroll-text]').innerHTML = 'Scroll to step inside <em>' + esc(SHORT[d]) + '</em>';
      root.querySelectorAll('.cvi-step').forEach(function (s) { s.classList.toggle('is-on', s.dataset.step === '2'); s.classList.toggle('is-done', s.dataset.step === '1'); });
      root.querySelectorAll('.cvi-spot').forEach(function (b) {
        var on = b.dataset.door === d;
        b.classList.toggle('is-chosen', on);
        b.querySelector('[data-cta]').textContent = on ? 'Click or scroll to enter' : 'Preview';
        b.setAttribute('aria-label', (on ? 'Enter ' : 'Preview ') + NAMES[b.dataset.door]);
      });
      track('choose', d + (how ? ':' + how : ''));
    }
    function nudge() {
      var n = root.querySelector('.cvi-nudge');
      n.textContent = 'Pick a side first: point at a desk.';
      root.classList.remove('is-nudge'); void root.offsetWidth; root.classList.add('is-nudge');
      clearTimeout(nudge.t); nudge.t = setTimeout(function () { root.classList.remove('is-nudge'); n.textContent = ''; }, 2200);
      track('nudge');
    }
    function finish(how) {
      if (done) return; done = true; seen();
      if (heroCopy) heroCopy.removeAttribute('aria-hidden');
      root.classList.add('is-out'); page.classList.add('cvi-leaving');
      removeEventListener('wheel', onWheel, true); removeEventListener('keydown', onKey, true);
      setTimeout(function () { root.remove(); page.classList.remove('cvi-on', 'cvi-leaving'); page.removeAttribute('data-cvi-step'); }, reduce ? 0 : 520);
      track(how || 'done', chosen || D.lit());
    }

    // the visitor lights a desk through door.js (pointer over it, or the switch's labels)
    addEventListener('cvh:door-lit', function (e) { if (e.detail && e.detail.door) choose(e.detail.door, 'scene'); });
    root.querySelectorAll('.cvi-spot').forEach(function (b) {
      var d = b.dataset.door;
      b.addEventListener('pointerenter', function () { choose(d, 'tag'); });
      b.addEventListener('focus', function () { choose(d, 'tag'); });
      b.addEventListener('click', function () {
        if (step === 2 && chosen === d) { finish('enter'); D.commit(d); } else choose(d, 'tag');
      });
    });
    root.querySelector('.cvi-skip').addEventListener('click', function () { finish('skip'); });

    // before a choice, the first scroll is held once and asks for a pick; after that, scrolling works as it always has
    var SCROLL_KEYS = { ArrowDown: 1, PageDown: 1, End: 1, ' ': 1, Spacebar: 1 };
    function onWheel(e) {
      if (done || e.deltaY <= 0 || e.ctrlKey) return;
      if (step === 1 && !nudged) { nudged = true; e.preventDefault(); e.stopImmediatePropagation(); nudge(); return; }
      finish('scroll');
    }
    function onKey(e) {
      if (done) return;
      if (e.key === 'Escape') { finish('skip'); return; }
      var t = e.target;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
        choose(e.key === 'ArrowLeft' ? 'enterprise' : 'clients', 'key');
        var sp = root.querySelector('.cvi-spot[data-door="' + chosen + '"]'); if (sp) sp.focus({ preventScroll: true });
        return;
      }
      if (!SCROLL_KEYS[e.key] || e.altKey || e.ctrlKey || e.metaKey) return;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName) || (e.key === ' ' && t.tagName === 'A'))) return;
      if (step === 1 && !nudged) { nudged = true; e.preventDefault(); e.stopImmediatePropagation(); nudge(); return; }
      finish('scroll');
    }
    addEventListener('wheel', onWheel, { capture: true, passive: false });
    addEventListener('keydown', onKey, true);
    // anything else that starts the flight (a door label click, the nav links, a scrollbar drag) closes the guide too
    var watch = setInterval(function () { if (done) return clearInterval(watch); if (D.committed() || window.scrollY > 4) { clearInterval(watch); finish('enter'); } }, 150);
  }

  /* ================================ phones and reduced motion: the sheet ================================ */
  function sheet() {
    var root = document.createElement('div');
    root.className = 'cvi-sheet';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'cvi-sheet-h');
    root.innerHTML =
      '<div class="cvi-sheet-scrim" data-later></div>' +
      '<div class="cvi-sheet-card">' +
        '<span class="cvi-grab" aria-hidden="true"></span>' +
        '<p class="cvi-sheet-k">Welcome to AiVRIC</p>' +
        '<h2 class="cvi-sheet-h" id="cvi-sheet-h">Two ways in. <span class="cvi-grad">Choose yours.</span></h2>' +
        [['enterprise', 'For your company', 'Run your own security, risk and compliance program, and answer any board or auditor.'],
         ['clients', 'For your clients', 'Run it for every client you serve, under your own brand.']].map(function (o) {
          return '<button type="button" class="cvi-opt" data-door="' + o[0] + '"><span class="cvi-opt-ic">' + ICON[o[0]] + '</span>' +
            '<span class="cvi-opt-t"><small>' + o[1] + '</small><b>' + NAMES[o[0]] + '</b><em>' + o[2] + '</em></span><span class="cvi-opt-go" aria-hidden="true">→</span></button>';
        }).join('') +
        '<button type="button" class="cvi-later" data-later>Not sure yet? Look around first</button>' +
      '</div>';
    document.body.appendChild(root);
    document.documentElement.classList.add('cvi-sheet-open');
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('is-in'); }); });
    track('shown', 'sheet');
    // keyboard users land on the first door; on a touchscreen a focused card would read as a default, so nothing is focused
    var first = root.querySelector('.cvi-opt');
    if (!matchMedia('(pointer: coarse)').matches) setTimeout(function () { first.focus({ preventScroll: true }); }, reduce ? 0 : 380);
    else root.querySelector('.cvi-sheet-card').setAttribute('tabindex', '-1');
    var closed = false;
    function close(d, how) {
      if (closed) return; closed = true; seen();
      root.classList.remove('is-in'); root.classList.add('is-out');
      document.documentElement.classList.remove('cvi-sheet-open');
      if (D.held()) { if (d) D.light(d); D.commit(d || D.lit()); }
      setTimeout(function () { root.remove(); }, reduce ? 0 : 420);
      track(how, d || D.lit());
    }
    root.addEventListener('click', function (e) {
      var o = e.target.closest('.cvi-opt'); if (o) return close(o.dataset.door, 'choose');
      if (e.target.closest('[data-later]')) close(null, 'later');
    });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') return close(null, 'later');
      if (e.key === 'Tab') {     // keep focus inside the sheet while it is open
        var f = [].slice.call(root.querySelectorAll('button')), i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    // a scroll on the page behind (door.js then goes in on the lit desk) also closes it
    var watch = setInterval(function () { if (closed) return clearInterval(watch); if (D.committed() && !D.held()) { clearInterval(watch); close(null, 'scroll'); } }, 200);
  }
})();
