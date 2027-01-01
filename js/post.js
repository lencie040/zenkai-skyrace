// グラフィック「最高」の仕上げ：光のにじみ、太陽からの光のすじ、色の調整
import * as THREE from '../lib/three.module.min.js?v=1.13.0';
const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.Camera(); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.q.frustumCulled = false; this.sc.add(this.q);
    const rt = (o = {}) => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBFormat, depthBuffer: false, ...o }); t.texture.internalFormat = 'R11F_G11F_B10F'; return t; }; // 半分の容量で明るさの幅を持てる形式
    this.main = rt({ depthBuffer: true, samples: 4 }); this.main.isXRRenderTarget = true; this.main.texture.colorSpace = THREE.SRGBColorSpace; // 画面に直接描くときと同じ色で書きこむ
    this.down = [0, 1, 2, 3, 4].map(() => rt()); this.up = [0, 1, 2, 3].map(() => rt()); this.ray = rt();
    const m = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v; ' + fs, uniforms: u, depthTest: false, depthWrite: false }), T = () => ({ value: null }), N = v => ({ value: v });
    this.mBright = m('uniform sampler2D t; uniform vec2 p; uniform float th; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 s=min(texture2D(t,v+p*vec2(i<2?-1.:1.,i==0||i==2?-1.:1.)).rgb,vec3(4.)); float l=max(s.r,max(s.g,s.b)); c+=s*max(0.,l-th)/max(l,.001)/(1.+l*.25); } gl_FragColor=vec4(c*.25,1.); }', { t: T(), p: N(new THREE.Vector2()), th: N(.95) });
    this.mDown = m('uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=texture2D(t,v).rgb*4.; for(int i=0;i<4;i++) c+=texture2D(t,v+p*vec2(i<2?-1.:1.,i==0||i==2?-1.:1.)).rgb; gl_FragColor=vec4(c/8.,1.); }', { t: T(), p: N(new THREE.Vector2()) });
    this.mUp = m('uniform sampler2D t,b; uniform vec2 p; void main(){ vec3 c=vec3(0.); c+=texture2D(t,v+vec2(p.x*2.,0.)).rgb+texture2D(t,v-vec2(p.x*2.,0.)).rgb+texture2D(t,v+vec2(0.,p.y*2.)).rgb+texture2D(t,v-vec2(0.,p.y*2.)).rgb; c+=2.*(texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb); gl_FragColor=vec4(c/12.*.9+texture2D(b,v).rgb,1.); }', { t: T(), b: T(), p: N(new THREE.Vector2()) });
    this.mRay = m('uniform sampler2D t; uniform vec2 s; uniform float k; void main(){ vec2 d=(s-v)/26.*.8, q=v; vec3 c=vec3(0.); float w=1.; q+=d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=0;i<26;i++){ c+=texture2D(t,clamp(q,0.,1.)).rgb*w; w*=.95; q+=d; } gl_FragColor=vec4(c/26.*k,1.); }', { t: T(), s: N(new THREE.Vector2()), k: N(0) });
    this.mOut = m('uniform sampler2D t,b,g; uniform float bk,ab,vg,as; uniform vec3 tint; void main(){ vec2 o=v-.5; float r=dot(o,o); vec3 c; if(ab>.001){ vec2 q=o*r*ab; c=vec3(texture2D(t,v+q).r,texture2D(t,v).g,texture2D(t,v-q).b); } else c=texture2D(t,v).rgb; c=min(c,vec3(1.15)); vec3 l=texture2D(b,v).rgb*bk+texture2D(g,v).rgb*tint; c=c+l*(1.-.55*min(c,vec3(1.))); float y=dot(c,vec3(.3,.59,.11)); c=mix(vec3(y),c,1.09); c=mix(c,c*c*(3.-2.*c),.16*step(max(c.r,max(c.g,c.b)),1.)); c*=1.-vg*smoothstep(.12,.62,r); c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.; gl_FragColor=vec4(c,1.); }', { t: T(), b: T(), g: T(), bk: N(.5), ab: N(0), vg: N(.26), as: N(1), tint: N(new THREE.Color(1, 1, 1)) });
    this.v = new THREE.Vector3(); this.ab = 0;
  }
  size(w, h) { w = Math.max(8, Math.floor(w)); h = Math.max(8, Math.floor(h)); if (this.w === w && this.h === h) return; this.w = w; this.h = h; const b = w * h > 3e6 ? 1 : 0; this.main.samples = b ? 2 : 4; this.main.setSize(w, h); for (const l of [this.down, this.up]) l.forEach((t, i) => t.setSize(Math.max(2, w >> i + 1 + b), Math.max(2, h >> i + 1 + b))); this.ray.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam, o) { // o: th=光りはじめる明るさ, k=にじみの強さ, sun=太陽の向き, ray=光のすじ, ab=色ずれ
    const r = this.r, ac = r.autoClear; r.setRenderTarget(this.main); r.render(scene, cam); const src = this.main.texture, U = (m, t) => { m.uniforms.t.value = t.texture || t; m.uniforms.p?.value.set(1 / (t.width || this.w), 1 / (t.height || this.h)); return m; };
    this.mBright.uniforms.th.value = o.th; this.pass(U(this.mBright, src), this.down[0]); for (let i = 1; i < 5; i++) this.pass(U(this.mDown, this.down[i - 1]), this.down[i]);
    let t = this.down[4]; for (let i = 3; i >= 0; i--) { this.mUp.uniforms.b.value = this.down[i].texture; this.pass(U(this.mUp, t), this.up[i]); t = this.up[i]; }
    const v = this.v.copy(o.sun).multiplyScalar(1000).add(cam.position), front = v.clone().sub(cam.position).dot(cam.getWorldDirection(new THREE.Vector3())) > 0; v.project(cam); const e = Math.max(Math.abs(v.x), Math.abs(v.y)), k = front ? Math.max(0, 1 - Math.max(0, e - .7) / .9) * o.ray : 0; this.mRay.uniforms.s.value.set(v.x * .5 + .5, v.y * .5 + .5); this.mRay.uniforms.k.value = k; this.pass(U(this.mRay, this.down[1]), this.ray);
    const q = this.mOut.uniforms; q.t.value = src; q.b.value = this.up[0].texture; q.g.value = this.ray.texture; q.bk.value = o.k; q.tint.value.copy(o.col); this.ab += (o.ab - this.ab) * .1; q.ab.value = this.ab; this.pass(this.mOut, null); r.autoClear = ac;
  }
  dispose() { for (const t of [this.main, ...this.down, ...this.up, this.ray]) t.dispose(); for (const k in this) if (this[k]?.isMaterial) this[k].dispose(); }
}
