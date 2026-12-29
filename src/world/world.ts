import * as THREE from 'three'
import { Arena, canvas, fitText, FLOOR, TUN } from './arena'
import { C, LIGHT, lights } from './light'
import { again, Crowd, CROWD_CLIPS, Hero, loadPack, tex, type ClipName, type Mix, type Pack } from './people'
import { Post } from './post'
import iic from '../assets/logos/iic.webp?inline'
import incubator from '../assets/logos/incubator.webp?inline'
import amity from '../assets/logos/amity.webp?inline'

export const N_SCENES = 11
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
let seed = 7
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

const ramp = (t: number, k: number[][]) => { let i = 0; while (i < k.length - 1 && k[i + 1][0] <= t) i++; const a = k[i], b = k[Math.min(i + 1, k.length - 1)]; return t <= a[0] || a === b ? a[1] : mix(a[1], b[1], ss(a[0], b[0], t)) }

type V3 = [number, number, number]
interface Key { t: number; p: V3; l: V3; f: number; rel?: boolean; tall?: Partial<{ p: V3; l: V3; f: number }> }
const KEYS: Key[] = [
  { t: 0, p: [0, 1.35, -48.2], l: [0, 1.62, -37], f: 30, tall: { p: [0, 1.7, -48.2], l: [0, 2.0, -37], f: 58 } },
  { t: 0.45, p: [-0.5, 1.4, -46.6], l: [0, 1.6, -36], f: 32, tall: { p: [-0.3, 1.6, -47.4], l: [0, 1.9, -36], f: 58 } },
  { t: 1, p: [-1.3, 1.25, -3.3], l: [-0.1, 1.35, 4], f: 36, rel: true, tall: { p: [-0.7, 1.25, -3.4], f: 46 } },
  { t: 1.42, p: [2.1, 1.45, 1.9], l: [-0.5, 1.4, -0.8], f: 34, rel: true, tall: { p: [1.7, 1.5, 2.9], l: [-0.1, 1.2, -0.6], f: 44 } },
  { t: 1.78, p: [1.2, 1.5, -2.6], l: [0, 1.6, 6], f: 40, rel: true },
  { t: 2.12, p: [-0.7, 1.95, -3.6], l: [0, 1.7, 9], f: 46, rel: true },
  { t: 2.5, p: [-3.2, 5.4, -5.6], l: [0.4, 0.2, 17], f: 48, tall: { p: [-1, 5.6, -6], l: [0, 0.4, 17], f: 56 } },
  { t: 2.78, p: [-8, 6, 9], l: [0, 1.4, 4], f: 44 },
  { t: 3.05, p: [-3.1, 0.85, 14.2], l: [0.3, 3.7, -5], f: 42, tall: { p: [-0.8, 0.8, 15.5], l: [0, 3.9, -5], f: 50 } },
  { t: 3.5, p: [-1.9, 1.2, 9.4], l: [0.5, 2.7, -5], f: 42, tall: { p: [-0.9, 1.1, 10.4], l: [0, 2.9, -5], f: 50 } },
  { t: 3.76, p: [6, 9, 26], l: [0, 0, 10], f: 48 },
  { t: 4.03, p: [1.1, 1.9, 3.7], l: [-0.35, 1.7, -6], f: 40, rel: true, tall: { p: [0.4, 2, 4.4], l: [0, 1.8, -6], f: 52 } },
  { t: 4.5, p: [-0.9, 2.1, 3.6], l: [0.4, 1.9, -6], f: 42, rel: true, tall: { p: [-0.4, 2.1, 4.2], l: [0, 2, -6], f: 52 } },
  { t: 4.78, p: [0, 13, 44], l: [0, -1, 20], f: 46 },
  { t: 5.05, p: [0, 29, 45], l: [0, -1.4, 24.4], f: 36, tall: { p: [0, 27, 40], l: [0, -1.4, 25.4], f: 54 } },
  { t: 5.5, p: [0, 25, 42], l: [0, -1.4, 24.2], f: 37, tall: { p: [0, 24, 38], l: [0, -1.4, 25], f: 54 } },
  { t: 5.76, p: [19, 12, 20], l: [0, 1, 16], f: 48 },
  { t: 6.05, p: [1.0, 2.0, -0.6], l: [0.35, 2.75, 14], f: 34, tall: { p: [0.35, 1.8, -0.6], l: [0, 2.5, 14], f: 52 } },
  { t: 6.5, p: [-1.1, 1.7, 0.6], l: [-0.1, 2.4, 14], f: 36, tall: { p: [-0.4, 1.7, 0.2], l: [0, 2.3, 14], f: 52 } },
  { t: 6.76, p: [-13, 6, 11], l: [0, 2, 6], f: 50 },
  { t: 7.05, p: [2.8, 1.0, 17.5], l: [-0.4, 4.6, -5], f: 48, tall: { p: [0.8, 1.2, 17.5], l: [0, 5, -5], f: 58 } },
  { t: 7.5, p: [-2.6, 1.5, 12], l: [0.2, 4, -5], f: 50, tall: { p: [-0.6, 1.6, 13], l: [0, 4.4, -5], f: 58 } },
  { t: 7.78, p: [-7.5, 5, 3], l: [0, 0.6, 4], f: 50 },
  { t: 8.05, p: [0, 2.25, -3.5], l: [0, 0.75, 7], f: 52, tall: { p: [0, 2.5, -4.1], l: [0, 0.2, 7], f: 60 } },
  { t: 8.55, p: [0, 2.25, -3.5], l: [0, 0.75, 7], f: 52, tall: { p: [0, 2.5, -4.1], l: [0, 0.2, 7], f: 60 } },
  { t: 8.76, p: [0, 3.2, -20], l: [0, 1.8, 2], f: 56 },
  { t: 9.0, p: [0.9, 1.75, -39.6], l: [0, 1.2, -30], f: 44, tall: { p: [0.5, 1.9, -40.4], l: [0, 1.5, -30], f: 54 } },
  { t: 9.55, p: [-0.9, 1.5, -39.2], l: [0, 1.2, -30], f: 44, tall: { p: [-0.5, 1.7, -40], l: [0, 1.5, -30], f: 54 } },
  { t: 9.74, p: [0, 3.0, -9], l: [0, 1.8, 14], f: 56 },
  { t: 10, p: [0, 28, 2.5], l: [0, -1.4, 23.6], f: 44, tall: { p: [0, 27, 8], l: [0, -1.4, 25], f: 54 } },
  { t: 11, p: [0, 24, 5.5], l: [0, -1.4, 24], f: 44, tall: { p: [0, 26, 9], l: [0, -1.4, 25], f: 54 } },
]

