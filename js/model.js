// 全界オデッセイの3Dモデルを読み、飛行のポーズをつける
import * as THREE from '../lib/three.module.min.js?v=1.15.1';
import { MeshoptDecoder } from '../lib/meshopt_decoder.module.js?v=1.15.1';
import { Q, HI } from './quality.js?v=1.15.1';

export const TOON = { uTime: { value: 0 }, uRimCol: { value: new THREE.Color(0xfff3d8) }, uSunV: { value: new THREE.Vector3(0, 1, 0) } };
const ramps = {};
function ramp(kind) {
  if (ramps[kind]) return ramps[kind];
  const n = 128, a = new Uint8Array(n), ss = (l, h, v) => (v = Math.min(1, Math.max(0, (v - l) / (h - l))), v * v * (3 - 2 * v));
  for (let i = 0; i < n; i++) { const e = i / (n - 1); a[i] = 255 * (kind === 'char' ? .86 * ss(.44, .475, e) + .14 * ss(.72, .76, e) : kind === 'rock' ? .3 * ss(.38, .42, e) + .45 * ss(.52, .56, e) + .25 * ss(.74, .79, e) : ss(.47, .53, e)); }
  const t = new THREE.DataTexture(a, n, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return ramps[kind] = t;
}
// 元ゲームのトゥーン陰影を移植したもの
export function toon(o = {}) {
  const m = new THREE.MeshToonMaterial({ color: o.color ?? 0xffffff, vertexColors: !!o.vc, map: o.map || null, gradientMap: ramp(o.ramp || 'soft'), side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1, emissive: o.emissive ?? 0, emissiveIntensity: o.ei ?? 1 });
  const u = m.userData.u = { uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(0xffffff) }, uTint: { value: new THREE.Color(0xffffff) }, uTintK: { value: 0 }, uRimK: { value: o.rim ?? .35 }, uAura: { value: new THREE.Color(0, 0, 0) }, uFade: { value: 1 } };
  m.customProgramCacheKey = () => 'toon' + (o.mat ? 'M' : '') + (o.face ? 'F' : '');
  m.onBeforeCompile = g => {
    Object.assign(g.uniforms, u, TOON);
    g.vertexShader = g.vertexShader.replace('#include <common>', `#include <common>\n${o.mat ? 'attribute float aMat; varying float vMat;' : ''} varying vec3 vOP;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vOP = position; ${o.mat ? 'vMat = aMat;' : ''}`);
    g.fragmentShader = g.fragmentShader.replace('#include <common>', `#include <common>
      ${o.mat ? 'varying float vMat;' : ''} varying vec3 vOP; uniform float uTime,uFlash,uTintK,uRimK,uFade; uniform vec3 uFlashCol,uTint,uAura,uRimCol,uSunV;
      float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n if (uFade < .99 && h21(floor(gl_FragCoord.xy)) > uFade) discard;`)
      .replace('#include <opaque_fragment>', `
        vec3 V_ = normalize(vViewPosition); vec3 alb_ = diffuseColor.rgb;
        float lit_ = clamp(dot(reflectedLight.directDiffuse, vec3(.4)) / max(.02, dot(alb_, vec3(.27))), 0., 1.);
        ${o.mat ? `
          float isSkin = step(vMat,.5), isHair = step(1.5,vMat)*step(vMat,2.5), isMetal = step(2.5,vMat)*step(vMat,3.5), isGlow = step(3.5,vMat)*step(vMat,4.5), isGem = step(4.5,vMat);
          outgoingLight += isSkin*((1.-lit_)*alb_*vec3(.25,.12,.10) + lit_*alb_*vec3(.14,.16,.17));
          { float hb = normal.y + .045*sin(vOP.x*70.+vOP.z*50.) + .02*sin(vOP.x*170.); float band = smoothstep(.50,.53,hb)*(1.-smoothstep(.61,.64,hb));
            outgoingLight += isHair*band*(.10+.42*alb_)*(.3+.7*lit_)*step(.1,dot(V_,normal))*(1.-.55*dot(alb_,vec3(.33))); }
          { vec3 H = normalize(V_+uSunV); float sp = smoothstep(.82,.86,dot(normal,H)); float env = smoothstep(.1,.16,normal.y*.6+normal.x*.35)*.35;
            outgoingLight += isMetal*(sp*vec3(1.,.95,.75)+env*alb_*1.2); outgoingLight += isGem*(sp*1.2+alb_*(.35+.35*sin(uTime*2.+vOP.y*30.))); }
          outgoingLight = mix(outgoingLight, alb_*1.7, isGlow);` : ''}
        ${o.face ? 'outgoingLight += (1.-lit_)*alb_*vec3(.25,.12,.10) + lit_*alb_*vec3(.14,.16,.17); outgoingLight = mix(outgoingLight, alb_*vec3(1.03,1.02,1.05), smoothstep(.80,.95,min(diffuseColor.g,diffuseColor.b))*.75);' : ''}
        float fr_ = 1. - clamp(dot(V_, normal), 0., 1.);
        float rim_ = smoothstep(.60,.70,fr_) * smoothstep(-.35,.5, dot(normal, uSunV)+.25);
        outgoingLight += rim_*uRimK*(uRimCol*.55+alb_*.5) + uAura*pow(fr_,1.6);
        outgoingLight = mix(outgoingLight, uTint*(.45+.75*dot(outgoingLight,vec3(.33))), uTintK);
        outgoingLight = mix(outgoingLight, uFlashCol, uFlash);
        #include <opaque_fragment>`);
  };
  return m;
}
export function outline(w = .0042) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, vertexColors: true, uniforms: { uW: { value: w }, uCol: { value: new THREE.Color(0x2a1838) }, uFade: { value: 1 }, uA: { value: 1 } },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      attribute float aOut; uniform float uW; varying vec3 vC;
      void main(){ vec3 objectNormal = normal; vec3 transformed = position;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix*vec4(transformed,1.); vec3 n = normalize(normalMatrix*objectNormal);
        mv.xyz += n*uW*aOut*clamp(-mv.z*.32,.55,4.5); gl_Position = projectionMatrix*mv; vC = vec3(color); }`,
    fragmentShader: `varying vec3 vC; uniform vec3 uCol; uniform float uFade,uA;
      float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){ if (uFade < .99 && h21(floor(gl_FragCoord.xy)) > uFade) discard; gl_FragColor = vec4(mix(uCol, vC*.32, .55),uA);
      #include <colorspace_fragment>
      }` });
}

const cache = new Map(); let faceGeo = null;
const texL = new THREE.TextureLoader();
const base = new URL('../assets/chars/', import.meta.url).href;
export function loadChar(id) {
  const k = Q.res > 2 && HI.has(id) ? 'hi/' + id : id; if (!cache.has(k)) cache.set(k, read(id, k).catch(e => { cache.delete(k); if (k !== id) return loadLow(id); throw e; }));
  return cache.get(k);
}
export const loadLow = id => cache.get(id) || (cache.set(id, read(id, id).catch(e => { cache.delete(id); throw e; })), cache.get(id));
// 画質に合ったモデルの細かさ。0が細かい
export const charLod = (id, me) => Q.res > 2 ? me || !HI.has(id) ? 0 : 1 : me && Q.res ? 0 : 1;
async function getFace() {
  return faceGeo ||= (async () => {
    const f = await (await fetch(base + 'face.json')).json(), g = new THREE.BufferGeometry(), n = f.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(f.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(f.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(f.uv, 2));
    g.setAttribute('aOut', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.8), 3)); g.setIndex(f.idx); return g;
  })();
}
async function read(id, k) {
  await MeshoptDecoder.ready;
  const res = await fetch(`${base}${k}.bin`); if (!res.ok) throw new Error('モデルを読みこめません ' + id);
  const buf = await res.arrayBuffer(), hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), B = {};
  for (const [n, off, len, cnt, st, kind] of h.b) {
    const src = new Uint8Array(buf, 4 + hl + off, len), dst = new Uint8Array(cnt * st);
    kind === 'v' ? MeshoptDecoder.decodeVertexBuffer(dst, cnt, st, src) : MeshoptDecoder.decodeIndexBuffer(dst, cnt, st, src); B[n] = dst;
  }
  const n = h.verts, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), mat = new Float32Array(n), out = new Float32Array(n), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), dv = new DataView(B.p.buffer);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = dv.getUint16(i * 8 + k * 2, true) / 65535 * h.sc + h.mn[k]; nor[i * 4 + k] = B.a[i * 8 + k]; col[i * 4 + k] = (B.a[i * 8 + 4 + k] / 255) ** 2 * 65535; }
    col[i * 4 + 3] = 65535; mat[i] = B.p[i * 8 + 6]; out[i] = B.p[i * 8 + 7] / 100;
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = B.k[i * 8 + k]; sw[i * 4 + k] = B.k[i * 8 + 4 + k]; }
  }
  if (id === 7 || id === 16) fitRenHair(h.bones, pos, si, sw);
  const at = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), color: new THREE.BufferAttribute(col, 4, true), aMat: new THREE.BufferAttribute(mat, 1), aOut: new THREE.BufferAttribute(out, 1), skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true) };
  const geo = ['i0', 'i1'].map(k => { const g = new THREE.BufferGeometry(); for (const a in at) g.setAttribute(a, at[a]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(B[k].buffer), 1)); return g; });
  const def = { h, geo, face: null, tex: {} };
  // 新春の衣装でも通常レンシェーと同じ5つの表情を使う。
  const faceId = id === 16 ? 7 : id;
  if (h.face) {
    def.face = await getFace();
    await Promise.all(['normal', 'half', 'happy', 'hurt', 'fierce'].map(async f => { const t = await texL.loadAsync(`${base}${faceId}_${f}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Q.res > 2 ? 16 : 4; def.tex[f] = t; }));
  }
  return def;
}

