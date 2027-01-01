// 分かれ道：片方はいつもの道、もう片方は「持っているアイテムしだい」の難しい近い道
// 道の形は track.js の makeFork、どちらへ入ったかの判定は racer.js の fork()。ここには、しかけ・看板・CPUの判断を置く
import * as THREE from '../lib/three.module.min.js?v=1.14.0';
import { toon } from './model.js?v=1.14.0';
import { FXU, mod, clamp, smooth } from './track.js?v=1.14.0';
import { ICON } from './chars.js?v=1.14.0';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, GO = 0x12e88a, OUT = '\n#include <colorspace_fragment>\n', FONT = '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif';
const add = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// ---- 4種類の難しい道 ---- its=役に立つアイテム、uni=役に立つ固有アイテムを持つキャラ
export const KIND = {
  seal: { name: '結晶の道', how: '攻撃でこわす', hint: '攻撃アイテムで結晶の壁をこわせる', its: ['shot', 'homing', 'bomb', 'star', 'comet'], uni: [3, 5, 6, 7, 11, 12, 13], col: '#7a3af0' },
  gust: { name: '逆風の道', how: '加速で突っ切る', hint: '加速アイテムや羽で逆風を突っ切れる', its: ['boost', 'triple', 'cape', 'star', 'comet'], uni: [3, 5, 6, 7, 10, 11, 12, 13, 14, 16], col: '#e8431a' },
  guard: { name: '番人の道', how: 'いたずらで眠らせる', hint: 'じゃまアイテムを使うと番人が眠る', its: ['trap', 'fog', 'fake', 'gale', 'bell', 'steal', 'star', 'comet'], show: ['trap', 'fog', 'fake', 'gale', 'bell', 'steal'], uni: [3, 5, 6, 7, 11, 12, 13], col: '#0f8a5a' },
  volt: { name: '雷の道', how: '守りで抜ける', hint: 'まもりの泡や無敵で雷をはじける', its: ['shield', 'star', 'comet'], uni: [3, 5, 6, 7, 11, 12, 13], col: '#c08a00' },
};
export const useful = (type, it, r) => it === 'uni' ? KIND[type].uni.includes(r.ch.id) : KIND[type].its.includes(it);
const strong = r => r.star > 0 || r.train > 0 || r.mochi > 0 || r.bolt > 0;
// いま入れば、しかけをアイテムで越えられるか
export function ready(r, F) {
  const n = r.items.filter(i => useful(F.type, i, r)).length; if (n) return true;
  if (F.type === 'volt') return r.shield > 3 || r.star > 4; if (F.type === 'gust') return r.fe >= 10 || r.cape > 3 || r.star > 3; return r.star > 4;
}
// 前にある、いちばん近い分かれ道と、そこまでの距離
export function nextFork(r, range) { const tr = r.race.track; if (r.br) return null; for (const F of tr.forks) { const g = mod(F.a - r.s, tr.L); if (g < range) return [F, g]; } return null; }

