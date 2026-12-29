import * as THREE from 'three'
// Film finish in two cheap passes: soft bloom at quarter size, then grade, grain and vignette.
const V = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`
export class Post {
  rt: THREE.WebGLRenderTarget; a: THREE.WebGLRenderTarget; b: THREE.WebGLRenderTarget; c: THREE.WebGLRenderTarget; d: THREE.WebGLRenderTarget
  u = { t: { value: null as THREE.Texture | null }, b1: { value: null as THREE.Texture | null }, b2: { value: null as THREE.Texture | null }, px: { value: new THREE.Vector2() }, time: { value: 0 }, expo: { value: 1 }, ca: { value: 0 }, flash: { value: 0 }, th: { value: 1 } }
  private scene = new THREE.Scene(); private cam = new THREE.Camera(); private q: THREE.Mesh
  private down: THREE.ShaderMaterial; private blur: THREE.ShaderMaterial; private out: THREE.ShaderMaterial
  constructor(private r: THREE.WebGLRenderer, samples: number) {
    const o = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples })
    this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = this.a.clone(); this.c = this.a.clone(); this.d = this.a.clone()
    const m = (f: string) => new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: V, fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D t,b1,b2; uniform vec2 px; uniform float time,expo,ca,flash,th; ${f}`, depthTest: false, depthWrite: false })
    this.down = m(`void main(){ vec3 c=vec3(0); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); vec3 s=min(texture2D(t,v+o*px).rgb,vec3(6.)); c+=s*.25; } float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*mix(1.,smoothstep(.75,1.6,l),th),1.); }`)
    this.blur = m(`void main(){ vec3 c=texture2D(t,v).rgb*.227; c+=(texture2D(t,v+px*1.385).rgb+texture2D(t,v-px*1.385).rgb)*.316; c+=(texture2D(t,v+px*3.231).rgb+texture2D(t,v-px*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`)
    this.out = m(`vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 d=v-.5; vec3 c; if(ca>.001){ c=vec3(texture2D(t,v-d*ca).r,texture2D(t,v).g,texture2D(t,v+d*ca).b); } else c=texture2D(t,v).rgb;
        c+=texture2D(b1,v).rgb*.26+texture2D(b2,v).rgb*.27; c*=expo; c=max(c-.006,0.); float l0=dot(c,vec3(.3,.55,.15)); c=mix(vec3(l0),c,1.05); c=max(c,0.); float pk=max(min(c.r,c.b*1.6)-c.g,0.); c.g+=pk*.2; c.r-=pk*.12; vec3 k1=aces(c*.9); float m=max(c.r,max(c.g,c.b))+1e-4; vec3 k2=c/m*aces(vec3(m*.9)); c=mix(k1,k2,.55); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.35); c*=1.-dot(d,d)*.62; c=mix(c,vec3(1.,.93,.86),flash);
        float g=fract(sin(dot(gl_FragCoord.xy+time*61.,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(c+(g-.5)*.035,1.); }`)
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.out); this.q.frustumCulled = false; this.scene.add(this.q)
  }
  size(w: number, h: number) { this.rt.setSize(w, h); const q = (n: number) => [Math.max(2, w / n | 0), Math.max(2, h / n | 0)] as const; this.a.setSize(...q(4)); this.b.setSize(...q(4)); this.c.setSize(...q(12)); this.d.setSize(...q(12)) }
  private pass(m: THREE.ShaderMaterial, src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget | null, x: number, y: number) { this.q.material = m; this.u.t.value = src.texture; this.u.px.value.set(x / src.width, y / src.height); this.r.setRenderTarget(dst); this.r.render(this.scene, this.cam) }
  render(s: THREE.Scene, c: THREE.Camera) {
    this.r.setRenderTarget(this.rt); this.r.render(s, c)
    this.u.b1.value = this.u.b2.value = null
    this.u.th.value = 1; this.pass(this.down, this.rt, this.a, 1, 1); this.pass(this.blur, this.a, this.b, 1, 0); this.pass(this.blur, this.b, this.a, 0, 1)
    this.u.th.value = 0; this.pass(this.down, this.a, this.c, 1, 1); this.pass(this.blur, this.c, this.d, 1.3, 0); this.pass(this.blur, this.d, this.c, 0, 1.3)
    this.u.b1.value = this.a.texture; this.u.b2.value = this.c.texture
    this.pass(this.out, this.rt, null, 1, 1)
  }
}
