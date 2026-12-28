/* Asah Pro site: a small helper for the plugin demos on /cloud/plugins/ (gate, dip, level, hit shaping).
   Written for the website only: it is not the plugins' own code. */
class AsahDemo extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.mode = o.processorOptions.mode; this.v = Object.assign({}, o.processorOptions.v);
    this.env = 0; this.slow = 0; this.g = 1; this.hold = 0;
    this.port.onmessage = (e) => Object.assign(this.v, e.data);
  }
  process(inputs, outputs) {
    const main = inputs[0], key = inputs[1] && inputs[1].length ? inputs[1] : main, out = outputs[0], v = this.v, sr = sampleRate;
    const n = out[0].length, c = (ms) => Math.exp(-1 / (sr * ms / 1000));
    const ch = (a, k, i) => (a[k] || a[0] || [])[i] || 0;
    for (let i = 0; i < n; i++) {
      const k = Math.max(Math.abs(ch(key, 0, i)), Math.abs(ch(key, 1, i)));
      let target = 1;
      if (this.mode === 'gate') {
        this.env = k > this.env ? k : this.env * c(60);
        if (this.env > v.thr) this.hold = sr * 0.08; else if (this.hold > 0) this.hold--;
        target = this.hold > 0 ? 1 : v.floor;
        this.g += (target - this.g) * (target > this.g ? 0.02 : 0.0012);
      } else if (this.mode === 'duck') {
        this.env = k > this.env ? k : this.env * c(250);
        target = this.env > v.thr ? v.depth : 1;
        this.g += (target - this.g) * (target < this.g ? 0.0015 : 0.00012);
      } else if (this.mode === 'level') {
        this.env = this.env * c(300) + k * k * (1 - c(300));
        const rms = Math.sqrt(this.env);
        if (rms > 0.004) { const want = Math.min(8, Math.max(0.12, v.target / rms)); target = Math.pow(want, v.amount); this.lastT = target; }
        else target = this.lastT || 1;   // holds between words: the room isn't lifted
        this.g += (target - this.g) * 0.0004;
      } else if (this.mode === 'shape') {
        this.env = k > this.env ? this.env + (k - this.env) * 0.5 : this.env * c(25);
        this.slow = k > this.slow ? this.slow + (k - this.slow) * 0.002 : this.slow * c(180);
        const r = (this.env + 1e-4) / (this.slow + 1e-4);
        target = Math.min(4, Math.max(0.15, Math.pow(r, v.attack * 1.6) * Math.pow(1 / r, v.sustain * 1.2) * (v.sustain > 0 ? 1 + v.sustain * 0.6 : 1)));
        this.g += (target - this.g) * 0.05;
      }
      for (let o = 0; o < out.length; o++) out[o][i] = ch(main, o, i) * this.g;
    }
    return true;
  }
}
registerProcessor('asah-demo', AsahDemo);