// ---- CPU ----
// どちらへ行くかを入口の手前で一度だけ決める
export function forkPlan(r, C) {
  const tr = r.race.track, a = r.ai; if (!tr.forks.length) return; if (r.br) { a.plan = 0; tr.cur = r.br; return; }
  const n = nextFork(r, 150); if (n) { const [F, g] = n, key = F.i + Math.floor(r.prog / tr.L) * 9; if (g > 40 && a.fkNo !== key) { a.fkNo = key; const ok = ready(r, F), p = C.expert ? ok ? 1 : 0 : ok ? C.cut : C.cut >= 1 ? .08 : 0; a.plan = !r.done && r.spin <= 0 && Math.random() < p ? F.i : 0; a.t = 0; } } else if (a.plan && !tr.span(r.s)) a.plan = 0;
  tr.cur = a.plan || 0;
}
// 入口が近いときは、行く方の道の側へ寄る
export function forkAim(r, a) {
  const n = nextFork(r, 125); if (!n) return false; const [F] = n, f = r.f, go = a.plan === F.i, off = (r.slot % 3 - 1) * 4;
  if (F.hz) { a.tx = go ? F.ox + off : -F.sg * (6 + r.slot % 4 * 2); if (go) a.ty = clamp(a.ty, -5, 5); } else { a.ty = go ? F.oy : -F.sg * (3 + r.slot % 3 * 2); if (go) a.tx = clamp(a.tx, -9, 9); }
  a.tow = false; a.tx = clamp(a.tx, -f.w * .95, f.w * .95); a.ty = clamp(a.ty, -f.h * .9, f.h * .9); return true;
}
// 分かれ道で使うアイテムをとっておき、中では合うところで使う。引き受けたら true
export function forkItems(r, inp, C) {
  const R = r.race, tr = R.track, a = r.ai; if (!tr.forks.length || r.done) return false; const F = r.br && tr.forks[r.br - 1];
  if (!F) { const n = (C.expert || C.smart > .3) && nextFork(r, 520); if (!n || r.missT > 0 || r.off || !r.items.length) return false; return useful(n[0].type, r.items[0], r) && (r.items.length < 2 || useful(n[0].type, r.items[1], r)); }
  if (r.roul > 0) { inp.itemP = r.roul < 1.05; return true; } if (r.spin > 0 || r.freeze > 0 || R.time < (a.fkU || 0)) return true;
  const i = r.items.findIndex(q => useful(F.type, q, r)), use = () => { if (i < 0) return false; if (i) inp.swapP = true; else { inp.itemP = true; a.fkU = R.time + .55; } return true; }, next = L => L.reduce((m, o) => { const g = tr.gap(o.s, r.s); return o.fork === F && !(o.op > R.t) && g > 0 && g < m ? g : m; }, 1e9);
  if (F.type === 'seal') { const g = next(R.seals); if (g > 10 && g < 100 && !strong(r)) use(); }
  else if (F.type === 'volt') { const g = next(R.nets); if (g > 2 && g < 60 && !(r.shield > .6 || r.safe && r.inv <= 0)) use(); }
  else if (F.type === 'guard') { const g = next(R.guards); if (g > 6 && g < 130 && !strong(r)) use(); }
  else { const [z0, z1] = F.zone, g = r.s - z0; if (g > -12 && r.s < z1 - 14 && !(r.bT > .12 || r.cape > .2 || strong(r) || r.ghost > .2) && !use()) inp.dashP = true; }
  return true;
}

