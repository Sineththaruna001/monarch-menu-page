/*
 * Monarch Imperial – dining menus page.
 * Renders the menu cards from js/menus.js and shows each PDF as a page-turning book.
 *
 * Libraries (hosted locally in /vendor, loaded only when a menu is opened):
 *   PDF.js 6.5.438 (legacy build)  – renders the PDF pages
 *   PageFlip 2.0.7                 – page-turn interaction
 */
(function () {
  'use strict';

  var MENUS = window.MONARCH_MENUS || [];
  var BY_SLUG = new Map(MENUS.map(function (m) { return [m.slug, m]; }));
  var PDFJS_BASE = new URL('vendor/pdfjs/', document.baseURI).href;
  var PAGEFLIP_SRC = 'vendor/page-flip/page-flip.browser.js';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    grid: $('menuGrid'), viewer: $('viewer'), kind: $('viewerKind'), title: $('viewerTitle'),
    stage: $('stage'), status: $('viewerStatus'), controls: $('viewerControls'),
    prev: $('prevPage'), next: $('nextPage'), count: $('pageCount'), hint: $('viewerHint'),
    fullscreen: $('fullscreenBtn'), zoomOut: $('zoomOut'), zoomIn: $('zoomIn'),
    close: $('closeViewer')
  };
  var background = ['siteHeader', 'menus', 'siteFooter', 'heroSection'].map($).filter(Boolean);

  var session = null;      // state of the open menu
  var seq = 0;             // increments on every open/close; stale async work checks it and stops
  var lastTrigger = null;  // element to return focus to on close
  var openedByPush = false;

  /* ------------------------------------------------------------------ cards */

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  function renderCards() {
    var frag = document.createDocumentFragment();
    MENUS.forEach(function (m, i) {
      frag.appendChild(h('article', { class: 'menu-card' }, [
        h('div', { class: 'card-art', 'data-open': m.slug, 'aria-hidden': 'true' }, [
          h('img', { src: m.cover.replace('/covers/', '/cards/'), alt: '', loading: 'lazy', decoding: 'async', width: 720, height: 540 })
        ]),
        h('div', { class: 'card-body' }, [
          h('span', { class: 'card-kind', text: m.cuisine }),
          h('h3', { text: m.name }),
          h('p', { text: m.description }),
          h('div', { class: 'actions' }, [
            h('button', { class: 'btn btn-primary', type: 'button', 'data-open': m.slug, 'aria-label': 'View ' + m.name + ' menu', text: 'View Menu' })
          ])
        ])
      ]));
    });
    el.grid.replaceChildren(frag);
  }

  el.grid.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open]');
    if (!t) return;
    lastTrigger = t.tagName === 'BUTTON' ? t : t.closest('.menu-card').querySelector('button[data-open]');
    openMenu(t.getAttribute('data-open'), true);
  });

  /* ------------------------------------------------------------ libraries */

  var pdfjsPromise = null, pageFlipPromise = null;

  function loadPdfjs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import(PDFJS_BASE + 'pdf.min.mjs').then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_BASE + 'pdf.worker.min.mjs';
        return lib;
      });
      pdfjsPromise.catch(function () { pdfjsPromise = null; });
    }
    return pdfjsPromise;
  }

  function loadPageFlip() {
    if (window.St && window.St.PageFlip) return Promise.resolve(window.St.PageFlip);
    if (!pageFlipPromise) {
      pageFlipPromise = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = PAGEFLIP_SRC;
        s.onload = function () { window.St && window.St.PageFlip ? resolve(window.St.PageFlip) : reject(new Error('PageFlip missing')); };
        s.onerror = function () { pageFlipPromise = null; reject(new Error('PageFlip failed to load')); };
        document.head.appendChild(s);
      });
    }
    return pageFlipPromise;
  }

  /* Check the file exists and really is a PDF before handing it to PDF.js. */
  function checkPdf(url) {
    return fetch(url, { method: 'HEAD', cache: 'no-cache' }).then(function (res) {
      if (res.status === 405 || res.status === 501) return; // server does not allow HEAD; PDF.js will report problems
      if (!res.ok) throw namedError('ResponseException');
      var type = (res.headers.get('content-type') || '').toLowerCase();
      if (type && type.indexOf('pdf') === -1 && type.indexOf('octet-stream') === -1) throw namedError('InvalidPDFException');
    });
  }

  function namedError(name) { var e = new Error(name); e.name = name; return e; }

  /* ---------------------------------------------------------- open / close */

  function openMenu(slug, push) {
    var menu = BY_SLUG.get(slug);
    if (!menu) return;
    if (session) teardown();
    var id = ++seq;
    session = { id: id, menu: menu, pages: [], current: 0, count: 0, mode: null, zoom: 1 };

    showViewer(menu);
    if (push) {
      history.pushState({ menu: slug }, '', '#menu/' + slug);
      openedByPush = true;
    }

    if (location.protocol === 'file:') { showError('file'); return; }
    showLoading('Preparing your menu…');

    Promise.all([loadPdfjs(), checkPdf(menu.pdf)])
      .then(function (r) {
        if (id !== seq) return;
        var lib = r[0];
        session.task = lib.getDocument({
          url: menu.pdf,
          cMapUrl: PDFJS_BASE + 'cmaps/',
          cMapPacked: true,
          standardFontDataUrl: PDFJS_BASE + 'standard_fonts/',
          wasmUrl: PDFJS_BASE + 'wasm/',
          iccUrl: PDFJS_BASE + 'iccs/',
          enableXfa: false
        });
        return session.task.promise;
      })
      .then(function (pdf) {
        if (!pdf) return;
        if (id !== seq) { pdf.destroy(); return; }
        session.pdf = pdf;
        session.count = pdf.numPages;
        session.pages = [];
        for (var i = 0; i < pdf.numPages; i++) session.pages.push({ state: 'idle', url: null });
        return pdf.getPage(1).then(function (p) {
          var vp = p.getViewport({ scale: 1 });
          session.ratio = vp.width / vp.height;
          return pdf.numPages === 1 ? startSheet(id) : startBook(id);
        });
      })
      .catch(function (err) {
        if (id !== seq) return;
        console.error('Menu viewer:', err);
        showError(classify(err));
      });
  }

  function classify(err) {
    var name = err && err.name;
    if (name === 'PasswordException') return 'encrypted';
    if (name === 'InvalidPDFException' || name === 'FormatError') return 'corrupt';
    if (name === 'ResponseException' || name === 'MissingPDFException' || name === 'UnexpectedResponseException') return 'missing';
    if (err && /PageFlip/.test(err.message || '')) return 'library';
    if (err && /dynamically imported module|Importing a module script failed|import/i.test(err.message || '')) return 'library';
    return 'generic';
  }

  function showViewer(menu) {
    el.kind.textContent = menu.kind + ' · ' + menu.cuisine;
    el.title.textContent = menu.name;
    el.stage.replaceChildren();
    el.controls.hidden = true;
    el.zoomIn.hidden = el.zoomOut.hidden = true;
    el.hint.textContent = '';
    el.count.textContent = '';
    document.title = menu.name + ' Menu | Monarch Imperial';

    if (!el.viewer.classList.contains('open')) {
      el.viewer.classList.add('open');
      document.body.classList.add('viewer-open');
      background.forEach(function (n) { n.setAttribute('inert', ''); n.setAttribute('aria-hidden', 'true'); });
      el.close.focus();
    }
  }

  function closeViewer() {
    if (!el.viewer.classList.contains('open')) return;
    if (openedByPush) { openedByPush = false; history.back(); return; } // popstate finishes the close
    finishClose();
    if (/^#menu\//.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  }

  function finishClose() {
    teardown();
    seq++;
    if (isFullscreen()) exitFullscreen();
    el.viewer.classList.remove('open');
    document.body.classList.remove('viewer-open');
    background.forEach(function (n) { n.removeAttribute('inert'); n.removeAttribute('aria-hidden'); });
    el.stage.replaceChildren();
    document.title = 'Dining Menus | Monarch Imperial';
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
  }

  function teardown() {
    var s = session;
    if (!s) return;
    session = null;
    destroyFlip(s);
    if (s.renderTask) { try { s.renderTask.cancel(); } catch (e) { /* ignore */ } }
    if (s.task) { s.task.destroy(); }
    s.pages.forEach(function (p) { if (p.url) URL.revokeObjectURL(p.url); });
    s.pages = [];
  }

  /* --------------------------------------------------------------- status */

  function showLoading(text) {
    el.status.hidden = false;
    el.status.replaceChildren(h('div', { class: 'status-box', role: 'status' }, [h('div', { class: 'spinner' }), h('div', { text: text })]));
  }

  function hideStatus() { el.status.hidden = true; el.status.replaceChildren(); }

  var ERRORS = {
    file: 'Menus can’t be opened when this page is opened as a file on your computer. Please view it through the website or a local web server. You can still open the PDF directly.',
    missing: 'Sorry, this menu isn’t available right now. Please try again later.',
    corrupt: 'Sorry, this menu file couldn’t be read.',
    encrypted: 'This menu file is password-protected and can’t be shown here.',
    library: 'The page-turning viewer couldn’t start on this device. You can open the menu as a PDF instead.',
    generic: 'Sorry, something went wrong while opening this menu.'
  };

  function showError(kind) {
    var menu = session && session.menu;
    el.controls.hidden = true;
    el.status.hidden = false;
    var actions = [];
    if (menu && kind !== 'missing') actions.push(h('a', { class: 'btn btn-primary', href: menu.pdf, target: '_blank', rel: 'noopener', text: 'Open PDF' }));
    if (kind === 'generic' || kind === 'missing' || kind === 'library') {
      var retry = h('button', { class: 'btn btn-secondary', type: 'button', text: 'Try again' });
      retry.addEventListener('click', function () { if (menu) openMenu(menu.slug, false); });
      actions.push(retry);
    }
    el.status.replaceChildren(h('div', { class: 'status-box', role: 'alert' }, [
      h('div', { text: ERRORS[kind] || ERRORS.generic }),
      h('div', { class: 'status-actions' }, actions)
    ]));
  }

  /* ------------------------------------------------------------ rendering */

  function isSmallDevice() { return Math.min(screen.width, screen.height) < 700; }

  /* Longest side, in device pixels, to render a page at. Based on the screen (not the window),
     so pages stay sharp in fullscreen; capped to limit memory on phones. */
  function renderSize(sheet) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cap = sheet ? (isSmallDevice() ? 2600 : 3600) : (isSmallDevice() ? 1600 : 2000);
    // a book page is at most about the screen's height (or half its width) on screen; bigger images
    // only make page turns slower, because the browser resizes them on every frame of the flip
    var want = sheet ? Math.max(screen.width, screen.height) * dpr * 1.6
                     : Math.max(screen.height, screen.width / 2) * dpr * 1.15;
    return Math.round(Math.min(cap, want));
  }

  function renderPage(s, i, longest) {
    var p = s.pages[i];
    if (!p || p.state !== 'idle') return (p && p.promise) || Promise.resolve();
    p.state = 'rendering';
    p.promise = s.pdf.getPage(i + 1).then(function (page) {
      if (s !== session) return;
      var base = page.getViewport({ scale: 1 });
      var vp = page.getViewport({ scale: longest / Math.max(base.width, base.height) });
      var canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      var ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      var task = page.render({ canvas: canvas, canvasContext: ctx, viewport: vp });
      s.renderTask = task;
      return task.promise.then(function () {
        return new Promise(function (resolve) { canvas.toBlob(resolve, 'image/jpeg', 0.92); });
      }).then(function (blob) {
        canvas.width = canvas.height = 0; // free canvas memory
        page.cleanup();
        if (s !== session || !blob) return;
        p.url = URL.createObjectURL(blob);
        // decode the image now, off screen, so it doesn't stall a page turn when it first appears
        var img = new Image();
        img.src = p.url;
        return (img.decode ? img.decode() : Promise.resolve()).catch(function () {}).then(function () {
          if (s !== session) return;
          p.state = 'done';
          showPageImage(s, i);
        });
      });
    }).catch(function (err) {
      if (s !== session || (err && err.name === 'RenderingCancelledException')) return;
      console.error('Menu viewer: page ' + (i + 1), err);
      p.state = 'error';
      showPageImage(s, i);
    });
    return p.promise;
  }

  /* Render pages one after another in the background, always starting with the pages nearest
     to the one the guest is looking at. */
  function pump(s) {
    if (s.pumping) return;
    s.pumping = true;
    (function step() {
      if (s !== session) return;
      // hold background rendering while a page is being turned, so the animation stays smooth
      if (s.turning) { s.resume = step; return; }
      var i = nextPageToRender(s);
      if (i < 0) { s.pumping = false; return; }
      renderPage(s, i, renderSize(false)).then(step);
    })();
  }

  function nextPageToRender(s) {
    var c = s.current, order = [c, c + 1, c + 2, c + 3, c - 1, c - 2];
    for (var k = 0; k < order.length; k++) {
      var i = order[k];
      if (i >= 0 && i < s.count && s.pages[i].state === 'idle') return i;
    }
    for (var j = 0; j < s.count; j++) if (s.pages[j].state === 'idle') return j;
    return -1;
  }

  /* ----------------------------------------------------------------- book */

  function startBook(id) {
    var s = session;
    return Promise.all([loadPageFlip(), renderPage(s, 0, renderSize(false))]).then(function () {
      if (id !== seq) return;
      s.mode = 'book';
      hideStatus();
      // show the controls first so the stage is measured at its final size
      el.controls.hidden = false;
      el.hint.textContent = 'Use the arrows, your keyboard, or drag a page corner to turn pages.';
      buildBook(s);
      pump(s);
    });
  }

  /* Pick one page or a two-page spread, whichever shows the pages larger. */
  function computeLayout(s) {
    var W = el.stage.clientWidth, H = el.stage.clientHeight, r = s.ratio;
    var singleW = Math.min(W, H * r), spreadW = Math.min(W / 2, H * r);
    var spread = spreadW >= singleW * 0.8;
    var w = Math.floor(spread ? spreadW : singleW);
    return { w: w, h: Math.floor(w / r), spread: spread };
  }

  function makePageNode(s, i) {
    var node = h('div', { class: 'menu-page', 'data-density': (i === 0 || i === s.count - 1) ? 'hard' : 'soft' });
    fillPageNode(s, i, node);
    return node;
  }

  function fillPageNode(s, i, node) {
    var p = s.pages[i];
    if (p.state === 'done') {
      node.replaceChildren(h('img', { src: p.url, alt: s.menu.name + ' menu, page ' + (i + 1) + ' of ' + s.count, draggable: 'false' }));
    } else if (p.state === 'error') {
      node.replaceChildren(h('div', { class: 'page-placeholder failed' }, [h('div', { text: 'Page ' + (i + 1) + ' could not be displayed' })]));
    } else {
      node.replaceChildren(h('div', { class: 'page-placeholder' }, [h('div', { class: 'spinner' }), h('div', { text: 'Page ' + (i + 1) })]));
    }
  }

  function showPageImage(s, i) {
    if (s.mode === 'book' && s.nodes && s.nodes[i]) fillPageNode(s, i, s.nodes[i]);
    if (s.mode === 'sheet') showSheetImage(s);
  }

  function buildBook(s) {
    destroyFlip(s);
    s.turning = false;
    if (s.resume) { var go = s.resume; s.resume = null; setTimeout(go, 0); }
    var L = computeLayout(s);
    s.layout = L;
    var host = h('div', { class: 'book-host' });
    host.style.width = (L.spread ? L.w * 2 : L.w) + 'px';
    host.style.height = L.h + 'px';
    el.stage.replaceChildren(host);
    s.nodes = s.pages.map(function (_, i) { return makePageNode(s, i); });

    var calm = reduceMotion.matches;
    var flip = new window.St.PageFlip(host, {
      width: L.w, height: L.h, size: 'fixed', autoSize: false,
      showCover: true, usePortrait: true, startPage: s.current,
      drawShadow: !calm, maxShadowOpacity: 0.35, flippingTime: calm ? 300 : 750,
      showPageCorners: !calm, mobileScrollSupport: false,
      swipeDistance: 30, clickEventForward: true, disableFlipByClick: false, useMouseEvents: true
    });
    flip.loadFromHTML(s.nodes);
    flip.on('flip', function (e) { s.current = e.data; updateCounter(); pump(s); });
    flip.on('changeOrientation', updateCounter);
    flip.on('changeState', function (e) {
      s.turning = e.data !== 'read';
      if (!s.turning && s.resume) { var go = s.resume; s.resume = null; go(); }
    });
    s.flip = flip;
    updateCounter();
  }

  /* PageFlip's destroy() leaves its animation loop running; stop it so closed books cost nothing. */
  function destroyFlip(s) {
    if (!s.flip) return;
    var f = s.flip;
    s.flip = null;
    try {
      var r = f.getRender(), ui = f.getUI();
      f.destroy();
      if (ui && ui.onResize) window.removeEventListener('resize', ui.onResize);
      if (r) { r.render = function () {}; r.drawFrame = function () {}; }
    } catch (e) { /* already gone */ }
  }

  function visibleRange(s) {
    var i = s.flip ? s.flip.getCurrentPageIndex() : s.current;
    var spread = s.flip && s.flip.getOrientation() === 'landscape';
    if (spread && i > 0 && i + 1 < s.count) return [i, i + 1];
    return [i, i];
  }

  function updateCounter() {
    var s = session;
    if (!s || s.mode !== 'book') return;
    var r = visibleRange(s);
    el.count.textContent = (r[0] === r[1] ? 'Page ' + (r[0] + 1) : 'Pages ' + (r[0] + 1) + '–' + (r[1] + 1)) + ' of ' + s.count;
    el.prev.disabled = r[0] <= 0;
    el.next.disabled = r[1] >= s.count - 1;
  }

  function turn(dir) {
    var s = session;
    if (!s || !s.flip) return;
    if (reduceMotion.matches) { dir > 0 ? s.flip.turnToNextPage() : s.flip.turnToPrevPage(); }
    else { dir > 0 ? s.flip.flipNext() : s.flip.flipPrev(); }
  }

  function goTo(i) {
    var s = session;
    if (s && s.flip) s.flip.turnToPage(Math.max(0, Math.min(s.count - 1, i)));
  }

  el.prev.addEventListener('click', function () { turn(-1); });
  el.next.addEventListener('click', function () { turn(1); });

  /* ---------------------------------------------------------------- sheet */
  /* One-page menus (e.g. a single large menu sheet) are shown flat, with zoom and drag-to-pan. */

  var ZOOMS = [1, 1.5, 2, 3];

  function startSheet(id) {
    var s = session;
    s.mode = 'sheet';
    s.zoom = 0;
    var inner = h('div', { class: 'sheet-wrap' }, [h('div', { class: 'sheet-inner' })]);
    s.sheet = h('div', { class: 'sheet', tabindex: '0', 'aria-label': s.menu.name + ' menu' }, [inner]);
    return renderPage(s, 0, renderSize(true)).then(function () {
      if (id !== seq) return;
      hideStatus();
      el.stage.replaceChildren(s.sheet);
      el.zoomIn.hidden = el.zoomOut.hidden = false;
      showSheetImage(s);
      enablePan(s.sheet);
    });
  }

  function showSheetImage(s) {
    if (!s.sheet) return;
    var box = s.sheet.querySelector('.sheet-inner');
    var p = s.pages[0];
    if (p.state === 'error') { showError('corrupt'); return; }
    if (p.state !== 'done') return;
    var img = box.querySelector('img');
    if (!img) {
      img = h('img', { src: p.url, alt: s.menu.name + ' menu', draggable: 'false' });
      box.replaceChildren(img);
    }
    applyZoom(s, false);
  }

  function applyZoom(s, keepCentre) {
    var img = s.sheet && s.sheet.querySelector('img');
    if (!img) return;
    var W = el.stage.clientWidth, H = el.stage.clientHeight;
    var fitW = Math.min(W, H * s.ratio);
    var sc = s.sheet, cx = 0.5, cy = 0.5;
    if (keepCentre && sc.scrollWidth > 0) {
      cx = (sc.scrollLeft + sc.clientWidth / 2) / sc.scrollWidth;
      cy = (sc.scrollTop + sc.clientHeight / 2) / sc.scrollHeight;
    }
    var w = Math.floor(fitW * ZOOMS[s.zoom]);
    img.style.width = w + 'px';
    img.style.height = Math.floor(w / s.ratio) + 'px';
    sc.classList.toggle('can-pan', s.zoom > 0);
    sc.scrollLeft = cx * sc.scrollWidth - sc.clientWidth / 2;
    sc.scrollTop = cy * sc.scrollHeight - sc.clientHeight / 2;
    el.zoomOut.disabled = s.zoom === 0;
    el.zoomIn.disabled = s.zoom === ZOOMS.length - 1;
    el.hint.textContent = 'Zoom ' + Math.round(ZOOMS[s.zoom] * 100) + '% · Use + and − to zoom. Drag or scroll to move around the menu.';
  }

  function zoom(dir) {
    var s = session;
    if (!s || s.mode !== 'sheet') return;
    var z = Math.max(0, Math.min(ZOOMS.length - 1, s.zoom + dir));
    if (z === s.zoom) return;
    s.zoom = z;
    applyZoom(s, true);
  }

  el.zoomIn.addEventListener('click', function () { zoom(1); });
  el.zoomOut.addEventListener('click', function () { zoom(-1); });

  function enablePan(sc) {
    var start = null;
    sc.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !sc.classList.contains('can-pan')) return;
      start = { x: e.clientX, y: e.clientY, l: sc.scrollLeft, t: sc.scrollTop };
      sc.classList.add('panning');
      sc.setPointerCapture(e.pointerId);
    });
    sc.addEventListener('pointermove', function (e) {
      if (!start) return;
      sc.scrollLeft = start.l - (e.clientX - start.x);
      sc.scrollTop = start.t - (e.clientY - start.y);
    });
    var end = function () { start = null; sc.classList.remove('panning'); };
    sc.addEventListener('pointerup', end);
    sc.addEventListener('pointercancel', end);
  }

  /* ----------------------------------------------------------- fullscreen */

  var fsSupported = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  el.fullscreen.hidden = !fsSupported;

  function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function exitFullscreen() { (document.exitFullscreen || document.webkitExitFullscreen).call(document); }

  el.fullscreen.addEventListener('click', function () {
    if (isFullscreen()) exitFullscreen();
    else (el.viewer.requestFullscreen || el.viewer.webkitRequestFullscreen).call(el.viewer);
  });

  function syncFullscreenButton() {
    var on = isFullscreen();
    el.fullscreen.setAttribute('aria-pressed', String(on));
    el.fullscreen.querySelector('.label').textContent = on ? 'Exit full screen' : 'Full screen';
  }
  document.addEventListener('fullscreenchange', syncFullscreenButton);
  document.addEventListener('webkitfullscreenchange', syncFullscreenButton);

  /* -------------------------------------------------------------- resize */

  /* Watch the stage itself, so window resizes, rotation, fullscreen and the controls appearing are all handled. */
  var resizeTimer = null;
  function onStageResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var s = session;
      if (!s) return;
      if (s.mode === 'book') {
        var L = computeLayout(s), o = s.layout;
        if (!o || L.spread !== o.spread || Math.abs(L.w - o.w) > 2 || Math.abs(L.h - o.h) > 2) {
          s.current = s.flip ? s.flip.getCurrentPageIndex() : s.current;
          buildBook(s);
        }
      } else if (s.mode === 'sheet') {
        applyZoom(s, true);
      }
    }, 150);
  }
  if ('ResizeObserver' in window) new ResizeObserver(onStageResize).observe(el.stage);
  else window.addEventListener('resize', onStageResize);

  /* ---------------------------------------------------- keyboard & focus */

  el.close.addEventListener('click', closeViewer);
  el.viewer.addEventListener('click', function (e) { if (e.target === el.viewer) closeViewer(); });

  document.addEventListener('keydown', function (e) {
    if (!el.viewer.classList.contains('open')) return;
    if (e.key === 'Escape') {
      if (isFullscreen()) return; // the browser leaves fullscreen first
      e.preventDefault(); closeViewer(); return;
    }
    if (e.key === 'Tab') { trapFocus(e); return; }
    var s = session;
    if (!s) return;
    if (s.mode === 'book') {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); turn(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1); }
      else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
      else if (e.key === 'End') { e.preventDefault(); goTo(s.count - 1); }
    } else if (s.mode === 'sheet') {
      if (e.key === '+' || e.key === '=') { e.preventDefault(); zoom(1); }
      else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoom(-1); }
    }
  });

  function trapFocus(e) {
    var items = Array.prototype.filter.call(
      el.viewer.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      function (n) { return !n.hidden && n.offsetParent !== null; }
    );
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!el.viewer.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  }

  /* -------------------------------------------- links & the back button */

  function slugFromHash() {
    var m = /^#menu\/([a-z0-9-]+)$/.exec(location.hash);
    return m && BY_SLUG.has(m[1]) ? m[1] : null;
  }

  window.addEventListener('popstate', function () {
    var slug = slugFromHash();
    if (slug) { if (!session || session.menu.slug !== slug) openMenu(slug, false); }
    else if (el.viewer.classList.contains('open')) { openedByPush = false; finishClose(); }
  });

  /* ---------------------------------------------------------------- start */

  renderCards();
  var initial = slugFromHash();
  if (initial) openMenu(initial, false);
})();
