// Realistic people: skeletons, motion capture clips, one hero and a crowd skinned on the GPU.
import * as THREE from 'three'
import binUrl from '../assets/people.bin?url'
import { LIGHT, lights } from './light'

type Ref = [number, number]
interface CharH { name: string; tex: string; hero: boolean; par: number[]; pos: Ref; nor: Ref; uv: Ref; si: Ref; sw: Ref; idx: Ref; inv: Ref; loc: Ref; rest: Ref }
interface ClipH { name: string; n: number; dur: number; bones: number; q: Ref; p: Ref; travel: number }
export interface Char { par: number[]; geo: THREE.BufferGeometry; inv: Float32Array; loc: Float32Array; rest: Float32Array; tex: string }
export interface Clip { n: number; dur: number; bones: number; q: Int16Array; p: Float32Array; travel: number }
export type ClipName = 'walk' | 'run' | 'idle' | 'talk' | 'present' | 'wave' | 'clap' | 'cheerA' | 'cheerB' | 'cheerC' | 'cheerD' | 'cheerE'

export interface Pack { hero: Char; cast: Char[]; clips: Record<ClipName, Clip>; core: number }

/** Weak networks drop files: try a few times before giving up. */
export async function again<T>(f: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 1; ; i++) try { return await f() } catch (e) { if (i >= tries) throw e; await new Promise(r => setTimeout(r, 400 * i * i)) }
}
export async function loadPack(): Promise<Pack> {
  const buf = await again(async () => { const r = await fetch(binUrl); if (!r.ok) throw new Error('people ' + r.status); return r.arrayBuffer() })
  const hl = new DataView(buf).getUint32(0, true)
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))) as { chars: CharH[]; clips: ClipH[]; core: number }
  const base = 4 + hl
  const f32 = (r: Ref) => new Float32Array(buf, base + r[0], r[1])
  const i16 = (r: Ref) => new Int16Array(buf, base + r[0], r[1])
  const mk = (c: CharH): Char => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(i16(c.pos), 4))
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, base + c.nor[0], c.nor[1]), 4, true))
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, base + c.uv[0], c.uv[1]), 2, true))
    g.setAttribute('aSi', new THREE.BufferAttribute(new Uint8Array(buf, base + c.si[0], c.si[1]), 4))
    g.setAttribute('aSw', new THREE.BufferAttribute(new Uint8Array(buf, base + c.sw[0], c.sw[1]), 4, true))
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, base + c.idx[0], c.idx[1]), 1))
    return { par: c.par, geo: g, inv: f32(c.inv), loc: f32(c.loc), rest: f32(c.rest), tex: c.tex }
  }
  const chars = h.chars.map(mk)
  const clips = Object.fromEntries(h.clips.map(c => [c.name, { n: c.n, dur: c.dur, bones: c.bones, q: i16(c.q), p: f32(c.p), travel: c.travel / 100 }])) as Pack['clips']
  return { hero: chars[0], cast: chars.slice(1), clips, core: h.core }
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
const mats = Array.from({ length: 60 }, () => new THREE.Matrix4()), tmp = new THREE.Matrix4()
export type Mix = [ClipName, number, number][] // clip, time in clips (loops), weight

