// All of Emberhollow's sound is synthesised here with the Web Audio API: no audio files,
// no network. Short effects are tiny oscillator/noise envelopes; the ambience is a slow
// generative pluck over a warm pad, pentatonic by day and lower and sparser at night.
// The context is created on the first user gesture, so a page that only stages a
// screenshot stays silent.

const DAY_SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
const NIGHT_SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
const BASE_NOTE = 57; // A3

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createAudio() {
  let context = null;
  let master = null;
  let padGain = null;
  let musicTimer = 0;
  let pluckStep = 0;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      startPad();
      return true;
    } catch {
      return false;
    }
  }

  /** Two detuned triangle waves through a low-pass: the warm bed under everything. */
  function startPad() {
    padGain = context.createGain();
    padGain.gain.value = 0.05;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.connect(padGain);
    padGain.connect(master);
    for (const detune of [-4, 3]) {
      const osc = context.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = midiToFreq(45);
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start();
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type) {
    if (!ensure()) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = type || 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
    source.stop(now + dur);
  }

  function pluck(midi, vol) {
    tone(midiToFreq(midi), 0.9, 'sine', vol);
    tone(midiToFreq(midi) * 2, 0.35, 'triangle', vol * 0.25);
  }

  return {
    unlock() {
      ensure();
      if (context !== null && context.state === 'suspended') context.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    chop() {
      noise(0.09, 0.5, 900);
      tone(180, 0.08, 'square', 0.12, 90);
    },
    rockHit() {
      noise(0.07, 0.4, 2400, 'highpass');
      tone(120, 0.07, 'square', 0.1, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.22);
      tone(990, 0.14, 'sine', 0.18);
    },
    eat() {
      tone(320, 0.1, 'sine', 0.2, 520);
      tone(520, 0.12, 'sine', 0.16, 700);
    },
    build() {
      noise(0.16, 0.35, 500);
      tone(220, 0.16, 'triangle', 0.2, 330);
    },
    fireLit() {
      noise(0.5, 0.25, 1400);
      tone(392, 0.4, 'sine', 0.14, 523);
    },
    hurt() {
      tone(200, 0.22, 'sawtooth', 0.25, 70);
      noise(0.12, 0.3, 300);
    },
    wolfHit() {
      tone(160, 0.14, 'square', 0.2, 60);
      noise(0.1, 0.3, 700);
    },
    growl() {
      tone(72, 0.7, 'sawtooth', 0.16, 48);
      tone(96, 0.6, 'sawtooth', 0.1, 60);
    },
    howl() {
      tone(620, 1.1, 'sine', 0.1, 880);
      tone(930, 0.9, 'sine', 0.05, 1240);
    },
    dawn() {
      tone(523, 0.5, 'sine', 0.16);
      tone(659, 0.5, 'sine', 0.14);
      tone(784, 0.8, 'sine', 0.16);
    },
    dusk() {
      tone(392, 0.6, 'sine', 0.14, 330);
      tone(311, 0.9, 'sine', 0.12, 262);
    },
    gameOver() {
      tone(330, 0.5, 'triangle', 0.18, 311);
      tone(262, 0.7, 'triangle', 0.18, 233);
      tone(196, 1.2, 'triangle', 0.18, 175);
    },
    /** One generative step, called every frame: a sparse pluck, faster by day. */
    music(dt, isNight) {
      if (context === null) return;
      musicTimer -= dt;
      if (musicTimer > 0) return;
      musicTimer = isNight ? 1.5 : 0.85;
      const scale = isNight ? NIGHT_SCALE : DAY_SCALE;
      pluckStep += 1;
      const degree = (pluckStep * 3 + Math.floor(pluckStep / 5)) % scale.length;
      const octave = pluckStep % 8 === 6 ? 12 : 0;
      pluck(BASE_NOTE + scale[degree] + octave, isNight ? 0.05 : 0.09);
    },
  };
}
