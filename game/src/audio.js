// audio.js — procedural WebAudio: engine hum, wind rush, ring chime, flare pop.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, enabled = false;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 72;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 900;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      noise.connect(band).connect(windGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch { return false; }
  }

  return {
    toggle() {
      enabled = !enabled;
      if (enabled && ensure() && ctx.state === 'suspended') ctx.resume();
      if (!enabled && engineGain) { engineGain.gain.value = 0; windGain.gain.value = 0; }
      return enabled;
    },
    get enabled() { return enabled; },
    update(plane, storm) {
      if (!enabled || !ctx) return;
      engine.frequency.value = 54 + plane.throttle * 88 + plane.speed * 0.08;
      engineGain.gain.value = 0.028 + plane.throttle * 0.05;
      windGain.gain.value = 0.008 + (plane.speed / 300) * 0.05 + storm * 0.06;
    },
    chime(good = true) {
      if (!enabled || !ensure()) return;
      const notes = good ? [880, 1318] : [220, 165];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.11);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.11 + 0.42);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.11); o.stop(ctx.currentTime + i * 0.11 + 0.45);
      });
    },
  };
}
