// Procedural WebAudio: engine hum tracking throttle, polar wind, ring chimes,
// flare pops, and landing thuds. Starts only after the first user interaction.
export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let engineFilter = null;
  let windSource = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let started = false;

  function ensureStarted() {
    if (started) {
      if (ctx && ctx.state === "suspended") ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 52;
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = "square";
    engineOsc2.frequency.value = 26;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineOsc2.start();

    // Wind: looped filtered noise, louder with speed and in storms.
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // soften into a polar hush
      data[i] = last * 1.6;
    }
    windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 520;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSource.start();
    started = true;
  }

  function update(plane, inStorm) {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    const rpm = 46 + plane.throttle * 88 + plane.speed * 0.35;
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    engineOsc2.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    engineFilter.frequency.setTargetAtTime(340 + plane.throttle * 900, t, 0.1);
    engineGain.gain.setTargetAtTime(0.015 + plane.throttle * 0.075, t, 0.12);
    const windLevel = Math.min(0.16, plane.speed * 0.0016 + (inStorm ? 0.07 : 0));
    windGain.gain.setTargetAtTime(windLevel, t, 0.25);
    windFilter.frequency.setTargetAtTime(420 + plane.speed * 9 + (inStorm ? 260 : 0), t, 0.3);
  }

  function tone(freq, dur, type, gainValue, slideTo) {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, freq, gainValue) {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    const size = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t);
  }

  return {
    ensureStarted,
    update,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    get muted() {
      return muted;
    },
    ringChime(combo) {
      const base = 660 * Math.pow(1.059, Math.min(combo, 10));
      tone(base, 0.35, "sine", 0.16);
      tone(base * 1.5, 0.45, "sine", 0.1);
    },
    flarePop() {
      noiseBurst(0.18, 1800, 0.12);
      tone(320, 0.3, "triangle", 0.08, 90);
    },
    relightFanfare() {
      [523, 659, 784, 1046].forEach((f, i) =>
        setTimeout(() => tone(f, 0.5, "triangle", 0.14), i * 110)
      );
    },
    landingThud(hardness) {
      noiseBurst(0.28, 220, 0.1 + hardness * 0.22);
      tone(64, 0.3, "sine", 0.16 + hardness * 0.2, 38);
    },
    stallWarning() {
      tone(880, 0.14, "square", 0.045);
    },
    crash() {
      noiseBurst(0.9, 500, 0.4);
      tone(90, 0.9, "sawtooth", 0.2, 30);
    },
    click() {
      tone(740, 0.07, "triangle", 0.08);
    },
    featUnlock() {
      [784, 988, 1318].forEach((f, i) =>
        setTimeout(() => tone(f, 0.4, "sine", 0.12), i * 90)
      );
    },
  };
}
