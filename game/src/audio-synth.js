// Audio: every sound is synthesized with WebAudio oscillators and noise,
// no audio files. The engine is a sawtooth whose pitch follows kart speed;
// a light harbor-pop loop (marimba-ish plucks over a soft bass) plays while
// racing. Nothing starts until the first user interaction, as browsers ask.

const MUSIC_CHORDS = [
  [261.6, 329.6, 392.0], // C
  [220.0, 261.6, 329.6], // Am
  [174.6, 220.0, 261.6], // F
  [196.0, 246.9, 392.0], // G
];
const MUSIC_MELODY = [523.3, 659.3, 784.0, 659.3, 880.0, 784.0, 659.3, 587.3];

export function createAudioSynth() {
  let context = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let musicTimer = null;
  let musicStep = 0;
  let muted = false;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    context = new AudioCtor();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(context.destination);

    engineOsc = context.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const engineFilter = context.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 620;
    engineGain = context.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();
    return true;
  }

  function tone(freq, duration, type = 'sine', volume = 0.2, slideTo = null, delay = 0) {
    if (!context) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function noiseBurst(duration, volume, filterFreq) {
    if (!context) return;
    const frames = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(master);
    source.start();
  }

  function playMusicStep() {
    if (!context || muted) return;
    const bar = Math.floor(musicStep / 8) % MUSIC_CHORDS.length;
    const stepInBar = musicStep % 8;
    if (stepInBar === 0) {
      tone(MUSIC_CHORDS[bar][0] / 2, 1.5, 'triangle', 0.16);
      MUSIC_CHORDS[bar].forEach((freq) => tone(freq, 1.4, 'sine', 0.045));
    }
    if (stepInBar % 2 === 0) {
      tone(MUSIC_MELODY[(musicStep / 2) % MUSIC_MELODY.length], 0.32, 'triangle', 0.09);
    }
    musicStep += 1;
  }

  return {
    unlock() {
      if (ensureContext() && !musicTimer) {
        musicTimer = setInterval(playMusicStep, 240);
      }
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.55;
    },
    isMuted() {
      return muted;
    },
    updateEngine(speedRatio, drifting, racing) {
      if (!context || !engineOsc) return;
      const target = racing ? 55 + speedRatio * 190 + (drifting ? 26 : 0) : 0;
      engineOsc.frequency.setTargetAtTime(Math.max(40, target), context.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(racing ? 0.035 + speedRatio * 0.05 : 0, context.currentTime, 0.09);
    },
    play(name) {
      if (!context) return;
      if (name === 'count') tone(440, 0.18, 'square', 0.14);
      else if (name === 'go') tone(880, 0.5, 'square', 0.18, 1320);
      else if (name === 'pickup') {
        tone(784, 0.12, 'triangle', 0.18);
        tone(1174.7, 0.2, 'triangle', 0.18, null, 0.09);
      } else if (name === 'token') tone(1568, 0.14, 'sine', 0.12, 2093);
      else if (name === 'boost') {
        noiseBurst(0.55, 0.22, 900);
        tone(220, 0.55, 'sawtooth', 0.08, 660);
      } else if (name === 'drift-ready') tone(1318.5, 0.16, 'triangle', 0.14, 1760);
      else if (name === 'spin') tone(720, 0.7, 'square', 0.13, 140);
      else if (name === 'bump') noiseBurst(0.16, 0.24, 300);
      else if (name === 'shield') tone(523.3, 0.35, 'sine', 0.16, 1046.5);
      else if (name === 'splash') noiseBurst(0.4, 0.2, 500);
      else if (name === 'lap') {
        tone(659.3, 0.16, 'triangle', 0.16);
        tone(987.8, 0.26, 'triangle', 0.16, null, 0.13);
      } else if (name === 'finish') {
        [523.3, 659.3, 784.0, 1046.5].forEach((freq, i) => tone(freq, 0.42, 'triangle', 0.18, null, i * 0.16));
      }
    },
  };
}
