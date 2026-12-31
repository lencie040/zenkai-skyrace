// タイムアタックのゴースト：走りを0.1秒ごとに記録し、半透明のキャラで再生する
import * as THREE from '../lib/three.module.min.js?v=1.12.0';
import { CharModel, loadChar, charLod, toon } from './model.js?v=1.12.0';
import { SCALE, BASE } from './racer.js?v=1.12.0';
import { smooth, clamp } from './track.js?v=1.12.0';
const STEP = .1, W = 8, PM = 16, QM = 32767, MAXN = 6000, KEY = 'zenkai-skyrace-ghost-', V = () => new THREE.Vector3(), v1 = V(), v2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const BOOST = 1, DRIFT = 2, HURT = 4, TRICK = 8;

// 1こま＝位置3、向き4、ようす1（下の8ビットが動き、上がハンドル）
export class Recorder {
  constructor() { this.a = []; this.n = 0; this.t = -1; this.p = V(); this.q = new THREE.Quaternion(); }
  step(time, r) {
    if (r.done && time > r.time + 1.2 || this.n >= MAXN) return; const q = r.m.root.quaternion, f = (r.bT > 0 ? BOOST : 0) | (r.dr ? DRIFT : 0) | (r.spin > 0 ? HURT : 0) | (r.trick > 0 ? TRICK : 0) | Math.round(clamp(r.steer, -1, 1) * 60 + 62) << 8;
    for (; this.n * STEP <= time; this.n++) { const k = this.t < 0 ? 1 : (this.n * STEP - this.t) / (time - this.t); v1.copy(this.p).lerp(r.p, k); q1.copy(this.q).slerp(q, k); this.a.push(...[v1.x, v1.y, v1.z].map(x => Math.round(x * PM)), ...q1.toArray().map(x => Math.round(x * QM)), f); }
    this.t = time; this.p.copy(r.p); this.q.copy(q);
  }
  pack(r, L) { const u = new Uint8Array(Int16Array.from(this.a).buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { v: 1, t: r.time, c: r.ch.id, L: Math.round(L), d: btoa(s) }; }
}

// 保存と読み出し。保存できない環境でも、開いているあいだは覚えておく
const mem = {};
export function getGhost(k) { if (k in mem) return mem[k]; let g = null; try { g = JSON.parse(localStorage.getItem(KEY + k)); } catch { } return mem[k] = g?.v === 1 && g.t > 0 && typeof g.d === 'string' ? g : null; }
export function putGhost(k, g) { mem[k] = g; try { localStorage.setItem(KEY + k, JSON.stringify(g)); } catch { } }

export class Ghost {
  static async load(g, ch, L) { // コースの形が変わっていたら使わない
    if (!g || !ch || Math.abs(g.L - L) > 1) return null; try { const s = atob(g.d), u = Uint8Array.from(s, c => c.charCodeAt(0)), a = new Int16Array(u.buffer); if (a.length < W * 4) return null; return new Ghost(a, ch, await loadChar(ch.id)); } catch (e) { console.warn('ゴーストを読みこめません', e); return null; }
  }
  constructor(a, ch, def) {
    this.a = a; this.n = Math.floor(a.length / W); this.ch = ch; this.idx = 'g'; this.p = V(); this.v = 0; this.img = new Image(); this.img.src = `assets/icon/${ch.id}.webp`;
    const m = this.m = new CharModel(def, charLod(ch.id, false), ch.col2); m.root.scale.setScalar(SCALE); m.root.visible = false; this.tr = null;
    // 先に奥行きだけを描いておくと、体の裏側が透けて重ならない
    const pre = this.pre = toon({ vc: true, mat: true, ramp: 'char', side: THREE.DoubleSide }); pre.colorWrite = false; pre.transparent = true; const b = new THREE.SkinnedMesh(m.mesh.geometry, pre); b.bind(m.mesh.skeleton, m.mesh.bindMatrix); b.frustumCulled = false; b.renderOrder = 5; m.mesh.add(b);
    for (const q of m.mats) { q.transparent = true; q.depthWrite = false; } for (const q of m.ols) { q.transparent = true; q.depthWrite = false; } m.out.renderOrder = 5.05; m.mesh.renderOrder = 5.1; m.bones.head?.children.forEach(o => { if (o.isMesh) o.renderOrder = o.material === m.fmat ? 5.2 : 5.05; }); m.lw?.forEach(([g]) => { g.children[0].renderOrder = 5.3; });
    m.aura('#9fd8ff', .06);
  }
  pos(i, o) { i = clamp(i, 0, this.n - 1) * W; return o.set(this.a[i] / PM, this.a[i + 1] / PM, this.a[i + 2] / PM); }
  quat(i, o) { i = clamp(i, 0, this.n - 1) * W + 3; return o.set(this.a[i] / QM, this.a[i + 1] / QM, this.a[i + 2] / QM, this.a[i + 3] / QM).normalize(); }
  // time秒の位置（なめらかにつなぐ）
  at(time) {
    const x = clamp(time / STEP, 0, this.n - 1), i = Math.min(this.n - 2, Math.floor(x)), k = x - i, a = this.pos(i, this.p), b = this.pos(i + 1, v1); this.v = a.distanceTo(b) / STEP; this.quat(i, q1).slerp(this.quat(i + 1, q2), k);
    if (this.v > 300) return a.lerp(b, k); const z = this.pos(i - 1, V()), c = this.pos(i + 2, V()), k2 = k * k, k3 = k2 * k; for (const e of ['x', 'y', 'z']) { const p0 = z[e], p1 = a[e], p2 = b[e], p3 = c[e]; a[e] = .5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k2 + (3 * p1 - p0 - 3 * p2 + p3) * k3); } return a;
  }
  update(dt, R) {
    const m = this.m, ro = m.root, T = R.time, end = (this.n - 1) * STEP, on = R.state === 'race' && T < end; this.on = on; const hide = () => { ro.visible = false; this.tr?.push(this.p, v2.set(0, 1, 0), 1, 0); }; if (!on) return hide();
    this.at(T); const d = this.p.distanceTo(R.human.p), op = .72 * smooth(2.5, 8, d) * smooth(4, 10, this.p.distanceTo(R.cam.position)) * Math.min(1, (end - T) / .8); this.op = op; if (op < .02 || d > 280) return hide(); ro.visible = true;
    ro.quaternion.copy(q1); ro.position.copy(this.p).addScaledVector(v2.set(0, 1, 0).applyQuaternion(q1), -.72 * SCALE); for (const q of m.mats) q.opacity = op; for (const q of m.ols) q.uniforms.uA.value = op; m.lw?.forEach(([g]) => { g.children[0].material.uniforms.k.value = op * .6; });
    this.tr ||= R.fx.trail(this.ch.col, .34); this.tr.push(v1.copy(this.p).addScaledVector(v2.set(0, 0, 1).applyQuaternion(q1), -1.2), v2.set(0, 1, 0).applyQuaternion(q1), 1, op * .7);
    const f = this.a[Math.min(this.n - 1, Math.round(T / STEP)) * W + 7], st = ((f >> 8) - 62) / 60, bo = !!(f & BOOST), w = f & HURT ? { hurt: 1 } : f & TRICK ? { raise: 1 } : f & DRIFT ? { drift: 1 } : { boost: bo ? 1 : 0, cruise: bo ? 0 : 1 };
    m.update(dt, { w, speed: clamp(this.v / BASE, 0, 1.4), steer: st, flap: bo ? 13 : 6, amp: bo ? .22 : .38, face: f & HURT ? 'hurt' : null });
  }
  dispose() { this.m.dispose(); this.pre.dispose(); }
}
