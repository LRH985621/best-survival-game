// Emberfall Vale — audio: a small WebAudio synth, no audio files.
// Every sound is a short oscillator blip, so the game needs no network
// and no assets. Audio only wakes up after the first user gesture.

export function createAudio() {
  return {
    ctx: null,
    enabled: true,
    master: null,
  };
}

// Call from a user gesture (key press / click) at least once.
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.16;
    audio.master.connect(audio.ctx.destination);
  } catch (err) {
    audio.ctx = null;
  }
}

function blip(audio, freq, dur, type, slideTo, delay) {
  if (!audio.ctx || !audio.enabled) return;
  try {
    const t0 = audio.ctx.currentTime + (delay || 0);
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (err) {
    // Sound is decoration; it must never break the game.
  }
}

export const sfx = {
  chop(audio) {
    blip(audio, 180, 0.09, 'square', 90);
  },
  treeFall(audio) {
    blip(audio, 120, 0.35, 'sawtooth', 40);
    blip(audio, 90, 0.3, 'triangle', 50, 0.08);
  },
  rockHit(audio) {
    blip(audio, 320, 0.06, 'square', 240);
    blip(audio, 520, 0.05, 'square', 380, 0.03);
  },
  pickup(audio) {
    blip(audio, 660, 0.08, 'sine', 880);
    blip(audio, 880, 0.1, 'sine', 1320, 0.07);
  },
  eat(audio) {
    blip(audio, 440, 0.07, 'sine', 330);
    blip(audio, 520, 0.07, 'sine', 390, 0.08);
  },
  craft(audio) {
    blip(audio, 523, 0.09, 'triangle');
    blip(audio, 659, 0.09, 'triangle', null, 0.09);
    blip(audio, 784, 0.14, 'triangle', null, 0.18);
  },
  fireIgnite(audio) {
    blip(audio, 220, 0.25, 'sawtooth', 440);
    blip(audio, 440, 0.2, 'sine', 660, 0.12);
  },
  hurt(audio) {
    blip(audio, 140, 0.22, 'sawtooth', 60);
  },
  wolfHit(audio) {
    blip(audio, 200, 0.12, 'sawtooth', 90);
  },
  wolfDie(audio) {
    blip(audio, 300, 0.4, 'sawtooth', 70);
  },
  growl(audio, distance) {
    // Quieter the further away the wolf is.
    if (!audio.ctx || !audio.enabled) return;
    const vol = Math.max(0.05, 1 - distance / 900);
    try {
      const t0 = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(70, t0);
      osc.frequency.linearRampToValueAtTime(95, t0 + 0.4);
      osc.frequency.linearRampToValueAtTime(60, t0 + 0.8);
      gain.gain.setValueAtTime(0.5 * vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.85);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(t0);
      osc.stop(t0 + 0.9);
    } catch (err) {
      // Ignore audio errors.
    }
  },
  dawn(audio) {
    blip(audio, 392, 0.15, 'sine');
    blip(audio, 523, 0.15, 'sine', null, 0.15);
    blip(audio, 659, 0.25, 'sine', null, 0.3);
  },
  death(audio) {
    blip(audio, 220, 0.5, 'triangle', 110);
    blip(audio, 165, 0.7, 'triangle', 82, 0.4);
  },
};
