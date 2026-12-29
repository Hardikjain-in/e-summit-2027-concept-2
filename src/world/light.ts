import * as THREE from 'three'
/** Keeps the brightness of the hex but gives it its true, deeper hue in linear light. */
const C = (h: string) => { const c = new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace), m = Math.max(c.r, c.g, c.b); if (m) { const k = m / m ** 2.1; c.setRGB(c.r ** 2.1 * k, c.g ** 2.1 * k, c.b ** 2.1 * k) } return c }
const u = <T,>(value: T) => ({ value })

/** One light rig shared by every person and surface, so everything sits in the same scene. */
export const lights = {
  uTime: u(0), uBeat: u(0), uSky: u(C('#000')), uGnd: u(C('#000')),
  uKeyP: u(new THREE.Vector3()), uKeyC: u(C('#000')), uKeyR: u(20),
  uSunD: u(new THREE.Vector3(0, 0.2, 1).normalize()), uSunC: u(C('#000')),
  uW1: u(C('#000')), uW2: u(C('#000')), uSpot: u(new THREE.Vector4(0, 0, 0, 0)), uFogC: u(C('#000')), uFogD: u(0.01),
}

export const LIGHT = /* glsl */ `
uniform float uTime,uBeat,uKeyR,uFogD; uniform vec3 uSky,uGnd,uKeyP,uKeyC,uSunD,uSunC,uW1,uW2,uFogC; uniform vec4 uSpot;
float bars(vec3 P){ return pow(.5+.5*sin(P.x*.32+uTime*.9+sin(P.z*.21-uTime*.6)*1.7),5.)*(.35+uBeat); }
vec3 shade(vec3 alb,vec3 n,vec3 V,vec3 P,float sp){
  float rim=pow(1.-max(dot(n,V),0.),2.6);
  vec3 c=alb*mix(uGnd,uSky,n.y*.5+.5);
  vec3 d=uKeyP-P; float r=length(d); vec3 l=d/r; float at=1./(1.+r*r/(uKeyR*uKeyR));
  float w=max(dot(n,l)*.8+.2,0.); vec3 h=normalize(l+V);
  c+=uKeyC*at*(alb*w*w+sp*.35*pow(max(dot(n,h),0.),28.)*w+(alb+.12)*rim*smoothstep(-.3,.9,dot(l,-V))*1.6);
  w=max(dot(n,uSunD)*.8+.2,0.); h=normalize(uSunD+V);
  c+=uSunC*(alb*w*w+sp*.3*pow(max(dot(n,h),0.),24.)*w+(alb+.1)*rim*smoothstep(-.2,.9,dot(uSunD,-V))*1.5);
  float b=bars(P); vec3 up=vec3(0,.6,-.8);
  c+=(uW1*b+uW2*bars(P.zyx+4.))*(alb*(.45+.55*max(dot(n,up),0.))+rim*.22);
  vec2 q=P.xz-uSpot.xy; c+=uSpot.w*exp(-dot(q,q)/(uSpot.z*uSpot.z))*vec3(1.,.86,.72)*alb*max(dot(n,normalize(vec3(.35,.8,.55)))*.75+.25,0.);
  return c; }
vec3 fogged(vec3 c,vec3 P){ float f=1.-exp(-pow(length(P-cameraPosition)*uFogD,1.4)); return mix(c,uFogC,f); }`
export { C }
