// One job: every sound the game makes, synthesised in WebAudio — no audio files.
// The context is created on the first user gesture (browsers demand it) and every
// call before that is a silent no-op, so headless screenshot runs stay quiet.
export function createSounds() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** A burst of filtered noise — the raw material for thuds, cracks and booms. */
  function noiseBurst(duration, filterFreq, gainValue, type = 'lowpass') {
    if (!ctx || muted) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start();
  }

  /** A short pitched blip that slides from `from` to `to` Hz. */
  function blip(from, to, duration, gainValue, type = 'sine') {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), ctx.currentTime + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  }

  return {
    ensure,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Wood on wood when a part lands. Louder with the impact. */
    thunk(strength = 0.5) {
      noiseBurst(0.09, 320, Math.min(0.6, 0.15 + strength * 0.45));
      blip(140, 70, 0.08, 0.12);
    },
    /** A weld snapping. */
    crack() {
      noiseBurst(0.06, 2400, 0.4, 'bandpass');
      blip(900, 300, 0.05, 0.15, 'square');
    },
    /** A powder keg going off. */
    boom() {
      noiseBurst(0.7, 160, 0.9);
      blip(120, 28, 0.6, 0.5);
    },
    /** A balloon popping. */
    pop() {
      noiseBurst(0.08, 3000, 0.5, 'highpass');
      blip(700, 180, 0.1, 0.25, 'triangle');
    },
    /** A challenge completed: a little rising arpeggio. */
    chime() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => blip(freq, freq, 0.35, 0.22, 'triangle'), i * 90);
      });
    },
    /** A cannon firing. */
    fire() {
      noiseBurst(0.18, 500, 0.5);
      blip(220, 60, 0.16, 0.3, 'sawtooth');
    },
    /** A rocket lighting. */
    launch() {
      noiseBurst(0.4, 900, 0.25, 'bandpass');
      blip(180, 420, 0.35, 0.12, 'sawtooth');
    },
  };
}
