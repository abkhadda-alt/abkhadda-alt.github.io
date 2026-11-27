// Music for the works page when it's opened on its own (e.g. from a shared link).
// When it's opened on top of the planet page, the planet page plays the music instead.
import { createMusic } from './music.js';

if (!window.WORKS_EMBEDDED) {
  const btn = document.getElementById('music');
  let on = true;
  try { on = localStorage.getItem('college-music') !== 'off'; } catch (e) {}
  let music = null, videoPlaying = false;
  const paint = () => { btn.textContent = on ? '♪ Music on' : '♪ Music off'; btn.setAttribute('aria-pressed', on); };
  paint();
  // browsers only allow sound after a click or key press
  const start = () => {
    if (music) return;
    try { music = createMusic(); music.start(); music.setOn(on); music.setDucked(videoPlaying); } catch (e) { console.warn(e); }
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, start, { once: true, capture: true }));
  btn.addEventListener('click', () => {
    on = !on; paint();
    try { localStorage.setItem('college-music', on ? 'on' : 'off'); } catch (e) {}
    start(); music && music.setOn(on);
  });
  document.addEventListener('works-video', e => { videoPlaying = e.detail; music && music.setDucked(videoPlaying); });
}
