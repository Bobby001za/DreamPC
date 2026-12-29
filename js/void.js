// The setting: a dark, quiet void with a slow liquid glow, and a glass table that mirrors the PC. The table is round, and stretches into a wide desk when a monitor joins. Colours come from the portfolio site.
import * as T from '../vendor/three/three.module.js';
const LIQUID = 'vec3 liquid(float t){ t=fract(t)*3.; vec3 a=vec3(0.,.94,1.),b=vec3(.545,.36,1.),c=vec3(1.,.17,.84); return t<1.?mix(a,b,smoothstep(0.,1.,t)):t<2.?mix(b,c,smoothstep(0.,1.,t-1.)):mix(c,a,smoothstep(0.,1.,t-2.)); }';
export const LITE = { value: 0 };      // 1 = light mode, shared by the background and the table
export function backdrop() {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { lite: LITE, time: { value: 0 }, yaw: { value: 0 }, mid: { value: new T.Vector2(.5, .5) }, aspect: { value: 1 } },
    vertexShader: 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `varying vec2 u; uniform float time,yaw,aspect,lite; uniform vec2 mid;
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
void main(){ vec2 p=(u-mid)*vec2(aspect,1.); float r=length(p*vec2(.8,1.)); vec2 q=p*1.15+vec2(yaw*.35,0.); vec2 w=vec2(n(q*1.3+time*.035),n(q*1.3+7.-time*.03)); float a=n(q*1.1+w*2.1+time*.02), b=n(q*1.5-w*1.8+13.);
  vec3 c=vec3(.0275,.0235,.051); c+=vec3(.30,.19,.62)*.30*exp(-r*r*3.4);                       // a soft light behind the PC, so a black case still stands out
  c+=vec3(0.,.62,.75)*.12*smoothstep(.30,1.,a)*smoothstep(.1,-1.,p.x); c+=vec3(.80,.12,.70)*.13*smoothstep(.30,1.,b)*smoothstep(-.1,1.,p.x); c+=vec3(.40,.24,.85)*.07*smoothstep(.2,1.1,a*b*2.2);
  c*=1.-.35*smoothstep(.7,1.4,r);
  if(lite>.5){ c=vec3(.953,.949,.976); c-=vec3(.075,.085,.02)*exp(-r*r*2.6); c=mix(c,vec3(.70,.90,.97),.42*smoothstep(.30,1.,a)*smoothstep(.1,-1.,p.x)); c=mix(c,vec3(.86,.78,1.),.45*smoothstep(.30,1.,b)*smoothstep(-.1,1.,p.x)); c=mix(c,vec3(.80,.95,.88),.25*smoothstep(.2,1.1,a*b*2.2)); } c+=(h(gl_FragCoord.xy)-.5)/170.; gl_FragColor=vec4(c,1.); }` });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
