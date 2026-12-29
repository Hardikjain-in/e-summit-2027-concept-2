// A small live band: six loops that always fit together, one filter, one drop.
export const PADS = ['Drums', 'Bass', 'Chords', 'Lead', 'Dhol', 'Claps'] as const
export type Pad = (typeof PADS)[number]
const BPM = 124, S16 = 60 / BPM / 4, hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
const ROOT = [45, 41, 48, 43], CH = [[57, 60, 64, 67], [57, 60, 65, 69], [55, 60, 64, 67], [55, 59, 62, 67]]
const LEAD = [76, 0, 0, 74, 0, 72, 0, 0, 69, 0, 72, 0, 74, 0, 0, 0, 72, 0, 0, 69, 0, 67, 0, 0, 64, 0, 67, 0, 69, 0, 0, 0, 79, 0, 0, 76, 0, 74, 0, 0, 72, 0, 74, 0, 76, 0, 0, 0, 74, 0, 0, 71, 0, 67, 0, 0, 71, 0, 74, 0, 79, 0, 81, 0]
const BASS = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0], DH = [1, 0, 0, 2, 0, 0, 1, 0, 0, 2, 1, 0, 2, 0, 1, 2]

export class Dj {
  ctx: AudioContext | null = null
  on = new Set<Pad>(); step = 0; next = 0; beat = 0; onBeat: (() => void) | null = null; onDrop: (() => void) | null = null; onStep: ((s: number) => void) | null = null
  private out!: GainNode; private filt!: BiquadFilterNode; private duck!: GainNode; private noise!: AudioBuffer; private timer = 0; private dropAt = -1
  private init() {
    if (this.ctx) return this.ctx
    const c = (this.ctx = new AudioContext()), comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5
    this.filt = c.createBiquadFilter(); this.filt.type = 'lowpass'; this.filt.frequency.value = 18000; this.filt.Q.value = 3
    this.out = c.createGain(); this.out.gain.value = .75; this.duck = c.createGain()
    this.duck.connect(this.filt); this.filt.connect(this.out); this.out.connect(comp); comp.connect(c.destination)
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    return c
  }
  private env(t: number, peak: number, dec: number, to: AudioNode, att = .003) { const g = this.ctx!.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(.0008, t + att + dec); g.connect(to); return g }
  private osc(type: OscillatorType, f: number, t: number, dur: number, to: AudioNode, det = 0) { const o = this.ctx!.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(to); o.start(t); o.stop(t + dur); return o }
  private nz(t: number, dur: number, type: BiquadFilterType, f: number, q: number, to: AudioNode) { const c = this.ctx!, s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q; s.connect(b); b.connect(to); s.start(t, Math.random()); s.stop(t + dur); return b }
  private kick(t: number) { const o = this.osc('sine', 150, t, .4, this.env(t, 1, .32, this.filt)); o.frequency.exponentialRampToValueAtTime(43, t + .12); const g = this.duck.gain; g.cancelScheduledValues(t); g.setValueAtTime(.28, t); g.linearRampToValueAtTime(1, t + .27) }
  private play(s: number, t: number) {
    const bar = Math.floor(s / 16) % 4, i = s % 16, L = this.on, build = this.dropAt >= 0 && s < this.dropAt
    if (build) { const k = 1 - (this.dropAt - s) / 16, div = k < .5 ? 2 : 1; if (s % div === 0) this.nz(t, .1, 'bandpass', 1600 + k * 2600, .8, this.env(t, .16 + .3 * k, .08, this.out)); if (L.has('Chords') || true) for (const n of CH[bar]) this.osc('sawtooth', hz(n + 12), t, .1, this.env(t, .02 + .035 * k, .08, this.filt)); return }
    if (s === this.dropAt) { this.dropAt = -1; PADS.forEach(p => L.add(p)); this.filt.frequency.cancelScheduledValues(t); this.filt.frequency.setValueAtTime(18000, t); this.nz(t, 2, 'highpass', 4000, .5, this.env(t, .4, 1.8, this.out)); const o = this.osc('sine', 90, t, 1.4, this.env(t, .9, 1.3, this.out)); o.frequency.exponentialRampToValueAtTime(32, t + .8); this.later(t, () => this.onDrop?.()) }
    if (L.has('Drums')) { if (i % 4 === 0) { this.kick(t); this.later(t, () => { this.beat = 1; this.onBeat?.() }) } if (i % 4 === 2) this.nz(t, .12, 'highpass', 8000, .7, this.env(t, .24, .09, this.filt)); else this.nz(t, .05, 'highpass', 9500, .7, this.env(t, .06, .03, this.filt)) }
    else if (i % 4 === 0) this.later(t, () => { this.beat = Math.max(this.beat, L.size ? .45 : 0) })
    if (L.has('Claps') && (i === 4 || i === 12)) for (const d of [0, .012, .025]) this.nz(t + d, .2, 'bandpass', 1500, 1.1, this.env(t + d, .42, d ? .15 : .03, this.filt))
    if (L.has('Bass') && BASS[i]) { const f = hz(ROOT[bar] - 12 + (i === 14 ? 12 : 0)), g = this.env(t, .42, .2, this.duck), b = this.ctx!.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = 7; b.frequency.setValueAtTime(900, t); b.frequency.exponentialRampToValueAtTime(140, t + .18); b.connect(g); this.osc('sawtooth', f, t, .26, b); this.osc('square', f, t, .26, b, 7) }
    if (L.has('Chords') && [0, 3, 6, 10, 12].includes(i)) for (const n of CH[bar]) for (const d of [-9, 9]) this.osc('sawtooth', hz(n), t, .34, this.env(t, .042, .3, this.duck), d)
    if (L.has('Lead')) { const n = LEAD[s % 64]; if (n) for (const [k, v] of [[0, .13], [3, .055], [6, .025]]) { this.osc('square', hz(n), t + k * S16, .2, this.env(t + k * S16, v, .17, this.duck)); this.osc('triangle', hz(n + 12), t + k * S16, .2, this.env(t + k * S16, v, .12, this.duck)) } }
    if (L.has('Dhol') && DH[i]) { const lo = DH[i] === 1, o = this.osc('sine', lo ? 135 : 410, t, .3, this.env(t, lo ? .6 : .3, lo ? .22 : .09, this.filt)); o.frequency.exponentialRampToValueAtTime(lo ? 72 : 300, t + .1); this.nz(t, .05, 'bandpass', lo ? 700 : 2600, 1.4, this.env(t, lo ? .2 : .32, .04, this.filt)) }
  }
  private later(t: number, f: () => void) { setTimeout(f, Math.max(0, (t - this.ctx!.currentTime) * 1000)) }
  private tick = () => { const c = this.ctx!; while (this.next < c.currentTime + .14) { this.play(this.step, this.next); const s = this.step; this.later(this.next, () => this.onStep?.(s % 16)); this.step++; this.next += S16 } }
  start() { const c = this.init(); void c.resume(); if (this.timer) return; this.step = 0; this.next = c.currentTime + .06; this.timer = window.setInterval(this.tick, 30) }
  stop() { clearInterval(this.timer); this.timer = 0; this.on.clear(); this.dropAt = -1; this.beat = 0 }
  mute(m: boolean) { this.init(); this.out.gain.setTargetAtTime(m ? 0 : .75, this.ctx!.currentTime, .02) }
  get playing() { return !!this.timer }
  toggle(p: Pad) { this.start(); if (!this.on.delete(p)) this.on.add(p) }
  /** 0 is deep underwater, 1 is wide open. */
  sweep(v: number) { this.init(); this.filt.frequency.setTargetAtTime(180 * Math.pow(100, v), this.ctx!.currentTime, .03) }
  drop() { this.start(); if (this.dropAt < 0) { this.dropAt = (Math.floor(this.step / 16) + (this.step % 16 > 4 ? 2 : 1)) * 16; if (this.dropAt - this.step < 12) this.dropAt += 16 } }
  sfx(k: 'coin' | 'jump' | 'hit' | 'team' | 'slide', n = 0) { const t = this.init().currentTime; void this.ctx!.resume(); const sw = (a: number, b: number, d: number, v: number, ty: OscillatorType = 'triangle') => { const o = this.osc(ty, a, t, d, this.env(t, v, d, this.out)); o.frequency.exponentialRampToValueAtTime(b, t + d) }
    if (k === 'coin') sw(hz(76 + [0, 3, 7, 10, 12, 15, 19][n % 7]), hz(88 + [0, 3, 7, 10, 12, 15, 19][n % 7]), .14, .2); if (k === 'jump') sw(220, 520, .2, .2); if (k === 'slide') this.nz(t, .3, 'bandpass', 900, .8, this.env(t, .3, .28, this.out)); if (k === 'hit') { sw(180, 40, .4, .6, 'sawtooth'); this.nz(t, .3, 'lowpass', 900, .7, this.env(t, .6, .25, this.out)) } if (k === 'team') [69, 72, 76, 81].forEach((m, i) => this.osc('triangle', hz(m), t + i * .06, .2, this.env(t + i * .06, .2, .18, this.out))) }
}
export const dj = new Dj()
