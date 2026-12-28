/* Asah Pro site: "Hear it" on the Plugins page. Each plugin gets a short demo, built for this page from
   standard browser sound: a sample voice, music made here in the page, and noise or room echo where the
   plugin takes them away. The knobs change it as it plays; Before and After compares. This is a sketch of
   each idea, not the plugins themselves (those come with the apps). window.AsahHear.show(host, id) */
(() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const LOOP = 10;              // seconds every sample lasts, so they stay together
  let ac = null, booting = null, B = {}, now = null;

  // ---------- samples, made once ----------
  const db = (d) => Math.pow(10, d / 20);
  function buf(ch, secs, fill) { const b = ac.createBuffer(ch, Math.round(secs * ac.sampleRate), ac.sampleRate); for (let c = 0; c < ch; c++) fill(b.getChannelData(c), c, ac.sampleRate); return b; }
  function impulse(secs, decay, bright) {
    return buf(2, secs, (d, c, sr) => { let lp = 0; const a = bright; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += a * ((Math.random() * 2 - 1) - lp); d[i] = lp * Math.exp(-t * decay) * (t < 0.01 ? t / 0.01 : 1); } });
  }
  async function render(ch, secs, build) { const o = new OfflineAudioContext(ch, Math.round(secs * ac.sampleRate), ac.sampleRate); build(o); return o.startRendering(); }

  async function music(only) {          // 96 bpm: 16 beats = 10 s. C, Am, F, G
    return render(2, LOOP, (o) => {
      const out = o.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 3; out.connect(o.destination);
      const beat = 60 / 96, chords = [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]], hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
      const pan = (x) => { const p = o.createStereoPanner(); p.pan.value = x; p.connect(out); return p; };
      if (!only || only === 'pad') chords.forEach((ch, bar) => ch.forEach((m, k) => {
        for (const det of [-7, 7]) {
          const s = o.createOscillator(), f = o.createBiquadFilter(), g = o.createGain(), t = bar * 4 * beat;
          s.type = 'sawtooth'; s.frequency.value = hz(m + 12); s.detune.value = det; f.type = 'lowpass'; f.frequency.value = 1500;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.25); g.gain.setValueAtTime(0.035, t + 4 * beat - 0.15); g.gain.linearRampToValueAtTime(0, t + 4 * beat);
          s.connect(f).connect(g).connect(pan(det < 0 ? -0.6 + k * 0.1 : 0.6 - k * 0.1)); s.start(t); s.stop(t + 4 * beat);
        }
      }));
      if (!only || only === 'pad') chords.forEach((ch, bar) => { for (let e = 0; e < 8; e++) {
        const t = (bar * 4 + e / 2) * beat, s = o.createOscillator(), g = o.createGain();
        s.type = 'triangle'; s.frequency.value = hz(ch[0] - 12); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.48);
        s.connect(g).connect(pan(0)); s.start(t); s.stop(t + beat / 2);
      } });
      const noise = buf(1, 0.5, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
      if (!only || only === 'drums') for (let b = 0; b < 16; b++) {
        const t = b * beat;
        if (b % 2 === 0) { const s = o.createOscillator(), g = o.createGain(); s.frequency.setValueAtTime(140, t); s.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); s.connect(g).connect(pan(0)); s.start(t); s.stop(t + 0.4); }
        if (b % 4 === 1 || b % 4 === 3) { const s = o.createBufferSource(), f = o.createBiquadFilter(), g = o.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7; g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); s.connect(f).connect(g).connect(pan(0.05)); s.start(t); }
        for (const h of [0, 0.5]) { const s = o.createBufferSource(), f = o.createBiquadFilter(), g = o.createGain(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(0.16, t + h * beat); g.gain.exponentialRampToValueAtTime(0.001, t + h * beat + 0.05); s.connect(f).connect(g).connect(pan(0.3)); s.start(t + h * beat); }
      }
    });
  }
  async function boot() {
    ac = new AC();
    await ac.audioWorklet.addModule('/assets/plugin-demo-worklet.js');
    const raw = await ac.decodeAudioData(await (await fetch('/assets/audio/voice.mp3')).arrayBuffer());
    const at = 0.6;                       // the voice in a 10-second loop, with quiet after it
    B.voice = await render(1, LOOP, (o) => { const s = o.createBufferSource(); s.buffer = raw; s.connect(o.destination); s.start(at); });
    const uneven = [0, -11, 4, -15, -2, 3, -9, 0];   // a voice that drifts near and far from the mic
    B.uneven = await render(1, LOOP, (o) => { const s = o.createBufferSource(), g = o.createGain(); s.buffer = raw; uneven.forEach((d, k) => g.gain.setTargetAtTime(db(d), at + k * raw.duration / uneven.length, 0.05)); s.connect(g).connect(o.destination); s.start(at); });
    B.room = await render(2, LOOP, (o) => { const s = o.createBufferSource(), c = o.createConvolver(); c.normalize = false; c.buffer = impulse(2.6, 2.3, 0.35); s.buffer = raw; const g = o.createGain(); g.gain.value = 0.32; s.connect(c).connect(g).connect(o.destination); s.start(at); });
    B.music = await music(); B.drums = await music('drums'); B.pad = await music('pad');
    B.noise = buf(2, LOOP, (d) => { let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.997 * b0 + 0.029 * w; b1 = 0.985 * b1 + 0.032 * w; b2 = 0.95 * b2 + 0.048 * w; d[i] = (b0 + b1 + b2 + w * 0.05) * 0.5; } });
    B.hum = buf(2, LOOP, (d, c, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = 0.05 * Math.sin(2 * Math.PI * 50 * t) + 0.03 * Math.sin(2 * Math.PI * 100 * t) + 0.02 * Math.sin(2 * Math.PI * 150 * t); } });
    B.clicks = buf(1, LOOP, (d, c, sr) => { for (let k = 0; k < 26; k++) { const i0 = Math.floor(Math.random() * (d.length - 200)), a = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.4); for (let i = 0; i < 40; i++) d[i0 + i] += a * Math.exp(-i / 6); } });
    B.rumble = buf(1, LOOP, (d) => { let l = 0; for (let i = 0; i < d.length; i++) { l += 0.004 * ((Math.random() * 2 - 1) - l); d[i] = l * 9; } });
  }

  // ---------- building blocks ----------
  const G = (v = 1) => { const g = ac.createGain(); g.gain.value = v; return g; };
  const F = (type, f, gain = 0, q = 0.707) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; b.Q.value = q; return b; };
  const C = (th, ratio, att = 0.01, rel = 0.2, knee = 6) => { const c = ac.createDynamicsCompressor(); c.threshold.value = th; c.ratio.value = ratio; c.attack.value = att; c.release.value = rel; c.knee.value = knee; return c; };
  const R = (secs, decay, bright) => { const c = ac.createConvolver(); c.buffer = impulse(secs, decay, bright); return c; };
  const W = () => { const w = ac.createWaveShaper(); w.oversample = '2x'; return w; };
  const drive = (w, amt) => { const k = 1 + amt * 24, n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } w.curve = c; };
  const line = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
  const ramp = (p, v) => p.setTargetAtTime(v, ac.currentTime, 0.03);
  const worklet = (mode, v, inputs = 1) => new AudioWorkletNode(ac, 'asah-demo', { numberOfInputs: inputs, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { mode, v } });
  const sendTo = (node, ...outs) => outs.forEach((o) => node.connect(o));

  // ---------- each plugin's demo ----------
  // s: the samples playing (a gain each), dry/wet: where Before and After go. Returns set(values) for the knobs.
  const K = (id, label, min, max, def, unit = '', step = 0) => ({ id, label, min, max, def, unit, step });
  const pct = (id, label, def) => K(id, label, 0, 100, def, '%');
  const plain = (s, dry, ...names) => names.forEach((n) => s[n].connect(dry));
  const fx = (dry, wet, src, chainIn, chainOut) => { src.connect(dry); src.connect(chainIn); chainOut.connect(wet); };

  const DEMO = {
    // Clean up
    'asah.denoise': { say: 'A voice in a noisy room.', play: { voice: 1, noise: 0.5, hum: 0.6 }, knobs: [pct('amount', 'Amount', 80)],
      make(s, dry, wet) { plain(s, dry, 'voice', 'noise', 'hum'); const n = G(), h = G(); s.voice.connect(line(F('highpass', 80), wet)); s.noise.connect(n).connect(wet); s.hum.connect(h).connect(wet); return (v) => { const a = v.amount / 100; ramp(n.gain, Math.pow(1 - a, 2.2)); ramp(h.gain, Math.pow(1 - a, 3)); }; } },
    'asah.clearroom': { say: 'A voice in a big, echoey hall.', play: { voice: 1, room: 1 }, knobs: [pct('amount', 'Amount', 85)],
      make(s, dry, wet) { plain(s, dry, 'voice', 'room'); s.voice.connect(wet); const r = G(); s.room.connect(r).connect(wet); return (v) => ramp(r.gain, Math.pow(1 - v.amount / 100, 1.6)); } },
    'asah.dereverb': { say: 'A voice in an echoey room.', play: { voice: 1, room: 0.7 }, knobs: [pct('amount', 'Amount', 70)],
      make(s, dry, wet) { plain(s, dry, 'voice', 'room'); s.voice.connect(wet); const r = G(), t = F('lowpass', 20000); s.room.connect(t).connect(r).connect(wet); return (v) => { const a = v.amount / 100; ramp(r.gain, 1 - a * 0.85); ramp(t.frequency, 20000 - a * 17000); }; } },
    'asah.repair': { say: 'A voice with clicks and mains hum.', play: { voice: 1, clicks: 1, hum: 1 }, knobs: [pct('clicks', 'Clicks', 90), pct('hum', 'Hum', 90)],
      make(s, dry, wet) { plain(s, dry, 'voice', 'clicks', 'hum'); s.voice.connect(wet); const c = G(), h = G(); s.clicks.connect(c).connect(wet); s.hum.connect(h).connect(wet); return (v) => { ramp(c.gain, 1 - v.clicks / 100); ramp(h.gain, Math.pow(1 - v.hum / 100, 2)); }; } },
    'asah.clean': { say: 'A voice with rumble, room and hiss, and an uneven level.', play: { uneven: 1, rumble: 1, room: 0.5, noise: 0.25 }, knobs: [pct('clean', 'Clean-up', 75)],
      make(s, dry, wet) {
        plain(s, dry, 'uneven', 'rumble', 'room', 'noise');
        const hp = F('highpass', 20), cmp = C(-20, 1), mk = G(), r = G(), n = G(); line(s.uneven, hp, cmp, mk, wet); s.rumble.connect(hp); s.room.connect(r).connect(wet); s.noise.connect(n).connect(wet);
        return (v) => { const a = v.clean / 100; ramp(hp.frequency, 20 + a * 100); ramp(cmp.ratio, 1 + a * 5); ramp(cmp.threshold, -10 - a * 18); ramp(mk.gain, db(a * 7)); ramp(r.gain, 1 - a * 0.8); ramp(n.gain, 1 - a * 0.85); };
      } },
    'asah.gate': { say: 'A voice over steady noise. Listen in the gaps.', play: { voice: 1, noise: 0.45 }, knobs: [K('thr', 'Threshold', -60, -10, -32, ' dB'), pct('range', 'Range', 90)],
      make(s, dry, wet) { plain(s, dry, 'voice', 'noise'); const sum = G(), g = worklet('gate', { thr: 0.03, floor: 0.1 }); s.voice.connect(sum); s.noise.connect(sum); sum.connect(g).connect(wet); return (v) => g.port.postMessage({ thr: db(v.thr), floor: 1 - v.range / 100 }); } },
    'asah.deesser': { say: 'A voice with sharp "s" sounds.', play: { voice: 1 }, knobs: [pct('amount', 'Amount', 70)],
      make(s, dry, wet) {
        const harsh = F('highshelf', 5500, 11); s.voice.connect(harsh); harsh.connect(dry);
        const lo = F('lowpass', 5000, 0, 0.5), hi = F('highpass', 5000, 0, 0.5), c = C(-30, 1, 0.001, 0.06, 0); harsh.connect(lo).connect(wet); line(harsh, hi, c, G(-1), wet);
        return (v) => { const a = v.amount / 100; ramp(c.ratio, 1 + a * 19); ramp(c.threshold, -18 - a * 30); };
      } },
    'asah.roomtone': { say: 'A voice with hard cuts to dead silence.', play: { voice: 1, noise: 0.18 }, knobs: [pct('fill', 'Fill', 100)],
      make(s, dry, wet) { const gap = worklet('gate', { thr: 0.02, floor: 0 }, 2); s.noise.connect(gap, 0, 0); s.voice.connect(gap, 0, 1); gap.connect(dry); s.voice.connect(dry); s.voice.connect(wet); const f = G(); s.noise.connect(f).connect(wet); return (v) => ramp(f.gain, v.fill / 100); } },
    // Voice
    'asah.voice': { say: 'A plain voice, straight from the mic.', play: { voice: 1 }, knobs: [pct('polish', 'Polish', 70), pct('space', 'Space', 30)],
      make(s, dry, wet) {
        s.voice.connect(dry);
        const hp = F('highpass', 90), pres = F('peaking', 3200, 0, 0.8), air = F('highshelf', 10000), c = C(-20, 1, 0.005, 0.15), w = W(), mk = G(), rv = R(1.6, 3.5, 0.5), send = G(0);
        line(s.voice, hp, pres, air, c, w, mk, wet); mk.connect(send); send.connect(rv).connect(wet);
        return (v) => { const a = v.polish / 100; ramp(pres.gain, a * 4); ramp(air.gain, a * 4); ramp(c.ratio, 1 + a * 3); ramp(mk.gain, db(a * 5)); drive(w, a * 0.08); ramp(send.gain, v.space / 100 * 0.5); };
      } },
    'asah.even': { say: 'A voice that drifts near and far from the mic.', play: { uneven: 1 }, knobs: [pct('amount', 'Amount', 90)],
      make(s, dry, wet) { s.uneven.connect(dry); const l = worklet('level', { target: 0.08, amount: 0.9 }), c = C(-12, 4, 0.003, 0.1); line(s.uneven, l, c, wet); return (v) => l.port.postMessage({ amount: v.amount / 100 }); } },
    'asah.rider': { say: 'A drifting voice over music.', play: { uneven: 1, music: 0.25 }, knobs: [pct('amount', 'Ride', 85)],
      make(s, dry, wet) { plain(s, dry, 'uneven', 'music'); s.music.connect(wet); const l = worklet('level', { target: 0.1, amount: 0.85 }); line(s.uneven, l, wet); return (v) => l.port.postMessage({ amount: v.amount / 100 }); } },
    'asah.tune': { say: 'A sung line that drifts off the notes.', play: { pad: 0.35 }, melody: true, knobs: [pct('amount', 'Correction', 100)],
      make(s, dry, wet, m) { plain(s, dry, 'pad'); s.pad.connect(wet); m.off.connect(dry); m.fixed.connect(wet); return (v) => { m.amount = v.amount / 100; }; } },
    'asah.match': { say: 'A voice on a cheap laptop mic.', play: { voice: 1 }, knobs: [pct('amount', 'Amount', 90)],
      make(s, dry, wet) {
        const lap = line(s.voice, F('highpass', 280), F('peaking', 1600, 7, 1.2), F('lowpass', 6500)); lap.connect(dry);
        const lo = F('lowshelf', 250), mid = F('peaking', 1600, 0, 1.2), hi = F('highshelf', 6000); line(lap, lo, mid, hi, wet);
        return (v) => { const a = v.amount / 100; ramp(lo.gain, a * 12); ramp(mid.gain, -a * 6); ramp(hi.gain, a * 9); };
      } },
    'asah.voicefx': { say: 'A plain voice.', play: { voice: 1 }, knobs: [K('kind', 'Character', 0, 6, 0, '', 1), pct('blend', 'Blend', 100)], names: ['Phone', 'Radio', 'Walkie-talkie', 'Megaphone', 'Robot', 'Monster', 'Small'],
      make(s, dry, wet, m) {
        s.voice.connect(dry); const out = G(), keep = G(0); s.voice.connect(keep).connect(wet); out.connect(wet);
        const sh = (amt) => { const w = W(); drive(w, amt); return w; };
        const ring = G(0), osc = ac.createOscillator(); osc.frequency.value = 60; osc.connect(ring.gain); osc.start(); m.stops.push(osc);
        const branches = [
          line(s.voice, F('highpass', 400), F('lowpass', 3200), sh(0.15), G(1.4)),
          line(s.voice, F('highpass', 500), F('peaking', 1800, 6, 1), F('lowpass', 4500), sh(0.3), G(1.1)),
          line(s.voice, F('highpass', 700), F('lowpass', 2600), sh(0.7), G(0.9)),
          line(s.voice, F('highpass', 600), F('peaking', 2200, 10, 1.4), F('lowpass', 5000), sh(0.45), G(0.8)),
          line(s.voice, ring, F('highpass', 120), G(1.6)),
          line(m.extra('voice', 0.78), F('lowshelf', 200, 6), G(1.2)),
          line(m.extra('voice', 1.35), F('highpass', 200), G(1.1))
        ].map((n) => { const g = G(0); n.connect(g).connect(out); return g; });
        return (v) => { const b = v.blend / 100; branches.forEach((g, k) => ramp(g.gain, k === Math.round(v.kind) ? b : 0)); ramp(keep.gain, 1 - b); };
      } },
    // Tone
    'asah.eq': { say: 'A voice over music.', play: { voice: 0.9, music: 0.45 }, knobs: [K('low', 'Low', -12, 12, 0, ' dB'), K('mid', 'Mid', -12, 12, 0, ' dB'), K('high', 'High', -12, 12, 4, ' dB')],
      make(s, dry, wet) { plain(s, dry, 'voice', 'music'); const lo = F('lowshelf', 160), mid = F('peaking', 1200, 0, 0.9), hi = F('highshelf', 6500), sum = G(); s.voice.connect(sum); s.music.connect(sum); line(sum, lo, mid, hi, wet); return (v) => { ramp(lo.gain, v.low); ramp(mid.gain, v.mid); ramp(hi.gain, v.high); }; } },
    'asah.dyneq': { say: 'A boomy voice that gets boomier on some words.', play: { uneven: 1 }, knobs: [pct('amount', 'Amount', 75)],
      make(s, dry, wet) {
        const boom = F('lowshelf', 260, 10); s.uneven.connect(boom).connect(dry);
        const lo = F('lowpass', 320, 0, 0.5), hi = F('highpass', 320, 0, 0.5), c = C(-20, 1, 0.005, 0.12, 3); line(boom, lo, c, wet); line(boom, hi, G(-1), wet);
        return (v) => { const a = v.amount / 100; ramp(c.ratio, 1 + a * 9); ramp(c.threshold, -14 - a * 26); };
      } },
    'asah.passive': { say: 'Music, straight from the mix.', play: { music: 0.7 }, knobs: [K('low', 'Low boost', 0, 10, 4, ' dB'), K('high', 'High boost', 0, 10, 4, ' dB')],
      make(s, dry, wet) { s.music.connect(dry); const lo = F('lowshelf', 70, 0), dip = F('peaking', 250, 0, 0.8), hi = F('highshelf', 9000, 0); line(s.music, lo, dip, hi, wet); return (v) => { ramp(lo.gain, v.low); ramp(dip.gain, -v.low * 0.35); ramp(hi.gain, v.high); }; } },
    'asah.tubepre': { say: 'A plain voice.', play: { voice: 1 }, knobs: [pct('gain', 'Gain', 45), K('tone', 'Tone', -6, 6, 1, ' dB')],
      make(s, dry, wet) { s.voice.connect(dry); const pre = G(), w = W(), lvl = G(), lo = F('lowshelf', 180), hi = F('highshelf', 5000); line(s.voice, pre, w, lvl, lo, hi, wet); return (v) => { const a = v.gain / 100; ramp(pre.gain, 1 + a * 2.5); drive(w, a * 0.5); ramp(lvl.gain, 1 / (1 + a * 1.4)); ramp(lo.gain, 2 + a * 2); ramp(hi.gain, v.tone); }; } },
    'asah.tape': { say: 'Clean digital music.', play: { music: 0.7 }, knobs: [pct('drive', 'Drive', 50), pct('wow', 'Wow', 30), pct('hiss', 'Hiss', 15)],
      make(s, dry, wet, m) {
        s.music.connect(dry);
        const pre = G(), w = W(), bump = F('peaking', 90, 3, 1), top = F('lowpass', 15000), dl = ac.createDelay(0.05), lfo = ac.createOscillator(), depth = G(0), out = G();
        dl.delayTime.value = 0.012; lfo.frequency.value = 0.7; lfo.connect(depth).connect(dl.delayTime); lfo.start(); m.stops.push(lfo);
        line(s.music, pre, w, bump, top, dl, out, wet); const hs = G(0); m.extra('noise', 1).connect(F('highpass', 3000)).connect(hs).connect(wet);
        return (v) => { const a = v.drive / 100; ramp(pre.gain, 1 + a * 2); drive(w, a * 0.35); ramp(out.gain, 1 / (1 + a)); ramp(top.frequency, 16000 - a * 6000); ramp(depth.gain, v.wow / 100 * 0.0022); ramp(hs.gain, v.hiss / 100 * 0.35); };
      } },
    'asah.saturation': { say: 'Clean music.', play: { music: 0.7 }, knobs: [pct('drive', 'Warmth', 50), pct('mix', 'Blend', 100)],
      make(s, dry, wet) { s.music.connect(dry); const pre = G(), w = W(), post = G(), d = G(), keep = G(); line(s.music, pre, w, post, d, wet); s.music.connect(keep).connect(wet); return (v) => { const a = v.drive / 100; ramp(pre.gain, 1 + a * 3); drive(w, a * 0.6); ramp(post.gain, 1 / (1 + a * 2)); ramp(d.gain, v.mix / 100); ramp(keep.gain, 1 - v.mix / 100); }; } },
    // Dynamics
    'asah.compressor': { say: 'A voice whose level jumps around.', play: { uneven: 1 }, knobs: [K('thr', 'Threshold', -50, 0, -30, ' dB'), K('ratio', 'Ratio', 1, 10, 4, ':1', 0.5)],
      make(s, dry, wet) { s.uneven.connect(dry); const c = C(-30, 4, 0.006, 0.18), mk = G(); line(s.uneven, c, mk, wet); return (v) => { ramp(c.threshold, v.thr); ramp(c.ratio, v.ratio); ramp(mk.gain, db(-v.thr * (1 - 1 / v.ratio) * 0.45)); }; } },
    'asah.fet': { say: 'A voice whose level jumps around.', play: { uneven: 1 }, knobs: [pct('input', 'Input', 60), K('out', 'Output', -12, 12, 0, ' dB')],
      make(s, dry, wet) { s.uneven.connect(dry); const pre = G(), c = C(-24, 12, 0.0008, 0.06, 0), w = W(), mk = G(); line(s.uneven, pre, c, w, mk, wet); return (v) => { const a = v.input / 100; ramp(pre.gain, db(a * 18)); drive(w, a * 0.2); ramp(mk.gain, db(v.out + a * 4)); }; } },
    'asah.opto': { say: 'A voice whose level jumps around.', play: { uneven: 1 }, knobs: [pct('peak', 'Peak reduction', 55), K('gain', 'Gain', -6, 12, 4, ' dB')],
      make(s, dry, wet) { s.uneven.connect(dry); const c = C(-10, 3, 0.012, 0.6, 12), mk = G(); line(s.uneven, c, mk, wet); return (v) => { ramp(c.threshold, -6 - v.peak / 100 * 34); ramp(mk.gain, db(v.gain)); }; } },
    'asah.bus': { say: 'A music mix.', play: { music: 0.8 }, knobs: [pct('glue', 'Glue', 60)],
      make(s, dry, wet) { s.music.connect(dry); const c = C(-8, 4, 0.03, 0.3, 4), mk = G(); line(s.music, c, mk, wet); return (v) => { const a = v.glue / 100; ramp(c.threshold, -6 - a * 22); ramp(mk.gain, db(a * 7)); }; } },
    'asah.punch': { say: 'Drums.', play: { drums: 0.9 }, knobs: [K('attack', 'Attack', -100, 100, 60, '%'), K('sustain', 'Sustain', -100, 100, -30, '%')],
      make(s, dry, wet) { s.drums.connect(dry); const p = worklet('shape', { attack: 0.6, sustain: -0.3 }); line(s.drums, p, wet); return (v) => p.port.postMessage({ attack: v.attack / 100, sustain: v.sustain / 100 }); } },
    'asah.limiter': { loud: true, say: 'A music mix.', play: { music: 0.7 }, knobs: [K('push', 'Push', 0, 18, 8, ' dB'), K('ceil', 'Ceiling', -6, 0, -1, ' dB', 0.5)],
      make(s, dry, wet) { s.music.connect(dry); const pre = G(), c = C(-1, 20, 0.001, 0.08, 0), post = G(); line(s.music, pre, c, post, wet); return (v) => { ramp(pre.gain, db(v.push)); ramp(c.threshold, v.ceil); }; } },
    // Space
    'asah.reverb': { say: 'A dry voice.', play: { voice: 1 }, knobs: [K('size', 'Size', 0.5, 4, 1.8, ' s', 0.1), pct('mix', 'Mix', 30)],
      make(s, dry, wet) { s.voice.connect(dry); s.voice.connect(wet); const send = G(); let rv = null, last = 0; s.voice.connect(send); return (v) => { if (!rv || Math.abs(v.size - last) > 0.05) { if (rv) rv.disconnect(); rv = R(v.size + 0.4, 6.5 / v.size, 0.25); send.disconnect(); send.connect(rv).connect(wet); last = v.size; } ramp(send.gain, v.mix / 100 * 0.9); }; } },
    'asah.plate': { say: 'A dry voice.', play: { voice: 1 }, knobs: [K('decay', 'Decay', 0.6, 5, 2.2, ' s', 0.1), pct('mix', 'Mix', 30)],
      make(s, dry, wet) { s.voice.connect(dry); s.voice.connect(wet); const send = G(), pd = ac.createDelay(0.1); pd.delayTime.value = 0.02; let rv = null, last = 0; s.voice.connect(send); send.connect(pd); return (v) => { if (!rv || Math.abs(v.decay - last) > 0.05) { if (rv) rv.disconnect(); rv = R(v.decay + 0.3, 6 / v.decay, 0.7); pd.disconnect(); pd.connect(rv).connect(wet); last = v.decay; } ramp(send.gain, v.mix / 100 * 0.8); }; } },
    'asah.delay': { say: 'A dry voice.', play: { voice: 1 }, knobs: [K('time', 'Time', 60, 1000, 380, ' ms', 10), pct('fb', 'Repeats', 40), pct('mix', 'Mix', 30)],
      make(s, dry, wet) { s.voice.connect(dry); s.voice.connect(wet); const send = G(), d = ac.createDelay(1.5), fb = G(), tone = F('lowpass', 5000); line(s.voice, send, d, tone, wet); tone.connect(fb).connect(d); return (v) => { ramp(d.delayTime, v.time / 1000); ramp(fb.gain, v.fb / 100 * 0.9); ramp(send.gain, v.mix / 100); }; } },
    // Mix
    'asah.ducker': { say: 'Music under a voice.', play: { voice: 1, music: 0.6 }, knobs: [K('depth', 'Dip', 0, 30, 12, ' dB')],
      make(s, dry, wet) { plain(s, dry, 'voice', 'music'); s.voice.connect(wet); const d = worklet('duck', { thr: 0.02, depth: 0.25 }, 2); s.music.connect(d, 0, 0); s.voice.connect(d, 0, 1); d.connect(wet); return (v) => d.port.postMessage({ depth: db(-v.depth) }); } },
    'asah.master': { loud: true, say: 'A whole mix, before it is finished.', play: { voice: 0.8, music: 0.4 }, knobs: [pct('push', 'Push', 60), pct('width', 'Width', 50)],
      make(s, dry, wet) {
        plain(s, dry, 'voice', 'music'); const sum = G(); s.voice.connect(sum); s.music.connect(sum);
        const tilt = F('highshelf', 8000), c = C(-18, 2.5, 0.01, 0.25), pre = G(), lim = C(-1, 20, 0.001, 0.06, 0);
        const split = ac.createChannelSplitter(2), merge = ac.createChannelMerger(2), side = G(), mid = G(), invL = G(-1);
        line(sum, tilt, c, pre, lim, split);   // width: mid and side, so the lows stay in the middle
        const L = G(), Rr = G(); split.connect(L, 0); split.connect(Rr, 1);
        L.connect(mid); Rr.connect(mid); L.connect(side); Rr.connect(invL).connect(side);
        const sHp = F('highpass', 150); side.connect(sHp); const sG = G();
        sHp.connect(sG); const nS = G(-1); sG.connect(nS);
        mid.connect(merge, 0, 0); mid.connect(merge, 0, 1); sG.connect(merge, 0, 0); nS.connect(merge, 0, 1);
        const half = G(0.5); merge.connect(half).connect(wet);
        return (v) => { const a = v.push / 100; ramp(tilt.gain, a * 2.5); ramp(pre.gain, db(a * 9)); ramp(sG.gain, 0.4 + v.width / 100 * 1.6); };
      } }
  };

  // ---------- playing ----------
  function start(id, vals) {
    const d = DEMO[id], t0 = ac.currentTime + 0.08, stops = [], s = {};
    // Before and After play at the same loudness (unless making it louder is the point), so the ears judge the sound, not the volume
    const out = G(0), safe = C(-2, 20, 0.002, 0.1, 0), dry = G(1), wet = G(0), dryIn = G(), wetIn = G(), match = G(d.loud ? 1 : 0.5);
    const dA = ac.createAnalyser(), wA = ac.createAnalyser(); dA.fftSize = wA.fftSize = 2048;
    dryIn.connect(dA); dryIn.connect(dry); line(wetIn, match, wA); match.connect(wet);
    dry.connect(out); wet.connect(out); line(out, safe, ac.destination);
    out.gain.setTargetAtTime(0.9, ac.currentTime, 0.05);
    const src = (name, rate = 1) => { const b = ac.createBufferSource(); b.buffer = B[name]; b.loop = true; b.playbackRate.value = rate; b.start(t0); stops.push(b); return b; };
    for (const [name, lvl] of Object.entries(d.play)) { const g = G(lvl); src(name).connect(g); s[name] = g; }
    const m = { stops, extra: (name, rate) => { const g = G(d.play[name] || 0.5); src(name, rate).connect(g); return g; } };
    if (d.melody) melody(m, t0);
    const set = d.make(s, dryIn, wetIn, m);
    const run = { id, set, dry, wet, out, stops, m, after: true };
    if (!d.loud) {
      const tb = new Float32Array(2048), rms = (a) => { a.getFloatTimeDomainData(tb); let e = 0; for (const v of tb) e += v * v; return e / tb.length; };
      let dE = 0, wE = 0, k = 0;
      m.match = setInterval(() => {
        const de = rms(dA), we = rms(wA) / (match.gain.value * match.gain.value || 1); if (de < 1e-4) return;   // only while there's sound
        const a = k++ < 8 ? 0.4 : 0.12; dE += (de - dE) * a; wE += (we - wE) * a;
        if (wE > 1e-9) match.gain.setTargetAtTime(Math.min(4, Math.max(0.25, Math.sqrt(dE / wE))), ac.currentTime, k < 8 ? 0.05 : 0.3);
      }, 100);
    }
    set(vals); ramp(dry.gain, 0); ramp(wet.gain, 1);
    return run;
  }
  // PF-27's demo: a sung-like line, a little off each note, and the same line pulled onto the notes
  function melody(m, t0) {
    const notes = [[64, 28], [67, -34], [69, 22], [67, -26], [64, 38], [62, -30], [60, 24], [62, -18]], beat = 60 / 96;
    m.off = G(); m.fixed = G(); m.amount = 1;
    const voices = [m.off, m.fixed].map((bus) => { const o = ac.createOscillator(), vib = ac.createOscillator(), vd = G(6), f = F('lowpass', 2400), g = G(0); o.type = 'sawtooth'; vib.frequency.value = 5.2; vib.connect(vd).connect(o.detune); line(o, f, g, bus); o.start(t0); vib.start(t0); m.stops.push(o, vib); return { o, g }; });
    let next = t0, k = 0;
    const tick = () => {
      while (next < ac.currentTime + 0.25) {
        const [n, off] = notes[k % notes.length], hz = 440 * Math.pow(2, (n - 69) / 12), len = 2 * beat;
        voices.forEach(({ o, g }, i) => {
          const cents = i === 0 ? off : off * (1 - m.amount);
          o.frequency.setTargetAtTime(hz * Math.pow(2, cents / 1200), next, 0.03);
          g.gain.setTargetAtTime(0.09, next, 0.02); g.gain.setTargetAtTime(0.0, next + len - 0.12, 0.04);
        });
        next += len; k++;
      }
    };
    tick(); m.timer = setInterval(tick, 60);
  }
  function stop() {
    if (!now) return; const r = now; now = null;
    clearInterval(r.m.timer); clearInterval(r.m.match); r.out.gain.setTargetAtTime(0, ac.currentTime, 0.04);
    setTimeout(() => { r.stops.forEach((n) => { try { n.stop(); } catch {} }); r.out.disconnect(); }, 250);
  }

  // ---------- the panel and its knobs ----------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const SVG = 'http://www.w3.org/2000/svg';
  function knob(k, d, value, onChange) {
    const wrap = el('div', 'hk'), box = el('div', 'hk-dial'), read = el('span', 'hk-v'), name = el('span', 'hk-n', k.label);
    box.tabIndex = 0; box.setAttribute('role', 'slider'); box.setAttribute('aria-label', k.label); box.setAttribute('aria-valuemin', k.min); box.setAttribute('aria-valuemax', k.max);
    const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('viewBox', '0 0 64 64'); svg.setAttribute('aria-hidden', 'true');
    const arc = (a0, a1) => { const p = (a) => [32 + 26 * Math.cos(a), 32 + 26 * Math.sin(a)], [x0, y0] = p(a0), [x1, y1] = p(a1); return 'M' + x0.toFixed(2) + ' ' + y0.toFixed(2) + 'A26 26 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2); };
    const A0 = Math.PI * 0.75, SPAN = Math.PI * 1.5;
    const track = document.createElementNS(SVG, 'path'), fill = document.createElementNS(SVG, 'path'), cap = document.createElementNS(SVG, 'circle'), tick = document.createElementNS(SVG, 'line');
    track.setAttribute('d', arc(A0, A0 + SPAN)); track.setAttribute('class', 'hk-t'); fill.setAttribute('class', 'hk-f');
    cap.setAttribute('cx', 32); cap.setAttribute('cy', 32); cap.setAttribute('r', 19); cap.setAttribute('class', 'hk-c'); tick.setAttribute('class', 'hk-i');
    svg.append(track, fill, cap, tick); box.append(svg); wrap.append(box, read, name);
    const stepOf = k.step || (k.max - k.min) / 100;
    const show = (v) => {
      const u = (v - k.min) / (k.max - k.min), a = A0 + u * SPAN;
      fill.setAttribute('d', u > 0.002 ? arc(A0, a) : 'M0 0');
      tick.setAttribute('x1', (32 + 8 * Math.cos(a)).toFixed(2)); tick.setAttribute('y1', (32 + 8 * Math.sin(a)).toFixed(2)); tick.setAttribute('x2', (32 + 17 * Math.cos(a)).toFixed(2)); tick.setAttribute('y2', (32 + 17 * Math.sin(a)).toFixed(2));
      const txt = d.names && k.id === 'kind' ? d.names[Math.round(v)] : (k.step && k.step < 1 ? v.toFixed(1) : Math.round(v)) + k.unit;
      read.textContent = txt; box.setAttribute('aria-valuenow', v); box.setAttribute('aria-valuetext', txt);
    };
    const put = (v) => { v = Math.min(k.max, Math.max(k.min, Math.round(v / stepOf) * stepOf)); if (v === value) return; value = v; show(v); onChange(v); };
    box.addEventListener('pointerdown', (e) => {
      e.preventDefault(); box.focus(); box.setPointerCapture(e.pointerId); const y0 = e.clientY, v0 = value;
      const mv = (ev) => put(v0 + (y0 - ev.clientY) / 160 * (k.max - k.min) * (ev.shiftKey ? 0.2 : 1));
      const up = () => { box.removeEventListener('pointermove', mv); box.removeEventListener('pointerup', up); box.removeEventListener('pointercancel', up); };
      box.addEventListener('pointermove', mv); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    });
    box.addEventListener('wheel', (e) => { e.preventDefault(); put(value - Math.sign(e.deltaY) * stepOf * (k.step ? 1 : 2)); }, { passive: false });
    box.addEventListener('dblclick', () => put(k.def));
    box.addEventListener('keydown', (e) => {
      const big = (k.max - k.min) / 10, map = { ArrowUp: stepOf, ArrowRight: stepOf, ArrowDown: -stepOf, ArrowLeft: -stepOf, PageUp: big, PageDown: -big };
      if (e.key in map) { put(value + map[e.key]); e.preventDefault(); e.stopPropagation(); }
      else if (e.key === 'Home') { put(k.min); e.preventDefault(); } else if (e.key === 'End') { put(k.max); e.preventDefault(); }
    });
    show(value);
    return wrap;
  }

  function show(host, id) {
    stop(); host.innerHTML = ''; const d = DEMO[id]; if (!d || !AC) { host.hidden = true; return; } host.hidden = false;
    const vals = Object.fromEntries(d.knobs.map((k) => [k.id, k.def]));
    const top = el('div', 'hr-top'), play = el('button', 'hr-play'), ab = el('div', 'hr-ab'), before = el('button', null, 'Before'), after = el('button', null, 'After');
    play.type = before.type = after.type = 'button'; play.setAttribute('aria-pressed', 'false');
    const label = () => { const on = !!(now && now.id === id); play.setAttribute('aria-pressed', String(on)); play.innerHTML = ''; play.append(el('span', 'hr-i', on ? '\u25A0' : '\u25B6'), document.createTextNode(on ? ' Stop' : ' Hear it')); };
    const side = (isAfter) => { before.setAttribute('aria-pressed', String(!isAfter)); after.setAttribute('aria-pressed', String(isAfter)); if (now) { now.after = isAfter; ramp(now.dry.gain, isAfter ? 0 : 1); ramp(now.wet.gain, isAfter ? 1 : 0); } };
    before.addEventListener('click', () => side(false)); after.addEventListener('click', () => side(true));
    play.addEventListener('click', async () => {
      if (now && now.id === id) { stop(); label(); return; }
      play.disabled = true; play.textContent = 'Getting ready\u2026';
      try { booting = booting || boot(); await booting; if (ac.state !== 'running') await ac.resume(); now = start(id, vals); side(after.getAttribute('aria-pressed') !== 'false'); }
      catch (e) { booting = null; console.warn('Demo sound could not start:', e && e.message); play.disabled = false; play.textContent = 'Sound isn\u2019t available here'; return; }
      play.disabled = false; label();
    });
    ab.append(before, after); ab.setAttribute('role', 'group'); ab.setAttribute('aria-label', 'Compare');
    top.append(play, ab, el('span', 'hr-say', d.say));
    const knobs = el('div', 'hr-knobs');
    for (const k of d.knobs) knobs.append(knob(k, d, vals[k.id], (v) => { vals[k.id] = v; if (now && now.id === id) now.set(vals); }));
    host.append(top, knobs, el('p', 'hr-note', 'A demo made for this page, so you can hear the idea. The plugin itself, with all its controls, is in the apps.'));
    side(true); label();
  }

  window.AsahHear = { show, stop, has: (id) => !!DEMO[id], ids: () => Object.keys(DEMO) };
})();