interface Mood { t: number; sky: THREE.Color; gnd: THREE.Color; key: THREE.Color; sun: THREE.Color; w1: THREE.Color; w2: THREE.Color; fog: THREE.Color; top: THREE.Color; hor: THREE.Color; n: number[] }
// n: fog density, exposure, night, beams, lasers, dust, led, spot, sun height
const M = (t: number, sky: string, gnd: string, key: [string, number], sun: [string, number], w1: [string, number], w2: [string, number], fog: string, top: string, hor: string, n: number[]): Mood => {
  const k = (a: [string, number]) => C(a[0]).multiplyScalar(a[1])
  return { t, sky: C(sky), gnd: C(gnd), key: k(key), sun: k(sun), w1: k(w1), w2: k(w2), fog: C(fog), top: C(top), hor: C(hor), n }
}
const T0 = (t: number) => M(t, '#3a222d', '#201319', ['#ffdcc4', 2.3], ['#000', 0], ['#000', 0], ['#000', 0], '#180e13', '#000', '#000', [0.009, 1, 0, 0, 0, 0.5, 0.4, 0, 0.3])
const RUN = (t: number) => { const m = T0(t); m.sky = C('#9c5a50').multiplyScalar(1.25); m.gnd = C('#5e2a28'); return m }
const DAY = (t: number) => M(t, '#a86182', '#4a2b39', ['#ffc4b0', 0.6], ['#ffd2b0', 2.2], ['#d2587f', 0.12], ['#ffb060', 0.05], '#5c3547', '#452836', '#ff8a54', [0.0055, 1.02, 0, 0.25, 0, 0.25, 0.8, 0.9, 0.34])
const EVE = (t: number) => M(t, '#5a3446', '#301c25', ['#ff8a70', 0.4], ['#ff9a5c', 0.9], ['#d2587f', 0.2], ['#ffb060', 0.12], '#3a222d', '#2c1a22', '#d85a48', [0.006, 1, 0.15, 0.3, 0, 0.3, 0.8, 0.5, 0.2])
const NIGHT = (t: number, extra = 1) => M(t, '#22081a', '#1c1016', ['#ff8a72', 2.1], ['#000', 0], ['#d2587f', 2.7 * extra], ['#ff9a4a', 1.1 * extra], '#1d1117', '#0b0609', '#38202b', [0.007, 1.02, 1, 1, 1, 0.5, 1.1, 0.5, -0.3])
const MOODS: Mood[] = [T0(0), T0(1.7), DAY(2.15), DAY(3.6), DAY(4), DAY(4.5), NIGHT(4.74, .3), EVE(5.04), EVE(5.5), // a quick night passes: day 2 begins
  M(6, '#3c232f', '#1c1016', ['#ff8a60', 0.3], ['#ff7a3c', 2.4], ['#000', 0], ['#000', 0], '#5a3446', '#2c0a20', '#ff6a34', [0.006, 1, 0.1, 0, 0, 0.6, 0.5, 0, 0.16]),
  M(6.55, '#2a0e20', '#140c10', ['#ff8a60', 0.3], ['#ff5a30', 1.8], ['#000', 0], ['#000', 0], '#3c232f', '#1a0616', '#c83c26', [0.006, 1, 0.35, 0, 0, 0.6, 0.5, 0, 0.03]),
  NIGHT(6.95), NIGHT(8.7), RUN(8.95), RUN(9.68), NIGHT(9.95, 0.35), NIGHT(11, 0.35)]
MOODS.filter(m => m.t >= 9.9).forEach(m => { m.n[4] = 0; m.n[3] = 0.25; m.n[0] = 0.006; m.sky = C('#5a3446'); m.gnd = C('#301c25') })

/** What the runner game controls while it is being played. */
export interface RunState { x: number; y: number; mix: Mix; tilt: number; dist: number; mates: { cast: number; x: number; y: number; z: number; phase: number }[]; shake: number }

interface Spot { x: Float32Array; z: Float32Array; r: Float32Array; y: Float32Array; c: Uint8Array; s: Float32Array }

