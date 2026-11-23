/* ============================================================
   FARREL.OS - interactions
   1. Boot sequence (typewriter, skippable)
   2. Starfield canvas (GPU friendly, reduced-motion aware)
   3. Taskbar clock
   4. Scroll reveal
   5. Sunset / night theme toggle (click the moon)
   6. Command palette (RUN.EXE, Ctrl+K)
   7. Toasts
   8. Interactive terminal
   9. Scroll progress + cursor spotlight + card spotlight
   10. Animated counters
   11. Text scramble on section titles
   12. Copy site link, Konami code
   13. Lightning strikes (night theme ambient)
   14. MP3 player + GNR theme + mini player
   15. Quest cards -> project detail pages
   16. ASCII fluid trail (follows mouse pointer)
   ============================================================ */

(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ==========================================================
     0. LENIS SMOOTH SCROLL (self-hosted, off when reduced-motion)
     ========================================================== */
  var lenis = null;
  if (!reduced && typeof window.Lenis === 'function') {
    lenis = new window.Lenis({
      duration: 1.15,
      smoothWheel: true,
      syncTouch: false
    });
    function lenisRaf(time) {
      lenis.raf(time);
      window.requestAnimationFrame(lenisRaf);
    }
    window.requestAnimationFrame(lenisRaf);
    /* exposed so pages can re-measure after injecting content (project.js) */
    window.__lenis = lenis;
    /* a plain jump (hash change, back button) snaps instead of tweening */
    window.addEventListener('hashchange', function () { lenis.stop(); lenis.start(); });
  }

  /* one entry point for every smooth jump on the page */
  function smoothTo(target, offset) {
    if (reduced) {
      if (typeof target === 'number') window.scrollTo(0, target);
      else { var el = document.querySelector(target); if (el) el.scrollIntoView(); }
      return;
    }
    if (lenis) {
      lenis.scrollTo(target, { offset: offset == null ? -84 : offset, duration: 1.3 });
    } else if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: 'smooth' });
    } else {
      var el2 = document.querySelector(target);
      if (el2) el2.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* anchor links go through Lenis too (the browser's native jump fights it) */
  document.addEventListener('click', function (e) {
    if (!lenis) return;
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href === '#') return;
    var el = document.querySelector(href);
    if (!el) return;
    e.preventDefault();
    smoothTo(href);
    if (history.replaceState) history.replaceState(null, '', href);
  });

  /* ==========================================================
     1. BOOT SEQUENCE
     ========================================================== */
  var boot     = document.getElementById('boot');
  var bootLog  = document.getElementById('bootLog');
  var bootBtn  = document.getElementById('bootBtn');

  var BOOT_LINES = [
    'FARREL.OS v2.0  (c) 2026',
    '',
    'Detecting hardware .......... ESP32-S3 OK',
    'Checking display ............ 1.3" OLED OK',
    'Loading audio stack ......... PCM5102A / NE5532 OK',
    'Verifying grounding ......... Star Ground OK',
    'Mounting storage ............ microSD OK',
    '',
    'Starting AI runtime ......... Multi-Node LLM Router OK',
    'Loading agent modules ....... OK',
    '',
    'Profile loaded: Farrel Fayzul Haqqi',
    'Electrical Engineering, ITS Surabaya',
    'Status: Decoration gate, MABA CUP 2026',
    '',
    'Ready.'
  ];

  var lineIndex = 0;
  var charIndex = 0;
  var typingTimer = null;
  var finished = false;

  function typeStep() {
    if (lineIndex >= BOOT_LINES.length) {
      finishBootLog();
      return;
    }
    var current = BOOT_LINES[lineIndex];
    if (charIndex < current.length) {
      bootLog.textContent += current.charAt(charIndex);
      charIndex++;
      typingTimer = window.setTimeout(typeStep, 12);
    } else {
      bootLog.textContent += '\n';
      lineIndex++;
      charIndex = 0;
      typingTimer = window.setTimeout(typeStep, 60);
    }
  }

  function finishBootLog() {
    finished = true;
    bootLog.textContent = BOOT_LINES.join('\n') + '\n';
    if (bootBtn) bootBtn.focus();
  }

  function dismissBoot() {
    if (!boot || boot.classList.contains('boot--out')) return;
    boot.classList.add('boot--out');
    window.setTimeout(function () {
      boot.setAttribute('hidden', '');
      boot.setAttribute('aria-hidden', 'true');
    }, 520);
    try {
      window.sessionStorage.setItem('farrel-booted', '1');
    } catch (e) { /* storage blocked, no problem */ }
    startStarfield();
    if (window.MotionFX && window.MotionFX.heroIn) window.MotionFX.heroIn();
    // hand focus back to the page so keyboard users are not stranded
    var firstNav = document.querySelector('.bar__link');
    if (firstNav) firstNav.focus();
  }

  // Keep keyboard focus inside the boot dialog while it is on screen
  function trapBootFocus(e) {
    if (e.key !== 'Tab' || !boot || boot.hasAttribute('hidden')) return;
    var focusables = boot.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (!focusables.length) return;
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  // Skip boot if already seen this session, or if motion is reduced
  var alreadyBooted = false;
  try { alreadyBooted = window.sessionStorage.getItem('farrel-booted') === '1'; } catch (e) {}

  /* the starfield module lives further down this file, so only record the
     intent here; starfieldBoot() runs it once everything is defined. Calling
     startStarfield() from this spot used to run against hoisted-but-unset
     vars (canvas/ctx/stars/colour tables), which is why the sky appeared on
     some loads and stayed blank on others. */
  var wantStarfield = false;

  if (!boot) {
    wantStarfield = true;
  } else if (reduced || alreadyBooted) {
    boot.setAttribute('hidden', '');
    boot.setAttribute('aria-hidden', 'true');
    wantStarfield = true;
  } else {
    typingTimer = window.setTimeout(typeStep, 260);
    if (bootBtn) bootBtn.addEventListener('click', dismissBoot);
    // clicking anywhere skips the log, second click enters
    boot.addEventListener('click', function (e) {
      if (e.target === bootBtn) return;
      if (!finished) {
        window.clearTimeout(typingTimer);
        finishBootLog();
      }
    });
    document.addEventListener('keydown', function onKey(e) {
      trapBootFocus(e);
      if (e.key === 'Enter' || e.key === ' ') {
        if (boot.hasAttribute('hidden')) return;
        if (e.target === bootBtn) return;
        e.preventDefault();
        if (!finished) {
          window.clearTimeout(typingTimer);
          finishBootLog();
        } else {
          dismissBoot();
        }
      }
      if (e.key === 'Escape') {
        if (boot.hasAttribute('hidden')) return;
        dismissBoot();
      }
    });
  }

  /* ==========================================================
     2. STARFIELD
     ========================================================== */
  /* resolved lazily: the boot gate above (sessionStorage/first visit) calls
     startStarfield() while this section has not been evaluated yet, so a
     plain getElementById here would still be undefined for that path and the
     canvas silently kept its 300x150 default. */
  var canvas = null;
  var ctx = null;

  /* the boot gate can call into this module before the var statements below
     have executed, so everything it touches is created on demand: the
     canvas (otherwise it stayed 300x150) and the star arrays (otherwise
     drawStars threw on an undefined list). */
  function ensureCanvas() {
    if (!canvas) {
      canvas = document.getElementById('sky');
      ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    }
    if (!stars) stars = [];
    if (!shootingStars) shootingStars = [];
    return !!(canvas && ctx);
  }

  var stars = [];
  var shootingStars = [];
  var rafId = null;
  var running = false;
  var dpr = 1;

  function sizeCanvas() {
    if (!ensureCanvas()) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width  = Math.floor(window.innerWidth  * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width  = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildStars();
  }

  function buildStars() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var count = Math.round((w * h) / 5200);
    count = Math.max(110, Math.min(count, 340));
    stars = [];
    for (var i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.94,
        size: Math.random() < 0.68 ? 2 : (Math.random() < 0.75 ? 3 : 4),
        base: 0.45 + Math.random() * 0.5,
        speed: 0.4 + Math.random() * 1.3,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  var NIGHT_COLORS  = ['#e8ecf7', '#3de8c4', '#ffd34d', '#4fc3e8'];
  var SUNSET_COLORS = ['#fff1e4', '#ff9a5c', '#ffd93d', '#ff4d6d'];
  var GNR_COLORS    = ['#f5e7cd', '#ffb347', '#ffd34d', '#d32f2f'];

  function drawStars(t) {
    if (!ensureCanvas()) return;
    if (!stars.length) buildStars();
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    var themeNow = document.documentElement.getAttribute('data-theme');
    var cols = themeNow === 'sunset' ? SUNSET_COLORS : themeNow === 'gnr' ? GNR_COLORS : NIGHT_COLORS;
    var alphaMult = themeNow === 'sunset' ? 0.55 : themeNow === 'gnr' ? 0.8 : 1;

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var flicker = 0.55 + 0.45 * Math.sin(t * 0.0011 * s.speed + s.phase);
      ctx.globalAlpha = Math.max(0.08, Math.min(1, s.base * flicker * alphaMult));
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
    }

    // shooting stars
    for (var j = shootingStars.length - 1; j >= 0; j--) {
      var m = shootingStars[j];
      m.x += m.vx;
      m.y += m.vy;
      m.life -= 1;
      var ta = Math.max(0, (m.life / m.maxLife) * alphaMult);
      ctx.globalAlpha = ta;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(m.x), Math.round(m.y), 3, 3);
      /* fading tail behind the head */
      for (var k = 1; k <= 7; k++) {
        ctx.globalAlpha = ta * (1 - k / 8) * 0.85;
        ctx.fillRect(Math.round(m.x - m.vx * k), Math.round(m.y - m.vy * k), 2, 2);
      }
      if (m.life <= 0 || m.x > w + 40 || m.y > h + 40) shootingStars.splice(j, 1);
    }

    ctx.globalAlpha = 1;
  }

  var lastShoot = 0;

  function loop(t) {
    if (!running) return;
    drawStars(t);
    if (t - lastShoot > 3400 && shootingStars.length < 3 && Math.random() < 0.75) {
      shootingStars.push({
        x: Math.random() * window.innerWidth * 0.5,
        y: Math.random() * window.innerHeight * 0.35,
        vx: 3.4 + Math.random() * 2.2,
        vy: 1.5 + Math.random() * 1.1,
        life: 68,
        maxLife: 68
      });
      lastShoot = t;
    }
    rafId = window.requestAnimationFrame(loop);
  }

  function startStarfield() {
    if (!ensureCanvas()) return;
    if (reduced) {
      sizeCanvas();
      drawStars(0);
      return;
    }
    if (running) return;
    running = true;
    sizeCanvas();
    /* paint one frame synchronously: the field is visible immediately instead
       of waiting for the first animation frame (which browsers throttle on a
       background/occluded tab or before the first user interaction). */
    drawStars(0);
    rafId = window.requestAnimationFrame(loop);
  }

  function stopStarfield() {
    running = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = null;
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (running || reduced) {
        sizeCanvas();
        if (reduced) drawStars(0);
      }
    }, 140);
  });

  // Pause when tab is hidden, resume when visible
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopStarfield();
    } else {
      startStarfield();
    }
  });

  /* the boot gate above only recorded the intent: run the field now that the
     whole module (canvas, star tables, colour palettes) is defined. */
  if (wantStarfield) startStarfield();
  /* and once more when the document really finishes loading, in case the
     canvas had no layout box yet on the very first paint. */
  window.addEventListener('load', function () {
    if (wantStarfield && !reduced) { sizeCanvas(); drawStars(performance.now()); }
    else if (wantStarfield && reduced) drawStars(0);
  });

  /* ==========================================================
     3. CLOCK
     ========================================================== */
  var clock = document.getElementById('clock');

  function tickClock() {
    if (!clock) return;
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    clock.textContent = hh + ':' + mm;
  }

  tickClock();
  window.setInterval(tickClock, 15000);

  /* ==========================================================
     4. SCROLL REVEAL
     ========================================================== */
  var revealTargets = document.querySelectorAll(
    '.quest, .now__item, .inv__group, .win--award, .cert, .sect__head'
  );

  if (reduced || !('IntersectionObserver' in window)) {
    for (var i = 0; i < revealTargets.length; i++) {
      revealTargets[i].classList.add('reveal', 'is-in');
    }
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    for (var k = 0; k < revealTargets.length; k++) {
      revealTargets[k].classList.add('reveal');
      io.observe(revealTargets[k]);
    }
  }

  /* ==========================================================
     5. THEME SYSTEM (night / sunset / gnr)
     ========================================================== */
  var moonBtn = document.getElementById('moonBtn');
  var themeMeta = document.getElementById('themeColor');
  var gnrActive = false;   // true while the GNR theme should be on screen

  // the base theme is where the site returns to when the song pauses
  var baseTheme = 'night';
  try {
    if (localStorage.getItem('farrel-theme') === 'sunset') baseTheme = 'sunset';
  } catch (e) {}

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') || 'night';
  }

  function updateThemeMeta() {
    var th = currentTheme();
    var colors = { night: '#0a0e27', sunset: '#1c0b2e', gnr: '#070608' };
    if (themeMeta) themeMeta.setAttribute('content', colors[th] || colors.night);
    if (moonBtn) {
      var isSunset = baseTheme === 'sunset';
      moonBtn.setAttribute('aria-pressed', isSunset ? 'true' : 'false');
      moonBtn.setAttribute('aria-label', isSunset ? 'Switch to night theme' : 'Switch to sunset theme');
      moonBtn.setAttribute('title', isSunset ? 'Night mode' : 'Sunset mode');
    }
  }

  // cross-fade between themes; fadeMs controls how soft the gradient feels
  function applyTheme(name, fadeMs) {
    var doc = document.documentElement;
    var ms = fadeMs || 460;
    var cls = ms >= 700 ? 'theme-fading--slow' : 'theme-fading';
    // a soft gradient sweep rides along with the cross-fade
    if (!reduced && themewashEl) {
      themewashEl.classList.remove('is-on');
      void themewashEl.offsetWidth;
      themewashEl.classList.add('is-on');
    }
    doc.classList.add(cls);
    if (name === 'night') {
      doc.removeAttribute('data-theme');
    } else {
      doc.setAttribute('data-theme', name);
    }
    updateThemeMeta();
    if (reduced) {
      doc.classList.remove(cls);
    } else {
      window.setTimeout(function () { doc.classList.remove(cls); }, ms);
    }
  }

  function setBaseTheme(name) {
    baseTheme = name;
    try { localStorage.setItem('farrel-theme', name); } catch (e) {}
    if (!gnrActive) applyTheme(name, 460);
    else updateThemeMeta(); // song on screen: remember it, apply when the music stops
  }

  function setTheme(sunset) {
    setBaseTheme(sunset ? 'sunset' : 'night');
  }

  updateThemeMeta();

  if (moonBtn) {
    moonBtn.addEventListener('click', function () {
      setBaseTheme(baseTheme === 'sunset' ? 'night' : 'sunset');
    });
  }

  /* ==========================================================
     6. TOASTS
     ========================================================== */
  var toastWrap = document.getElementById('toasts');
  function showToast(title, name, desc, cyan) {
    if (!toastWrap) return;
    var toast = document.createElement('div');
    toast.className = 'toast';

    var bar = document.createElement('div');
    bar.className = 'toast__bar' + (cyan ? ' toast__bar--cyan' : '');
    var t = document.createElement('span');
    t.className = 'toast__title';
    t.textContent = title;
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'toast__close';
    close.setAttribute('aria-label', 'Dismiss notification');
    close.textContent = '\u00D7';
    bar.appendChild(t);
    bar.appendChild(close);

    var body = document.createElement('div');
    body.className = 'toast__body';
    var nm = document.createElement('p');
    nm.className = 'toast__name';
    nm.textContent = name;
    var ds = document.createElement('p');
    ds.className = 'toast__desc';
    ds.textContent = desc;
    body.appendChild(nm);
    body.appendChild(ds);

    toast.appendChild(bar);
    toast.appendChild(body);
    toastWrap.appendChild(toast);

    function dismiss() {
      if (toast.classList.contains('toast--out')) return;
      toast.classList.add('toast--out');
      if (window.MotionFX && window.MotionFX.toastOut) {
        window.MotionFX.toastOut(toast, function () {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        });
      } else {
        window.setTimeout(function () {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 260);
      }
    }

    close.addEventListener('click', dismiss);
    if (window.MotionFX && window.MotionFX.toastIn) {
      window.MotionFX.toastIn(toast);
    } else {
      window.requestAnimationFrame(function () { toast.classList.add('toast--in'); });
    }
    window.setTimeout(dismiss, 6000);
  }


  /* ==========================================================
     7. COMMAND PALETTE (RUN.EXE)
     ========================================================== */
  var pal = document.getElementById('pal');
  var palInput = document.getElementById('palInput');
  var palList = document.getElementById('palList');
  var palBack = document.getElementById('palBack');
  var runBtn = document.getElementById('runBtn');
  var palActive = -1;
  var palFiltered = [];

  var COMMANDS = [
    { key: 'about',    label: 'Open profile',        run: function () { go('#about'); } },
    { key: 'projects', label: 'Open quest log',      run: function () { go('#projects'); } },
    { key: 'now',      label: 'Open now building',   run: function () { go('#now'); } },
    { key: 'skills',   label: 'Open inventory',      run: function () { go('#skills'); } },
    { key: 'awards',   label: 'Open achievements',   run: function () { go('#awards'); } },
    { key: 'contact',  label: 'Open contact',        run: function () { go('#contact'); } },
    { key: 'theme',    label: 'Toggle sunset theme', run: function () {
        var nextSunset = document.documentElement.getAttribute('data-theme') !== 'sunset';
        setTheme(nextSunset);
      } },
    { key: 'fluid',    label: 'Toggle ASCII comet trail', run: function () {
        var fc = document.getElementById('fluidCanvas');
        if (!fc) return;
        var isOn = fc.style.display !== 'none';
        fc.style.display = isOn ? 'none' : 'block';
        try { localStorage.setItem('farrel-fluid', isOn ? '0' : '1'); } catch (e) {}
        showToast('ASCII Trail', isOn ? 'Disabled' : 'Enabled', isOn ? 'Trail hidden' : 'Trail active');
      } },
    { key: 'copy',     label: 'Copy site link',      run: copySiteLink },
    { key: 'github',   label: 'Open GitHub profile', run: function () {
        window.open('https://github.com/makhashimas', '_blank', 'noopener');
      } },
    { key: 'linkedin', label: 'Open LinkedIn profile', run: function () {
        window.open('https://www.linkedin.com/in/farrel-fayzul-haqqi-26a31b29b', '_blank', 'noopener');
      } },
    { key: 'top',      label: 'Scroll to top',       run: function () {
            smoothTo(0, 0);
          } }
      ];

      function go(sel) {
        smoothTo(sel);
      }

  function renderPal() {
    var q = palInput.value.trim().toLowerCase();
    palFiltered = COMMANDS.filter(function (c) {
      return !q || c.key.indexOf(q) === 0 || c.label.toLowerCase().indexOf(q) !== -1;
    });
    palList.innerHTML = '';
    palActive = palFiltered.length ? 0 : -1;

    palFiltered.forEach(function (c, idx) {
      var li = document.createElement('li');
      li.className = 'pal__item' + (idx === palActive ? ' pal__item--active' : '');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', idx === palActive ? 'true' : 'false');
      var lbl = document.createElement('span');
      lbl.className = 'pal__item-label';
      lbl.textContent = c.label;
      var k = document.createElement('span');
      k.className = 'pal__item-key';
      k.textContent = c.key.toUpperCase();
      li.appendChild(lbl);
      li.appendChild(k);
      li.addEventListener('click', function () { runPalItem(idx); });
      li.addEventListener('mousemove', function () { setPalActive(idx); });
      palList.appendChild(li);
    });
  }

  function setPalActive(idx) {
    if (idx < 0 || idx >= palFiltered.length) return;
    palActive = idx;
    var items = palList.children;
    for (var i = 0; i < items.length; i++) {
      var on = i === idx;
      items[i].classList.toggle('pal__item--active', on);
      items[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }

  function runPalItem(idx) {
    var c = palFiltered[idx];
    if (!c) return;
    closePal();
    c.run();
  }

  function openPal() {
    if (!pal) return;
    pal.removeAttribute('hidden');
    palInput.value = '';
    renderPal();
    palInput.focus();
    if (window.MotionFX && window.MotionFX.openPalette) window.MotionFX.openPalette();
  }

  function closePal() {
    if (!pal) return;
    pal.setAttribute('hidden', '');
    if (runBtn) runBtn.focus();
  }

  if (pal) {
    if (runBtn) runBtn.addEventListener('click', openPal);
    if (palBack) palBack.addEventListener('click', closePal);

    palInput.addEventListener('input', renderPal);

    palInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setPalActive((palActive + 1) % Math.max(palFiltered.length, 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setPalActive((palActive - 1 + palFiltered.length) % Math.max(palFiltered.length, 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        runPalItem(palActive);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closePal();
      }
    });

    document.addEventListener('keydown', function (e) {
      var isK = (e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K');
      if (isK) {
        e.preventDefault();
        if (pal.hasAttribute('hidden')) openPal();
        else closePal();
      }
      if (e.key === 'Escape' && !pal.hasAttribute('hidden')) closePal();
    });
  }

  /* ==========================================================
     8. INTERACTIVE TERMINAL
     ========================================================== */
  var termInput = document.getElementById('termInput');
  var termHist = document.getElementById('termHist');

  var TERM_HELP = [
    'help      this list',
    'whoami    who runs this site',
    'projects  list projects',
    'skills    list skill groups',
    'awards    competitions and certificates',
    'contact   ways to reach me',
    'theme     toggle sunset / night',
    'date      current local date',
    'clear     clear this history'
  ];

  function termLine(text, cls) {
    if (!termHist) return;
    var p = document.createElement('p');
    p.className = cls || 'term__out';
    p.textContent = text;
    termHist.appendChild(p);
    termHist.scrollTop = termHist.scrollHeight;
  }

  function termEcho(cmd) {
    if (!termHist) return;
    var p = document.createElement('p');
    p.className = 'term__line';
    var span = document.createElement('span');
    span.className = 'term__p';
    span.textContent = 'C:\\> ';
    p.appendChild(span);
    p.appendChild(document.createTextNode(cmd));
    termHist.appendChild(p);
  }

  function runTermCmd(raw) {
    var cmd = raw.trim().toLowerCase();
    if (!cmd) return;
    termEcho(cmd);

    switch (cmd) {
      case 'help':
        TERM_HELP.forEach(function (l) { termLine(l); });
        break;
      case 'whoami':
        termLine('Farrel Fayzul Haqqi. Electrical Engineering, ITS Surabaya.');
        break;
      case 'projects':
        termLine('Offline MP3 Player / Step-Down Converter LM2575 / Laptop Cooling Pad');
        termLine('Wall of Dream / Agentic AI Assistant / PixelAmp / EcoMeth & FLOBRIC');
        break;
      case 'skills':
        termLine('Hardware: embedded, ESP32, KiCad PCB, analog, power, soldering, harness');
        termLine('Research: surveys, quantitative analysis, literature, technical writing');
        termLine('AI & software: LLM routing, agents, automation, Python, C/C++, Kotlin');
        break;
      case 'awards':
        termLine('Semifinalist ELECTRA 14 (2025) & ELECTRA 13 (2024), Dept. Electrical Engineering ITS');
        termLine('3x OpenAI Academy certificates; TEFL ITP score 593');
        break;
      case 'contact':
        termLine('LinkedIn: linkedin.com/in/farrel-fayzul-haqqi-26a31b29b');
        termLine('GitHub: github.com/makhashimas');
        break;
      case 'theme':
        var nextSunset = document.documentElement.getAttribute('data-theme') !== 'sunset';
        setTheme(nextSunset);
        termLine(nextSunset ? 'Theme set to sunset.' : 'Theme set to night.', 'term__out--ok');
        break;
      case 'date':
        termLine(new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }));
        break;
      case 'clear':
        termHist.innerHTML = '';
        break;
      case 'sudo':
      case 'sudo su':
        termLine('Permission denied. Nice try.', 'term__out--err');
        break;
      case 'ls':
        termLine('about  projects  now  skills  awards  contact');
        break;
      case 'konami':
        termLine('Hint: arrows, arrows, B, A. On a keyboard.');
        break;
      default:
        termLine('Command not found: ' + cmd + '. Type help.', 'term__out--err');
    }
  }

  if (termInput) {
    termInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        runTermCmd(termInput.value);
        termInput.value = '';
      }
    });
  }

  /* ==========================================================
     9. SCROLL PROGRESS + CURSOR SPOTLIGHT + CARD SPOTLIGHT
     ========================================================== */
  var scrollBar = document.getElementById('scrollBar');
  var glow = document.getElementById('glow');

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      if (scrollBar) scrollBar.style.setProperty('--p', (pct / 100).toFixed(4));
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();


  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (finePointer && !reduced && glow) {
    var glowX = 0, glowY = 0, gx = 0, gy = 0, glowRaf = null;

    function glowLoop() {
      gx += (glowX - gx) * 0.16;
      gy += (glowY - gy) * 0.16;
      glow.style.transform = 'translate(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px)';
      glowRaf = window.requestAnimationFrame(glowLoop);
    }

    window.addEventListener('mousemove', function (e) {
      glowX = e.clientX;
      glowY = e.clientY;
      if (!document.body.classList.contains('glow-on')) {
        document.body.classList.add('glow-on');
      }
      if (!glowRaf) glowRaf = window.requestAnimationFrame(glowLoop);
    }, { passive: true });

    document.addEventListener('mouseleave', function () {
      document.body.classList.remove('glow-on');
      if (glowRaf) { window.cancelAnimationFrame(glowRaf); glowRaf = null; }
    });

    // card spotlight: feed --mx/--my to the hovered card
    document.addEventListener('mousemove', function (e) {
      var card = e.target.closest ? e.target.closest('.quest') : null;
      if (!card) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* ==========================================================
     10. ANIMATED COUNTERS
     ========================================================== */
  var counters = document.querySelectorAll('.qstat__v[data-count]');

  function padNum(n, pad) {
    var s = String(n);
    while (pad && s.length < pad) s = '0' + s;
    return s;
  }

  function animateCounter(el) {
    var target = parseInt(el.getAttribute('data-count'), 10) || 0;
    var pad = parseInt(el.getAttribute('data-pad'), 10) || 0;

    if (reduced) {
      el.textContent = padNum(target, pad);
      return;
    }

    var start = null;
    var dur = 1100;

    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      // stepped easing keeps the pixel feel
      var stepped = Math.round(p * 10) / 10;
      el.textContent = padNum(Math.round(target * stepped), pad);
      if (p < 1) {
        window.requestAnimationFrame(step);
      } else {
        el.textContent = padNum(target, pad);
      }
    }
    window.requestAnimationFrame(step);
  }

  if ('IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          cio.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });
    for (var c = 0; c < counters.length; c++) cio.observe(counters[c]);
  } else {
    for (var c2 = 0; c2 < counters.length; c2++) animateCounter(counters[c2]);
  }

  /* ==========================================================
     11. TEXT SCRAMBLE ON SECTION TITLES
     ========================================================== */
  var GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&@$*+-<>[]{}';

  function scramble(el) {
    /* write ONLY into a text node: setting el.textContent would wipe the
       decorative children Motion adds to the same title (sweep/outline),
       which is what left scrambled glyphs sitting above the headings. */
    var node = null;
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim()) { node = n; break; }
    }
    var finalText = el.getAttribute('data-final') || (node ? node.nodeValue : '');
    el.setAttribute('data-final', finalText);
    if (!node) { node = document.createTextNode(finalText); el.insertBefore(node, el.firstChild); }
    if (reduced) { node.nodeValue = finalText; return; }

    var len = finalText.length;
    var revealAt = 0;
    var frame = 0;

    function tick() {
      var out = '';
      for (var i = 0; i < len; i++) {
        var ch = finalText.charAt(i);
        if (ch === ' ') { out += ' '; continue; }
        if (i < revealAt) { out += ch; continue; }
        out += GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
      }
      node.nodeValue = out;
      frame++;
      if (frame % 2 === 0) revealAt++;
      if (revealAt <= len) {
        window.setTimeout(tick, 34);
      } else {
        node.nodeValue = finalText;
      }
    }
    tick();
  }

  var scrambleTargets = document.querySelectorAll('[data-scramble]');
  if ('IntersectionObserver' in window && !reduced) {
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          scramble(entry.target);
          sio.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    for (var s = 0; s < scrambleTargets.length; s++) sio.observe(scrambleTargets[s]);
  }

  /* ==========================================================
     12. COPY SITE LINK + KONAMI CODE
     ========================================================== */
  var copyBtn = document.getElementById('copyBtn');

  function copySiteLink() {
    var url = 'https://makhashimas.github.io/farrel-portfolio/';
    function done() {
      showToast('SYSTEM', 'Link copied', 'The site URL is on your clipboard.', true);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () {
        window.prompt('Copy the link:', url);
      });
    } else {
      window.prompt('Copy the link:', url);
      done();
    }
  }

  if (copyBtn) copyBtn.addEventListener('click', copySiteLink);


  // Konami code
  var KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  var konamiPos = 0;

  document.addEventListener('keydown', function (e) {
    var key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === KONAMI[konamiPos]) {
      konamiPos++;
      if (konamiPos === KONAMI.length) {
        konamiPos = 0;
        document.documentElement.classList.add('konami');
        showToast('CHEAT ACCEPTED', '30 lives granted', 'Konami mode on. It will settle after a while.', true);
        window.setTimeout(function () {
          document.documentElement.classList.remove('konami');
        }, 12000);
      }
    } else {
      konamiPos = (key === KONAMI[0]) ? 1 : 0;
    }
  });

  /* ==========================================================
     13. LIGHTNING (night theme ambient storm)
     ========================================================== */
  var boltEls = [].slice.call(document.querySelectorAll('.bolt'));
  var stormEl = document.getElementById('storm');
  var boltTimer = null;

  function strikeBolt() {
    if (reduced || currentTheme() !== 'night' || document.hidden) return;
    var bolt = boltEls[Math.floor(Math.random() * boltEls.length)];
    if (!bolt) return;
    bolt.classList.remove('is-strike');
    void bolt.offsetWidth; // restart the animation
    bolt.classList.add('is-strike');
    if (stormEl && Math.random() < 0.75) {
      stormEl.classList.remove('is-flash');
      void stormEl.offsetWidth;
      stormEl.classList.add('is-flash');
    }
  }

  function scheduleStrike() {
    window.clearTimeout(boltTimer);
    // ambient: roughly one strike every 6-14 seconds
    var delay = 6000 + Math.random() * 8000;
    boltTimer = window.setTimeout(function () {
      strikeBolt();
      scheduleStrike();
    }, delay);
  }

  if (boltEls.length) {
    // first strike shortly after the visitor settles in
    boltTimer = window.setTimeout(function () {
      strikeBolt();
      scheduleStrike();
    }, 2800);
  }

  /* ==========================================================
     14. MP3 PLAYER - GNR playlist (Sweet Child + Jungle) + theme + mini
     ========================================================== */
  var audio = null;
  var audioCtx = null;
  var analyser = null;
  var analyserData = null;
  var beatRaf = null;
  var lastBeatPaint = 0;
  var beatAvg = 120;        // slow-moving energy baseline, adapts to the song
  var isPlaying = false;

  var cartEl = document.getElementById('cart');
  var cartPlay = document.getElementById('cartPlay');
  var cartPrev = document.getElementById('cartPrev');
  var cartNext = document.getElementById('cartNext');
  var cartCover = document.getElementById('cartCover');
  var cartGlyph = document.getElementById('cartGlyph');
  var cartLabel = document.getElementById('cartLabel');
  var cartTrack = document.getElementById('cartTrack');
  var cartTrackTxt = document.getElementById('cartTrackTxt');
  var cartEq = document.getElementById('cartEq');
  var cartTag = document.getElementById('cartTag');
  var cartProg = document.getElementById('cartProg');
  var cartProgTrack = document.getElementById('cartProgTrack');
  var cartProgFill = document.getElementById('cartProgFill');
  var cartTime = document.getElementById('cartTime');
  var flashEl = document.getElementById('flash');
  var themewashEl = document.getElementById('themewash');

  var mini = document.getElementById('mini');
  var miniBtn = document.getElementById('miniBtn');
  var miniFill = document.getElementById('miniFill');
  var miniClose = document.getElementById('miniClose');
  var miniCover = document.getElementById('miniCover');
  var miniSong = document.getElementById('miniSong');
  var miniHidden = false;

  // the cartridge plays a two-song GNR playlist; prev / next cycle through it
  var TRACKS = [
    {
      src: "assets/audio/sweet-child-o-mine.mp3",
      title: "SWEET CHILD O' MINE",
      spoken: "Sweet Child O' Mine",
      side: 'SIDE A',
      cover: 'assets/art/gnr-cover-96.png',
      ticker: [
        '<b>NOW:</b> SWEET CHILD O&#39; MINE &#9835; GUNS N&#39; ROSES',
        '<b>PLAYING:</b> APPETITE FOR DESTRUCTION &#9733; 1987',
        '<b>RIFF:</b> SHE&#39;S GOT A SMILE THAT SEEMS TO ME',
        'WHERE DO WE GO NOW &#9835; WHERE DO WE GO'
      ]
    },
    {
      src: 'assets/audio/welcome-to-the-jungle.mp3',
      title: 'WELCOME TO THE JUNGLE',
      spoken: 'Welcome to the Jungle',
      side: 'SIDE B',
      cover: 'assets/art/gnr-cover-96.png',
      ticker: [
        '<b>NOW:</b> WELCOME TO THE JUNGLE &#9835; GUNS N&#39; ROSES',
        '<b>PLAYING:</b> APPETITE FOR DESTRUCTION &#9733; 1987',
        '<b>RIFF:</b> WE&#39;VE GOT FUN AND GAMES',
        'FEEL MY, MY, MY SERPENTINE &#9835; WATCH IT BRING YOU TO YOUR KNEES'
      ]
    }
  ];
  var trackIndex = 0;
  var switchingTrack = false;   // true while the source swaps: a src change fires 'pause'
  var switchTimer = 0;

  function cur() { return TRACKS[trackIndex]; }

  // ticker original text is captured so the GNR swap can be reverted
  var tickerItems = [].slice.call(document.querySelectorAll('.ticker__item'));
  var tickerBackup = tickerItems.map(function (el) { return el.innerHTML; });

  // section command lines get a temporary GNR flavour
  var sectCmds = [].slice.call(document.querySelectorAll('.sect__cmd'));
  var sectCmdsBackup = sectCmds.map(function (el) { return el.innerHTML; });

  var GNR_CMDS = {
    '#projects': 'C:\\> open quest_log --gnr',
    '#now':      'C:\\> tail -f appetite_for_destruction.log',
    '#skills':   'C:\\> inventory --equipped --rock',
    '#awards':   'C:\\> achievements --unlocked --gnr'
  };

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function ensureAudio() {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = 'none';           // no download until the play button is pressed
    audio.src = cur().src;
    audio.loop = false;               // 'ended' advances to the next song on the tape
    audio.muted = isMuted;            // the deck starts silent; the mute key drives this

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    return audio;
  }


  // ---- mute: deck key + M key. Silent by default, never autoplays. ----
  var isMuted = false;
  function setMuted(next) {
    isMuted = !!next;
    if (audio) audio.muted = isMuted;
    var deck = document.querySelector('.cart');
    var mini = document.getElementById('mini');
    if (deck) deck.classList.toggle('is-muted', isMuted);
    if (mini) mini.classList.toggle('is-muted', isMuted);
    var btn = document.getElementById('cartMute');
    if (btn) {
      btn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
      btn.setAttribute('aria-label', isMuted ? 'Unmute' : 'Mute');
      btn.title = isMuted ? 'Unmute (M)' : 'Mute (M)';
    }
  }
  function wireMute() {
    var btn = document.getElementById('cartMute');
    if (btn) btn.addEventListener('click', function () { setMuted(!isMuted); });
    document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === 'm' || e.key === 'M') setMuted(!isMuted);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireMute);
  else wireMute();

  function setupAnalyser() {
    if (audioCtx || !audio) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      audioCtx = new AC();
      var src = audioCtx.createMediaElementSource(audio);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
      analyserData = new Uint8Array(analyser.frequencyBinCount);
    } catch (e) {
      audioCtx = null;
      analyser = null;
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
  }

  function beatLoop(t) {
    if (!analyser || !analyserData) return;
    analyser.getByteFrequencyData(analyserData);
    var sum = 0;
    var bins = Math.min(analyserData.length, 24); // bass + low mids carry the beat
    for (var i = 0; i < bins; i++) sum += analyserData[i];
    var inst = sum / bins;                      // 0..255, current energy
    // pulse on transients (kick hits) instead of raw loudness:
    // a slow baseline follows the song, the level is the deviation above it
    beatAvg = beatAvg * 0.96 + inst * 0.04;
    var level = Math.max(0, Math.min(1, (inst - beatAvg) / 70 + 0.3));
    // paint at ~30fps, the CSS var does the rest
    if (t - lastBeatPaint > 33) {
      document.documentElement.style.setProperty('--beat', level.toFixed(3));
      drawViz();
      lastBeatPaint = t;
    }
    beatRaf = window.requestAnimationFrame(beatLoop);
  }

  /* ---------- spectrum visualizer: chunky pixel bars, bottom of screen ---------- */
  var viz = document.getElementById('viz');
  var vizCtx = viz ? viz.getContext('2d') : null;

  function drawViz() {
    if (!vizCtx || !analyserData || !gnrActive) return;
    var W = viz.width;
    var H = viz.height;
    vizCtx.clearRect(0, 0, W, H);
    var bars = 32;
    var bw = Math.floor(W / bars);       // 10px column
    var step = Math.max(1, Math.floor(analyserData.length / bars));
    var blockH = 6;
    for (var i = 0; i < bars; i++) {
      var v = analyserData[i * step] / 255;
      var h = Math.pow(v, 0.85) * H;      // gentle curve, bass-heavy mix
      var blocks = Math.max(1, Math.round(h / blockH));
      for (var b = 0; b < blocks; b++) {
        var y = H - (b + 1) * blockH;
        if (y < 0) break;
        // gold at the base, orange mid, red at the peak
        var col = b < blocks * 0.5 ? '#ffd34d' : (b < blocks * 0.8 ? '#ff8a3d' : '#d32f2f');
        vizCtx.fillStyle = col;
        vizCtx.fillRect(i * bw + 1, y + 1, bw - 2, blockH - 2);
      }
    }
  }

  function clearViz() {
    if (vizCtx) vizCtx.clearRect(0, 0, viz.width, viz.height);
  }

  function startBeat() {
    if (!analyser) return;
    if (beatRaf) window.cancelAnimationFrame(beatRaf);
    beatAvg = 120;                // fresh baseline for each playback start
    beatRaf = window.requestAnimationFrame(beatLoop);
  }

  function stopBeat() {
    if (beatRaf) window.cancelAnimationFrame(beatRaf);
    beatRaf = null;
    document.documentElement.style.setProperty('--beat', '0');
    clearViz();
  }

  /* ---------- theme swap ---------- */
  function enterGnrTheme() {
    gnrActive = true;
    applyTheme('gnr', 380);           // fast, soft cross-fade
    swapTicker(true);
    swapSectCmds(true);
  }

  function leaveGnrTheme() {
    gnrActive = false;
    applyTheme(baseTheme, 900);       // slow, gentle return to the base theme
    swapTicker(false);
    swapSectCmds(false);
    stopBeat();
  }

  function swapTicker(on) {
    var t = cur();
    tickerItems.forEach(function (el, i) {
      if (on) el.innerHTML = t.ticker[i % t.ticker.length];
      else el.innerHTML = tickerBackup[i];
    });
  }

  function swapSectCmds(on) {
    sectCmds.forEach(function (el, i) {
      var id = el.closest('section') ? '#' + el.closest('section').id : '';
      if (on && GNR_CMDS[id]) el.innerHTML = GNR_CMDS[id];
      else el.innerHTML = sectCmdsBackup[i];
    });
  }

  /* ---------- player UI ---------- */
  var hasStarted = false;   // true once the song has been started at least once

  // the LCD is narrow: long titles scroll across it like a real deck display
  function fitTrackTitle() {
    if (!cartTrack || !cartTrackTxt) return;
    cartTrack.classList.remove('is-scroll');
    cartTrackTxt.style.transform = '';
    var avail = cartTrack.clientWidth;
    var need = cartTrackTxt.offsetWidth;
    if (need > avail + 2) {
      var shift = need - avail;
      cartTrack.style.setProperty('--lcd-shift', '-' + shift + 'px');
      cartTrack.style.setProperty('--lcd-steps', Math.max(16, Math.min(64, Math.round(shift / 2))));
      cartTrack.style.setProperty('--lcd-dur', Math.max(6, Math.round(shift / 9)) + 's');
      cartTrack.classList.add('is-scroll');
    }
  }
  window.addEventListener('resize', fitTrackTitle);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTrackTitle);

  function paintPlaying(on) {
    if (on) hasStarted = true;
    isPlaying = on;
    if (cartEl) cartEl.classList.toggle('is-playing', on);
    if (cartCover) cartCover.hidden = !hasStarted;
    if (cartGlyph) cartGlyph.hidden = hasStarted;
    if (cartEq) cartEq.hidden = !on;
    if (cartProg) cartProg.hidden = !hasStarted;
    if (miniBtn) miniBtn.classList.toggle('is-paused', !on);
    if (cartPlay) {
      cartPlay.setAttribute('aria-label', on
        ? 'Pause ' + cur().spoken
        : 'Play ' + cur().spoken + " by Guns N' Roses");
      cartPlay.title = on ? 'Pause' : 'Play ' + cur().spoken;
    }
    if (miniBtn) miniBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
    if (cartLabel) cartLabel.textContent = on ? 'NOW PLAYING' : (hasStarted ? 'PAUSED' : 'NOW PLAYING');
    if (cartTrackTxt && hasStarted) cartTrackTxt.textContent = cur().title;
    window.requestAnimationFrame(fitTrackTitle);
  }

  /* ---------- playlist: every label that follows the current track ---------- */
  function paintTrack() {
    var t = cur();
    if (cartTrackTxt && hasStarted) cartTrackTxt.textContent = t.title;
    if (cartTag) cartTag.textContent = t.side + ' \u00b7 ' + t.title;
    if (cartCover) cartCover.src = t.cover;
    if (miniCover) miniCover.src = t.cover;
    if (miniSong) miniSong.textContent = t.title;
    if (mini) mini.setAttribute('aria-label', 'Now playing: ' + t.spoken + " by Guns N' Roses");
    if (cartPlay) {
      cartPlay.setAttribute('aria-label', isPlaying
        ? 'Pause ' + t.spoken
        : 'Play ' + t.spoken + " by Guns N' Roses");
      cartPlay.title = isPlaying ? 'Pause' : 'Play ' + t.spoken;
    }
    window.requestAnimationFrame(fitTrackTitle);
  }

  // swap the source to another song on the tape
  function switchTo(index) {
    trackIndex = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
    var a = ensureAudio();
    switchingTrack = true;              // a src swap fires 'pause': swallow that one
    window.clearTimeout(switchTimer);
    switchTimer = window.setTimeout(function () { switchingTrack = false; }, 2000);
    a.src = cur().src;
    if (cartProgFill) cartProgFill.style.width = '0%';
    if (miniFill) miniFill.style.width = '0%';
    if (cartTime) cartTime.textContent = '0:00';
    if (cartProgTrack) cartProgTrack.setAttribute('aria-valuenow', '0');
    paintTrack();
    if (gnrActive) swapTicker(true);    // the ticker follows the song on the tape
    return a;
  }

  // prev / next transport keys: always start the selected song
  function skip(dir) {
    var wasStarted = hasStarted;
    var wasPaused = !audio || audio.paused;
    var a = switchTo(trackIndex + dir);
    if (!wasStarted) {
      startPlayback(true);              // very first playback keeps the full boot flash
    } else {
      // resuming from pause gets the same short flash as the mini player
      if (wasPaused && flashEl && !reduced) {
        flashEl.classList.remove('is-boot', 'is-short');
        void flashEl.offsetWidth;
        flashEl.classList.add('is-short');
      }
      var p = a.play();
      if (p && p.catch) {
        p.catch(function () {
          switchingTrack = false;
          paintPlaying(false);
          showToast('SYSTEM', 'Audio blocked', 'The browser refused playback. Press play once more.', true);
        });
      }
    }
  }

  function onPlay() {
    switchingTrack = false;
    window.clearTimeout(switchTimer);
    paintPlaying(true);
    enterGnrTheme();
    startBeat();
    miniHidden = false;
    updateMini();
  }

  function onPause() {
    if (switchingTrack) return;         // src swap, not a real pause: keep the stage alive
    paintPlaying(false);
    updateMini(); // keep the mini reachable so resume is one tap away
    // gentle gradient back to whatever theme was set before the song
    if (!audio || audio.ended) return;
    leaveGnrTheme();
  }

  function onEnded() {
    // the tape rolls on: when side A finishes, side B starts
    var a = switchTo(trackIndex + 1);
    var p = a.play();
    if (p && p.catch) {
      p.catch(function () {
        switchingTrack = false;
        paintPlaying(false);
        leaveGnrTheme();
      });
    }
  }

  function onTimeUpdate() {
    if (!audio) return;
    var pct = 0;
    if (audio.duration) pct = (audio.currentTime / audio.duration) * 100;
    if (cartProgFill) cartProgFill.style.width = pct + '%';
    if (miniFill) miniFill.style.width = pct + '%';
    if (cartTime) cartTime.textContent = fmtTime(audio.currentTime);
    if (cartProgTrack) cartProgTrack.setAttribute('aria-valuenow', Math.round(pct));
    updateMini();
  }

  function seekToPct(pct) {
    if (!audio || !audio.duration) return;
    audio.currentTime = Math.max(0, Math.min(1, pct)) * audio.duration;
  }

  /* ---------- mini player visibility ---------- */
  function updateMini() {
    if (!mini || !cartEl) return;
    // stays on screen once the song has started, even when paused,
    // so the resume button is always reachable while scrolled away
    if (miniHidden || !hasStarted) {
      mini.classList.remove('is-on');
      mini.setAttribute('aria-hidden', 'true');
      return;
    }
    var rect = cartEl.getBoundingClientRect();
    var cartOut = rect.bottom < 0 || rect.top > window.innerHeight;
    mini.classList.toggle('is-on', cartOut);
    mini.setAttribute('aria-hidden', cartOut ? 'false' : 'true');
  }

  /* ---------- the big moment: boot flash, then the riff ---------- */
  function startPlayback(withBoot) {
    var a = ensureAudio();
    setupAnalyser();

    function go() {
      var p = a.play();
      if (p && p.catch) {
        p.catch(function () {
          paintPlaying(false);
          showToast('SYSTEM', 'Audio blocked', 'The browser refused playback. Press play once more.', true);
        });
      }
    }

    if (withBoot && !reduced && flashEl) {
      // full boot flash on the very first press;
      // the riff hits right as the theme reveals
      flashEl.classList.remove('is-boot', 'is-short');
      void flashEl.offsetWidth;
      flashEl.classList.add('is-boot');
      window.setTimeout(function () {
        go();
      }, 900);
    } else {
      // resume after a pause: short flash, not the full boot
      if (flashEl && !reduced) {
        flashEl.classList.remove('is-boot', 'is-short');
        void flashEl.offsetWidth;
        flashEl.classList.add('is-short');
      }
      go();
    }
  }

  if (cartPlay) {
    cartPlay.addEventListener('click', function () {
      var a = ensureAudio();
      if (a.paused) {
        // boot flash only on the very first press; resume gets a short flash
        startPlayback(a.currentTime === 0);
      } else {
        a.pause();
      }
    });
  }

  // transport keys: previous / next song on the tape
  if (cartPrev) {
    cartPrev.addEventListener('click', function () { skip(-1); });
  }
  if (cartNext) {
    cartNext.addEventListener('click', function () { skip(1); });
  }

  if (miniBtn) {
    miniBtn.addEventListener('click', function () {
      if (!audio) return;
      if (audio.paused) {
        // resume: short flash, not the full boot
        if (flashEl && !reduced) {
          flashEl.classList.remove('is-boot', 'is-short');
          void flashEl.offsetWidth;
          flashEl.classList.add('is-short');
        }
        var p = audio.play();
        if (p && p.catch) p.catch(function () {});
      } else {
        audio.pause();
      }
    });
  }

  if (miniClose) {
    miniClose.addEventListener('click', function () {
      miniHidden = true;
      if (mini) mini.classList.remove('is-on');
    });
  }

  // scrubbing on the cartridge progress bar
  function scrubFromEvent(e) {
    var rect = cartProgTrack.getBoundingClientRect();
    var x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    seekToPct(x / rect.width);
  }

  if (cartProgTrack) {
    cartProgTrack.addEventListener('click', function (e) {
      if (audio) scrubFromEvent(e);
    });
    cartProgTrack.addEventListener('keydown', function (e) {
      if (!audio || !audio.duration) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        audio.currentTime = Math.min(audio.duration, audio.currentTime + 10);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        audio.currentTime = Math.max(0, audio.currentTime - 10);
      } else if (e.key === 'Home') {
        e.preventDefault();
        audio.currentTime = 0;
      }
    });
  }

  window.addEventListener('scroll', updateMini, { passive: true });
  window.addEventListener('resize', updateMini);

  /* ==========================================================
     15. QUEST CARDS -> PROJECT DETAIL PAGES
     Clicking anywhere on a card opens its detail page, except
     on the links inside it (which already point there) or when
     the user is selecting text.
     ========================================================== */
  var quests = document.querySelectorAll('.quest[data-project]');
  for (var qi = 0; qi < quests.length; qi++) {
    (function (card) {
      card.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        var sel = window.getSelection ? String(window.getSelection()) : '';
        if (sel.length) return;
        window.location.href = 'project.html?p=' + encodeURIComponent(card.getAttribute('data-project'));
      });
    })(quests[qi]);
  }

  // pause the audio when the tab is hidden for a long time? No: keep playing,
  // it is the user's music. But if the page unloads nothing to clean up.

  /* ==========================================================
     16. ASCII FLUID TRAIL (3D comet with stable characters)
     ========================================================== */
  if (!reduced) {
    var fluidCanvas = document.createElement('canvas');
    fluidCanvas.id = 'fluidCanvas';
    fluidCanvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:1;opacity:0.2;mix-blend-mode:screen;';
    
    // default OFF, check localStorage
    var fluidEnabled = false;
    try { fluidEnabled = localStorage.getItem('farrel-fluid') === '1'; } catch (e) {}
    fluidCanvas.style.display = fluidEnabled ? 'block' : 'none';
    
    document.body.appendChild(fluidCanvas);

    var fluidCtx = fluidCanvas.getContext('2d');
    var fluidW = fluidCanvas.width = window.innerWidth;
    var fluidH = fluidCanvas.height = window.innerHeight;

    var ASCII_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-=+[]{}|;:,.<>?/~`';
    var trail = [];
    var mouseX = fluidW / 2;
    var mouseY = fluidH / 2;
    var smoothX = mouseX;
    var smoothY = mouseY;
    var maxTrailLength = 40;
    var charSwapTimer = 0;

    function fluidTick() {
      // slow smooth follow
      smoothX += (mouseX - smoothX) * 0.08;
      smoothY += (mouseY - smoothY) * 0.08;

      // add current position if moved enough
      var lastPt = trail[0];
      var dist = lastPt ? Math.sqrt(Math.pow(smoothX - lastPt.x, 2) + Math.pow(smoothY - lastPt.y, 2)) : 999;
      if (dist > 8) {
        trail.unshift({ x: smoothX, y: smoothY, chars: [], charIndices: [] });
        if (trail.length > maxTrailLength) trail.pop();
      }

      // slowly swap characters (every ~800ms)
      charSwapTimer++;
      if (charSwapTimer > 48) {
        charSwapTimer = 0;
        for (var i = 0; i < trail.length; i++) {
          if (trail[i].charIndices.length) {
            // swap all characters every cycle
            for (var j = 0; j < trail[i].charIndices.length; j++) {
              trail[i].charIndices[j] = Math.floor(Math.random() * ASCII_CHARS.length);
            }
          }
        }
      }

      // fade background
      fluidCtx.fillStyle = 'rgba(11,16,33,0.15)';
      fluidCtx.fillRect(0, 0, fluidW, fluidH);

      // draw 3D comet - sphere at head, tail behind
      var theme = document.documentElement.getAttribute('data-theme') || 'night';
      var color = theme === 'sunset' ? '255,183,77' : (theme === 'gnr' ? '255,215,0' : '0,255,255');

      for (var i = 0; i < trail.length; i++) {
        var t = i / trail.length;
        var pt = trail[i];
        
        // radius: sphere at head (t=0), taper to thin tail
        var radius = (1 - t * t) * 70 + 5;
        
        // fewer chars for lower density (spacing 28px instead of 18px)
        var circumference = Math.PI * 2 * radius;
        var numChars = Math.floor(circumference / 28);
        var alpha = (1 - t) * 0.85;
        var size = Math.round((1 - t * 0.7) * 18 + 10);
        
        // generate stable character indices if not exists
        if (!pt.charIndices.length) {
          for (var j = 0; j < numChars; j++) {
            pt.charIndices.push(Math.floor(Math.random() * ASCII_CHARS.length));
          }
        }
        
        // draw ring with spacing
        for (var j = 0; j < pt.charIndices.length; j++) {
          var angle = (j / pt.charIndices.length) * Math.PI * 2;
          var x = pt.x + Math.cos(angle) * radius;
          var y = pt.y + Math.sin(angle) * radius;
          
          fluidCtx.fillStyle = 'rgba(' + color + ',' + alpha + ')';
          fluidCtx.font = size + 'px monospace';
          fluidCtx.fillText(ASCII_CHARS[pt.charIndices[j]], x - size/2, y + size/3);
        }
      }

      requestAnimationFrame(fluidTick);
    }

    document.addEventListener('mousemove', function (e) {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    window.addEventListener('resize', function () {
      fluidW = fluidCanvas.width = window.innerWidth;
      fluidH = fluidCanvas.height = window.innerHeight;
    });

    requestAnimationFrame(fluidTick);
  }


  /* ==========================================================
     13. WORLD - scroll-linked layers, progress HUD, system keys
     ----------------------------------------------------------
     STEP 2 (parallax, hero exit, time-of-night) and the remaining
     STEP 4 chrome (progress HUD name, current-section nav, boot
     SKIP, footer system keys) all run from one rAF scroll handler.
     Every value is written as a CSS variable or a transform, so the
     browser keeps the frame on the compositor: no layout, no paint,
     and no colors outside the existing palette.
     ========================================================== */
  var worldRoot = document.documentElement;
  var worldReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var SECT_IDS = ['about', 'projects', 'now', 'skills', 'awards', 'contact'];
  var SECT_LABELS = ['PROFILE', 'WORK', 'NOW', 'SKILLS', 'WINS', 'MAIL'];
  var hudNum = document.getElementById('hudNum');
  var hudWord = document.getElementById('hudWord');
  var navLinks = [].slice.call(document.querySelectorAll('.bar__link'));
  var heroEl = document.getElementById('top');
  var popEls = [].slice.call(document.querySelectorAll('.quest'));
  var sectTops = [], popTops = [], popHeights = [], popLast = [], curSect = -1, heroGone = false, worldTick = false;
  var worldHeroH = 0, worldMax = 0, worldVh = 0;

  /* the HUD chip steps aside once the page is at rest: while it is
     fixed to the bottom edge it would sit on top of card copy, so it
     fades out after a short idle and returns on the next scroll. */
  var hudChip = document.querySelector('.progress__name');
  var hudIdleTimer = 0;
  function hudWake() {
    if (!hudChip) return;
    hudChip.classList.remove('is-idle');
    clearTimeout(hudIdleTimer);
    hudIdleTimer = setTimeout(function () {
      hudChip.classList.add('is-idle');
    }, 1400);
  }
  window.addEventListener('scroll', hudWake, { passive: true });
  hudWake();

  function docTop(el) {
    var t = 0;
    while (el) { t += el.offsetTop; el = el.offsetParent; }
    return t;
  }
  function worldMeasure() {
    /* every number a frame needs is measured here, once. Reading layout
       (scrollHeight, offsetHeight) inside the scroll frame forces a full
       style + layout pass on every frame, which is what made scrolling stutter. */
    worldVh = window.innerHeight || 1;
    sectTops = [];
    for (var i = 0; i < SECT_IDS.length; i++) {
      var s = document.getElementById(SECT_IDS[i]);
      sectTops.push(s ? docTop(s) : Infinity);
    }
    popTops = [];
    popHeights = [];
    for (var k = 0; k < popEls.length; k++) {
      popTops.push(docTop(popEls[k]));
      popHeights.push(popEls[k].offsetHeight);
    }
    worldHeroH = heroEl ? heroEl.offsetHeight : worldVh;
    worldMax = Math.max(1, worldRoot.scrollHeight - worldVh);
  }
  function worldQ(v) { return Math.round(v * 2) / 2; }   /* half-pixel steps keep the pixel feel */

  /* The layers are painted straight on their own elements instead of through
     custom properties on <html>. A custom property inherits, so five writes per
     frame invalidated the whole document: ~1.2s of style recalc for every 1.5s
     of scrolling. Inline transform/opacity on the four elements that consume
     them is compositor work and touches no other node. */
  var skyEl = document.querySelector('.sky');
  var horEl = document.querySelector('.horizon');
  var artEl = document.querySelector('.skyart');
  var fieldEl = document.querySelector('.field');
  var gradEl = document.querySelector('.sky__grad');
  var stageEl = document.querySelector('.hero__grid');
  var worldLastSky = null, worldLastHor = null, worldLastFld = null,
      worldLastArt = null, worldLastDusk = null, worldLastOut = null;

  function worldFrame() {
    worldTick = false;
    var y = window.scrollY || window.pageYOffset || 0;
    var vh = worldVh || (window.innerHeight || 1);
    var max = worldMax || Math.max(1, worldRoot.scrollHeight - vh);
    var prog = Math.min(1, Math.max(0, y / max));

    /* three layers, three speeds: stars, city + pylons, floating icons */
    var sky = worldQ(y * 0.05);
    if (sky !== worldLastSky) {
      worldLastSky = sky;
      if (skyEl) skyEl.style.transform = 'translate3d(0,' + sky + 'px,0)';
    }
    var hor = worldQ(y * 0.12);
    if (hor !== worldLastHor) {
      worldLastHor = hor;
      if (horEl) horEl.style.transform = 'translate3d(0,' + hor + 'px,0)';
    }
    /* the ASCII sky rides the city's plane, a touch faster so the pieces
       actually travel as the camera rises */
    var art = worldQ(y * 0.42);
    if (art !== worldLastArt) {
      worldLastArt = art;
      if (artEl) artEl.style.transform = 'translate3d(0,' + art + 'px,0)';
    }
    var fld = worldQ(y * -0.07);
    if (fld !== worldLastFld) {
      worldLastFld = fld;
      if (fieldEl) fieldEl.style.transform = 'translateX(-50%) translate3d(0,' + fld + 'px,0)';
    }

    /* time of night: the gradient recedes into the palette's own dark base */
    var dusk = (1 - prog * 0.4).toFixed(3);
    if (dusk !== worldLastDusk) {
      worldLastDusk = dusk;
      if (gradEl) gradEl.style.opacity = dusk;
    }

    /* hero exit: the stage drifts up and fades, the name lands in the nav */
    var heroH = worldHeroH || vh;
    var out = Math.min(1, Math.max(0, (y - heroH * 0.32) / (heroH * 0.8)));
    var outQ = Math.round(out * 10) / 10;
    if (outQ !== worldLastOut) {
      worldLastOut = outQ;
      if (stageEl) {
        stageEl.style.transform = 'translate3d(0,' + Math.round(outQ * -34) + 'px,0)';
        stageEl.style.opacity = (1 - outQ * 0.6).toFixed(2);
      }
    }
    var gone = out > 0.15;
    if (gone !== heroGone) {
      heroGone = gone;
      worldRoot.classList.toggle('hero-gone', gone);
    }

    /* each card lifts a little as it crosses the middle of the view */
    var mid = y + vh * 0.5;
    for (var i = 0; i < popEls.length; i++) {
      var d = (popTops[i] + (popHeights[i] || 0) * 0.5 - mid) / vh;
      var pop = Math.round(Math.max(-9, Math.min(9, d * -12)));
      if (popLast[i] === pop) continue;   /* skip a write the compositor cannot see */
      popLast[i] = pop;
      popEls[i].style.transform = 'translate3d(0,' + pop + 'px,0)';
    }

    /* progress HUD + current section in the nav */
    var cur = 0;
    for (var s = 0; s < sectTops.length; s++) if (y + 150 >= sectTops[s]) cur = s;
    if (cur !== curSect) {
      curSect = cur;
      if (hudNum) hudNum.textContent = ('0' + (cur + 1)).slice(-2);
      if (hudWord) hudWord.textContent = SECT_LABELS[cur];
      var activeLink = null;
      for (var n = 0; n < navLinks.length; n++) {
        var on = navLinks[n].getAttribute('href') === '#' + SECT_IDS[cur];
        navLinks[n].classList.toggle('is-current', on);
        if (on) activeLink = navLinks[n];
      }
      navKeepCurrentInView(activeLink);
    }
    worldLastY = y;
  }
  /* One driver. Lenis (already in the stack) suppresses native scroll events,
     so a single rAF monitor re-reads the offset and paints only when it
     changed. Lenis's own scroll event now just pokes the monitor instead of
     running a second frame pass in the same tick. */
  var worldLastY = -1, worldQueued = false;
  function worldPoke() {
    if (worldQueued) return;
    worldQueued = true;
    window.requestAnimationFrame(function () { worldQueued = false; worldLoop(); });
  }
  function worldLoop() {
    var y = window.scrollY || window.pageYOffset || 0;
    if (y !== worldLastY) {
      worldLastY = y;
      try { worldFrame(); } catch (e) {}
    }
    window.requestAnimationFrame(worldLoop);
  }

  if (!worldReduced.matches) {
    worldRoot.classList.add('world-live');
    /* stagger the reveal list by position, no per-element CSS needed */
    var reveals = [].slice.call(document.querySelectorAll('.reveal'));
    for (var r = 0; r < reveals.length; r++) reveals[r].style.setProperty('--i', r);
    worldMeasure();
    worldFrame();
    window.addEventListener('resize', function () { worldMeasure(); worldLastY = -1; });
        /* content can settle after fonts/images load, so re-measure instead of
           trusting the first pass; the frame itself never reads layout again. */
        if (window.ResizeObserver) {
          var worldRO = 0;
          var worldRObs = new ResizeObserver(function () {
            clearTimeout(worldRO);
            worldRO = setTimeout(function () { worldMeasure(); worldLastY = -1; }, 200);
          });
          if (document.body) worldRObs.observe(document.body);
        }
        try {
          var worldLenis = window.__lenis || window.lenis;
          if (worldLenis && typeof worldLenis.on === 'function') {
            worldLenis.on('scroll', function () { worldPoke(); });
          }
        } catch (e) {}
    window.requestAnimationFrame(worldLoop);
    window.setTimeout(worldMeasure, 800);
    window.setTimeout(worldMeasure, 2400);
  }

  /* ---- boot screen: visible SKIP ---- */
  var bootSkip = document.getElementById('bootSkip');
  if (bootSkip) bootSkip.addEventListener('click', dismissBoot);

  /* ---- footer system keys ----
     In-page arm/confirm instead of window.confirm(): a native modal
     freezes the page (and reads as browser chrome, not FARREL.OS). */
  var shutEl = document.getElementById('shutdown');
  function worldWake() {
    worldRoot.classList.remove('is-shutting');
    worldRoot.removeAttribute('data-asleep');
  }
  function armKey(btn, label, run) {
    btn.addEventListener('click', function () {
      if (btn.getAttribute('data-armed') === '1') {
        btn.removeAttribute('data-armed');
        btn.textContent = label;
        run();
        return;
      }
      btn.setAttribute('data-armed', '1');
      btn.textContent = 'SURE?';
      window.setTimeout(function () {
        if (btn.getAttribute('data-armed') === '1') {
          btn.removeAttribute('data-armed');
          btn.textContent = label;
        }
      }, 2800);
    });
  }
  function systemReboot() {
    try { window.sessionStorage.removeItem('farrel-booted'); } catch (e) {}
    worldRoot.classList.add('is-shutting');
    window.setTimeout(worldWake, 620);
    window.setTimeout(function () { window.location.reload(); }, 640);
  }
  function systemShutdown() {
    worldRoot.classList.add('is-shutting');
    window.scrollTo(0, 0);
    if (shutEl) shutEl.focus();
  }
  function systemReset() {
    try { window.sessionStorage.clear(); window.localStorage.clear(); } catch (e) {}
    worldRoot.classList.add('is-shutting');
    window.setTimeout(function () { window.location.reload(); }, 400);
  }
  var rebootBtn = document.getElementById('rebootBtn');
  var shutdownBtn = document.getElementById('shutdownBtn');
  var resetBtn = document.getElementById('resetBtn');
  if (rebootBtn) armKey(rebootBtn, 'REBOOT', systemReboot);
  if (shutdownBtn) armKey(shutdownBtn, 'SHUT DOWN', systemShutdown);
  if (resetBtn) armKey(resetBtn, 'RESET SESSION', systemReset);
  if (shutEl) {
    shutEl.setAttribute('tabindex', '-1');
    shutEl.addEventListener('click', worldWake);
  }

  /* ---- STEP 5 harden: the taskbar nav scrolls instead of wrapping on
     narrow screens, so keep the current pill reachable and mark when
     there is nothing left to scroll (the fade is CSS-side). ---- */
  var navScrollEl = document.querySelector('.bar__nav');
  function navEdge() {
    if (!navScrollEl) return;
    var scrolled = navScrollEl.scrollWidth - navScrollEl.clientWidth;
    navScrollEl.classList.toggle('is-at-end', scrolled <= 2 || navScrollEl.scrollLeft >= scrolled - 2);
  }
  function navKeepCurrentInView(link) {
    if (!navScrollEl || !link) return;
    var scrolled = navScrollEl.scrollWidth - navScrollEl.clientWidth;
    if (scrolled <= 2) return;
    var linkLeft = link.getBoundingClientRect().left - navScrollEl.getBoundingClientRect().left + navScrollEl.scrollLeft;
    var target = linkLeft - (navScrollEl.clientWidth - link.offsetWidth) / 2;
    target = Math.max(0, Math.min(scrolled, target));
    if (Math.abs(target - navScrollEl.scrollLeft) < 4) return;
    if (navScrollEl.scrollTo) navScrollEl.scrollTo({ left: target, behavior: worldReduced.matches ? 'auto' : 'smooth' });
    else navScrollEl.scrollLeft = target;
  }
  if (navScrollEl) {
    navScrollEl.addEventListener('scroll', navEdge, { passive: true });
    window.addEventListener('resize', navEdge, { passive: true });
    navEdge();
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && worldRoot.classList.contains('is-shutting')) worldWake();
  });

})();