// レンシェーの横髪と後ろ髪。束の上端を頭の丸みの内側に収め、根元だけ頭に固定する。
// 標準・最高とも、近景と遠景で共有する頂点に読み込み時の一度だけ適用する。
function fitRenHair(bones, pos, si, sw) {
  const head = bones.findIndex(b => b[0] === 'head');
  const roots = bones.map(([name, parent]) => parent === head && /^bk[0-6]0$/.test(name));
  for (let i = 0; i < pos.length / 3; i++) {
    const p = i * 3, w = i * 4, y = pos[p + 1];
    if (y <= 1.20 || !roots[si[w]] || sw[w] !== 255) continue;
    const t = THREE.MathUtils.smoothstep(y, 1.285, 1.36);
    const shrink = 1 - .27 * ((y - 1.20) / .175) ** 3;
    pos[p] *= shrink; pos[p + 2] *= shrink;
    si[w + 1] = head; sw[w + 1] = Math.round(255 * t); sw[w] = 255 - sw[w + 1];
  }
}

function wingMesh(col) { // 翼を持たないキャラには、光の翼をつける
  const g = new THREE.BufferGeometry(), p = [], a = [], ix = [];
  for (let f = 0; f < 6; f++) {
    const an = .95 - f * .3, L = .78 - f * .085, w = .075, c = Math.cos(an), s = Math.sin(an), b = p.length / 3;
    p.push(.05, 0, 0, c * L * .55 - s * w, s * L * .55 + c * w, -.05, c * L * .55 + s * w, s * L * .55 - c * w, -.05, c * L, s * L, -.12); a.push(.15, .8, .8, .1); ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 1)); g.setIndex(ix);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(col) }, k: { value: 1 } }, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(mix(c,vec3(1.),.45+.4*v),(.35+.6*v)*k);\n#include <colorspace_fragment>\n }' }));
}

