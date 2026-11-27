/* UI: reveal after the flyover, skip/replay, and the dossier panel. */
(() => {
  const body = document.body;
  const skipBtn = document.getElementById('skip');
  const dossier = document.getElementById('dossier');
  const tabs = [...dossier.querySelectorAll('[data-tab]')];
  const panes = [...dossier.querySelectorAll('[data-pane]')];
  const stamp = dossier.querySelector('.stamp');

  document.addEventListener('scene:reveal', () => {
    body.classList.remove('intro');
    body.classList.add('revealed');
  });
  document.addEventListener('scene:reset', () => {
    closeDossier();
    body.classList.remove('revealed');
    body.classList.add('intro');
  });

  skipBtn.addEventListener('click', () => window.Scene.skip());
  document.getElementById('replay').addEventListener('click', () => {
    window.Scene.replay();
    // restart the song from the top too (unless the visitor muted it)
    const bgm = document.getElementById('bgm');
    bgm.currentTime = 0;
    let muted = false;
    try { muted = localStorage.getItem('bgm-muted') === '1'; } catch (e) {}
    if (!muted) bgm.play().catch(() => {});
  });

  // ----- background music -----
  // Browsers block sound until the visitor interacts, so we try to play on load
  // and otherwise start on the first click / key press. The button mutes it.
  const bgm = document.getElementById('bgm');
  const soundBtn = document.getElementById('sound');
  const musicBox = document.getElementById('music');
  let muted = false;
  try { muted = localStorage.getItem('bgm-muted') === '1'; } catch (e) {}
  bgm.volume = 0.5;
  function paint() {
    const on = !bgm.paused && !muted;
    soundBtn.textContent = on ? '♪ Sound: on' : '♪ Sound: off';
    soundBtn.setAttribute('aria-pressed', on);
  }
  function tryPlay() {
    if (muted) return paint();
    bgm.play().then(paint).catch(paint);
  }
  let tried = false;
  function ready() {
    musicBox.hidden = false;
    if (!tried) { tried = true; tryPlay(); } else paint();
  }
  bgm.addEventListener('loadeddata', ready);
  bgm.addEventListener('play', paint);
  bgm.addEventListener('pause', paint);
  bgm.addEventListener('error', () => { musicBox.hidden = true; });
  if (bgm.readyState >= 2) ready();
  const kick = e => {
    if (e.target === soundBtn) return;
    if (bgm.paused) tryPlay();
  };
  addEventListener('pointerdown', kick);
  addEventListener('keydown', kick);
  soundBtn.addEventListener('click', () => {
    muted = !(bgm.paused || muted);
    try { localStorage.setItem('bgm-muted', muted ? '1' : '0'); } catch (e) {}
    if (muted) bgm.pause(); else tryPlay();
    paint();
  });

  // ----- resume: only show the button once the PDF exists -----
  const resumeBtn = document.getElementById('resume');
  fetch(resumeBtn.getAttribute('href'), { method: 'HEAD' })
    .then(r => { if (r.ok) resumeBtn.hidden = false; })
    .catch(() => {});

  // ----- dossier -----
  let lastFocus = null;
  function show(name) {
    tabs.forEach(t => t.setAttribute('aria-selected', t.dataset.tab === name));
    panes.forEach(p => p.hidden = p.dataset.pane !== name);
  }
  function openDossier(name) {
    lastFocus = document.activeElement;
    show(name);
    dossier.hidden = false;
    requestAnimationFrame(() => dossier.classList.add('open'));
    stamp.classList.remove('hit'); void stamp.offsetWidth; stamp.classList.add('hit');
    dossier.querySelector('.close').focus();
  }
  function closeDossier() {
    if (dossier.hidden) return;
    dossier.classList.remove('open');
    setTimeout(() => { dossier.hidden = true; }, 250);
    lastFocus && lastFocus.focus && lastFocus.focus();
  }

  document.querySelectorAll('[data-open]').forEach(b =>
    b.addEventListener('click', () => openDossier(b.dataset.open)));
  tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.tab)));
  dossier.querySelector('.close').addEventListener('click', closeDossier);
  dossier.querySelectorAll('[data-close]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closeDossier(); }));
  dossier.addEventListener('click', e => { if (e.target === dossier) closeDossier(); });
  // Coming back from a case study (index.html#work) skips straight to the work.
  if (location.hash === '#work') {
    window.Scene.skip();
    openDossier('ops');
    history.replaceState(null, '', location.pathname);
  }

  addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDossier();
    if ((e.key === ' ' || e.key === 'Enter') && body.classList.contains('intro') && e.target === body) window.Scene.skip();
  });
})();
