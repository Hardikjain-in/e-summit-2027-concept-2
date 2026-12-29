import * as THREE from 'three'
import { canvas, fitText, paint, solidMat } from '../world/arena'
import type { RunState, World } from '../world/world'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dj, PADS } from './dj'

export const ROUNDS = [['Idea', 0], ['Pre-seed', 200], ['Seed', 500], ['Series A', 900], ['Series B', 1500], ['IPO', 2400]] as const
export interface Hud { round: string; raised: number; team: number; metres: number; say: string }
type Kind = 'wall' | 'low' | 'high' | 'coin' | 'mate'
interface Obj { k: Kind; lane: number; z: number; m?: THREE.Object3D; id?: number; y: number; hit?: boolean }
const LANE = [1.75, 0, -1.75], Z = -34.5, FAR = -8, SLOT = [[.95, -1.2], [-.95, -1.2], [1.55, -2.1], [-1.55, -2.1]]

export class Runner {
  private objs: Obj[] = []; private pool: Record<string, THREE.Mesh[]> = { wall: [], low: [], high: [], coin: [] }; private s!: RunState
  private lane = 1; private vy = 0; private slide = 0; private nextRow = 0; private phase = 0; private mates: { id: number; out: number }[] = []; private safe = 0; private raised = 0; private hist: { x: number; y: number }[] = []; private alive = false; private sayT = 0; private say = ''; private streak = 0; private geo: Record<string, [THREE.BufferGeometry, THREE.Material]> = {}; private rowN = 0; private hudT = 0; private buf = 0
  constructor(private w: World, private onHud: (h: Hud) => void, private onOver: (h: Hud) => void) {
    const [c, x] = canvas(1024, 512); ['NO', 'MAYBE LATER', 'TOO EARLY', 'RENT DUE'].forEach((s, i) => { const X = (i % 2) * 512, Y = Math.floor(i / 2) * 256; x.fillStyle = '#7c3958'; x.fillRect(X, Y, 512, 256); x.fillStyle = '#ffeed8'; fitText(x, s, X + 256, Y + 128, 440, 180) })
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4
    const sign = solidMat({ uMap: { value: t } }, 'if(em>5.){ alb=texture2D(uMap,vU).rgb; alb*=alb; em=1.25; }'), plain = solidMat()
    const b = (w: number, h: number, d: number, X: number, y: number, z: number, col: string, e = 0) => paint(new THREE.BoxGeometry(w, h, d).translate(X, y, z), col, e)
    for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(1.55, .8), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (i % 2 + uv.getX(k)) / 2, 1 - (Math.floor(i / 2) + 1 - uv.getY(k)) / 2); g.rotateY(Math.PI).translate(0, 1.45, -.27); this.geo['wall' + i] = [mergeGeometries([b(1.65, 2.3, .5, 0, 1.15, 0, '#54273c'), b(1.7, .06, .54, 0, 2.3, 0, '#f2b870', 3), b(1.7, .06, .54, 0, .05, 0, '#f2b870', 3), paint(g, '#fff', 7)]), sign] }
    this.geo.low = [mergeGeometries([b(6.6, .16, .16, 0, .72, 0, '#ffd27a', 1.8), b(6.6, .12, .1, 0, .38, 0, '#b85583', .5), ...[-3.1, -1, 1, 3.1].map(X => b(.1, .72, .3, X, .36, 0, '#6b314c'))]), plain]
    this.geo.high = [mergeGeometries([b(7.4, 1.15, .4, 0, 1.95, 0, '#4a2235'), b(7.4, .09, .44, 0, 1.36, 0, '#f2b870', 3), ...[-2.4, 0, 2.4].map(X => b(1.2, .1, .42, X, 1.95, 0, '#ffd27a', 1.6)), b(.16, 2.5, .3, -3.7, 1.25, 0, '#6b314c'), b(.16, 2.5, .3, 3.7, 1.25, 0, '#6b314c')]), plain]
    this.geo.coin = [mergeGeometries([paint(new THREE.CylinderGeometry(.27, .27, .07, 28).rotateX(Math.PI / 2), '#f0a83c', .75), paint(new THREE.TorusGeometry(.27, .035, 8, 28), '#ffe2a0', 1.3), b(.24, .035, .1, 0, .1, 0, '#7a2c10'), b(.24, .035, .1, 0, .03, 0, '#7a2c10'), b(.035, .2, .1, .02, -.05, 0, '#7a2c10')]), plain]
  }
  start() {
    this.clear(); this.lane = 1; this.vy = 0; this.slide = 0; this.nextRow = 26; this.phase = 0; this.mates = []; this.safe = 1; this.raised = 0; this.hist = []; this.streak = 0; this.rowN = 0; this.say = ''; this.sayT = 0; this.buf = 0
    this.s = { x: 0, y: 0, mix: [['run', 0, 1]], tilt: 0, dist: 0, mates: [], shake: 0 }; this.w.run = this.s; this.w.mode = 'run'; this.alive = true; this.w.frames.add(this.tick); this.hud(); dj.stop(); dj.on.add('Drums').add('Bass'); dj.start()
  }
  stop() { this.alive = false; dj.stop(); this.w.frames.delete(this.tick); this.clear(); this.w.mode = 'scroll'; this.w.run = null }
  private clear() { for (const o of this.objs) this.free(o); this.objs = [] }
  private free(o: Obj) { if (o.m) { o.m.visible = false; (this.pool[o.m.userData.k] ??= []).push(o.m as THREE.Mesh) } }
  private mesh(k: string) { const p = (this.pool[k] ??= []), m = p.pop() ?? (() => { const n = new THREE.Mesh(...this.geo[k]); n.userData.k = k; this.w.runGroup.add(n); return n })(); m.visible = true; return m }
  private add(k: Kind, lane: number, z: number, y = 0, id = 0) { const o: Obj = { k, lane, z, y, id }; if (k !== 'mate') { o.m = this.mesh(k === 'wall' ? 'wall' + Math.floor(Math.random() * 4) : k); o.m.position.set(k === 'low' || k === 'high' ? 0 : LANE[lane], y, z) } this.objs.push(o) }

  left() { if (this.alive && this.lane > 0) this.lane-- }
  right() { if (this.alive && this.lane < 2) this.lane++ }
  up() { if (!this.alive) return; if (this.s.y < .02) { this.vy = 6.9; this.slide = 0; dj.sfx('jump') } else this.buf = .16 }
  down() { if (!this.alive) return; if (this.s.y > .1) this.vy = -11; this.slide = .72; dj.sfx('slide') }

  private row(z: number) {
    const n = this.rowN++, d = this.s.dist, r = Math.random(), L = Math.floor(Math.random() * 3)
    const coins = (lane: number, z0: number, c = 5, arc = 0) => { for (let i = 0; i < c; i++) this.add('coin', lane, z0 + i * 1.25, .95 + arc * Math.sin((i + .5) / c * Math.PI)) }
    const free = this.freeId()
    if (n > 1 && n % 5 === 2 && free >= 0) { this.add('mate', L, z, 0, free); this.add('wall', (L + 1) % 3, z + 1); return }
    if (n === 0) { coins(1, z); return }
    if (r < .2) { this.add('low', 1, z); coins(L, z - 2.5, 5, 1.1) } else if (r < .38 && n > 2) { this.add('high', 1, z); coins(L, z - 2.5, 4) }
    else if (r < .7 || d < 160) { this.add('wall', L, z); coins((L + 1 + Math.floor(Math.random() * 2)) % 3, z - 2.4) } else { this.add('wall', L, z); this.add('wall', (L + 1) % 3, z); coins((L + 2) % 3, z - 2.4) }
  }
  private freeId() { if (this.mates.length >= 4) return -1; const used = new Set([...this.mates.map(m => m.id), ...this.objs.filter(o => o.k === 'mate').map(o => o.id)]); const a = [1, 2, 3, 4, 5, 6, 7, 8].filter(i => !used.has(i)); return a[Math.floor(Math.random() * a.length)] ?? -1 }
  private talk(s: string) { this.say = s; this.sayT = 1.5 }
  private state(): Hud { const d = this.s.dist; return { round: [...ROUNDS].reverse().find(r => d >= r[1])![0], raised: this.raised, team: this.mates.length + 1, metres: Math.floor(d), say: this.say } }
  private hud() { this.onHud(this.state()) }

  private tick = (dt: number) => {
    const s = this.s; if (!this.alive || !dt) { s.shake *= .85; return }
    const before = this.state().round, v = Math.min(23, 10.5 + s.dist * .0068); s.dist += v * dt; this.phase += dt * (1.15 + v * .022) / .77 * .77 * 1.35
    if (this.state().round !== before) { this.talk(this.state().round); dj.sfx('team'); const add = PADS.find(p => !dj.on.has(p)); if (add) dj.on.add(add) }
    s.x += (LANE[this.lane] - s.x) * (1 - Math.exp(-dt * 13))
    this.vy -= 19.5 * dt; s.y += this.vy * dt; this.buf -= dt; if (s.y <= 0) { s.y = 0; this.vy = 0; if (this.buf > 0) { this.buf = 0; this.up() } }
    this.slide = Math.max(0, this.slide - dt); const sl = this.slide > 0 && s.y < .3, tl = sl ? -1.18 : s.y > .05 ? .12 : 0; s.tilt += (tl - s.tilt) * (1 - Math.exp(-dt * 16))
    const air = Math.min(1, s.y * 4), down = Math.min(1, Math.max(0, -s.tilt)); s.mix = down > .3 ? [['run', .42, 1]] : [['run', air > .3 ? .12 + s.y * .04 : this.phase, 1]]
    if (down > .02) { s.y = Math.max(s.y, .16 * down) }
    this.hist.unshift({ x: s.x, y: sl ? 0 : s.y }); if (this.hist.length > 40) this.hist.pop()
    this.safe -= dt; s.shake *= Math.exp(-dt * 6); this.sayT -= dt; if (this.sayT <= 0) this.say = ''

    this.nextRow -= v * dt; if (this.nextRow <= 0) { this.row(FAR); this.nextRow = 13 + v * .42 }
    const heroLane = LANE.reduce((b, x, i) => Math.abs(x - s.x) < Math.abs(LANE[b] - s.x) ? i : b, 0)
    for (const o of this.objs) {
      o.z -= v * dt; if (o.m) { o.m.position.z = o.z; if (o.k === 'coin') o.m.rotation.y += dt * 4 }
      const near = Math.abs(o.z - Z)
      if (o.hit || near > .75) continue
      if (o.k === 'coin') { if (Math.abs(LANE[o.lane] - s.x) < .75 && Math.abs(s.y + .95 - o.y) < 1) { o.hit = true; o.m!.visible = false; this.raised += 1 + this.mates.length; dj.sfx('coin', this.streak++) } }
      else if (o.k === 'mate') { if (heroLane === o.lane) { o.hit = true; this.mates.push({ id: o.id!, out: 0 }); this.talk('New teammate'); dj.sfx('team') } }
      else { if (near > .42) continue; const bad = o.k === 'wall' ? Math.abs(LANE[o.lane] - s.x) < 1.05 : o.k === 'low' ? s.y < .52 : !sl
        if (bad && this.safe <= 0) { o.hit = true; this.streak = 0; s.shake = 1; dj.sfx('hit'); this.w.jolt(); if (this.mates.length) { this.mates.pop(); this.safe = 1.3; this.talk('Lost a teammate') } else { this.alive = false; dj.stop(); this.hud(); const h = this.state(); setTimeout(() => this.onOver(h), 650) } } }
    }
    this.objs = this.objs.filter(o => { if (o.z < -42) { this.free(o); return false } return true })
    s.mates = [...this.mates.map((m, i) => { m.out = Math.min(1, m.out + dt * 2); const q = this.hist[Math.min(this.hist.length - 1, 5 + i * 3)] ?? s, [ox, oz] = SLOT[i], X = q.x + ox * m.out; return { cast: m.id, x: Math.max(-3.4, Math.min(3.4, X)), y: q.y, z: Z + oz * m.out, phase: this.phase + i * .23 } }), ...this.objs.filter(o => o.k === 'mate' && !o.hit).map(o => ({ cast: o.id!, x: LANE[o.lane], y: 0, z: o.z, phase: -1 }))]
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = .1; this.hud() }
  }
}
