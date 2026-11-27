/* Works page: filter by course (planet) and open each piece in a viewer. Content lives in works-data.js. */
(() => {
  const COURSES = window.COURSES || {};
  const WORKS = (window.WORKS || []).map((w, i) => ({ ...w, i }));
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const course = w => COURSES[w.course] || { name: 'Other', color: '#ffffff' };

  const params = new URLSearchParams(location.search);
  let active = COURSES[params.get('course')] ? params.get('course') : 'all';
  let shown = [];

  // filters: one chip per course that has work
  const filters = $('filters');
  const used = Object.keys(COURSES).filter(k => WORKS.some(w => w.course === k));
  filters.innerHTML = `<button data-c="all">All <span>(${WORKS.length})</span></button>` +
    used.map(k => `<button data-c="${k}" style="--c:${COURSES[k].color}"><i></i>${esc(COURSES[k].name)} <span>(${WORKS.filter(w => w.course === k).length})</span></button>`).join('');
  filters.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    active = b.dataset.c;
    const u = new URL(location); active === 'all' ? u.searchParams.delete('course') : u.searchParams.set('course', active);
    history.replaceState(null, '', u);
    render();
  });

  function render() {
    filters.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === active));
    shown = active === 'all' ? WORKS : WORKS.filter(w => w.course === active);
    $('heading').textContent = active === 'all' ? 'All works' : COURSES[active].name;
    $('intro').textContent = active === 'all'
      ? 'Every planet in the sky is a course. Pick one, or browse everything.'
      : `${shown.length} work${shown.length > 1 ? 's' : ''} from this planet.`;
    $('grid').innerHTML = shown.map((w, k) => `
      <li><button class="card" data-k="${k}" style="--c:${course(w).color}">
        <span class="thumb"><img src="${esc(w.thumb)}" alt="" loading="lazy">${w.type === 'video' ? '<span class="play">▶ Video</span>' : ''}</span>
        <span class="body"><b>${esc(w.title)}</b><small><i></i>${esc(course(w).name)}${w.date ? ' · ' + esc(w.date) : ''}</small></span>
      </button></li>`).join('');
  }

  // viewer
  const viewer = $('viewer');
  let cur = 0;
  function open(k) {
    cur = (k + shown.length) % shown.length;
    const w = shown[cur], c = course(w);
    viewer.style.setProperty('--c', c.color);
    const pics = [w.file, ...(w.gallery || [])];
    const media = $('vMedia');
    media.classList.toggle('has-scenes', !!(w.type === 'video' && w.chapters));
    media.innerHTML = w.type === 'video'
      ? `<video id="vVideo" src="${esc(w.file)}" poster="${esc(w.thumb)}" controls playsinline preload="metadata"></video>` +
        (w.chapters ? `<div class="scenes-bar">
            <button class="step" data-step="-1" aria-label="Previous scene">‹</button>
            <ol class="scenes" aria-label="Scenes: click one to jump to it">${w.chapters.map((ch, j) =>
              `<li><button data-t="${ch.t}" aria-label="Scene ${j + 1}, ${fmt(ch.t)}"><img src="${esc(ch.thumb)}" alt=""><span>${fmt(ch.t)}</span></button></li>`).join('')}</ol>
            <button class="step" data-step="1" aria-label="Next scene">›</button>
          </div>` : '')
      : `<img id="vMain" src="${esc(w.file)}" alt="${esc(w.title)}">` +
        (pics.length > 1 ? `<div class="views" aria-label="More views">${pics.map((p, j) =>
          `<button data-src="${esc(p)}" aria-label="View ${j + 1} of ${pics.length}" aria-pressed="${j === 0}"><img src="${esc(p)}" alt=""></button>`).join('')}</div>` : '');
    $('vCourse').textContent = c.name;
    $('vTitle').textContent = w.title;
    $('vMeta').innerHTML = [['Date', w.date], ['Medium', w.medium]].filter(([, v]) => v)
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
    $('vDesc').textContent = w.description || '';
    $('vPrev').hidden = $('vNext').hidden = shown.length < 2;
    if (!viewer.open) viewer.showModal();
  }
  $('grid').addEventListener('click', e => { const b = e.target.closest('.card'); if (b) open(+b.dataset.k); });
  const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  // scene strip: jump to a scene, step between scenes, and highlight the one that's playing
  function sceneTimes() { return [...$('vMedia').querySelectorAll('[data-t]')].map(b => +b.dataset.t); }
  function jump(t) { const v = $('vVideo'); if (!v) return; v.currentTime = t; v.play().catch(() => {}); }
  $('vMedia').addEventListener('timeupdate', e => {
    if (e.target.id !== 'vVideo') return;
    const t = e.target.currentTime, btns = [...$('vMedia').querySelectorAll('[data-t]')];
    let on = 0; btns.forEach((b, i) => { if (t >= +b.dataset.t - 0.05) on = i; });
    btns.forEach((b, i) => {
      const was = b.getAttribute('aria-current') === 'true';
      b.setAttribute('aria-current', i === on);
      if (i === on && !was) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    });
  }, true);
  function stepScene(dir) {
    const v = $('vVideo'), ts = sceneTimes(); if (!v || !ts.length) return;
    const t = v.currentTime;
    let i = ts.findIndex((x, j) => t >= x - 0.05 && (j === ts.length - 1 || t < ts[j + 1] - 0.05));
    // "previous" goes to the start of this scene first, unless we're right at its start
    if (dir < 0 && t - ts[i] > 1.5) return jump(ts[i]);
    jump(ts[Math.max(0, Math.min(ts.length - 1, i + dir))]);
  }
  $('vMedia').addEventListener('click', e => {
    const s = e.target.closest('[data-t]'); if (s) return jump(+s.dataset.t);
    const st = e.target.closest('[data-step]'); if (st) return stepScene(+st.dataset.step);
    const b = e.target.closest('[data-src]'); if (!b) return;
    $('vMain').src = b.dataset.src;
    $('vMedia').querySelectorAll('[data-src]').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  $('vPrev').addEventListener('click', () => open(cur - 1));
  $('vNext').addEventListener('click', () => open(cur + 1));
  $('vClose').addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => { $('vMedia').innerHTML = ''; });
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  addEventListener('keydown', e => {
    if (!viewer.open) return;
    // keys for scenes: [ and ] (or , and .) jump between scenes
    if (e.key === ']' || e.key === '.') { e.preventDefault(); return stepScene(1); }
    if (e.key === '[' || e.key === ',') { e.preventDefault(); return stepScene(-1); }
    if (e.target.closest && e.target.closest('video, .scenes-bar')) return; // let the video use the arrow keys to seek
    if (e.key === 'ArrowLeft') open(cur - 1);
    if (e.key === 'ArrowRight') open(cur + 1);
  });

  /* ---- music: keep the planet's music going, and hush it while one of my videos plays ---- */
  const embedded = params.get('embedded') === '1';   // opened on top of the 3D planet page
  window.WORKS_EMBEDDED = embedded;
  const tell = msg => { if (embedded) parent.postMessage(msg, location.origin); };
  let playing = false;
  const setPlaying = v => {
    if (v === playing) return;
    playing = v;
    tell({ type: 'video', playing: v });
    document.dispatchEvent(new CustomEvent('works-video', { detail: v }));
  };
  $('vMedia').addEventListener('play', e => { if (e.target.tagName === 'VIDEO') setPlaying(true); }, true);
  ['pause', 'ended'].forEach(ev => $('vMedia').addEventListener(ev, e => { if (e.target.tagName === 'VIDEO') setPlaying(false); }, true));
  viewer.addEventListener('close', () => setPlaying(false));

  if (embedded) {
    // "Back to the planet" just closes this page, so the music never restarts
    document.querySelector('.back').addEventListener('click', e => { e.preventDefault(); tell({ type: 'close-works' }); });
    const btn = $('music');
    const paint = on => { btn.textContent = on ? '♪ Music on' : '♪ Music off'; btn.setAttribute('aria-pressed', on); };
    btn.addEventListener('click', () => tell({ type: 'music-toggle' }));
    addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.type === 'music-state') paint(e.data.on); });
    tell({ type: 'music-query' });
  }

  render();
})();
