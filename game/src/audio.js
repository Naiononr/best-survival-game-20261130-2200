// Every sound in Embervale is synthesized with the Web Audio API — no audio
// files, no network. The mixer is lazy: it starts on the first user gesture
// (or the first call) and every call is safe when the browser has no audio.
let ctx = null;
let master = null;
let fireNodes = null;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensure();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g);
    g.connect(master);
    osc.start();
    osc.stop(c.currentTime + dur + 0.02);
  } catch {
    // Silence is better than a crash.
  }
}

function noiseBurst(dur, vol, filterFreq, type = 'lowpass') {
  const c = ensure();
  if (!c) return;
  try {
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
  } catch {
    // Silence is better than a crash.
  }
}

/** The crackle loop of a nearby campfire. Call with 0 to stop it. */
export function setFireLevel(level) {
  const c = ensure();
  if (!c) return;
  try {
    if (level <= 0) {
      if (fireNodes) {
        fireNodes.gain.gain.setTargetAtTime(0, c.currentTime, 0.2);
        const nodes = fireNodes;
        window.setTimeout(() => {
          try {
            nodes.src.stop();
          } catch {
            // Already stopped.
          }
        }, 600);
        fireNodes = null;
      }
      return;
    }
    if (!fireNodes) {
      const len = c.sampleRate * 2;
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02; // brown-ish noise
        data[i] = last * 3;
      }
      const src = c.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.6;
      const gain = c.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
      fireNodes = { src, gain };
    }
    fireNodes.gain.gain.setTargetAtTime(0.05 + level * 0.1, c.currentTime, 0.3);
  } catch {
    // Silence is better than a crash.
  }
}

/** One named effect. Unknown names are ignored, so a typo never crashes. */
export function playSfx(name) {
  switch (name) {
    case 'chop':
      noiseBurst(0.09, 0.5, 900);
      tone(140, 0.08, 'triangle', 0.3, 70);
      break;
    case 'mine':
      tone(1200, 0.05, 'square', 0.12, 500);
      noiseBurst(0.06, 0.35, 2400, 'highpass');
      break;
    case 'pickup':
      tone(660, 0.09, 'sine', 0.25, 990);
      break;
    case 'hit':
      noiseBurst(0.1, 0.5, 700);
      tone(180, 0.1, 'sawtooth', 0.2, 90);
      break;
    case 'kill':
      tone(320, 0.35, 'triangle', 0.3, 80);
      break;
    case 'hurt':
      tone(220, 0.25, 'square', 0.25, 90);
      break;
    case 'bite':
      noiseBurst(0.12, 0.5, 500);
      tone(160, 0.14, 'sawtooth', 0.3, 60);
      break;
    case 'growl':
      tone(75, 0.9, 'sawtooth', 0.22, 55);
      tone(110, 0.9, 'sawtooth', 0.12, 70);
      break;
    case 'eat':
      tone(300, 0.07, 'triangle', 0.3, 200);
      window.setTimeout(() => tone(260, 0.07, 'triangle', 0.3, 180), 90);
      break;
    case 'cook':
      tone(520, 0.12, 'sine', 0.25, 780);
      break;
    case 'craft':
      tone(440, 0.1, 'triangle', 0.25);
      window.setTimeout(() => tone(660, 0.12, 'triangle', 0.25), 110);
      break;
    case 'build':
      noiseBurst(0.12, 0.4, 800);
      tone(200, 0.14, 'triangle', 0.3, 320);
      break;
    case 'dawn':
      tone(392, 0.4, 'sine', 0.2, 523);
      window.setTimeout(() => tone(523, 0.5, 'sine', 0.2, 659), 180);
      break;
    case 'night':
      tone(220, 0.6, 'sine', 0.18, 165);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => window.setTimeout(() => tone(f, 0.35, 'triangle', 0.25), i * 160));
      break;
    case 'lose':
      [330, 262, 196].forEach((f, i) => window.setTimeout(() => tone(f, 0.4, 'triangle', 0.22), i * 200));
      break;
    default:
      break;
  }
}

/** A bird chirp (day) or a cricket (night), called on a slow random timer. */
export function playAmbience(night) {
  const c = ensure();
  if (!c) return;
  if (night) {
    tone(4200, 0.05, 'sine', 0.05);
    window.setTimeout(() => tone(4200, 0.05, 'sine', 0.04), 70);
    window.setTimeout(() => tone(3900, 0.05, 'sine', 0.04), 160);
  } else {
    const base = 2200 + Math.random() * 1200;
    tone(base, 0.09, 'sine', 0.07, base * 1.4);
    window.setTimeout(() => tone(base * 1.2, 0.08, 'sine', 0.06, base * 0.9), 120);
  }
}