// ---- 看板 ----
const icon = {}, img = k => icon[k] ||= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ICON[k].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ')); });
function board(title, sub, col, its, arrow) {
  const c = document.createElement('canvas'); c.width = 512; c.height = its ? 300 : 170; const g = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.roundRect(8, 8, 496, c.height - 16, 40); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${title.length > 4 ? 72 : 84}px ${FONT}`; g.fillText(arrow === '←' || arrow === '→' ? arrow === '←' ? arrow + title : title + arrow : arrow + title, 256, 66, 460); g.font = `800 44px ${FONT}`; g.fillText(sub, 256, 128, 460);
  if (its) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(28, 166, 456, 108, 26); g.fill(); its.forEach((k, i) => img(k).then(m => { if (!m) return; const w = Math.min(92, 440 / its.length); g.drawImage(m, 256 + (i - its.length / 2) * w + 2, 220 - w / 2, w - 4, w - 4); tx.needsUpdate = true; })); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, fog: false })); s.scale.set(26, 26 * c.height / 512, 1); return s;
}

// ---- しかけ ----
const LULL = 210, WC = 3.5, NAP = 1.15; // 番人：眠らせる範囲、まばたきの周期、目を閉じている時間
const HR = 3.7, OPEN = 9; // 穴の半径、こわれた壁が戻るまでの秒数
export function gimmicksF(R, def, mover) {
  const tr = R.track, scene = R.scene, mx = def.mir ? -1 : 1; R.seals = []; R.nets = []; R.guards = [];
  // 番人の道では、じゃまアイテムを使うと、前の番人がしばらく眠る
  R.lull = (r, it) => { const F = r.br && tr.forks[r.br - 1]; if (!F || F.type !== 'guard' || !KIND.guard.show.includes(it)) return; let n = 0; for (const o of R.guards) { const g = tr.gap(o.s, r.s); if (o.fork === F && g > -4 && g < LULL) { o.op = R.t + 6; n++; } } if (n) { R.sound('rewind', r.s); R.on('lull', r); } };
  for (const F of tr.forks) tr.on(F.i, () => {
    const q = F.def, S = k => F.a + k * F.S, K = KIND[F.type], M4 = new THREE.Matrix4(), hole = (sp, ax, ay, ph, w, h) => t => { const e = t * sp + ph * TAU; return [mx * Math.sin(e) * ax * w, Math.sin(e * 1.37 + ph * 5) * ay * h]; };
    { // 入口の門と看板
      const f = tr.at(F.a + 62, {}), m = new THREE.Mesh(new THREE.TorusGeometry(1, .045, 8, 60), new THREE.MeshBasicMaterial({ color: K.col, fog: false })), m2 = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); for (const [e, z, d] of [[m, 0, 0], [m2, 1.1, 3]]) { e.position.copy(f.p).addScaledVector(f.t, d); e.quaternion.setFromRotationMatrix(M4.makeBasis(f.r, f.u, f.t.clone().negate())); e.scale.set(f.w + 3 + z, f.h + 3 + z, 30); scene.add(e); }
      const A = { r: ['→', '←'], l: ['←', '→'], u: ['↑', '↓'], d: ['↓', '↑'] }[F.side], b = board(K.name, K.how, K.col, K.show || K.its, A[0]); b.position.copy(f.p).addScaledVector(f.u, F.side === 'd' ? 0 : f.h + 13).addScaledVector(f.r, F.side === 'd' ? f.w + 17 : 0); scene.add(b);
      const c = tr.on(0, () => tr.at(F.a + 50, {})), b2 = board('いつもの道', '安全に進める', '#1a7ae0', null, A[1]); b2.scale.multiplyScalar(.85); b2.position.copy(c.p).addScaledVector(c.r, F.hz ? -F.sg * 6 : -(c.w + 14)).addScaledVector(c.u, F.hz ? c.h + 9 : 0); scene.add(b2);
    }
    if (F.type === 'seal') q.at.forEach((k, n) => { // 結晶の壁：攻撃アイテムか無敵でこわれる。こわれていない時は、動く小さな穴だけが通れる
      const s = S(k), f = tr.at(s, {}), w = f.w, h = f.h, g = new THREE.Group(), nx = Math.ceil(w * 2 / 4.3), ny = Math.ceil(h * 2 / 4.1), N = nx * ny, im = new THREE.InstancedMesh(R.slG ||= new THREE.OctahedronGeometry(1, 0), R.slM ||= toon({ color: '#ffffff', rim: 1, emissive: '#5a2ad0', ei: .35 }), N), P = [], Z = new THREE.Quaternion(), E = new THREE.Euler(), cs = ['#b48aff', '#7af0ff', '#ff9af0', '#8a6aff'], C = new THREE.Color();
      for (let i = 0; i < N; i++) { const x = (i % nx + .5) / nx * 2 * w - w + Math.sin(i * 7.3) * .7, y = (Math.floor(i / nx) + .5) / ny * 2 * h - h + Math.cos(i * 5.1) * .7; P.push([x, y, Math.sin(i * 3.7) * 1.1, 2.5 + Math.sin(i * 2.9) * .5, Math.sin(i * 9.1) * .5]); im.setColorAt(i, C.set(cs[(i * 7 + n) % 4])); } im.frustumCulled = false;
      const rg = new THREE.Mesh(R.slR ||= new THREE.TorusGeometry(HR + .5, .3, 8, 36), new THREE.MeshBasicMaterial({ color: GO, fog: false })), fr = new THREE.Mesh(new THREE.TorusGeometry(1, .05, 6, 48), new THREE.MeshBasicMaterial({ color: '#c8a0ff', fog: false })); fr.scale.set(w + 2.4, h + 2.4, 24); g.add(im, rg, fr);
      const o = mover({ type: 'seal', s, r: HR, x: 0, y: 0, fork: F, op: -9, xy: hole(.85 + n * .14, .6, .5, n * .37 + F.i * .2, w, h) }, g); R.seals.push(o);
      o.smash = own => { if (o.op > R.t) return false; o.op = R.t + OPEN; for (let i = 0; i < 9; i++) R.fx.burst(f.p.clone().addScaledVector(f.r, Math.sin(i * 2.4) * w * .7).addScaledVector(f.u, Math.cos(i * 1.9) * h * .6), { n: 9, color: [0xb48aff, 0x7af0ff, 0xffffff], speed: 30, size: 2.4, life: .8 }); R.fx.ring(f.p.clone(), f.t.clone(), 0xc8a0ff, 4, 24, .6); R.sound('bigboom', s); R.shake(s, .7); if (own?.human) R.on('smashS', own); return true; };
      const X = V(), Y = V(); o.step = t => { const op = o.op > t, back = clamp((t - o.op) / .8, 0, 1); im.visible = !op; rg.visible = !op; fr.material.color.set(op ? GO : '#c8a0ff'); rg.position.set(o.x, o.y, .8); if (op) return; for (let i = 0; i < N; i++) { const [x, y, z, sz, r] = P[i], e = smooth(HR + .4, HR + 3, Math.hypot(x - o.x, y - o.y)) * back; im.setMatrixAt(i, M4.compose(X.set(x, y, z), Z.setFromEuler(E.set(0, t * .4 + i, r)), Y.set(sz * e, sz * 1.25 * e, sz * e))); } im.instanceMatrix.needsUpdate = true; for (const r of R.racers || []) if (r.remote && strong(r) && r.br === F.i && Math.abs(tr.gap(r.s, s)) < 6) o.smash(r); };
      o.hit = (r, c) => { if (!c.cross || r.done) return; if (o.op > R.t) { r.boost(1.15, 1.4); R.on('sealgo', r); } else if (strong(r)) { o.smash(r); r.boost(1.15, 1.4); } else if (Math.hypot(r.x - o.x, r.y - o.y) < HR + .3) { r.boost(1.3, 1.42); R.fx.ring(r.p, r.f.t, GO, 2, 11, .45); R.on('forkfit', r); } else if (r.ghost > 0) { r.boost(1, 1.36); R.on('sealgo', r); } else { r.fkMiss = (r.fkMiss || 0) + 1; r.inv = 0; if (r.hit(null, { t: .85, v: .38 })) { R.shake(s, .6); R.fx.burst(r.p, { n: 24, color: [0xb48aff, 0xffffff], speed: 22, size: 1.8, life: .6 }); R.on('sealbonk', r); } R.sound('clank', s); } };
    });
    if (F.type === 'volt') q.at.forEach((k, n) => { // 雷の網：守りの泡か無敵ならはじいて加速。ない時は、動く穴をくぐる
      const s = S(k), f = tr.at(s, {}), w = f.w + 1, h = f.h + 1, g = new THREE.Group(), uH = { value: new THREE.Vector2() }, uK = { value: 1 }, pl = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, uH, uK, uW: { value: new THREE.Vector2(w, h) } }, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform vec2 uH,uW; uniform float uT,uK; float h(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); } float n(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float d=length(p-uH); if(d<' + (HR + .2).toFixed(1) + ') discard; vec2 e=abs(p)/uW; if(pow(e.x,4.)+pow(e.y,4.)>1.) discard; float z=floor(uT*14.); vec2 q=p*.34; float a=abs(n(q*vec2(1.,2.2)+vec2(z*3.1,z*1.7))-.5), b=abs(n(q*vec2(2.4,1.)+vec2(z*2.3,-z*4.1))-.5); float l=smoothstep(.055,.0,min(a,b)); float rim=smoothstep(' + (HR + 1.3).toFixed(1) + ',' + (HR + .2).toFixed(1) + ',d); vec3 c=mix(vec3(1.,.72,.05),vec3(1.,1.,.85),l); gl_FragColor=vec4(c,clamp(.34+l*.75+rim*.6,0.,1.)*uK);' + OUT + '}' })); pl.renderOrder = 5;
      const rg = new THREE.Mesh(R.slR ||= new THREE.TorusGeometry(HR + .5, .3, 8, 36), new THREE.MeshBasicMaterial({ color: GO, fog: false })), fr = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 48), new THREE.MeshBasicMaterial({ color: '#ffb800', fog: false })); fr.scale.set(w + 1.6, h + 1.6, 24); g.add(pl, rg, fr);
      const o = mover({ type: 'net', s, r: HR, x: 0, y: 0, fork: F, xy: hole(1.15 + n * .1, .62, .54, n * .29 + F.i * .13, w, h) }, g); R.nets.push(o);
      o.step = () => { rg.position.set(o.x, o.y, .3); uH.value.set(o.x, o.y); const H = R.human, on = H && (H.shield > 0 || H.safe && H.inv <= 0); fr.material.color.set(on ? GO : '#ffb800'); uK.value = on ? .4 : 1; };
      o.hit = (r, c) => { if (!c.cross || r.done) return; if (r.shield > 0 || r.safe && r.inv <= 0) { if (r.shield > 0) r.shield = Math.max(r.shield, 2.2); r.boost(1, 1.4); R.fx.ring(r.p, r.f.t, 0xffe04a, 3, 13, .45); R.fx.burst(r.p, { n: 16, color: [0xffe04a, 0xa8ecff], speed: 22, size: 1.6, life: .5 }); R.on('netguard', r); } else if (Math.hypot(r.x - o.x, r.y - o.y) < HR + .3) { r.boost(1, 1.38); R.fx.ring(r.p, r.f.t, GO, 2, 11, .45); R.on('forkfit', r); } else { r.fkMiss = (r.fkMiss || 0) + 1; r.inv = 0; if (r.hit(null, { t: .6, v: .45 })) { R.fx.bolt(r.p.clone().addScaledVector(r.f.u, 26), r.p, 0xffe04a, .35); R.shake(s, .5); R.on('netbonk', r); } R.sound('thunder', s); } };
    });
    if (F.type === 'guard') q.at.forEach((k, n) => { // 番人：目を開けている間は通れない。じゃまアイテムで眠らせるか、目を閉じた一瞬をねらう
      const s = S(k), f = tr.at(s, {}), w = f.w + 1, h = f.h + 1, g = new THREE.Group(), ph = n * .37 + F.i * .21, uK = { value: 1 }, c = { value: new THREE.Color('#ff3a4a') }, pl = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...FXU, uK, c, uW: { value: new THREE.Vector2(w, h) } }, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform vec2 uW; uniform vec3 c; uniform float uT,uK; void main(){ vec2 e=abs(p)/uW; if(pow(e.x,4.)+pow(e.y,4.)>1.) discard; vec2 q=vec2(abs(p.x)-5.,p.y-uW.y); float a=atan(q.x,-q.y); float ry=smoothstep(.5,.2,abs(fract(a*5.+uT*.5)-.5)); float l=smoothstep(.75,1.,fract(p.y*.16+uT*1.6)); gl_FragColor=vec4(mix(c,vec3(1.),l*.5),(.34+.22*ry+.35*l)*uK);' + OUT + '}' })); pl.renderOrder = 5;
      const fr = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 48), new THREE.MeshBasicMaterial({ color: '#ff3a4a', fog: false })); fr.scale.set(w + 1.6, h + 1.6, 24); const hd = new THREE.Group(), T = (c, e) => toon({ color: c, rim: .6, ...(e || {}) }), add1 = (g, m, x, y, z, sx = 1, sy = sx, sz = sx) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.scale.set(sx, sy, sz); hd.add(e); return e; }, Sg = R.gdS ||= new THREE.SphereGeometry(1, 20, 16), K1 = R.gdK ||= { b: T('#2aa070'), p: T('#f4fff0'), w: new THREE.MeshBasicMaterial({ color: '#ffffff' }), d: new THREE.MeshBasicMaterial({ color: '#16203a' }), y: T('#ffc83a'), l: T('#1a7a54') };
      add1(Sg, K1.b, 0, 0, 0, 7.6, 6.4, 5); add1(Sg, K1.p, 0, -1.6, 1.4, 5.6, 4, 4); for (const q of [-1, 1]) { const e = add1(R.gdC ||= new THREE.ConeGeometry(1.6, 4.4, 5), K1.b, q * 5, 5.4, 0); e.rotation.z = -q * .4; } add1(R.gdB ||= new THREE.ConeGeometry(1, 2, 4).rotateX(Math.PI), K1.y, 0, -1, 5.3);
      const ey = [-1, 1].map(q => [add1(Sg, K1.w, q * 2.7, .8, 3.6, 2.2), add1(Sg, K1.d, q * 2.5, .6, 5.3, 1, 1.1, .7), add1(Sg, K1.l, q * 2.7, .8, 3.7, 2.35)]); hd.position.y = h + 6; g.add(pl, fr, hd);
      const nap = t => mod(t + ph * WC, WC) < NAP, o = mover({ type: 'guard', s, r: 4, x: 0, y: 0, fork: F, op: -9, xy: () => [0, 0] }, g); R.guards.push(o); let lid = 0;
      o.step = t => { const op = o.op > t, sl = op || nap(t), wk = !op && sl && !nap(t + .35); lid += ((sl ? 1 : 0) - lid) * .3; for (const [a, b, c] of ey) { a.visible = b.visible = lid < .9; c.scale.y = 2.35 * clamp(lid, .02, 1); c.position.y = .8 + 2 * (1 - lid); } uK.value = sl ? 0 : 1; pl.visible = !sl; fr.material.color.set(wk ? '#ffc81e' : sl ? GO : '#ff3a4a'); hd.rotation.z = op ? Math.sin(t * 2) * .12 : 0; hd.position.y = h + 6 - (op ? 1.2 : 0); };
      o.hit = (r, e) => { if (!e.cross || r.done) return; if (o.op > R.t) { r.boost(1.1, 1.4); R.on('sealgo', r); } else if (strong(r)) { r.boost(1, 1.38); R.on('sealgo', r); } else if (nap(R.t)) { r.boost(1, 1.38); R.fx.ring(r.p, r.f.t, GO, 2, 11, .45); R.on('blink', r); } else if (!(r.safe && r.inv <= 0) || r.shield > 0) { r.fkMiss = (r.fkMiss || 0) + 1; r.inv = 0; if (r.hit(null, { t: .75, v: .42 })) { R.shake(s, .5); R.fx.burst(r.p, { n: 22, color: [0xff3a4a, 0xffffff], speed: 20, size: 1.8, life: .6 }); R.on('caught', r); } R.sound('thunder', s); } };
    });
    if (F.type === 'gust') { // 逆風：加速していないと大きく失速する。動く緑の輪をつなげば、アイテムがなくても抜けられる
      const z0 = S(q.zone[0]), z1 = S(q.zone[1]), n = Math.ceil((z1 - z0) / 5), H = 20, p = [], uv = [], ix = []; F.zone = [z0, z1];
      for (let i = 0; i <= n; i++) { const s = z0 + (z1 - z0) * i / n, f = tr.at(s, {}); for (let k = 0; k <= H; k++) { const a = k / H * TAU, v = tr.pos(s, Math.cos(a) * f.w * .98, Math.sin(a) * f.h * .98, V()); p.push(v.x, v.y, v.z); uv.push(k / H, s - z0, i / n); } } for (let i = 0; i < n; i++) for (let k = 0; k < H; k++) { const c = i * (H + 1) + k, d = c + H + 1; ix.push(c, d, c + 1, c + 1, d, d + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(uv, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: FXU, vertexShader: 'attribute vec3 q; varying vec3 v; void main(){ v=q; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 v; uniform float uT; float h(float x){ return fract(sin(x*78.2)*43758.5); } void main(){ float c=floor(v.x*30.), r=h(c); float k=fract(v.y*.016+uT*(1.5+r)+r*7.); float l=smoothstep(0.,.05,k)*(1.-smoothstep(.1,.42,k))*step(abs(fract(v.x*30.)-.5),.3); float e=smoothstep(0.,.05,v.z)*(1.-smoothstep(.95,1.,v.z)); gl_FragColor=vec4(mix(vec3(1.,.36,.16),vec3(1.),r),(.06+.75*l)*e);' + OUT + '}' })); m.renderOrder = 4; m.frustumCulled = false; scene.add(m);
      const o = mover({ type: 'gust', s: z0, r: 1, x: 0, y: 0, fork: F, xy: () => [0, 0], hit: () => { } }, new THREE.Group()); let lt = 0;
      o.step = t => { const dt = clamp(t - lt, 0, .1); lt = t; for (const r of R.racers || []) { if (r.br !== F.i || r.out || r.done) continue; const s = r.s; if (s < z0 || s > z1) { r.gst = 0; continue; } if (!r.gst) { r.gst = 1; r.inGust = 0; } if (r.remote || r.rush) continue; r.slow = Math.max(r.slow, .16); r.slowK = .46; r.v += (Math.min(r.v, r.top * .5) - r.v) * (1 - Math.exp(-1.5 * dt)); if (!r.inGust) { r.inGust = 1; r.fkMiss = (r.fkMiss || 0) + 1; R.on('gustin', r); } } if (R.human && Math.abs(tr.gap(R.human.s, z0)) < 400 && Math.random() < dt * 40) { const s = z0 + Math.random() * (z1 - z0); tr.on(F.i, () => { const f = tr.at(s, {}); R.fx.burst(tr.pos(s, (Math.random() - .5) * 1.8 * f.w, (Math.random() - .5) * 1.8 * f.h, V()), { n: 1, color: [0xffffff, 0xffb08a], speed: 1, size: 1.5, life: .6, vel: f.t.clone().multiplyScalar(-70) }); }); } };
      q.rings.forEach((k, i) => { const s = S(k), f = tr.at(s, {}), g = new THREE.Group(), a = new THREE.Mesh(R.grG ||= new THREE.TorusGeometry(4.3, .5, 10, 36), R.grM ||= toon({ color: '#3cf09a', emissive: '#12e88a', ei: .6 })), b = new THREE.Mesh(R.grD ||= new THREE.CircleGeometry(4, 28), add(0x3cf09a, .16)); g.add(a, b); const e = mover({ type: 'gring', s, r: 4.3, x: 0, y: 0, fork: F, near: 75, xy: hole(1 + i % 3 * .16, .56, .5, i * .23, f.w, f.h) }, g); e.step = () => { g.position.copy(f.p).addScaledVector(f.r, e.x).addScaledVector(f.u, e.y); }; e.hit = (r, c) => { if (!c.cross || r.done || Math.hypot(r.x - e.x, r.y - e.y) > 4.6 + c.big) return; r.boost(.8, 1.36); r.slow = 0; R.fx.ring(r.p, r.f.t, 0x3cf09a, 3, 10, .4); R.on('gring', r); }; });
    }
  });
}
