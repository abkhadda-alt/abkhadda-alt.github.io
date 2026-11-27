// Generative ambient music: slow dreamy chords, soft chimes and a gentle wind.
// Everything is synthesized live with the Web Audio API, so there are no music rights to worry about.

const note = n => 440 * Math.pow(2, (n - 69) / 12);
// F maj9 → D m9 → B♭ maj7 → C add9 (MIDI numbers)
const CHORDS = [
  [41, 53, 57, 60, 64, 67],
  [38, 50, 53, 57, 60, 64],
  [46, 50, 53, 57, 62, 65],
  [36, 48, 55, 60, 62, 67],
];
const PENTA = [72, 74, 77, 79, 81, 84, 86, 89];

export function createMusic() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const master = ctx.createGain();
  master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);

  // reverb from a generated impulse
  const verb = ctx.createConvolver();
  const len = ctx.sampleRate * 5;
  const imp = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = imp.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  verb.buffer = imp;
  const wet = ctx.createGain(); wet.gain.value = 0.7;
  verb.connect(wet).connect(master);
  const dry = ctx.createGain(); dry.gain.value = 0.45;
  dry.connect(master);

  // pad filter with a slow "breathing" sweep
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass'; padFilter.frequency.value = 900; padFilter.Q.value = 0.4;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
  const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 450;
  lfo.connect(lfoAmt).connect(padFilter.frequency); lfo.start();
  padFilter.connect(dry); padFilter.connect(verb);

  function padNote(freq, t, dur) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.035, t + 3.5);
    g.gain.setValueAtTime(0.035, t + dur - 3);
    g.gain.linearRampToValueAtTime(0, t + dur + 2);
    g.connect(padFilter);
    for (const [type, det] of [['sine', -6], ['triangle', 5]]) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = freq; o.detune.value = det;
      o.connect(g); o.start(t); o.stop(t + dur + 2.2);
    }
  }

  function chime(midi, t, vol = 0.05) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = note(midi);
    o2.type = 'sine'; o2.frequency.value = note(midi) * 2.01;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    o.connect(g); o2.connect(g2).connect(g);
    g.connect(verb); g.connect(dry);
    o.start(t); o2.start(t); o.stop(t + 3.6); o2.stop(t + 3.6);
  }

  // soft wind / ocean bed
  const nbuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const nd = nbuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < nd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = last * 3.5; }
  const noise = ctx.createBufferSource(); noise.buffer = nbuf; noise.loop = true;
  const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 500;
  const ng = ctx.createGain(); ng.gain.value = 0.05;
  const nl = ctx.createOscillator(); nl.frequency.value = 0.08;
  const nla = ctx.createGain(); nla.gain.value = 0.03;
  nl.connect(nla).connect(ng.gain); nl.start();
  noise.connect(nf).connect(ng).connect(verb);
  noise.start();

  let chord = 0, nextChord = 0, nextChime = 0, timer = null, on = false, ducked = false;
  const BAR = 9;
  function schedule() {
    const now = ctx.currentTime;
    while (nextChord < now + 1) {
      CHORDS[chord % CHORDS.length].forEach(n => padNote(note(n), nextChord, BAR));
      chord++; nextChord += BAR;
    }
    while (nextChime < now + 1) {
      if (Math.random() < 0.7) chime(PENTA[Math.floor(Math.random() * PENTA.length)], nextChime, 0.03 + Math.random() * 0.03);
      nextChime += 1.6 + Math.random() * 3.2;
    }
  }

  return {
    start() {
      ctx.resume();
      if (!timer) {
        nextChord = ctx.currentTime + 0.1; nextChime = ctx.currentTime + 2;
        schedule(); timer = setInterval(schedule, 400);
      }
      this.setOn(true);
    },
    setOn(v) {
      on = v;
      this._apply(v ? 3 : 0.6);
    },
    // quietly fade the music out while one of my videos plays, and back in afterwards
    setDucked(v) {
      if (ducked === v) return;
      ducked = v;
      this._apply(v ? 0.8 : 2.5);
    },
    _apply(secs) {
      const t = ctx.currentTime;
      if (on && !ducked) ctx.resume();
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(on && !ducked ? 0.9 : 0, t + secs);
    },
    get on() { return on; },
    // little musical feedback for hovering / clicking planets
    blip(i) { if (on) chime(PENTA[i % PENTA.length], ctx.currentTime, 0.06); },
    arp(i) {
      if (!on) return;
      const t = ctx.currentTime;
      [0, 2, 4, 6].forEach((k, j) => chime(PENTA[(i + k) % PENTA.length] - (j === 0 ? 12 : 0), t + j * 0.09, 0.07));
    },
  };
}