const V = () => new THREE.Vector3(), Q0 = new THREE.Quaternion(), v1 = V(), v2 = V(), v3 = V(), sclV = V(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), ONE = V().set(1, 1, 1);
const add = (B, n, x, y = 0, z = 0) => { const b = B[n] || (B[n] = [0, 0, 0]); b[0] += x; b[1] += y; b[2] += z; };
const POSE = {
  cruise: { spine: [.1, 0, 0], head: [-.36, 0, 0], aL: [.5, 0, .62], aR: [.5, 0, -.62], fL: [-.35, 0, 0], fR: [-.35, 0, 0], lL: [.12, 0, .03], lR: [.3, 0, -.03], sL: [.45, 0, 0], sR: [.75, 0, 0], tL: [.5, 0, 0], tR: [.5, 0, 0], rx: .34 },
  boost: { spine: [.16, 0, 0], head: [-.52, 0, 0], aL: [1.05, 0, .34], aR: [1.05, 0, -.34], fL: [-.1, 0, 0], fR: [-.1, 0, 0], lL: [.22, 0, 0], lR: [.3, 0, 0], sL: [.25, 0, 0], sR: [.4, 0, 0], tL: [.7, 0, 0], tR: [.7, 0, 0], rx: .5 },
  drift: { spine: [.14, 0, 0], head: [-.25, 0, 0], aL: [-.2, 0, 1.25], aR: [-.2, 0, -1.25], fL: [-.3, 0, 0], fR: [-.3, 0, 0], lL: [-.45, 0, .06], lR: [.2, 0, -.06], sL: [.9, 0, 0], sR: [.8, 0, 0], rx: .3 },
  hurt: { spine: [-.35, 0, 0], head: [-.2, 0, .15], aL: [-.5, 0, 1.2], aR: [-.5, 0, -1.2], lL: [-.7, 0, .1], lR: [-.4, 0, -.1], sL: [.8, 0, 0], sR: [.6, 0, 0], rx: -.1 },
  cast: { chest: [.05, .35, 0], head: [-.3, 0, 0], aR: [-1.7, 0, .1], aL: [.6, 0, .5], fR: [-.05, 0, 0], lL: [.1, 0, 0], lR: [.35, 0, 0], sL: [.5, 0, 0], sR: [.7, 0, 0], rx: .25 },
  raise: { aR: [-2.8, 0, -.3], aL: [-2.8, 0, .3], spine: [-.12, 0, 0], head: [-.25, 0, 0], lL: [-.3, 0, 0], sL: [.8, 0, 0], sR: [.4, 0, 0], rx: .1 },
  idle: { aL: [0, 0, .12], aR: [0, 0, -.12], rx: 0 },
  hover: { aL: [-.25, 0, .85], aR: [-.25, 0, -.85], fL: [-.3, 0, 0], fR: [-.3, 0, 0], lL: [-.3, 0, .05], sL: [.7, 0, 0], lR: [.1, 0, -.05], sR: [.4, 0, 0], tL: [.4, 0, 0], tR: [.4, 0, 0], rx: .06 },
  cheer: { aL: [-2.15, 0, .38], aR: [-2.15, 0, -.38], spine: [-.1, 0, 0], head: [-.08, 0, .12], lL: [-.5, 0, .1], sL: [1, 0, 0], rx: 0 },
  sad: { spine: [.3, 0, 0], head: [.4, 0, 0], aL: [.1, 0, .1], aR: [.1, 0, -.1], lL: [-.2, 0, 0], sL: [.4, 0, 0], sR: [.4, 0, 0], rx: .05 },
};

