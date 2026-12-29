import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { C, LIGHT, lights } from './light'

export const FLOOR = -1.4, TUN = { a: -50, b: -7, w: 8, h: 5.2, gap: 2.6 }
const box = (w: number, h: number, d: number, x: number, y: number, z: number, col: string, emit = 0, ry = 0) => {
  const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z)
  return paint(g, col, emit)
}
export const paint = (g: THREE.BufferGeometry, col: string, emit = 0) => {
  const c = C(col), n = g.attributes.position.count, a = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, emit], i * 4)
  g.setAttribute('col', new THREE.BufferAttribute(a, 4)); return g.index ? g.toNonIndexed() : g
}
export const VSOLID = `attribute vec4 col; varying vec4 vC; varying vec3 vN; varying vec3 vW; varying vec2 vU;
void main(){ mat4 m=modelMatrix;
#ifdef USE_INSTANCING
 m=modelMatrix*instanceMatrix;
#endif
 vec4 w=m*vec4(position,1.); vW=w.xyz; vN=mat3(m)*normal; vC=col; vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }`
export const solidMat = (extra = {}, body = '') => new THREE.ShaderMaterial({ uniforms: { ...lights, ...extra }, vertexShader: VSOLID,
  fragmentShader: `precision highp float; varying vec4 vC; varying vec3 vN; varying vec3 vW; varying vec2 vU; ${Object.keys(extra).map(k => `uniform ${k === 'uMap' ? 'sampler2D' : 'float'} ${k};`).join('')} ${LIGHT}
  void main(){ vec3 n=normalize(vN),V=normalize(cameraPosition-vW); vec3 alb=vC.rgb; float em=vC.a; ${body} gl_FragColor=vec4(fogged(shade(alb,n,V,vW,.4)*(1.-min(em,1.))+alb*em,vW),1.); }` })
export const solid = (parts: THREE.BufferGeometry[], mat = solidMat()) => { const m = new THREE.Mesh(mergeGeometries(parts), mat); m.frustumCulled = false; return m }

export const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const }
/** Draws text stretched to fill a box, so the condensed letters always fit edge to edge. */
export function fitText(x: CanvasRenderingContext2D, s: string, cx: number, cy: number, w: number, h: number) {
  if (s === '₹') { // drawn by hand: the display font has no rupee sign
    const k = Math.min(w / 100, h / 140); x.save(); x.translate(cx - 50 * k, cy - 70 * k); x.scale(k, k); x.strokeStyle = x.fillStyle; x.lineWidth = 18; x.lineJoin = 'round'
    x.beginPath(); x.moveTo(0, 9); x.lineTo(100, 9); x.moveTo(0, 43); x.lineTo(100, 43); x.moveTo(6, 9); x.lineTo(34, 9); x.bezierCurveTo(82, 9, 82, 78, 34, 78); x.lineTo(8, 78); x.lineTo(74, 140); x.stroke(); x.restore(); return 100 / 140
  }
  x.save(); x.font = '400 200px Display'; x.textBaseline = 'alphabetic'; const m = x.measureText(s), th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
  const k = Math.min(w / tw, h / th); x.translate(cx, cy); x.scale(k, k); x.fillText(s, m.actualBoundingBoxLeft - tw / 2, m.actualBoundingBoxAscent - th / 2); x.restore(); return tw / th
}