export class World {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, 1, 0.08, 900); arena!: Arena; hero!: Hero; crowd!: Crowd; pack!: Pack
  mode: 'scroll' | 'run' = 'scroll'; run: RunState | null = null; runGroup = new THREE.Group()
  /** True while the footer hides the whole scene, so the phone can rest. */
  covered = false
  goal = 0; t = 0; level = 0; music = false; intro = 0
  phone = matchMedia('(max-width: 900px)').matches || navigator.maxTouchPoints > 1
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  frames = new Set<(dt: number) => void>()
  stats = { ms: 0, dpr: 1, calls: 0, tris: 0 }
  private r: THREE.WebGLRenderer; private post: Post; private forms: Spot[] = []; private heroX = 0; private portrait = false; private last = 0; private raf = 0
  private q = 1; private limit = 1; private acc: number[] = []; private shapes: Record<string, THREE.Texture> = {}; private confT = 99; private shown = false; private led = ''; private sprites: THREE.Mesh | null = null; private spU = { uFill: { value: 0 }, uMap: { value: null as THREE.Texture | null } }
  private p = new THREE.Vector3(); private l = new THREE.Vector3(); private fov = 40; private mouse = new THREE.Vector2(); private m2 = new THREE.Vector2()

  constructor(public el: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas: el, antialias: false, powerPreference: 'high-performance', stencil: false })
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.info.autoReset = false
    this.post = new Post(this.r, 4)
    this.scene.matrixWorldAutoUpdate = true
  }

  async load(gallery: string[]) {
    const [pack, map, nor, ...maps] = await Promise.all([loadPack(), tex('hero'), tex('hero-n'), ...Array.from({ length: 9 }, (_, i) => tex('c' + (i + 1))), document.fonts.load('400 20px Display').then(() => null, () => null)] as const) as unknown as [Pack, THREE.Texture, THREE.Texture, ...THREE.Texture[]]
    maps.pop()
    const photos = (await Promise.all(gallery.map(g => new THREE.TextureLoader().loadAsync(g).catch(() => null)))).filter(Boolean) as THREE.Texture[]
    const logos = await Promise.all([iic, incubator, amity].map(src => again(async () => { const im = new Image(); im.src = src; await im.decode(); return im })))
    this.pack = pack
    this.arena = new Arena(this.phone, photos, logos); this.scene.add(this.arena.root, this.runGroup)
    this.hero = new Hero(pack, map, nor); this.scene.add(this.hero.mesh, this.hero.mirror); this.hero.mirror.renderOrder = 0
    const n = this.phone ? 190 : 330, tints = ['#ffffff', '#c8455a', '#5b6a96', '#e8d8c0', '#3a3238', '#8c516d', '#d59a5a', '#7e8f88', '#f0b8b0', '#46324e', '#ffffff'].map(C)
    this.crowd = new Crowd(pack, maps, n, i => (i * 5 + Math.floor(i / 9)) % 9, tints); this.scene.add(this.crowd.group)
    this.resize(); this.bakeSprites()
    this.warm(); this.confT = 99
  }

  private form(n: number, f: (i: number) => { x: number; z: number; r?: number; y?: number; c?: ClipName; s?: number }): Spot {
    const o: Spot = { x: new Float32Array(n), z: new Float32Array(n), r: new Float32Array(n), y: new Float32Array(n), c: new Uint8Array(n), s: new Float32Array(n) }
    for (let i = 0; i < n; i++) { const p = f(i); o.x[i] = p.x; o.z[i] = p.z; o.r[i] = p.r ?? Math.PI; o.y[i] = p.y ?? FLOOR; o.c[i] = CROWD_CLIPS.indexOf(p.c ?? 'idle'); o.s[i] = p.s ?? 1 }
    return o
  }

  /** Turns words into standing positions, spread evenly inside the letters. */
  private wordSpots(lines: string[], w: number, h: number, n: number, key: string) {
    const S = 32, [c, x] = canvas(w * S, h * S); x.fillStyle = '#f00'; x.fillRect(0, 0, 0, 0)
    lines.forEach((s, i) => fitText(x, s, w * S / 2, h * S * (i + .5) / lines.length, w * S * .94, h * S / lines.length * .88))
    const d = x.getImageData(0, 0, w * S, h * S).data, cells: [number, number][] = []
    for (let y = 0; y < h * S; y += 4) for (let k = 0; k < w * S; k += 4) if (d[(y * w * S + k) * 4 + 3] > 160) cells.push([k / S - w / 2, y / S - h / 2])
    let R = Math.sqrt(cells.length * (4 / S) ** 2 / n) * 1.02, pts: [number, number][] = []
    for (let tries = 0; tries < 14; tries++) { const sh = cells.map(p => [p, rnd()] as const).sort((a, b) => a[1] - b[1]).map(a => a[0]); pts = []; for (const p of sh) { if (pts.every(q => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 > R * R)) pts.push(p); if (pts.length >= n) break } if (pts.length >= n) break; R *= .93 }
    while (pts.length < n) pts.push(cells[Math.floor(rnd() * cells.length)])
    const [gc, gx] = canvas(960, 640); gx.fillStyle = '#000'; gx.fillRect(0, 0, 960, 640); gx.drawImage(c, 480 - w * 16, 320 - h * 16, w * 32, h * 32)
    gx.globalCompositeOperation = 'lighten'; gx.filter = 'none'
    const [bc, bx] = canvas(60, 40); bx.drawImage(gc, 0, 0, 60, 40); const [b2, by] = canvas(960, 640); by.imageSmoothingQuality = 'high'; by.drawImage(bc, 0, 0, 960, 640); by.globalCompositeOperation = 'multiply'; by.fillStyle = '#ff0000'
    const im = by.getImageData(0, 0, 960, 640), sharp = gx.getImageData(0, 0, 960, 640); for (let i = 0; i < im.data.length; i += 4) { im.data[i + 1] = im.data[i]; im.data[i] = sharp.data[i]; im.data[i + 2] = 0; im.data[i + 3] = 255 } by.putImageData(im, 0, 0)
    this.shapes[key]?.dispose(); this.shapes[key] = new THREE.CanvasTexture(b2)
    return pts
  }

  private buildForms() {
    const n = this.crowd.count, P = this.portrait; seed = 7
    const cheers: ClipName[] = ['cheerA', 'cheerB', 'cheerC', 'cheerD', 'cheerE', 'clap', 'wave'], pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
    const cols = P ? 13 : 21, crowdAt = (i: number, gap = 1) => { const row = Math.floor(i / cols), col = i % cols; return { x: (col - (cols - 1) / 2) * 1.05 * gap + (rnd() - .5) * .5 + (row % 2) * .5, z: 9.2 + row * 1.15 + (rnd() - .5) * .5 } }
    const aud = this.form(n, i => { const p = crowdAt(i); return { ...p, r: Math.PI + (rnd() - .5) * .5, c: pick(cheers), s: .95 + rnd() * .1 } })
    const tun = this.form(n, i => { if (i >= 22) return { ...crowdAt(i), c: pick(cheers) }; const s = i % 2 ? 1 : -1; return { x: s * (2.75 + rnd() * .5), z: -35 + Math.floor(i / 2) * 2.6 + rnd(), r: -s * Math.PI / 2 - s * .5, y: 0, c: pick(['clap', 'cheerB', 'cheerC', 'clap', 'cheerD'] as ClipName[]) } })
    const baz = this.form(n, i => { const m = i % 10; if (i < 10) { const s = i % 2 ? 1 : -1; return { x: s * 6.5, z: 13 + Math.floor(i / 2) * 5.6 + rnd() - .5, r: -s * Math.PI / 2, c: 'talk' } }
      if (m < 6) { const s = i % 2 ? 1 : -1, z = 13 + Math.floor(rnd() * 5) * 5.6 + (rnd() - .5) * 3.8; return { x: s * (3.5 + rnd() * .8), z, r: s * Math.PI / 2 + (rnd() - .5) * .9, c: pick(['idle', 'talk', 'talk', 'clap'] as ClipName[]) } }
      const s = rnd() < .5 ? 1 : -1; if (m < 8) return { x: s * (1.9 + rnd() * 1.1), z: 9 + rnd() * 34, r: rnd() * 6.3, c: pick(['talk', 'idle', 'walk'] as ClipName[]) }
      return { x: s * (9 + rnd() * 11), z: 8 + rnd() * 34, r: rnd() * 6.3, c: pick(['talk', 'idle'] as ClipName[]) } })
    const word = (ls: string[], w: number, h: number, key: string, r: number) => { const f = r === 0 ? 1 : -1, pts = this.wordSpots(ls, w, h, n, key).sort((a, b) => a[0] * f - b[0] * f); const spot = this.form(n, i => ({ x: pts[i][0] * f, z: 24 + pts[i][1] * f, r: r + (rnd() - .5) * .7, c: pick(['wave', 'cheerA', 'cheerC', 'cheerD', 'wave', 'cheerB'] as ClipName[]) })); return spot }
    const coin = P ? word(['₹'], 12.5, 16.5, 'rs', 0) : word(['₹'], 15, 19.4, 'rs', 0)
    const sun = this.form(n, i => { const p = crowdAt(i, 1.05); return { x: p.x, z: p.z + 1, r: (rnd() - .5) * .9, c: pick(['idle', 'idle', 'cheerA', 'wave', 'talk'] as ClipName[]) } })
    const nig = this.form(n, i => { const p = crowdAt(i, .96); return { ...p, r: Math.PI + (rnd() - .5) * .5, c: pick(['cheerA', 'cheerB', 'cheerC', 'cheerD', 'cheerE', 'cheerB', 'cheerD'] as ClipName[]) } })
    const fin = P ? word(['20', '27'], 13, 17, '27', Math.PI) : word(['2027'], 27, 15, '27', Math.PI)
    // index = scene the formation belongs to
    this.forms = [tun, tun, aud, aud, baz, coin, sun, nig, nig, nig, fin]
    // people keep their left-to-right order so paths stay readable
    for (const f of [aud, nig, sun]) { const o = Array.from({ length: n }, (_, i) => i).sort((a, b) => f.x[a] - f.x[b]); const rank = Array.from({ length: n }, (_, i) => i); const g = { x: f.x.slice(), z: f.z.slice(), r: f.r.slice() }; rank.forEach(i => { f.x[i] = g.x[o[i]]; f.z[i] = g.z[o[i]]; f.r[i] = g.r[o[i]] }) }
    if (this.phone) this.shuffleLimit([tun, aud, baz, coin, sun, nig, fin])
  }
  /** When a slow phone drops some people, the gaps should be spread out, not one-sided. */
  private shuffleLimit(fs: Spot[]) { const n = this.crowd.count, o = Array.from({ length: n - 22 }, (_, i) => i + 22).map(i => [i, rnd()] as const).sort((a, b) => a[1] - b[1]).map(a => a[0]); for (const f of fs) for (const k of ['x', 'z', 'r', 'y', 'c', 's'] as const) { const s = f[k].slice(); o.forEach((from, j) => { f[k][j + 22] = s[from] }) } }

  /** Far seats use small animated pictures rendered from the same real people. */
  private bakeSprites() {
    const cols = 9, rows = 4, rt = new THREE.WebGLRenderTarget(1152, 1088, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), sc = new THREE.Scene(), cw = 1.15, ch = 2.45, cam = new THREE.OrthographicCamera(0, cols * cw, rows * ch, 0, .1, 40)
    cam.position.set(0, 0, 20)
    const clips: ClipName[] = ['cheerB', 'cheerD', 'cheerA', 'clap'], keep = [lights.uSky.value.clone(), lights.uGnd.value.clone(), lights.uFogD.value]
    lights.uSky.value.setRGB(1, 1, 1); lights.uGnd.value.setRGB(.55, .55, .55); lights.uFogD.value = 0
    const cr = new Crowd(this.pack, this.crowd.maps, 36, i => i % 9, [C('#aaa')])
    cr.update((i, a, b, o) => { const c = clips[Math.floor(i / 9)]; a.set([(i % 9 + .5) * cw, Math.floor(i / 9) * ch + .04, 0, .25], o); b.set([cr.start[c], this.pack.clips[c].n, .3 + .07 * (i % 5), .98], o) })
    sc.add(cr.group); const prev = this.r.getClearColor(new THREE.Color()); this.r.setClearColor(0, 0); this.r.setRenderTarget(rt); this.r.clear(); this.r.render(sc, cam); this.r.setRenderTarget(null); this.r.setClearColor(prev, 1)
    lights.uSky.value.copy(keep[0] as THREE.Color); lights.uGnd.value.copy(keep[1] as THREE.Color); lights.uFogD.value = keep[2] as number
    this.spU.uMap.value = rt.texture
    const list: number[] = [], per = this.phone ? 34 : 66
    for (const s of [-1, 1]) for (let r = 0; r < 9; r++) for (let i = 0; i < per; i++) if (rnd() > .1) list.push(s * (25 + r * 1.7), FLOOR + .9 * (r + 1) + .7, 6.6 + (i + rnd() * .7) * (51 / per), rnd())
    // people behind the floor crowd too, so it never just ends
    for (let r = 0; r < 5; r++) for (let i = 0; i < (this.phone ? 26 : 44); i++) list.push((i - (this.phone ? 13 : 22)) * (this.phone ? 1.6 : 1) + rnd() * .7, FLOOR, 47 + r * 1.6 + rnd(), rnd())
    // standing crowd further back and to the sides; these step out when the floor changes shape
    const half = this.phone ? 7.4 : 11.6, zEnd = this.phone ? 25.6 : 27
    for (let z = 9.4; z < 47; z += 1.35) for (let x = -22; x < 22; x += this.phone ? 1.35 : 1) if (z > zEnd || Math.abs(x) > half) list.push(x + rnd() * .7, FLOOR - 1e3, z + rnd() * .8, rnd())
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(cw, ch).translate(0, ch / 2, 0); g.index = q.index; g.attributes = q.attributes; g.setAttribute('s', new THREE.InstancedBufferAttribute(new Float32Array(list), 4)); g.instanceCount = list.length / 4
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...lights, ...this.arena.u, ...this.spU }, vertexShader: `uniform float uFill; attribute vec4 s; varying vec2 vU; varying vec3 vW; varying float vR; uniform float uTime,uBeat; void main(){ vec3 b=s.xyz; float g=1.; if(b.y<-500.){ b.y+=1000.; g=step(s.w*.8+.1,uFill); } b.y+=abs(sin(uTime*(2.4+s.w)+s.w*40.))*.09+uBeat*.16*step(.35,s.w); vec2 d=normalize(cameraPosition.xz-b.xz); vec3 p=b+g*(vec3(d.y,0,-d.x)*position.x+vec3(0,position.y,0));
        float c=floor(fract(s.w*37.7)*9.),r=floor(fract(s.w*91.3)*4.); r=mod(r+floor(uTime*1.6+s.w*9.),4.); vU=(vec2(c,r)+uv)/vec2(9.,4.); vW=p; vR=s.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; varying vec2 vU; varying vec3 vW; varying float vR; uniform sampler2D uMap; uniform float uNight; ${LIGHT} void main(){ vec4 t=texture2D(uMap,vU); if(t.a<.5) discard; vec3 V=normalize(cameraPosition-vW); vec3 n=normalize(V+vec3(0,.35,0)); vec3 col=shade(t.rgb*(.6+.7*fract(vR*13.))*1.1,n,V,vW,0.); vec2 f=fract(vU*vec2(9.,4.)); float ph=step(.72,fract(vR*5.3))*smoothstep(.055,.02,length((f-vec2(.62,.84))*vec2(1.15,2.45)))*uNight*step(.2,fract(vR*3.+uTime*.13)); gl_FragColor=vec4(fogged(col,vW)+vec3(3.4,2.8,2.4)*ph,1.); }` })
    this.sprites = new THREE.Mesh(g, m); this.sprites.frustumCulled = false; this.arena.open.add(this.sprites)
  }

  /** Draws every scene once while hidden, so nothing stutters the first time it appears. */
  private warm() {
    this.scene.traverse(o => { o.visible = true }); this.r.compile(this.scene, this.cam)
    for (const t of [0, 1.4, 2.4, 3.2, 4.2, 5.2, 6.2, 7.2, 8.2, 9.2, 10.4]) { this.t = this.goal = t; this.frame(0) }
    this.t = this.goal = 0
  }

  resize = () => {
    const w = innerWidth, h = this.el.clientHeight || innerHeight, por = w / h < .85
    const dpr = Math.min(devicePixelRatio, this.phone ? 1.75 : 2) * this.q, px = Math.min(1, Math.sqrt((this.phone ? 1.5e6 : 3.6e6) / (w * h * dpr * dpr)))
    this.r.setPixelRatio(1); const W = Math.round(w * dpr * px), H = Math.round(h * dpr * px)
    this.r.setSize(W, H, false); this.post.size(W, H); this.stats.dpr = W / w
    this.cam.aspect = w / h
    if (this.crowd && (por !== this.portrait || !this.forms.length)) { this.portrait = por; this.arena.buildTitle(por); this.arena.buildLed(por); this.led = ''; this.scene.add(this.arena.title); this.buildForms() }
  }
  pointer(x: number, y: number) { this.mouse.set(x, y) }
  drop() { this.confT = 0; this.flash = .6; this.kick = 1; this.hue = (this.hue + 1) % 4; this.arena.u.uBC.value.copy(C(['#d2587f', '#ffb347', '#ff4fa0', '#ffe3c0'][this.hue])) }
  private hue = 0
  setBeat(b: number) { lights.uBeat.value = b }
  jolt() { this.kick = .8 }
  private flash = 0; private kick = 0

  start() { this.last = performance.now(); cancelAnimationFrame(this.raf); const loop = (now: number) => { this.raf = requestAnimationFrame(loop); if (document.hidden || this.covered) { this.last = now; return } const raw = (now - this.last) / 1000; this.last = now; this.tune(raw * 1000); this.frame(Math.min(raw, .05)) }; this.raf = requestAnimationFrame(loop) }
  stop() { cancelAnimationFrame(this.raf) }

  private gaveUp = false; private tried = 0
  private tune(ms: number) {
    if (ms > 120) return
    this.acc.push(ms); if (this.acc.length < 70) return
    const s = this.acc.sort((a, b) => a - b), m = s[35]; this.stats.ms = +m.toFixed(1); this.acc = []
    if (this.gaveUp || m < 21) { if (m < 21) this.tried = 0; return }
    // lower resolution first, then the number of people; stop if it does not help (battery saver caps)
    if (this.tried > 3) { this.gaveUp = true; this.q = 1; this.limit = 1; this.resize(); return }
    this.tried++; this.q = Math.max(.55, this.q * .84); this.limit = Math.max(.55, this.limit * .85); this.resize()
  }

  /** How far through the walk the hero is, per scene. */
  private heroAt(t: number) {
    const hz = this.portrait ? -43.6 : -42
    if (t < 2.75) { const k = clamp((t - .4) / 1.85), z = mix(hz, 2.6, k), moving = ss(.38, .5, t) * (1 - ss(2.12, 2.25, t)); return { x: this.heroX * (1 - ss(.4, 1, t)), z, r: 0, y: 0, walk: moving, dist: z - hz, idle: t > 2 ? 'wave' as ClipName : 'idle' as ClipName, show: true } }
    if (t < 3.72) return { x: 0, z: 2.6, r: 0, y: 0, walk: 0, dist: 0, idle: 'talk' as ClipName, show: true }
    if (t < 4.72) { const k = (t - 3.72), z = 41 - k * 17; return { x: 0, z, r: Math.PI, y: FLOOR, walk: 1, dist: k * 17, idle: 'idle' as ClipName, show: true } }
    if (t < 5.68) return { x: 0, z: 24, r: 0, y: FLOOR, walk: 0, dist: 0, idle: 'idle' as ClipName, show: false }
    if (t < 6.75) return { x: 0, z: 4.6, r: 0, y: 0, walk: 0, dist: 0, idle: 'idle' as ClipName, show: true }
    if (t < 7.72) return { x: 2.9, z: 1.2, r: -.2, y: 0, walk: 0, dist: 0, idle: 'cheerB' as ClipName, show: true }
    if (t < 8.86) return { x: 0, z: 0, r: 0, y: 0, walk: 0, dist: 0, idle: 'idle' as ClipName, show: false }
    if (t < 9.7) return { x: 0, z: -34.5, r: 0, y: 0, walk: 0, dist: 0, idle: 'run' as ClipName, show: true }
    return { x: 0, z: 24, r: 0, y: FLOOR, walk: 0, dist: 0, idle: 'idle' as ClipName, show: false }
  }

  private moveT = 0
  frame(dt: number) {
    const L = lights, A = this.arena, U = A.u, now = (L.uTime.value += dt), run = this.mode === 'run' && this.run
    this.intro = Math.min(1, this.intro + dt / (this.calm ? .01 : 2.6))
    const d = this.goal - this.t; this.t = this.calm || Math.abs(d) > 2.5 ? this.goal : this.t + d * (1 - Math.exp(-dt * 7))
    const t = run ? 9.2 : this.t, sc = Math.min(N_SCENES - 1, Math.floor(t + .25))

    // beat: real music when the visitor plays, otherwise a quiet 124 bpm pulse at night
    if (!this.music) { const b = (now * 124 / 60) % 1; this.level = t > 6.8 && t < 8.8 ? .35 + .3 * Math.sin(now * 1.7) : .3; L.uBeat.value = (t > 6.7 && t < 8.8 ? .55 : .15) * Math.exp(-b * 5) }
    U.uLevel.value += (this.level - U.uLevel.value) * .3

    // mood
    let i = 0; while (i < MOODS.length - 2 && MOODS[i + 1].t < t) i++
    const a = MOODS[i], b = MOODS[i + 1], k = ss(a.t, b.t, t), n = a.n.map((v, j) => mix(v, b.n[j], k)), cl = (o: THREE.Color, x: 'sky' | 'gnd' | 'key' | 'sun' | 'w1' | 'w2' | 'fog' | 'top' | 'hor') => o.lerpColors(a[x], b[x], k)
    cl(L.uSky.value, 'sky'); cl(L.uGnd.value, 'gnd'); cl(L.uKeyC.value, 'key'); cl(L.uSunC.value, 'sun'); cl(L.uW1.value, 'w1'); cl(L.uW2.value, 'w2'); cl(L.uFogC.value, 'fog'); cl(U.uTop.value, 'top'); cl(U.uHor.value, 'hor')
    L.uFogD.value = n[0]; this.post.u.expo.value = n[1]; U.uNight.value = n[2]; U.uBeam.value = n[3]; U.uLaser.value = n[4] * (this.music ? .5 + L.uBeat.value * 1.2 : .4 + L.uBeat.value); U.uDust.value = n[5]; U.uLed.value = n[6]
    U.uSunS.value = t > 5.5 && t < 7 ? ss(5.6, 6, t) : 0
    L.uSunD.value.set(t < 5.6 ? -.7 : .02, n[8], t < 5.6 ? -.35 : 1).normalize()
    const inTun = t < 2 || (t > 8.6 && t < 9.75), hz = this.heroAt(t)
    L.uKeyP.value.set(0, inTun ? 2.6 : 9, inTun ? -5 : -4); L.uKeyR.value = inTun ? (t > 8 ? 17 : 13) : 13
    U.uExit.value = inTun ? .35 + .65 * ss(0, .55, this.intro) + ss(1.4, 1.95, t) * 1.1 * (t < 3 ? 1 : 0) : 0
    U.uLit.value = t < 3 ? ss(.05, .8, this.intro) : 1
    A.tunnel.visible = t < 2.9 || (t > 8.5 && t < 9.95); A.open.visible = t > 1.5 && (t < 8.92 || t > 9.6)
    A.exit.visible = t < 2.02 || t > 8.5; A.back.visible = A.open.visible && this.cam.position.z > -6.8 && t > 2.1
    U.uMove.value = run ? run.dist : t > 8.4 ? (this.moveT += dt * 5.2 * (t > 8.8 ? 1 : 0)) : 0

    // title flies out of the light, then the hero walks through it
    const e = 1 - Math.pow(1 - clamp((this.intro - .16) / .74), 4), tz = mix(-9, -37.4, e), pass = ss(.3, .8, t); A.title.visible = t < 1.05
    if (A.title.visible) { A.title.position.set(0, this.portrait ? .55 : 1.05, tz); A.title.children.forEach((o, j) => { const ud = o.userData as { i: number; m: number; h: number }; o.position.z = ud.i * (.2 + (1 - e) * 1.5 + pass * .5); o.position.y = ud.m * ud.h / 2 - (ud.m < 0 ? 2 * A.title.position.y : 0); const mt = A.titleMats[j]; const fade = 1 - ss(.55, 1, t); mt.uniforms.a.value = (ud.i ? .17 * Math.pow(1 - ud.i / 11, 1.4) * (1 + 2 * (1 - e)) : 1) * ss(0, .25, e) * fade * (ud.m < 0 ? .3 : 1); mt.uniforms.sweep.value = ((now * .28) % 2.6) - .5 }) }
    this.heroX = this.portrait ? 0 : -this.gapX() * (6.2 / 10.8)

    // LED wall
    const want = sc <= 2 ? 'none' : sc === 3 ? 'pitch' : sc === 4 ? 'open' : sc === 5 ? 'deal' : sc === 6 ? 'sun' : sc === 7 || sc === 8 ? 'live' : 'yours'
    if (want !== this.led) { this.led = want; U.uLed1.value = A.ledTex[want] }
    U.uMode.value = sc <= 2 ? 0 : sc === 3 ? 3 : sc === 4 ? 2 : sc === 5 ? 1 : sc === 6 ? 4 : 5
    this.spU.uFill.value = Math.max(ss(1.5, 1.6, t) * (1 - ss(3.5, 3.75, t)), ss(5.75, 6, t) * (1 - ss(9.6, 9.7, t)))
    // set pieces
    const rise = ss(3.55, 3.95, t) * (1 - ss(4.6, 4.95, t)); A.stalls.position.y = A.bulbs.position.y = FLOOR - (1 - rise) * 5; A.stalls.visible = A.bulbs.visible = rise > .001
    const eight = ss(4.8, 5.1, t) * (1 - ss(5.55, 5.8, t)), fin = ss(9.8, 10.1, t); U.uGlow.value = Math.max(eight, fin); U.uFlip.value = t > 7 ? -1 : 1; U.uShape.value = this.shapes[t > 7 ? '27' : 'rs']
    A.booth.visible = t > 6.7 && t < 8.9; A.mic.visible = t > 1.5 && t < 5.7; A.led.visible = A.open.visible
    this.confT += dt; if (this.confT < 9) { U.uConfT.value = this.confT; A.conf.visible = A.open.visible } else A.conf.visible = false
    A.jets.visible = this.confT < 2 && t > 6.8 && t < 8.8
    if (!this.music && t > 7.1 && t < 7.6 && this.confT > 11) this.confT = 0
    if (t > 2.08 && t < 2.6 && this.confT > 14) this.confT = 0
    if (t > 6.7 && t < 8.9) L.uSpot.value.set(.8, -1, 3.6, 2.6); else L.uSpot.value.set(hz.x, hz.z, 2.6, n[7] * 2.2)

    // hero
    const H = this.hero, clips = this.pack.clips; H.mesh.visible = run ? true : hz.show && !(t > 8.8 && this.cam.position.z > -36.5)
    if (run) { H.mesh.position.set(run.x, run.y, -34.5); H.mesh.rotation.set(run.tilt, 0, 0); H.set(run.mix) }
    else { H.mesh.rotation.set(0, hz.r, 0); H.mesh.position.set(hz.x, hz.y, hz.z); const c = clips[hz.idle]; H.set([[hz.idle, now / c.dur, 1 - hz.walk], ['walk', hz.dist / clips.walk.travel, hz.walk]]) }
    H.mirror.visible = H.mesh.visible && H.mesh.position.y > -.5 && A.tunnel.visible; H.mirror.position.set(H.mesh.position.x, -H.mesh.position.y, H.mesh.position.z); H.mirror.rotation.set(-H.mesh.rotation.x, H.mesh.rotation.y, 0)
    H.mirror.scale.y = -1

    this.camera(t, hz, dt, run || null)
    this.people(t, now, run || null)
    this.frames.forEach(f => f(dt))
    this.flash *= Math.exp(-dt * 7); this.kick *= Math.exp(-dt * 5)
    const door = Math.exp(-Math.pow((t - 2.0) * 9, 2)) + Math.exp(-Math.pow((t - 9.72) * 14, 2)) * .8
    this.post.u.flash.value = clamp((this.calm ? 0 : this.flash) + door * .62); this.post.u.ca.value = this.calm ? 0 : this.kick * .02 + clamp(Math.abs(d) * .008, 0, .006); this.post.u.time.value = now % 10
    this.r.info.reset(); this.post.render(this.scene, this.cam); this.stats.calls = this.r.info.render.calls; this.stats.tris = this.r.info.render.triangles
    if (!this.shown && this.intro > 0 && dt > 0) { this.shown = true; this.el.classList.add('on') }
  }

  private gapX() { if (!this.gx) { const c = document.createElement('canvas').getContext('2d')!; c.font = '400 200px Display'; const a = c.measureText('E SUMMIT').width, b = c.measureText('2027').width; this.gx = ((a + 47) / (a + b + 95) - .5) * 7.7 } return this.gx }
  private gx = 0

  private camera(t: number, h: { z: number; y: number }, dt: number, run: RunState | null) {
    const P = this.portrait, get = (k: Key) => { const p = (P && k.tall?.p) || k.p, l = (P && k.tall?.l) || k.l, r = k.rel ? h.z : 0, y = k.rel ? h.y : 0; return [p[0], p[1] + y, p[2] + r, l[0], l[1] + y, l[2] + r, (P && k.tall?.f) || (P ? k.f * 1.18 : k.f)] }
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++
    const K = [KEYS[Math.max(0, i - 1)], KEYS[i], KEYS[i + 1], KEYS[Math.min(KEYS.length - 1, i + 2)]], v = K.map(get), s = clamp((t - K[1].t) / (K[2].t - K[1].t)), D = K[2].t - K[1].t
    const o = v[1].map((_, j) => { const m = (a: number, b: number, c: number) => { const d0 = (v[b][j] - v[a][j]) / Math.max(1e-3, K[b].t - K[a].t), d1 = (v[c][j] - v[b][j]) / Math.max(1e-3, K[c].t - K[b].t); return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1) }, m1 = i ? m(0, 1, 2) : 0, m2 = i < KEYS.length - 2 ? m(1, 2, 3) : 0, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * v[1][j] + (s3 - 2 * s2 + s) * D * m1 + (-2 * s3 + 3 * s2) * v[2][j] + (s3 - s2) * D * m2 })
    if (run) { const T = P ? [run.x * .55, 3.0, -40.6, run.x * .4, 1.15, -29, 56] : [run.x * .5, 2.6, -40.2, run.x * .4, 1.2, -29, 46]; this.p.lerp(new THREE.Vector3(T[0], T[1], T[2]), 1 - Math.exp(-dt * 8)); this.l.lerp(new THREE.Vector3(T[3], T[4], T[5]), 1 - Math.exp(-dt * 8)); this.fov = mix(this.fov, T[6], 1 - Math.exp(-dt * 6)); this.p.x += (Math.random() - .5) * run.shake * .3; this.p.y += (Math.random() - .5) * run.shake * .3 }
    else { this.p.set(o[0], o[1], o[2]); this.l.set(o[3], o[4], o[5]); this.fov = o[6] }
    this.m2.lerp(this.mouse, 1 - Math.exp(-dt * 3)); const far = this.p.distanceTo(this.l), c = this.cam, w = this.calm || run ? 0 : 1, now = lights.uTime.value
    c.position.copy(this.p); c.position.x += (-this.m2.x * .035 * Math.min(far, 9) + Math.sin(now * .5) * .03) * w * (t > 2 && this.p.z > this.l.z ? -1 : 1); c.position.y += (this.m2.y * .02 * Math.min(far, 9) + Math.sin(now * .7) * .02) * w - this.kick * .12
    c.up.set(0, 1, 0); c.lookAt(this.l); if (Math.abs(c.fov - this.fov) > .001 || dt === 0) c.fov = this.fov; c.updateProjectionMatrix()
    // slide the subject away from the words: right on wide screens, up on phones
    const sx = P || run ? 0 : ramp(t, [[.5, 0], [1, .3], [1.45, .12], [2.1, .16], [2.6, .2], [3, .22], [3.7, 0], [4, .26], [4.6, .2], [5, .3], [5.6, .2], [6, .2], [7.6, .24], [8, 0], [8.8, 0], [9, .26], [9.6, .1], [10, .36]]), sy = run ? 0 : P ? ramp(t, [[.6, 0], [1.2, .14], [2, .14], [2.25, .34], [2.55, .34], [2.8, .14], [3, .2], [5, .06], [6, .16], [7, .24], [8, .3], [8.8, .1], [9, .22], [9.7, .1], [10, .46]]) : ramp(t, [[3, 0], [8, .12], [8.6, .12], [9, 0]])
    c.projectionMatrix.elements[8] = -sx; c.projectionMatrix.elements[9] = -sy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld()
  }

  private people(t: number, now: number, run: RunState | null) {
    const F = this.forms, clips = this.pack.clips, cp = this.cam.position, start = this.crowd.start, seg = Math.min(9, Math.floor(t)), prog = t - seg, A = F[seg], B = F[seg + 1], same = A === B, beat = lights.uBeat.value, night = t > 6.6 && t < 8.9
    if (run || (t > 8.9 && t < 9.62)) {
      const ms = run ? run.mates : []
      this.crowd.update((i, a, b, o) => { const m = ms.findIndex(q => q.cast === i); if (m < 0) { b[o + 3] = 0; return } const q = ms[m]; a.set([q.x, q.y, q.z, q.phase < 0 ? Math.PI : 0], o); const c = q.phase < 0 ? 'wave' : 'run'; b.set([start[c], clips[c].n, q.phase < 0 ? (now / clips.wave.dur) % 1 : q.phase % 1, 1], o) }); return
    }
    this.crowd.update((i, a, b, o) => {
      const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
      let x = A.x[i], z = A.z[i], y = A.y[i], r = A.r[i], c = CROWD_CLIPS[A.c[i]], ph = now / clips[c].dur * (.92 + h * .16) + h
      if (!same && seg !== 1) {
        const st = .5 + h * .16, k = clamp((prog - st) / (.3)), e = k * k * (3 - 2 * k)
        if (e > 0) { const dx = B.x[i] - x, dz = B.z[i] - z, len = Math.hypot(dx, dz); if (e >= 1) { x = B.x[i]; z = B.z[i]; y = B.y[i]; r = B.r[i]; c = CROWD_CLIPS[B.c[i]]; ph = now / clips[c].dur * (.92 + h * .16) + h } else { x += dx * e; z += dz * e; y = FLOOR; if (len > .8) { r = Math.atan2(dx, dz); c = 'run'; ph = e * len / clips.run.travel + h } } }
      } else if (seg === 1 && i < 22 && t > 1.98) { x = B.x[i]; z = B.z[i]; y = B.y[i]; r = B.r[i] }
      let s = A.s[i]
      if (night) y += Math.max(0, Math.sin((beat > 0 ? Math.pow(beat, .5) : 0) * 1.6)) * (.17 + .3 * Math.exp(-this.confT * .5)) * (h > .25 ? 1 : 0)
      // the DJ
      if (i === 5 && t > 6.7 && t < 7.75) { x = 0; z = -1.85; y = .02; r = 0; c = 'cheerE'; ph = now / clips.cheerE.dur }
      const d2 = (x - cp.x) ** 2 + (z - cp.z) ** 2; if (d2 < 1.3 && Math.abs(cp.y - y - 1) < 1.6) s = 0
      if (t < 1.5 && i >= 22) s = 0
      a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = r; b[o] = start[c]; b[o + 1] = clips[c].n; b[o + 2] = ph - Math.floor(ph); b[o + 3] = s
    }, Math.max(22, Math.floor(this.crowd.count * this.limit)))
  }
}
export { TUN }