// studio lights the parts reflect: a big soft lamp above, cool on one side, warm pink on the other
export function studio() {
  const s = new T.Scene(), add = (c, k, w, h, x, y, z) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); s.add(o); };
  s.add(new T.Mesh(new T.SphereGeometry(9, 24, 12), new T.MeshBasicMaterial({ color: new T.Color(.075, .07, .10), side: T.BackSide })));
  add(0xffffff, 9, 4.5, 2.2, 0, 4.5, 1.2); add(0xf4f0ff, 3.2, 1.1, 4, -3.6, 1.2, 3.4); add(0xf4f0ff, 1.7, 3.2, 1.6, 2.6, 1.6, 4.2); add(0xb4f3ff, 2.6, .8, 4.5, -4.6, .8, -1.8); add(0xffc4f2, 2.4, .8, 4.5, 4.6, .8, -1.8); add(0xcdbcff, 2.2, 4, 1, 0, 1.8, -4.8); return s;
}
export class Table {
  constructor(small) {
    const R = .39, g = this.g = new T.Group(); this.small = small; this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: small ? 0 : 2 }); this.cam = new T.PerspectiveCamera(); this.time = { value: 0 };
    this.top = new T.Mesh(new T.CircleGeometry(R, 128).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { lite: LITE, map: { value: this.rt.texture }, tm: { value: new T.Matrix4() }, time: this.time, px: { value: new T.Vector2() } },
      vertexShader: 'uniform mat4 tm; attribute float rim; varying float d; varying vec4 q; varying vec3 w; void main(){ d=rim; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; q=tm*p; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `uniform sampler2D map; uniform vec2 px; uniform float time,lite; varying float d; varying vec4 q; varying vec3 w; ${LIQUID}
void main(){ vec2 u=q.xy/q.w; float f=pow(1.-clamp(normalize(cameraPosition-w).y,0.,1.),4.); vec3 r=vec3(0.); float s=0.;
  for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++){ float k=exp(-float(i*i+j*j)*.35); r+=min(texture2D(map,u+vec2(i,j)*px*1.3).rgb,vec3(4.))*k; s+=k; } r/=s;
  vec3 c=vec3(.0075,.0065,.014)+vec3(.05,.035,.10)*.5*exp(-d*d*2.2)+r*(.20+.55*f); c+=liquid(atan(w.z,w.x)/6.28318+time*.02)*.05*smoothstep(.80,1.,d); gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if(lite>.5){ vec3 g=mix(vec3(.90,.89,.955),pow(clamp(r,0.,1.),vec3(.4545)),.26+.5*f); g=mix(g,liquid(atan(w.z,w.x)/6.28318+time*.02),.16*smoothstep(.82,1.,d)); gl_FragColor=vec4(g,1.); }
}` }));
    const shade = new T.Mesh(new T.CircleGeometry(R - .002, 96).rotateX(-Math.PI / 2), this.dim = new T.ShadowMaterial({ opacity: .5 })); shade.position.y = .0004; shade.receiveShadow = true;
    const edge = new T.Mesh(new T.CylinderGeometry(R, R - .004, .014, 160, 1, true), new T.ShaderMaterial({ uniforms: { lite: LITE, time: this.time }, vertexShader: 'varying vec3 o; void main(){ o=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 o; uniform float time,lite; ${LIQUID} void main(){ float y=o.y/.007; vec3 c=liquid(atan(o.z,o.x)/6.28318+time*.02); gl_FragColor=vec4(c*(.10+.75*smoothstep(.45,1.,y)+.22*smoothstep(-.6,-1.,y)),1.); if(lite>.5) gl_FragColor=vec4(mix(vec3(.80,.78,.90),c,.18+.5*smoothstep(.45,1.,y)),1.); }`, toneMapped: false })); edge.position.y = -.007;
    const leg = new T.Mesh(new T.CylinderGeometry(.045, .07, .7, 48, 1, true), new T.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: { lite: LITE }, vertexShader: 'varying vec3 o,nn; void main(){ o=position; nn=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 o,nn; uniform float lite; void main(){ float e=1.-abs(normalize(nn).z), t=smoothstep(-.12,.35,o.y); gl_FragColor=vec4(vec3(.05,.04,.085)+mix(vec3(0.,.3,.35),vec3(.35,.08,.32),step(0.,nn.x))*e*e*.6,t); if(lite>.5) gl_FragColor=vec4(mix(vec3(.90,.89,.96),vec3(.72,.70,.86),e*e),t); }' })); leg.position.y = -.364;
    g.add(this.top, shade, edge, leg);
    // every rim point keeps its direction, so the shape can change smoothly
    this.rims = [this.top, shade, edge].map(o => { o.frustumCulled = false; const p = o.geometry.attributes.position, n = p.count, dir = new Float32Array(n * 3), rim = new Float32Array(n); for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); rim[i] = r > 1e-6 ? 1 : 0; dir.set(r > 1e-6 ? [x / r, z / r, r - R] : [0, 0, 0], i * 3); } o.geometry.setAttribute('rim', new T.BufferAttribute(rim, 1)); return { p, dir, rim }; });
    this.leg = leg; this.R = R; this.now = [R, R, 2];
  }
  // half the width, half the depth, and how square the corners are (2 is an ellipse)
  shape(a, b, n) {
    if (this.now[0] === a && this.now[1] === b && this.now[2] === n) return; this.now = [a, b, n];
    for (const { p, dir, rim } of this.rims) { for (let i = 0; i < p.count; i++) { if (!rim[i]) continue; const x = dir[i * 3], z = dir[i * 3 + 1], r = (Math.abs(x / a) ** n + Math.abs(z / b) ** n) ** (-1 / n) + dir[i * 3 + 2]; p.setX(i, x * r); p.setZ(i, z * r); } p.needsUpdate = true; }
    this.leg.scale.x = 1 + (a / this.R - 1) * 2.2;
  }
  size(w, h) { const k = this.small ? .4 : .5; this.rt.setSize(Math.max(4, w * k | 0), Math.max(4, h * k | 0)); this.top.material.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); }
  // draw the scene once more from below the table top, and lay that picture onto the glass
  mirror(R, S, cam, hide) {
    const v = this.cam, e = cam.matrixWorld.elements; cam.updateMatrixWorld(); if (cam.position.y < .001) return;
    const at = new T.Vector3(-e[8], -e[9], -e[10]).add(cam.position); v.position.copy(cam.position); v.position.y *= -1; at.y *= -1; v.up.set(e[4], -e[5], e[6]); v.lookAt(at); v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    this.top.material.uniforms.tm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    this.g.visible = false; for (const o of hide) o.visible = false; const c = R.getClearAlpha(); R.setClearAlpha(1); R.setRenderTarget(this.rt); R.clear(); R.render(S, v); R.setRenderTarget(null); R.setClearAlpha(c); this.g.visible = true; for (const o of hide) o.visible = true;
  }
}