export class CharModel {
  constructor(def, lod = 0, wingCol = '#fff') {
    this.def = def; const h = def.h; this.kind = h.kind; this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner);
    this.list = h.bones.map(b => { const o = new THREE.Bone(); o.name = b[0]; return o; }); this.bones = {}; this.par = h.bones.map(b => b[1]);
    h.bones.forEach((b, i) => { const p = b[1] >= 0 ? h.bones[b[1]] : [0, 0, 0, 0, 0], o = this.list[i]; o.position.set(b[2] - p[2], b[3] - p[3], b[4] - p[4]); this.bones[b[0]] = o; if (b[1] >= 0) this.list[b[1]].add(o); });
    this.mat = toon({ vc: true, mat: true, ramp: 'char', side: THREE.DoubleSide, rim: .4 }); this.ol = outline(.0052); this.mats = [this.mat]; this.ols = [this.ol];
    this.mesh = new THREE.SkinnedMesh(def.geo[lod], this.mat); this.mesh.add(this.list[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.list));
    this.out = new THREE.SkinnedMesh(def.geo[lod], this.ol); this.out.bind(this.mesh.skeleton, this.mesh.bindMatrix); this.mesh.add(this.out); this.mesh.frustumCulled = this.out.frustumCulled = false; this.inner.add(this.mesh);
    for (const n of h.hidden) this.bones[n]?.scale.setScalar(1e-4);
    if (def.face) {
      this.bones.head.scale.setScalar(1.13); const fm = this.fmat = toon({ face: true, map: def.tex.normal, color: 0xf2edee, ramp: 'char', rim: .12 }); this.mats.push(fm);
      const f = new THREE.Mesh(def.face, fm), o = new THREE.Mesh(def.face, outline(.0046)); this.ols.push(o.material); f.frustumCulled = o.frustumCulled = false; this.bones.head.add(f, o);
    }
    if (!this.bones.wL && this.kind === 'girl') { this.lw = [1, -1].map(s => { const w = wingMesh(wingCol), g = new THREE.Group(); w.scale.x = s; g.add(w); g.position.set(s * .05, .06, -.14); this.bones.chest.add(g); return [g, s]; }); }
    this.lm = this.list.map(() => new THREE.Matrix4()); this.cur = this.list.map(() => [0, 0, 0]); this.names = h.bones.map(b => b[0]);
    this.sp = new Map(h.springs.map(s => { const b = h.bones[s.i], r = V().set(s.tail[0] - b[2], s.tail[1] - b[3], s.tail[2] - b[4]); return [s.i, { ...s, rn: r.clone().normalize(), len: r.length(), cur: null, prev: V() }]; }));
    this.t = Math.random() * 9; this.pose = { rx: 0, y: 0 }; this.w = {}; this.blink = 2; this.face = ''; this.spinA = 0;
  }
  geo(g) { if (this.mesh.geometry !== g) this.mesh.geometry = this.out.geometry = g; }
  // 画質に合わせて形を入れかえる。最高では、離れた相手だけ軽い形にする
  async detail(id, i, split) { try { const d = await loadChar(id), f = split ? (await loadLow(id)).geo[1] : null; this.near = d.geo[i]; this.far = f; this.geo(this.near); } catch { } }
  byDist(d) { if (this.far) this.geo(d > (this.mesh.geometry === this.far ? 32 : 38) ? this.far : this.near); }
  setFace(f) { if (this.fmat && f !== this.face) { this.face = f; this.fmat.map = this.def.tex[f]; } }
  flash(col, k) { for (const m of this.mats) { m.userData.u.uFlashCol.value.set(col); m.userData.u.uFlash.value = k; } }
  aura(col, k) { for (const m of this.mats) m.userData.u.uAura.value.set(col).multiplyScalar(k); }
  tint(col, k) { for (const m of this.mats) { m.userData.u.uTint.value.set(col); m.userData.u.uTintK.value = k; } }
  fade(k) { for (const m of this.mats) m.userData.u.uFade.value = k; for (const m of this.ols) m.uniforms.uFade.value = k; if (this.lw) for (const [g] of this.lw) g.visible = k > .9; }
  // o: {w:{ポーズ名:重み}, speed:0..1.4, steer, flap, face}
  update(dt, o) {
    this.t += dt; const t = this.t, B = {}; let rx = 0, y = 0, tot = 0; for (const k in o.w) tot += o.w[k];
    for (const k in o.w) { const w = o.w[k] / (tot || 1); if (w < .002) continue; const P = POSE[k]; for (const b in P) b === 'rx' ? rx += P.rx * w : add(B, b, P[b][0] * w, P[b][1] * w, P[b][2] * w); }
    const st = o.steer || 0, sp = o.speed || 0, S = Math.sin;
    add(B, 'spine', .025 * S(t * 2.1), .12 * st, -.1 * st); add(B, 'head', 0, -.28 * st, .06 * S(t * 1.1)); add(B, 'aL', .05 * S(t * 7) * sp, 0, .07 * S(t * 5.3)); add(B, 'aR', .05 * S(t * 7 + 1) * sp, 0, -.07 * S(t * 5.3 + 1)); add(B, 'lL', .05 * S(t * 4)); add(B, 'lR', -.05 * S(t * 4));
    y += .02 * S(t * 2.3);
    const fl = o.flap ?? 5, amp = o.amp ?? .35;
    if (this.kind === 'mochi') { B.aL = [0, 0, 1.2 + .65 * S(t * fl * 2.4)]; B.aR = [0, 0, -1.2 - .65 * S(t * fl * 2.4)]; delete B.spine; B.head = [-.1, -.1 * st, 0]; rx *= .8; }
    if (this.bones.wL) for (const [k, f] of [['L', 1], ['R', -1]]) { add(B, 'w' + k, 0, f * (.05 - amp * S(t * fl) * .5), f * (.35 + amp * S(t * fl))); add(B, 'v' + k, 0, f * -.1 * S(t * fl - .7), f * amp * .8 * S(t * fl - .8)); }
    if (this.lw) for (const [g, s] of this.lw) g.rotation.set(-.2, s * (.5 - .5 * amp * S(t * fl)), s * (.1 + amp * S(t * fl)));
    // 振袖と杖を横髪の手前に出す。飛行中は腕を後ろへ引く。
    if (this.def.h.id === 16) {
      const front = ((o.w.idle || 0) + (o.w.hover || 0) + (o.w.sad || 0)) / (tot || 1);
      add(B, 'aR', -.69 * front, 0, .03 * front);
      add(B, 'fR', -.67 * front);
      add(B, 'aL', -.48 * front);
      add(B, 'fL', -.53 * front);
    }
    if (this.bones.halo) B.halo = [0, t * .8, 0]; if (this.bones.orb) B.orb = [0, t * 1.6, 0];
    const k = 1 - Math.exp(-14 * dt);
    this.pose.rx += (rx - this.pose.rx) * k; this.inner.rotation.x = this.pose.rx; const cy = this.kind === 'mochi' ? .38 : .72;
    this.inner.position.set(0, y + cy - Math.cos(this.pose.rx) * cy, -Math.sin(this.pose.rx) * cy); this.inner.updateMatrix();
    for (let i = 0; i < this.list.length; i++) { if (this.sp.has(i)) continue; const c = this.cur[i], d = B[this.names[i]]; for (let j = 0; j < 3; j++) c[j] += ((d ? d[j] : 0) - c[j]) * k; if (this.names[i] === 'halo' || this.names[i] === 'orb') c[1] = d[1]; this.list[i].rotation.set(c[0], c[1], c[2]); }
    if (this.def.h.id === 16) {
      // 手首の位置に追従しつつ、腕を振り上げても炎の先が上を向くようにする。
      const { aR, fR, hR, prop } = this.bones;
      qA.copy(aR.quaternion).multiply(fR.quaternion).multiply(hR.quaternion).invert();
      prop.rotation.set(-.09 + .39 * sp, -.06, .23);
      prop.quaternion.premultiply(qA);
    }
    this.springs(Math.min(dt, .034), sp, st);
    this.blink -= dt; if (this.blink < 0) this.blink = 2 + Math.random() * 3; this.setFace(o.face || (this.blink < .11 ? 'half' : 'normal'));
  }
  springs(A, sp, st) { // 髪とスカート。走る速さのぶんだけ、風で後ろへなびく
    if (A <= 0) return; const t = this.t, wind = 9.5 * sp;
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i], pm = this.par[i] >= 0 ? this.lm[this.par[i]] : this.inner.matrix, s = this.sp.get(i);
      if (s) {
        pm.decompose(v3, qA, sclV); const sc = sclV.y; v1.copy(o.position).applyMatrix4(pm); v2.copy(s.rn).applyQuaternion(qA); const D = s.len * sc;
        if (!s.cur) { s.cur = v1.clone().addScaledVector(v2, D); s.prev.copy(s.cur); }
        v3.copy(s.cur).sub(s.prev).multiplyScalar((1 - s.drag * .5) * .9); s.prev.copy(s.cur);
        s.cur.add(v3).addScaledVector(v2, s.stiff * D * A * 13); s.cur.y -= s.grav * A * A * 60 * D * 1.2;
        s.cur.z -= wind * (1 + .35 * Math.sin(t * 13 + i)) * D * A; s.cur.y += wind * .18 * Math.sin(t * 17 + i * 1.7) * D * A; s.cur.x -= st * 4 * D * A;
        s.cur.sub(v1).normalize(); const an = s.cur.angleTo(v2), lim = s.group === 'skirt' ? .5 : 1.15; if (an > lim) s.cur.lerp(v2, 1 - lim / an).normalize();
        v3.copy(s.cur); s.cur.multiplyScalar(D).add(v1); v3.applyQuaternion(qB.copy(qA).invert()); o.quaternion.setFromUnitVectors(s.rn, v3);
      }
      o.updateMatrix(); this.lm[i].multiplyMatrices(pm, o.matrix);
    }
  }
  dispose() { this.root.removeFromParent(); this.mesh.skeleton.dispose(); for (const m of [...this.mats, ...this.ols]) m.dispose(); }
}