/** Poses a skeleton and writes three rows per bone. */
export function pose(pack: Pack, ch: Char, mix: Mix, out: Float32Array, off = 0, post?: (bone: number, q: THREE.Quaternion, p: THREE.Vector3) => void) {
  const live = mix.filter(m => m[2] > 0.001)
  for (let b = 0; b < ch.par.length; b++) {
    let acc = 0
    va.fromArray(ch.loc, b * 3)
    if (!b) vb.set(0, 0, 0)
    for (const [name, t, w] of live) {
      const c = pack.clips[name], f = (t - Math.floor(t)) * c.n, i = Math.floor(f) % c.n, j = (i + 1) % c.n, k = f - Math.floor(f)
      if (b < c.bones) {
        const s = 1 / 32767, o = (i * c.bones + b) * 4, r = (j * c.bones + b) * 4
        qb.set(c.q[o] * s, c.q[o + 1] * s, c.q[o + 2] * s, c.q[o + 3] * s)
        qc.set(c.q[r] * s, c.q[r + 1] * s, c.q[r + 2] * s, c.q[r + 3] * s)
        qb.slerp(qc, k)
      } else qb.fromArray(ch.rest, b * 4)
      acc += w
      if (acc === w) qa.copy(qb)
      else qa.slerp(qb, w / acc)
      if (!b) { vb.x += c.p[i * 3] * w; vb.y += (c.p[i * 3 + 1] * (1 - k) + c.p[j * 3 + 1] * k) * w; vb.z += c.p[i * 3 + 2] * w }
    }
    if (!b) va.copy(vb).multiplyScalar(ch.loc[1] / 90 / acc)
    post?.(b, qa, va)
    mats[b].compose(va, qa, one)
    if (b) mats[b].premultiply(mats[ch.par[b]])
    tmp.fromArray(ch.inv, b * 16).premultiply(mats[b])
    const e = tmp.elements, o = off + b * 12
    for (let r = 0; r < 3; r++) { out[o + r * 4] = e[r]; out[o + r * 4 + 1] = e[r + 4]; out[o + r * 4 + 2] = e[r + 8]; out[o + r * 4 + 3] = e[r + 12] * 0.01 }
  }
}

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMap; uniform sampler2D uNor; uniform float uHero;
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vTint;
${LIGHT}
void main(){
  vec4 c=texture2D(uMap,vUv); if(c.a<.5) discard;
  vec3 alb=pow(c.rgb,vec3(2.1)); float sk=step(.333,vUv.x)*step(vUv.x,.667); float al=dot(alb,vec3(.33)); alb=mix(alb,mix(vec3(al),alb,.72)*vec3(1.,.9,.86),sk); vec3 n=normalize(vN);
  vec3 V=normalize(cameraPosition-vW);
  if(uHero>.5){ vec3 dp1=dFdx(vW),dp2=dFdy(vW); vec2 du1=dFdx(vUv),du2=dFdy(vUv);
    vec3 a=cross(dp2,n),b=cross(n,dp1); vec3 T=a*du1.x+b*du2.x,B=a*du1.y+b*du2.y; float im=inversesqrt(max(dot(T,T),dot(B,B))+1e-12);
    vec3 m=texture2D(uNor,vUv).xyz*2.-1.; n=normalize(T*im*m.x-B*im*m.y+n*m.z); }
  if(!gl_FrontFacing) n=-n;
  // clothes only (first third of the atlas) take a tint, so the crowd never repeats
  alb=mix(alb,alb*vTint.rgb*1.5,step(vUv.x,.333)*.75);
  vec3 col=shade(alb,n,V,vW,mix(.35,.55,uHero));
  gl_FragColor=vec4(fogged(col,vW),1.);
}`

const VSKIN = /* glsl */ `
attribute vec4 aSi; attribute vec4 aSw; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vTint;`

export const texLoader = new THREE.TextureLoader()
const urls = import.meta.glob('../assets/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export async function tex(name: string, srgb = false) {
  const t = await again(() => texLoader.loadAsync(urls[`../assets/${name}.webp`]))
  t.flipY = false; t.anisotropy = 4
  if (srgb) t.colorSpace = THREE.NoColorSpace
  return t
}

export class Hero {
  mesh: THREE.Mesh; mirror: THREE.Mesh; rows: Float32Array
  constructor(public pack: Pack, map: THREE.Texture, nor: THREE.Texture) {
    const nb = pack.hero.par.length
    this.rows = new Float32Array(nb * 12)
    const arr = Array.from({ length: nb * 3 }, (_, i) => new THREE.Vector4().fromArray(this.rows, i * 4))
    this.uB = { value: arr }
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...lights, uB: this.uB, uMap: { value: map }, uNor: { value: nor }, uHero: { value: 1 } }, fragmentShader: FRAG,
      vertexShader: `uniform vec4 uB[${nb * 3}];${VSKIN}
      void main(){ vec3 P=vec3(0),NN=vec3(0); vec4 s=vec4(position*1e-4,1.);
        for(int i=0;i<4;i++){ int b=int(aSi[i]+.5)*3; vec4 r0=uB[b],r1=uB[b+1],r2=uB[b+2];
          P+=aSw[i]*vec3(dot(r0,s),dot(r1,s),dot(r2,s)); NN+=aSw[i]*vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal)); }
        vec4 w=modelMatrix*vec4(P,1.); vW=w.xyz; vN=mat3(modelMatrix)*NN; vUv=uv; vTint=vec4(.667); gl_Position=projectionMatrix*viewMatrix*w; }`,
    })
    this.mesh = new THREE.Mesh(pack.hero.geo, mat); this.mesh.frustumCulled = false
    this.mirror = new THREE.Mesh(pack.hero.geo, mat); this.mirror.frustumCulled = false; this.mirror.scale.y = -1
  }
  uB: { value: THREE.Vector4[] }
  set(mix: Mix, post?: Parameters<typeof pose>[5]) {
    pose(this.pack, this.pack.hero, mix, this.rows, 0, post)
    this.uB.value.forEach((v, i) => v.fromArray(this.rows, i * 4))
  }
}

export const CROWD_CLIPS: ClipName[] = ['idle', 'talk', 'wave', 'clap', 'cheerA', 'cheerB', 'cheerC', 'cheerD', 'cheerE', 'run', 'walk']

export class Crowd {
  group = new THREE.Group()
  uniforms: Record<string, THREE.IUniform>
  start: Record<string, number> = {}
  private sets: { geo: THREE.InstancedBufferGeometry; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute; ids: number[]; mesh: THREE.Mesh }[] = []
  maps: THREE.Texture[]
  boneTex: THREE.DataTexture
  constructor(public pack: Pack, maps: THREE.Texture[], public count: number, castOf: (i: number) => number, tints: THREE.Color[]) {
    this.maps = maps
    const W = pack.core * 3 * pack.cast.length
    let H = 0
    for (const n of CROWD_CLIPS) { this.start[n] = H; H += pack.clips[n].n }
    const data = new Float32Array(W * H * 4), row = new Float32Array(pack.core * 12)
    pack.cast.forEach((c, ci) => {
      for (const n of CROWD_CLIPS) for (let f = 0; f < pack.clips[n].n; f++) {
        pose(pack, c, [[n, (f + 1e-4) / pack.clips[n].n, 1]], row)
        data.set(row, ((this.start[n] + f) * W + ci * pack.core * 3) * 4)
      }
    })
    this.boneTex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType)
    this.boneTex.needsUpdate = true
    this.uniforms = { uBones: { value: this.boneTex }, ...lights }
    pack.cast.forEach((c, ci) => {
      const ids = Array.from({ length: count }, (_, i) => i).filter(i => castOf(i) === ci)
      const g = new THREE.InstancedBufferGeometry()
      g.index = c.geo.index
      for (const k of Object.keys(c.geo.attributes)) g.setAttribute(k, c.geo.attributes[k])
      const a = new THREE.InstancedBufferAttribute(new Float32Array(ids.length * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(ids.length * 4), 4)
      const t = new THREE.InstancedBufferAttribute(new Float32Array(ids.flatMap(i => [...tints[i % tints.length].toArray(), 1])), 4)
      a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute('iA', a); g.setAttribute('iB', b); g.setAttribute('iT', t)
      g.instanceCount = ids.length
      const mat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide, uniforms: { ...this.uniforms, uMap: { value: maps[ci] }, uNor: { value: null }, uHero: { value: 0 } }, fragmentShader: FRAG,
        vertexShader: CROWD_VERT(ci * pack.core * 3),
      })
      const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false
      this.group.add(mesh)
      this.sets.push({ geo: g, a, b, ids, mesh })
    })
  }
  /** f writes [x,y,z,rot] and [clip start row, frames, phase 0..1, scale] for person i. */
  update(f: (i: number, a: Float32Array, b: Float32Array, o: number) => void, limit = this.count) {
    for (const s of this.sets) {
      let k = 0
      for (const id of s.ids) { if (id >= limit) break; f(id, s.a.array as Float32Array, s.b.array as Float32Array, k * 4); if ((s.b.array as Float32Array)[k * 4 + 3] > 0) k++ }
      s.geo.instanceCount = k; s.mesh.visible = k > 0
      s.a.needsUpdate = s.b.needsUpdate = true
    }
  }
}

const CROWD_VERT = (col: number) => `uniform highp sampler2D uBones; attribute vec4 iA; attribute vec4 iB; attribute vec4 iT;${VSKIN}
void main(){ vec4 s=vec4(position*1e-4,1.); vec3 P=vec3(0),NN=vec3(0);
  float f=iB.z*iB.y; int f0=int(iB.x+floor(f)+.5), f1=int(iB.x+mod(floor(f)+1.,iB.y)+.5); float k=fract(f);
  for(int i=0;i<3;i++){ if(aSw[i]<=0.) continue; int b=int(aSi[i]+.5)*3+${col};
    vec4 r0=mix(texelFetch(uBones,ivec2(b,f0),0),texelFetch(uBones,ivec2(b,f1),0),k);
    vec4 r1=mix(texelFetch(uBones,ivec2(b+1,f0),0),texelFetch(uBones,ivec2(b+1,f1),0),k);
    vec4 r2=mix(texelFetch(uBones,ivec2(b+2,f0),0),texelFetch(uBones,ivec2(b+2,f1),0),k);
    P+=aSw[i]*vec3(dot(r0,s),dot(r1,s),dot(r2,s)); NN+=aSw[i]*vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal)); }
  P/=max(aSw.x+aSw.y+aSw.z,.01);
  float c=cos(iA.w),q=sin(iA.w); mat3 R=mat3(c,0,-q,0,1,0,q,0,c);
  vec4 w=vec4(R*(P*iB.w)+iA.xyz,1.); vW=w.xyz; vN=R*NN; vUv=uv; vTint=iT; gl_Position=projectionMatrix*viewMatrix*w; }`