const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);} float fb(vec2 p){return ns(p)*.5+ns(p*2.1)*.27+ns(p*4.3)*.15+ns(p*8.7)*.08;}`

export class Arena {
  root = new THREE.Group()
  tunnel = new THREE.Group(); open = new THREE.Group()
  u = { uTime: lights.uTime, uBeat: lights.uBeat, uLit: { value: 0 }, uMove: { value: 0 }, uExit: { value: 1 }, uMode: { value: 0 }, uLed: { value: 1 }, uLed1: { value: null as THREE.Texture | null }, uGlow: { value: 0 }, uFlip: { value: 1 }, uShape: { value: null as THREE.Texture | null }, uNight: { value: 0 }, uTop: { value: C('#000') }, uHor: { value: C('#000') }, uSunS: { value: 0 }, uBeam: { value: 0 }, uLaser: { value: 0 }, uConf: { value: 0 }, uConfT: { value: 0 }, uLevel: { value: 0 }, uDust: { value: 0 }, uBC: { value: C('#d2587f') }, uFlash: { value: 0 } }
  stalls: THREE.Mesh; bulbs: THREE.Points; booth: THREE.Mesh; mic: THREE.Mesh; title = new THREE.Group(); titleMats: THREE.ShaderMaterial[] = []
  ledTex: Record<string, THREE.Texture> = {}

  constructor(phone: boolean, gallery: THREE.Texture[], logos: HTMLImageElement[]) {
    const U = this.u, S = (o: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({ ...o, uniforms: { ...lights, ...U, ...(o.uniforms || {}) } })
    const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = this.open, order = 0) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; to.add(o); return o }
    this.root.add(this.tunnel, this.open)
    const T = TUN, len = T.b - T.a, mid = (T.a + T.b) / 2

    // tunnel: shell lit analytically by its light frames
    const ribL = `float ribs(float z){ float g=${T.gap.toFixed(2)}; float q=mod(z+uMove+g*.5,g)-g*.5; return exp(-abs(q)*2.2); } float lit(float z){ return smoothstep(0.,.12,uLit*1.25-(${T.b.toFixed(1)}-z)/${len.toFixed(1)}); }`
    const shell = new THREE.BoxGeometry(T.w, T.h, len, 1, 1, 1).translate(0, T.h / 2, mid)
    add(shell, S({ side: THREE.BackSide, vertexShader: `varying vec3 vW; varying vec3 vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
      fragmentShader: `precision highp float; varying vec3 vW; varying vec3 vN; uniform float uLit,uMove,uExit; ${LIGHT} ${NOISE} ${ribL}
      void main(){ if(abs(vN.z)>.5) discard; if(vN.y<-.5&&vW.y<.1) discard; vec2 p=abs(vN.x)>.5?vec2(vW.z+uMove,vW.y):vec2(vW.z+uMove,vW.x);
        float seam=smoothstep(.02,.05,abs(fract(p.y/1.3)-.5)*1.3)*smoothstep(.02,.05,abs(fract(p.x/1.3)-.5)*1.3);
        float gr=.55+.6*fb(p*vec2(1.4,2.2)); vec3 base=vec3(.135,.045,.09)*gr*(.45+.55*seam);
        float l=ribs(vW.z)*lit(vW.z); vec3 c=base*(vec3(1.45,.95,1.12)*l*1.3+.06);
        c+=base*vec3(1.,.6,.42)*uExit*2.6*exp(-(${T.b.toFixed(1)}-vW.z)*.09); gl_FragColor=vec4(fogged(c,vW),1.); }` }), this.tunnel)
    const ribs = Math.floor(len / T.gap) + 2, rg = mergeGeometries([[-T.w / 2 + .06, T.h / 2, .07, T.h], [T.w / 2 - .06, T.h / 2, .07, T.h], [0, T.h - .06, T.w, .07]].map(([x, y, w, h]) => new THREE.BoxGeometry(w, h, .09).translate(x, y, 0)))
    const inst = new THREE.InstancedBufferGeometry(); inst.index = rg.index; inst.attributes = rg.attributes; inst.instanceCount = ribs
    inst.setAttribute('k', new THREE.InstancedBufferAttribute(Float32Array.from({ length: ribs }, (_, i) => i), 1))
    const ribM = (m: number) => S({ vertexShader: `attribute float k; varying float vZ; varying vec3 vW; uniform float uMove; void main(){ vec3 p=position; p.z+=${T.a.toFixed(1)}+k*${T.gap.toFixed(2)}+${T.gap.toFixed(2)}-mod(uMove+${(T.a % T.gap).toFixed(3)},${T.gap.toFixed(2)}); vZ=p.z; p.y*=${m.toFixed(1)}; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; varying float vZ; varying vec3 vW; uniform float uLit,uMove; ${LIGHT} ${ribL} void main(){ float l=lit(vZ); if(l<.01||vZ>${T.b.toFixed(1)}) discard; float fl=.88+.12*sin(uTime*2.+vZ*.7); vec3 c=mix(vec3(2.5,1.05,.42),vec3(2.9,1.6,.85),smoothstep(-30.,-8.,vZ)*.55)*l*fl*(1.+uBeat*.8); gl_FragColor=vec4(fogged(c,vW),1.); }` })
    add(inst, ribM(1), this.tunnel); add(inst, ribM(-1), this.tunnel)

    // glossy floor over the mirrored ribs, hero and title
    const fl = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const glossy = (reach: number) => S({ transparent: true, depthWrite: false, vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float; varying vec3 vW; uniform float uLit,uMove,uExit,uLed; ${LIGHT} ${NOISE} ${ribL} void main(){ float d=${T.b.toFixed(1)}-vW.z; float in_=step(0.,d);
        vec3 V=normalize(cameraPosition-vW); float fr=pow(1.-V.y,3.); vec3 c=vec3(.03,.008,.017)*(.7+.6*fb((vW.xz+vec2(0,uMove))*3.));
        c+=in_*vec3(.2,.085,.05)*ribs(vW.z)*lit(vW.z)*.45+in_*vec3(.34,.13,.08)*uExit*exp(-d*.1); c+=(1.-in_)*shade(vec3(.1,.032,.056),vec3(0,1,0),V,vW,.2);
        c+=(1.-in_)*vec3(.42,.1,.2)*uLed*exp(-(vW.z+7.)*.35)*.25; float a=mix(.9,.55,fr)+.15*(ns((vW.xz+vec2(0,uMove))*vec2(6.,.8))-.5); gl_FragColor=vec4(fogged(c,vW),mix(clamp(a,0.,1.),1.,${reach.toFixed(1)}*(1.-in_))); }` })
    const f1 = add(fl, glossy(0), this.tunnel, 2); f1.scale.set(T.w, 1, len); f1.position.set(0, 0, mid)
    const f2 = add(fl, glossy(1), this.open, 2); f2.scale.set(34, 1, 14); f2.position.set(0, 0, 0)

    // exit glow: a soft wall of light seen from inside
    const ex = add(new THREE.PlaneGeometry(T.w, T.h), S({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
      fragmentShader: `precision highp float; varying vec2 v; uniform float uExit; void main(){ vec2 p=(v-vec2(.5,.36))*vec2(1.7,1.); float g=exp(-dot(p,p)*5.); gl_FragColor=vec4(vec3(1.02,.46,.3)*uExit*(g*1.25+.1),1.); }` }), this.tunnel, 1)
    ex.position.set(0, T.h / 2, T.b - .5); ex.rotation.y = Math.PI; this.exit = ex

    gallery.forEach((t, i) => { for (const s of [-1]) { const img = t.image as { width: number; height: number }, m = add(new THREE.PlaneGeometry(3, 3 * img.height / img.width), new THREE.MeshBasicMaterial({ map: t }), this.tunnel); m.position.set((i % 2 ? -s : s) * (T.w / 2 - .1), 2.4, T.a + 14 + i * T.gap * 1.0); m.rotation.y = (i % 2 ? -1 : 1) * Math.PI / 2 } })

    // sky
    const sky = add(new THREE.SphereGeometry(600, 40, 24), S({ side: THREE.BackSide, depthWrite: false, vertexShader: `varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`,
      fragmentShader: `precision highp float; varying vec3 v; uniform vec3 uTop,uHor; uniform float uNight,uSunS; ${LIGHT} ${NOISE} void main(){ vec3 d=normalize(v); float y=max(d.y,0.); vec3 c=mix(uHor,uTop,pow(y,.42));
        float cl=fb(d.xz/(y+.12)*1.1+uTime*.004); c+=uHor*smoothstep(.48,.85,cl)*exp(-y*3.)*.75*(1.-uNight);
        float s=dot(d,uSunD); float ang=acos(clamp(s,-1.,1.)); float R=.115*uSunS; float disc=smoothstep(R,R-.006,ang)*step(.001,uSunS); vec3 sc=mix(vec3(1.9,.2,.07),vec3(2.1,.95,.28),smoothstep(-.1,.16,d.y-uSunD.y+.08)); c=mix(c,sc,disc); c+=vec3(1.1,.28,.08)*exp(-ang*4.2)*uSunS*.7;
        vec2 g=floor(d.xz/(y+.3)*140.); c+=step(.9965,h1(g))*uNight*y*1.6*(.5+.5*sin(uTime*2.+h1(g+3.)*40.));
        float a=atan(d.x,d.z); float hill=.028+.035*fb(vec2(a*5.,3.))+.02*ns(vec2(a*22.,1.)); c=mix(uHor*.16+uTop*.12,c,smoothstep(hill-.002,hill+.002,d.y)); gl_FragColor=vec4(c,1.); }` }), this.open, -5)
    sky.renderOrder = -5

    // crowd floor, with people-shaped light under the formations
    const gr = add(new THREE.PlaneGeometry(180, 150).rotateX(-Math.PI / 2), S({ vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float; varying vec3 vW; uniform float uGlow,uFlip; uniform sampler2D uShape; ${LIGHT} ${NOISE} void main(){ vec3 V=normalize(cameraPosition-vW); vec3 alb=vec3(.108,.04,.074)*(.6+.7*fb(vW.xz*1.3)); vec3 c=shade(alb,vec3(0,1,0),V,vW,.12);
        vec2 q=vec2(vW.x*uFlip,(vW.z-24.)*uFlip)/vec2(30.,20.)+.5; vec2 in_=step(vec2(0),q)*step(q,vec2(1)); vec4 g=texture2D(uShape,vec2(q.x,1.-q.y)); c+=in_.x*in_.y*uGlow*(vec3(2.1,1.05,.42)*g.r*.42+vec3(1.,.2,.42)*g.g*.5); gl_FragColor=vec4(fogged(c,vW),1.); }` }))
    gr.position.set(0, FLOOR, 60)

    // stage, truss, stands
    const p: THREE.BufferGeometry[] = [box(34, 1.38, 14, 0, FLOOR / 2 - .02, 0, '#2a131e'), box(34, .07, .08, 0, -.12, 7.02, '#f2b870', 3), box(34, .05, .08, 0, -1.2, 7.02, '#f2b870', 1.4)]
    for (const s of [-1, 1]) {
      p.push(box(.7, 17, .7, s * 17.6, 7, -6.5, '#3a1b29'), box(.7, 13.5, .7, s * 17.6, 5.4, 6.4, '#3a1b29'), box(.6, .6, 13, s * 17.6, 12, 0, '#3a1b29'), box(9.4, 13.4, .5, s * 22.6, 5.5, -7.4, '#1c0d14'))
      for (let r = 0; r < 9; r++) { const x = 25 + r * 1.7; p.push(box(1.7, .9 * (r + 1), 52, s * x, FLOOR + .45 * (r + 1) + .7, 32, r % 2 ? '#3d1c2b' : '#331724')); if (r % 4 === 0) p.push(box(.06, .06, 52, s * (x - .86), FLOOR + .9 * (r + 1) + .72, 32, '#f2b870', 1.1)) }
      p.push(box(1.7, 2.2, 52, s * 24.2, FLOOR + .8, 32, '#4a2235'))
    }
    p.push(box(36, .6, .6, 0, 13.6, 6.4, '#3a1b29'), box(36, .8, .8, 0, 14.6, -7, '#2c141f'))
    for (let i = 0; i < 12; i++) p.push(box(.5, .55, .5, -16 + i * 2.91, 13, 6.4, '#ffd9b8', 2.2))
    this.open.add(solid(p))

    // organisers' logos on the two side screens
    ;[logos.slice(0, 2), logos.slice(2)].forEach((set, i) => {
      const [c, x] = canvas(640, 900); x.fillStyle = '#4f2438'; x.fillRect(0, 0, 640, 900); x.strokeStyle = '#d1a777'; x.lineWidth = 10; x.strokeRect(16, 16, 608, 868)
      set.forEach((im, j) => { const w = 500, h = w * im.height / im.width; x.drawImage(im, 70, 900 * (j + .5) / set.length - h / 2 + (set.length > 1 ? (j ? -50 : 50) : 0), w, h) })
      const t = new THREE.CanvasTexture(c); t.anisotropy = 4
      const o = add(new THREE.PlaneGeometry(9, 12.65), S({ uniforms: { uMap: { value: t } }, vertexShader: `varying vec2 v; varying vec3 vW; void main(){ v=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `precision highp float; varying vec2 v; varying vec3 vW; uniform sampler2D uMap; ${LIGHT} void main(){ vec3 c=texture2D(uMap,v).rgb; gl_FragColor=vec4(fogged(c*c*.95,vW),1.); }` })); o.position.set((i ? 1 : -1) * 22.6, 5.5, -7.1)
    })

    // LED wall with a doorway into the tunnel
    const led = add(new THREE.PlaneGeometry(36, 14.4), S({ side: THREE.FrontSide, vertexShader: `varying vec2 v; varying vec3 vW; void main(){ v=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float; varying vec2 v; varying vec3 vW; uniform sampler2D uLed1; uniform float uMode,uLed,uLevel; ${LIGHT} ${NOISE} void main(){ vec2 m=(v-.5)*vec2(36.,14.4); if(abs(m.x)<4.&&m.y<-2.0) discard; vec2 cell=vec2(360.,144.); vec2 q=(floor(v*cell)+.5)/cell;
        vec2 f=fract(v*cell)-.5; float far=clamp(length(vW-cameraPosition)/40.,0.,1.); float dot_=mix(smoothstep(.5,.28,length(f)),.72,smoothstep(.35,.9,far));
        vec4 t=texture2D(uLed1,q); vec3 c=vec3(0); float y=q.y,x=q.x;
        if(uMode<.5){ c=vec3(.42,.07,.18)*(.3+.7*fb(q*vec2(6.,3.)+uTime*.12)); }
        else if(uMode<1.5){ float i=floor(x*36.); float h=.12+.8*pow(i/36.,1.6)*(.72+.28*sin(uTime*1.3+i*.8))+.05*h1(vec2(i,floor(uTime*3.))); c=mix(vec3(.13,.018,.06),mix(vec3(.6,.08,.26),vec3(1.5,.85,.4),i/36.),step(y,h)*step(.14,fract(x*36.))); }
        else if(uMode<2.5){ float s=step(.5,fract(x*9.+y*3.+uTime*.06)); c=mix(vec3(.42,.06,.17),vec3(1.05,.74,.48),s)*.8; }
        else if(uMode<3.5){ float r=length((q-.5)*vec2(2.5,1.)); c=vec3(.85,.3,.3)*pow(.5+.5*sin(r*26.-uTime*2.6),6.)+vec3(.15,.02,.066); }
        else if(uMode<4.5){ vec2 z=(q-vec2(.5,.3))*vec2(2.5,1.); float r=length(z); c=mix(vec3(.3,.03,.09),vec3(1.4,.34,.13),1.-y)+vec3(1.,.7,.3)*smoothstep(.34,.33,r); }
        else { float i=floor(x*48.); float e=abs(i/47.-.5)*2.; float h=(.18+.75*uLevel*(1.-e*.6))*(.45+.55*ns(vec2(i*.7,uTime*5.))); float a=step(abs(y-.5)*2.,h)*step(.2,fract(x*48.)); float r=length((q-.5)*vec2(2.5,1.)); c=mix(vec3(.05,.006,.024),mix(vec3(1.1,.14,.42),vec3(1.7,1.2,.5),e),a)+vec3(.75,.1,.32)*pow(.5+.5*sin(r*18.-uTime*6.),10.)*uBeat; }
        c=mix(c,pow(t.rgb,vec3(2.2))*1.15,t.a); gl_FragColor=vec4(fogged(c*dot_*uLed*1.15,vW),1.); }` }))
    led.position.set(0, 7.2, T.b + .02); this.led = led
    // dark backstage behind the doorway once the tunnel is out of view
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ color: C('#0b0508') })); this.back.position.set(0, 2.6, T.b - .4); this.open.add(this.back)
    this.buildLed(false)
    U.uLed1.value = this.ledTex.none

    // light beams from the truss
    const nb = phone ? 8 : 14, cone = new THREE.CylinderGeometry(.12, 2.6, 34, 14, 1, true).translate(0, -17, 0), bg = new THREE.InstancedBufferGeometry(); bg.index = cone.index; bg.attributes = cone.attributes; bg.instanceCount = nb
    bg.setAttribute('k', new THREE.InstancedBufferAttribute(Float32Array.from({ length: nb }, (_, i) => i / (nb - 1)), 1))
    add(bg, S({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `attribute float k; varying float vL; varying vec3 vN2; varying vec3 vW; varying float vK; uniform float uTime,uBeam; void main(){ float a=.75+.35*sin(uTime*.8+k*9.),b=(k-.5)*1.1+.4*sin(uTime*.6+k*5.); vL=-position.y/34.; vK=k; vec3 p=position,n=normal;
        mat3 X=mat3(1,0,0,0,cos(a),-sin(a),0,sin(a),cos(a)); mat3 Z=mat3(cos(b),sin(b),0,-sin(b),cos(b),0,0,0,1); p=Z*(transpose(X)*p); n=Z*(transpose(X)*n); p+=vec3((k-.5)*32.,13.,6.4); vN2=n; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; varying float vL; varying vec3 vN2; varying vec3 vW; varying float vK; uniform float uBeam; uniform vec3 uBC; ${LIGHT} void main(){ float e=pow(abs(dot(normalize(vN2),normalize(cameraPosition-vW))),2.5); vec3 c=mix(uBC,vec3(1.,.74,.42),step(.5,fract(vK*3.5))); gl_FragColor=vec4(c*e*pow(1.-vL,1.6)*uBeam*(.16+.5*uBeat*step(.4,fract(vK*7.+floor(uTime*2.)*.37))),1.); }` }), this.open, 5)

    // lasers
    const nl = phone ? 18 : 30, lg = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0); lg.index = q.index; lg.attributes = q.attributes; lg.instanceCount = nl
    lg.setAttribute('k', new THREE.InstancedBufferAttribute(Float32Array.from({ length: nl }, (_, i) => i), 1))
    add(lg, S({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `attribute float k; varying float vL; uniform float uTime; void main(){ float s=mod(k,2.)*2.-1.,i=floor(k*.5)/${(nl / 2).toFixed(1)}; vec3 o=vec3(s*15.,12.6,-5.); float a=(i-.5)*1.7+.55*sin(uTime*.9+s),b=-.16-.2*sin(uTime*1.3+i*2.); vec3 d=normalize(vec3(sin(a)-s*.25,b,cos(a))); vec3 c=o+d*position.x*90.; vec3 v=normalize(cross(d,normalize(cameraPosition-c))); c+=v*position.y*(.035+length(cameraPosition-c)*.0016); vL=position.x; gl_Position=projectionMatrix*viewMatrix*vec4(c,1.); }`,
      fragmentShader: `precision highp float; varying float vL; uniform float uLaser; uniform vec3 uBC; void main(){ gl_FragColor=vec4((uBC*2.+.25)*uLaser*pow(1.-vL,.7),1.); }` }), this.open, 6)

    // confetti
    const nc = phone ? 500 : 1300, cg = new THREE.InstancedBufferGeometry(), cq = new THREE.PlaneGeometry(.13, .2); cg.index = cq.index; cg.attributes = cq.attributes; cg.instanceCount = nc
    cg.setAttribute('r', new THREE.InstancedBufferAttribute(Float32Array.from({ length: nc * 4 }, () => Math.random()), 4))
    this.conf = add(cg, S({ side: THREE.DoubleSide, vertexShader: `attribute vec4 r; varying vec3 vC; uniform float uConfT; void main(){ float t=uConfT-r.w*.5; float s=r.x<.5?-1.:1.; vec3 v=vec3(-s*(3.+9.*r.y),4.+16.*r.z,3.+16.*r.x*r.w+7.*r.y); vec3 o=vec3(s*(r.y>.55?14.:4.5),.5,6.5); float drag=1.6; vec3 p=o+v*(1.-exp(-t*drag))/drag*1.7; p.y+=-1.9*t+min(t,1.)*1.2; p.x+=sin(t*2.+r.z*20.)*.7; p.z+=cos(t*1.7+r.y*20.)*.7;
        float a=t*(4.+6.*r.y)+r.z*6.,b=t*(3.+5.*r.x); vec3 q=position; q.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.yz; q.xz=mat2(cos(b),-sin(b),sin(b),cos(b))*q.xz; vC=r.z<.4?vec3(.95,.12,.34):r.z<.7?vec3(1.3,1.05,.55):vec3(1.1,.95,.88); if(t<0.) q*=0.; gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.); }`,
      fragmentShader: `precision highp float; varying vec3 vC; uniform float uNight; void main(){ gl_FragColor=vec4(vC*.95,1.); }` })); this.conf.visible = false

    // stage fire on the drop
    const jg = new THREE.InstancedBufferGeometry(), jq = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0); jg.index = jq.index; jg.attributes = jq.attributes; jg.instanceCount = 8
    jg.setAttribute('k', new THREE.InstancedBufferAttribute(Float32Array.from({ length: 8 }, (_, i) => i), 1))
    this.jets = add(jg, S({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `attribute float k; varying vec2 v; varying float vK; void main(){ v=uv; vK=k; vec3 b=vec3((k-3.5)*4.4,.05,6.2); vec2 d=normalize(cameraPosition.xz-b.xz); vec3 p=b+vec3(d.y,0,-d.x)*position.x*3.4+vec3(0,position.y*8.5,0); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; varying vec2 v; varying float vK; uniform float uConfT,uTime; ${NOISE} void main(){ float t=uConfT-abs(vK-3.5)*.06; if(t<0.) discard; float up=1.-exp(-t*9.); float env=smoothstep(1.5,.5,t); float n=fb(vec2(v.x*4.+vK*7.,v.y*3.4-uTime*6.)); float w=.06+.32*v.y; float core=smoothstep(w,w*.15,abs(v.x-.5+(n-.5)*.35*v.y)); float a=core*smoothstep(up,up-.35,v.y+(n-.5)*.5)*smoothstep(.0,.06,v.y)*env; vec3 c=mix(vec3(3.2,1.9,.8),vec3(2.2,.3,.06),smoothstep(.1,.8,v.y+n*.3)); gl_FragColor=vec4(c*a,1.); }` }), this.open, 6); this.jets.visible = false

    // floating dust, everywhere the camera goes
    const nd = phone ? 160 : 380, dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: nd * 3 }, () => Math.random()), 3))
    const du = new THREE.Points(dg, S({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `uniform float uTime; varying float a; void main(){ vec3 S=vec3(9.,5.,16.); vec3 p=mod(position*S+vec3(uTime*.1,uTime*.05,uTime*.16)-cameraPosition,S)-S*.5+cameraPosition; vec4 m=viewMatrix*vec4(p,1.); a=smoothstep(.4,1.6,-m.z)*smoothstep(8.,4.,-m.z); gl_PointSize=min(26.,(3.+position.x*12.)/-m.z*2.2); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `precision highp float; varying float a; uniform float uDust; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.62,.45)*smoothstep(.5,.0,d)*a*uDust,1.); }` })); du.frustumCulled = false; du.renderOrder = 7; this.root.add(du)

    // bazaar stalls rise out of the floor
    const st: THREE.BufferGeometry[] = [], names = ['CHAI', 'MERCH', 'APPS', 'ART', 'FOOD', 'TECH', 'PLANTS', 'GAMES', 'BOOKS', 'MUSIC'], [sc, sx] = canvas(1024, 512), bulbs: number[] = []
    sx.fillStyle = '#5a2940'; sx.fillRect(0, 0, 1024, 512); sx.fillStyle = '#ffeccd'
    names.forEach((n, i) => { const cx = (i % 4) * 256 + 128, cy = Math.floor(i / 4) * 128 + 64; fitText(sx, n, cx, cy, 220, 84)
      const s = i % 2 ? 1 : -1, z = 13 + Math.floor(i / 2) * 5.6, x = s * 5.4, cols = ['#8d1f33', '#c4632f', '#7a3857', '#b58a4a', '#a12a3c'], co = cols[i % 5]
      st.push(box(1, 1, 3.8, x, .5, z, '#5b2a22'), box(1.1, .08, 4, x, 1.04, z, '#c08c63'))
      for (const [a, b] of [[-.9, -1.9], [-.9, 1.9], [1.1, -1.9], [1.1, 1.9]]) st.push(box(.08, 2.9, .08, x + s * a, 1.45, z + b, '#2c141f'))
      for (let k = 0; k < 8; k++) { const g = new THREE.BoxGeometry(2.7, .04, .52); g.rotateZ(s * .2); g.translate(x, 2.95, z - 1.82 + k * .52); st.push(paint(g, k % 2 ? '#f0dcc2' : co)) }
      for (let k = 0; k < 9; k++) { const h = .14 + ((i * 7 + k * 5) % 9) / 26; st.push(box(.26, h, .24, x + s * (((k * 3) % 4) * .16 - .24), 1.08 + h / 2, z - 1.6 + k * .4, ['#d9a066', '#a84d78', '#efe0cc', '#6d324e', '#cf7a3a'][(i + k) % 5])) }
      st.push(box(.1, .1, 3.6, x + s * .3, 2.55, z, '#ffc98a', 2.6))
      const sg = new THREE.PlaneGeometry(3, 1.1); const uv = sg.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (i % 4 + uv.getX(k)) / 4, 1 - (Math.floor(i / 4) + 1 - uv.getY(k)) / 4); sg.rotateY(-s * Math.PI / 2 + s * .5); sg.translate(x - s * 1.45, 3.5, z); st.push(paint(sg, '#ffffff', 7))
      for (let k = 0; k <= 12; k++) bulbs.push(-4.2 + 8.4 * k / 12, 4.4 - Math.sin(k / 12 * Math.PI) * .8, z - 2.8)
    })
    const sT = new THREE.CanvasTexture(sc); sT.anisotropy = 4
    this.stalls = solid(st, solidMat({ uMap: { value: sT } }, 'if(em>5.){ alb=texture2D(uMap,vU).rgb; alb*=alb; em=1.5; } else if(em<.5&&vW.y>-1.) alb*=1.+.9*smoothstep(3.4,0.,abs(vW.y-1.1));')); this.stalls.material = Object.assign(this.stalls.material as THREE.ShaderMaterial, { side: THREE.DoubleSide }); this.open.add(this.stalls)
    const bG = new THREE.BufferGeometry(); bG.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3))
    this.bulbs = new THREE.Points(bG, S({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `void main(){ vec4 m=viewMatrix*modelMatrix*vec4(position,1.); gl_PointSize=clamp(170./-m.z,2.,34.); gl_Position=projectionMatrix*m; }`, fragmentShader: `precision highp float; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(3.,1.7,.8)*(smoothstep(.16,.08,d)+.22*smoothstep(.5,0.,d)),1.); }` })); this.bulbs.frustumCulled = false; this.open.add(this.bulbs)

    // DJ booth and mic stand
    const cyl = (r: number, h: number, x: number, y: number, z: number, c: string, e = 0) => paint(new THREE.CylinderGeometry(r, r, h, 24).translate(x, y, z), c, e)
    this.booth = solid([box(3.6, .95, 1, 0, .5, 0, '#221018'), box(3.7, .05, 1.1, 0, 1, 0, '#4a2235'), ...[-1, 1].flatMap(s => [box(.95, .07, .8, s * 1.05, 1.06, 0, '#160a10'), cyl(.31, .05, s * 1.05, 1.12, -.02, '#3d3034'), cyl(.09, .06, s * 1.05, 1.13, -.02, '#f2b870', 2)]), box(.8, .1, .8, 0, 1.07, 0, '#1c0d14'), ...Array.from({ length: 12 }, (_, i) => box(.05, .04, .05, -.24 + (i % 4) * .16, 1.13, -.2 + Math.floor(i / 4) * .18, i % 3 ? '#ffb45e' : '#f2b870', 2.4)), ...Array.from({ length: 7 }, (_, i) => box(.42, .7 * (.35 + .65 * Math.abs(Math.sin(i * 1.3 + 1))), .04, -1.5 + i * .5, .5, .52, '#f2b870', 1.8))])
    this.booth.position.set(0, 0, -1); this.open.add(this.booth)
    this.mic = solid([cyl(.014, 1.42, 0, .71, 0, '#8a7a78'), cyl(.17, .03, 0, .015, 0, '#3a2a2c'), paint(new THREE.SphereGeometry(.045, 16, 12).scale(1, 1.25, 1).translate(0, 1.47, -.02), '#a89a98')]); this.mic.position.set(.1, 0, 4.2); this.open.add(this.mic)
  }
  exit: THREE.Mesh; back: THREE.Mesh; led: THREE.Mesh; conf: THREE.Mesh; jets: THREE.Mesh

  /** Words on the big screen. On phones they are drawn narrower so they stay in frame. */
  buildLed(portrait: boolean) {
    for (const [k, s] of [['none', ''], ['pitch', 'PITCH'], ['deal', 'DEAL?'], ['open', 'OPEN'], ['sun', ''], ['live', 'LIVE'], ['yours', '']] as const) {
      const [c, x] = canvas(1024, 410); x.fillStyle = k === 'open' ? '#6d324e' : k === 'live' ? '#ffe2a6' : '#fff1e0'
      if (s) fitText(x, s, 512, portrait ? 150 : 140, portrait ? (k === 'deal' || k === 'pitch' ? 245 : 300) : 760, portrait ? 190 : 225)
      const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; this.ledTex[k]?.dispose(); this.ledTex[k] = t
    }
  }

  /** The title is a real object standing in the tunnel, with light bleeding forward from each letter. */
  buildTitle(portrait: boolean) {
    this.title.clear(); this.titleMats = []
    const W = 2048, H = portrait ? 1750 : 512, [c, x] = canvas(W, H); x.fillStyle = '#fff'
    if (portrait) { fitText(x, 'E SUMMIT', W / 2, 330, W * .98, 640); fitText(x, '2027', W / 2, 1210, W * .98, 1060) }
    else { x.font = '400 200px Display'; const h = 480, a = x.measureText('E SUMMIT').width, b = x.measureText('2027').width, gap = 95, k = (W * .985) / (a + b + gap); fitText(x, 'E SUMMIT', W * .0075 + a * k / 2, H / 2, a * k, h); fitText(x, '2027', W * .9925 - b * k / 2, H / 2, b * k, h) }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8
    const w = portrait ? 5.1 : 7.7, h = w * H / W, n = 11
    for (let i = 0; i < n; i++) for (const m of [1, -1]) {
      if (m < 0 && i > 3) continue
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: i ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { m: { value: t }, a: { value: 0 }, sweep: { value: 0 } }, vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D m; uniform float a,sweep; void main(){ float t=texture2D(m,v).a; if(t<.02) discard; float s=exp(-pow((v.x+v.y*.18-sweep)*7.,2.)); ${i ? 'gl_FragColor=vec4(vec3(1.0,.4,.17)*t*a,1.);' : 'gl_FragColor=vec4(mix(vec3(2.3,1.6,1.05),vec3(2.9,2.55,2.1),v.y)*(1.+s*.8),t*a);'} }` })
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); o.rotation.y = Math.PI; o.position.set(0, m * (h / 2), i * .22); o.scale.set(1 + i * .012, m * (1 + i * .012), 1); o.renderOrder = m < 0 ? 0 : i ? 3 : 4; o.userData = { i, m, h }; this.title.add(o); this.titleMats.push(mat)
    }
    this.titleH = h
  }
  titleH = 1
}
