// オンライン対戦の通信（PeerJS）。部屋主につなぐ星形で、部屋主が全員へ中継する
// ・自分の走者は自分の端末で計算し、位置と状態を毎秒20回送る。CPUは部屋主が計算する
// ・アイテムは「使った」という知らせを全員が再生し、当たったかどうかは当てられた側が決める
import { CHARS, CHAR, ITEMS } from './chars.js?v=1.12.0';
import { CPUS, CLASSES } from './racer.js?v=1.12.0';
import { STAGES } from './stages.js?v=1.12.0';
import { ARENAS } from './arenas.js?v=1.12.0';
import { BW } from './bitems.js?v=1.12.0';
import { TIMES } from './battle.js?v=1.12.0';
const EV = ['use', 'refl', 'on', 'fin', 'kill', 'pop'], VER = 15, PRE = `zenkai-skyrace-v${VER}-`, HZ = 20, LOST = 12, MAX = 8, REC = 64, LATE = 60;
const TM = ['bT', 'spin', 'inv', 'star', 'shield', 'freeze', 'rew', 'ghost', 'train', 'mochi', 'bolt', 'shrink', 'trick', 'cast', 'cape'], IT = ['', ...Object.keys(ITEMS), 'uni'];
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), fin = v => typeof v === 'number' && Number.isFinite(v), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const isCh = v => Number.isInteger(v) && !!CHAR[v], isLv = v => int(v, 0, CPUS.length - 1), isCfg = o => int(o.stage, 0, STAGES.length - 1) && int(o.lv, 0, CLASSES.length - 1) && int(o.mode, 0, 1) && int(o.mir, 0, 1) && int(o.arena, 0, ARENAS.length - 1) && int(o.btT, 0, TIMES.length - 1), cfgOf = o => ({ stage: o.stage, lv: o.lv, mode: o.mode, mir: o.mir, arena: o.arena, btT: o.btT }); // mode：0=レース 1=バトル、mir：1=ミラー、btT：バトルの時間
const nums = (v, n) => Array.isArray(v) && v.length === n && v.every(q => fin(q) && Math.abs(q) < 1e5); // 他の端末から届いた値は、使う前に必ずたしかめる
export const cleanName = s => (String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim() || 'プレイヤー').slice(0, 10);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let lib; const loadLib = () => window.Peer ? Promise.resolve() : lib ||= new Promise((ok, ng) => { const s = document.createElement('script'); s.src = new URL('../lib/peerjs.min.js', import.meta.url); s.onload = ok; s.onerror = () => { lib = null; ng({ type: 'network' }); }; document.head.append(s); });
const WHY = { 'peer-unavailable': 'その番号の部屋は見つかりませんでした。番号をたしかめてください。', 'browser-incompatible': 'このブラウザはオンライン対戦に対応していません。', timeout: '部屋につながりませんでした。別のWi-Fiや回線で試すとつながることがあります。', full: 'この部屋は満員です（8人まで）。', ver: 'ゲームの版がちがいます。全員がページを再読み込みしてから、もう一度お試しください。' };
export const why = e => WHY[e?.type] || '通信サーバーにつながりませんでした。通信の状態をたしかめて、もう一度お試しください。';

export class Net {
  constructor(app) {
    this.app = app; this.pid = 0; this.isHost = false; this.conns = new Map(); this.off = 0; this.rtt = 0; this.rtts = []; this.t0 = null; this.rid = 0; this.ev = 0; this.sendT = 0; this.pingT = 0; this.dead = false; this.room = null; this.racing = false; this.seen = performance.now();
    // 画面が隠れていても止まらない時計
    const u = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),25)'])); this.wk = new Worker(u); URL.revokeObjectURL(u); this.wk.onmessage = () => this.tick(); this.bye = () => this.close(); addEventListener('pagehide', this.bye);
  }
  now() { return performance.now() / 1000 + this.off; } // 全員でそろえた時計（部屋主の時計に合わせる）
  raceTime() { return this.t0 === null ? null : this.now() - this.t0; }

  // ---- 部屋に入るまで ----
  async open(id) {
    await loadLib(); if (this.dead) throw { type: 'closed' }; return new Promise((ok, ng) => {
      const p = this.peer = id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 }), t = setTimeout(() => { p.destroy(); ng({ type: 'server' }); }, 15000);
      p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); this.onErr?.(e); ng(e); }); p.on('disconnected', () => { if (!this.dead && !p.destroyed && this.isHost && this.room) setTimeout(() => { if (!this.dead && !p.destroyed && p.disconnected) try { p.reconnect(); } catch { } }, 3000); });
    });
  }
  async host(name, ch, cfg) {
    this.isHost = true; for (let i = 0; ; i++) { const code = String(10000 + Math.floor(Math.random() * 90000)); try { await this.open(PRE + code); this.code = code; break; } catch (e) { this.peer?.destroy(); if (e?.type !== 'unavailable-id' || i > 4) throw e; } }
    const lv = cfg.cpus || []; this.room = { code: this.code, ...cfgOf(cfg), racing: false, players: [{ id: 0, name: cleanName(name), ch }], cpus: Array.from({ length: MAX - 1 }, (_, i) => ({ ch: 0, lv: int(lv[i], 0, CPUS.length - 1) ? lv[i] : 1 })) }; this.next = 1; this.fill(); this.peer.on('connection', c => this.accept(c)); return this.room;
  }
  join(code, name, ch) {
    return new Promise(async (ok, ng) => {
      let done = false; const fail = e => { if (done) return; done = true; clearTimeout(t); this.close(); ng(e); }, t = setTimeout(() => fail({ type: 'timeout' }), 20000);
      try { await this.open(); } catch (e) { return fail(e); } this.onErr = e => fail(e); if (done) return; const c = this.link = this.peer.connect(PRE + code, { reliable: true, serialization: 'json' });
      c.on('open', () => { this.fast(c); this.tell(c, { k: 'hello', v: VER, name: cleanName(name), ch }); for (let i = 0; i < 4; i++) setTimeout(() => this.ping(), i * 150); });
      c.on('data', m => { this.seen = performance.now(); if (m?.k === 'full' || m?.k === 'ver') return fail({ type: m.k }); if (m?.k === 'welcome') { this.pid = m.id; this.code = code; this.isIn = true; } this.guard(() => this.fromHost(m)); if (this.isIn && this.room && !done) { done = true; clearTimeout(t); ok(this.room); } });
      c.on('close', () => { if (!done) fail({ type: 'timeout' }); else this.lostHost(); }); c.on('error', () => { if (!done) fail({ type: 'timeout' }); });
    });
  }
  // 位置の送信用に、順番も再送も気にしない速い通り道を足す
  fast(c) { try { const d = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); d.binaryType = 'arraybuffer'; d.onmessage = e => this.guard(() => { if (e.data instanceof ArrayBuffer) this.onState(e.data, c); }); c.fx = d; } catch { } }
  tell(c, m) { try { if (c?.open) c.send(m); } catch { } }
  cast(m, skip) { for (const c of this.conns.values()) if (c !== skip) this.tell(c, m); }
  guard(f) { try { f(); } catch (e) { console.warn('通信データを処理できませんでした', e); } }
  accept(c) {
    c.seen = performance.now(); c.on('open', () => { c.seen = performance.now(); this.fast(c); setTimeout(() => { if (c.pid === undefined) c.close(); }, 8000); });
    c.on('data', m => { c.seen = performance.now(); this.guard(() => this.fromGuest(c, m)); }); c.on('close', () => this.drop(c)); c.on('error', () => this.drop(c));
  }

  // ---- 部屋の状態（部屋主が持つ） ----
  // CPUのキャラを、かぶらないように決める
  fill() { const R = this.room, n = MAX - R.players.length, used = new Set(R.players.map(p => p.ch)); R.cpus.slice(0, n).forEach(c => { if (CHAR[c.ch] && !used.has(c.ch)) used.add(c.ch); else c.ch = 0; }); const free = shuffle(CHARS.map(c => c.id).filter(i => !used.has(i))); R.cpus.slice(0, n).forEach(c => { if (!c.ch) c.ch = free.pop(); }); }
  sync() { this.fill(); this.cast({ k: 'room', room: this.room }); this.app.onRoom(); }
  set(o) { if (this.isHost) { Object.assign(this.room, o); this.sync(); } }
  me(ch) { const p = this.room.players.find(p => p.id === this.pid); if (!p) return; p.ch = ch; if (this.isHost) this.sync(); else this.tell(this.link, { k: 'me', ch }); }
  fromGuest(c, m) {
    if (!m || typeof m !== 'object') return; const R = this.room, p = R.players.find(p => p.id === c.pid);
    if (m.k === 'ping') return this.tell(c, { k: 'pong', c: m.c, h: performance.now() / 1000 }); if (m.k === 'bye') { c.close(); return this.drop(c); }
    if (m.k === 'hello') { if (p) return; const no = k => { this.tell(c, { k }); setTimeout(() => c.close(), 800); }; if (m.v !== VER) return no('ver'); if (R.players.length >= MAX) return no('full'); c.pid = this.next++; this.conns.set(c.pid, c); this.tell(c, { k: 'welcome', id: c.pid }); R.players.push({ id: c.pid, name: cleanName(m.name), ch: isCh(m.ch) ? m.ch : 1 }); this.app.note?.(`${cleanName(m.name)} が入りました`); return this.sync(); }
    if (!p) return; if (m.k === 'me' && isCh(m.ch)) { p.ch = m.ch; this.sync(); }
    else if (m.k === 'loaded' && m.rid === this.rid) { this.wait?.delete(c.pid); if (this.t0 !== null) this.tell(c, { k: 'go', rid: this.rid, t0: this.t0 }); else this.tryGo(); }
    else if (m.k === 'ev' && m.rid === this.rid && this.racing) { const o = this.ros[m.d?.i]; if (!o || o.own !== c.pid || !EV.includes(m.e)) return; this.cast(m, c); this.onEvent(m.e, m.d); }
  }
  fromHost(m) {
    if (!m || typeof m !== 'object') return; if (m.k === 'pong') { const n = performance.now() / 1000, r = n - m.c; if (!fin(r) || !fin(m.h)) return; this.rtts.push([r, m.h - (m.c + n) / 2]); if (this.rtts.length > 12) this.rtts.shift(); const b = this.rtts.reduce((a, q) => q[0] < a[0] ? q : a); this.off = b[1]; this.rtt = r; return; }
    if (m.k === 'room') { const R = m.room; if (!Array.isArray(R?.players) || !Array.isArray(R.cpus) || !isCfg(R)) return; R.players = R.players.slice(0, MAX).filter(p => p && isCh(p.ch) && Number.isInteger(p.id)).map(p => ({ id: p.id, name: cleanName(p.name), ch: p.ch })); R.cpus = R.cpus.slice(0, MAX - 1).filter(c => c && isCh(c.ch) && isLv(c.lv)); while (R.cpus.length < MAX - 1) R.cpus.push({ ch: 1, lv: 1 }); if (!R.players.length) return; R.code = this.code; this.room = R; this.app.onRoom(); }
    else if (m.k === 'start') { if (!isCfg(m) || !int(m.rid, 1, 250) || !Array.isArray(m.ros) || m.ros.length !== MAX || m.ros.some(r => !r || !isCh(r.ch) || !isLv(r.lv)) || !m.ros.some(r => r.own === this.pid)) return; for (const r of m.ros) if (r.name !== undefined) r.name = cleanName(r.name); this.begin(m); }
    else if (m.rid !== this.rid) return; else if (m.k === 'go' && fin(m.t0)) this.t0 = m.t0; else if (m.k === 'ev') this.onEvent(m.e, m.d); else if (m.k === 'own') { const r = this.race()?.racers[m.i]; if (this.ros[m.i]) this.ros[m.i].own = 0; if (r) { r.own = 0; r.left = true; this.app.hud.feed(r, 'が抜けました。CPUが引き継ぎます'); } } else if (m.k === 'end') this.finish(m.L);
  }
  drop(c) { // だれかが抜けた。レース中ならCPUが引き継ぐ
    if (!this.conns.has(c.pid)) return; this.conns.delete(c.pid); const R = this.room, p = R.players.find(p => p.id === c.pid); R.players = R.players.filter(q => q !== p); try { c.close(); } catch { }
    if (this.racing) { const i = this.ros.findIndex(r => r.own === c.pid); if (i >= 0) { this.ros[i].own = 0; const r = this.race()?.racers[i]; if (r) { r.takeover(CPUS[1]); r.left = true; this.app.hud.feed(r, 'が抜けました。CPUが引き継ぎます'); } this.cast({ k: 'own', rid: this.rid, i }); } this.wait?.delete(c.pid); this.tryGo(); }
    if (p) this.app.note?.(`${p.name} が抜けました`); this.sync();
  }
  lostHost() { if (this.dead) return; const R = this.race(); this.close(); if (R) for (const r of R.racers) if (r.remote) r.takeover(CPUS[r.cpuLv ?? 1]); this.app.onLost(!!R); }

  // ---- レース ----
  race() { const R = this.app.race; return R?.net === this && R.rid === this.rid ? R : null; }
  start() {
    if (!this.isHost || this.racing) return; const R = this.room; this.fill(); const n = MAX - R.players.length, ros = [...shuffle(R.cpus.slice(0, n).map(c => ({ ch: c.ch, own: 0, lv: c.lv }))), ...shuffle(R.players.map(p => ({ ch: p.ch, own: p.id, lv: 1, name: p.name })))], m = { k: 'start', match: globalThis.crypto?.randomUUID?.(), rid: this.rid % 250 + 1, ...cfgOf(R), ros };
    R.racing = true; this.wait = new Set([0, ...this.conns.keys()]); this.goBy = performance.now() + 30000; this.cast(m); this.begin(m); this.sync();
  }
  begin(m) { this.rid = m.rid; this.cfg = m; this.ros = m.ros; this.t0 = null; this.racing = true; this.result = null; this.lateT = null; this.app.startNet(m); }
  loaded() { if (this.isHost) { this.wait.delete(0); this.tryGo(); } else this.tell(this.link, { k: 'loaded', rid: this.rid }); }
  tryGo(force) { if (!this.racing || this.t0 !== null || !force && this.wait.size) return; this.t0 = this.now() + .5; this.cast({ k: 'go', rid: this.rid, t0: this.t0 }); }
  evId() { return this.pid * 1e6 + ++this.ev; }
  send(e, d) { const m = { k: 'ev', rid: this.rid, e, d }; if (this.isHost) this.cast(m); else this.tell(this.link, m); }
  onEvent(e, d) {
    const R = this.race(); if (!R || !d) return; const r = R.racers[d.i], ok = v => fin(v) && Math.abs(v) < 1e5; if (!r) return; if (e === 'kill') return R.items.kill(d.id);
    if (e === 'sc') { if (!this.isHost && R.bt && Array.isArray(d.S)) R.racers.forEach((q, i) => { const s = d.S[i]; if (nums(s, 3)) [q.pt, q.pops, q.falls] = s; }); return R.bt && R.updateRanks(); } if (!r.remote) return;
    if (e === 'pop') { if (R.bt && int(d.b, 0, 4) && fin(d.A)) R.pop(r, R.racers[d.a], d.b, d.A); return; }
    if (e === 'use' || e === 'refl') { if (!Array.isArray(d.st) || d.st.length !== 7 || !d.st.every(ok) || e === 'use' && (!d.it || !IT.includes(d.it)) || d.sit && !IT.includes(d.sit) || d.sw && !(Array.isArray(d.sw) && d.sw.length === 2 && d.sw.every(q => nums(q, R.bt ? 4 : 3))) || d.d && !nums(d.d, 3) || d.tl && !Array.isArray(d.tl) || R.bt && e === 'use' && d.it !== 'uni' && !BW[d.it]) return; R.items.replay(e, r, d); }
    else if (e === 'on') { const o = R.racers[d.a]; if (d.t === 'hit') this.app.onRace('hit', r, o); else if (d.t === 'short') this.app.onRace('short', r, +d.a || 0); else if (d.t === 'guard') this.app.onRace('guard', r); }
    else if (e === 'fin' && fin(d.time)) { r.done = true; r.time = d.time; R.updateRanks(); }
  }
  score() { const R = this.race(); if (this.isHost && R) this.send('sc', { i: 0, S: R.racers.map(r => [r.pt, r.pops, r.falls]) }); } // バトルの得点は、部屋主の数字に全員がそろえる
  // バトルの位置と状態（レースと同じ64バイト）
  packB(r, t) {
    const l = r.nl, dt = l ? t - l[0] : 0; if (l && dt <= .005) return r.rec; const b = r.rec?.byteLength === REC && !r.recIn ? r.rec : new ArrayBuffer(REC), d = new DataView(b), p = r.p; let v = [0, 0, 0], yv = 0; if (l) { v = [p.x - l[1], p.y - l[2], p.z - l[3]].map(q => q / dt); if (Math.hypot(...v) > 260) v = [0, 0, 0]; yv = cl(wrap(r.yaw - l[4]) / dt, -6, 6); } r.nl = [t, p.x, p.y, p.z, r.yaw]; r.rec = b; r.recIn = false;
    d.setUint8(0, r.idx); d.setUint8(1, this.rid); d.setFloat32(4, t); [...v.map(q => q * 100), wrap(r.yaw) * 5000, r.th * 5000, yv * 5000].forEach((q, i) => d.setInt16(12 + i * 2, cl(Math.round(q), -32768, 32767))); d.setUint16(26, cl(Math.round(r.v * 100), 0, 65535)); d.setInt8(28, cl(Math.round(r.steer * 60), -127, 127)); d.setInt8(29, r.dr); d.setUint8(30, r.lvl); d.setUint8(31, r.fe); TM.forEach((k, i) => d.setUint8(32 + i, cl(Math.ceil(r[k] * 20), 0, 255)));
    d.setUint8(47, Math.max(0, IT.indexOf(r.items[0] || ''))); d.setUint8(48, Math.max(0, IT.indexOf(r.items[1] || ''))); d.setUint8(49, r.bal); d.setUint8(50, cl(Math.ceil(r.ram * 20), 0, 255)); d.setUint8(51, cl(Math.ceil(r.resc * 20), 0, 255)); d.setFloat32(52, p.x); d.setFloat32(56, p.y); d.setFloat32(60, p.z); return b;
  }
  // 位置と状態を64バイトに詰める
  pack(r, t) {
    if (this.race().bt) return this.packB(r, t);
    const b = r.rec?.byteLength === REC && !r.recIn ? r.rec : new ArrayBuffer(REC), d = new DataView(b), l = r.nl, dt = l ? t - l[0] : 0; let vs = r.v, vx = 0, vy = 0; if (dt > .005) { const q = (r.prog - l[1]) / dt; if (Math.abs(q) < 400 && !r.out && l[4] === r.br) { vs = q; vx = cl((r.x - l[2]) / dt, -120, 120); vy = cl((r.y - l[3]) / dt, -120, 120); } else if (r.out) vs = cl(q, -200, 300); } else if (l) return b; r.nl = [t, r.prog, r.x, r.y, r.br]; r.rec = b; r.recIn = false;
    const D = r.dir, psi = r.out ? Math.atan2(D.x, D.z) : wrap(r.psi), th = r.out ? Math.asin(cl(D.y, -1, 1)) : r.th; d.setUint8(0, r.idx); d.setUint8(1, this.rid); d.setUint16(2, (r.out ? 1 : 0) | (r.done ? 2 : 0) | (r.resc > 0 ? 4 : 0) | (r.br & 3) << 3); d.setFloat32(4, t); d.setFloat32(8, r.prog);
    [r.x * 100, r.y * 100, vs * 50, vx * 100, vy * 100, psi * 5000, th * 5000].forEach((v, i) => d.setInt16(12 + i * 2, cl(Math.round(v), -32768, 32767))); d.setUint16(26, cl(Math.round(r.v * 100), 0, 65535)); d.setInt8(28, cl(Math.round(r.steer * 60), -127, 127)); d.setInt8(29, r.dr); d.setUint8(30, r.lvl); d.setUint8(31, r.fe); TM.forEach((k, i) => d.setUint8(32 + i, cl(Math.ceil(r[k] * 20), 0, 255))); d.setUint8(47, Math.max(0, IT.indexOf(r.items[0] || ''))); d.setUint8(48, Math.max(0, IT.indexOf(r.items[1] || ''))); d.setFloat32(52, r.p.x); d.setFloat32(56, r.p.y); d.setFloat32(60, r.p.z); return b;
  }
  onState(buf, c) {
    const R = this.race(); if (!R || buf.byteLength % REC || buf.byteLength > REC * MAX) return; c.seen = this.seen = performance.now();
    for (let o = 0; o < buf.byteLength; o += REC) {
      const d = new DataView(buf, o, REC), r = R.racers[d.getUint8(0)]; if (!r || !r.remote || d.getUint8(1) !== this.rid || this.isHost && r.own !== c.pid) continue; const t = d.getFloat32(4), prog = d.getFloat32(8), p = [52, 56, 60].map(i => d.getFloat32(i)); if (!fin(t) || !fin(prog) || !p.every(fin) || r.nq && t <= r.nq.t || Math.abs(t - (this.raceTime() ?? 0)) > 20) continue;
      if (this.isHost) { r.rec = buf.slice(o, o + REC); r.recIn = true; } const g = (i, k) => d.getInt16(i) / k, fl = d.getUint16(2);
      if (R.bt) { if (p.some(q => Math.abs(q) > 2000)) continue; const V3 = r.p.constructor; r.nq = { t, p: new V3(...p), vel: new V3(g(12, 100), g(14, 100), g(16, 100)), yaw: g(18, 5000), th: g(20, 5000), yv: g(22, 5000), v: d.getUint16(26) / 100, steer: d.getInt8(28) / 60, dr: Math.sign(d.getInt8(29)), lvl: Math.min(3, d.getUint8(30)) }; r.bal = Math.min(5, d.getUint8(49)); r.ram = d.getUint8(50) / 20; r.resc = d.getUint8(51) / 20; } else
      r.nq = { t, prog, x: g(12, 100), y: g(14, 100), vs: g(16, 50), vx: g(18, 100), vy: g(20, 100), psi: g(22, 5000), th: g(24, 5000), v: d.getUint16(26) / 100, steer: d.getInt8(28) / 60, dr: Math.sign(d.getInt8(29)), lvl: Math.min(3, d.getUint8(30)), out: !!(fl & 1), resc: !!(fl & 4), br: Math.min(fl >> 3 & 3, R.track.forks.length), p };
      r.fe = Math.min(10, d.getUint8(31));
      TM.forEach((k, i) => { const v = d.getUint8(32 + i) / 20; if (k === 'spin' && v > r.spin + .3) r.spinD = v; r[k] = v; }); r.items = [IT[d.getUint8(47)], IT[d.getUint8(48)]].filter(Boolean);
    }
  }
  post(c, b) { const d = c.fx; if (d?.readyState === 'open' && d.bufferedAmount < 60000) try { d.send(b); } catch { } }
  ping() { if (!this.isHost) this.tell(this.link, { k: 'ping', c: performance.now() / 1000 }); }
  tick() {
    if (this.dead) return; const n = performance.now(); if (n - (this.app.simT || 0) > 100) this.app.netStep(); if (n > this.pingT) { this.pingT = n + 2000; this.ping(); if (this.isHost) { for (const c of [...this.conns.values()]) if (n - c.seen > LOST * 1000) this.drop(c); } else if (this.isIn && n - this.seen > LOST * 1000) return this.lostHost(); }
    if (this.isHost && this.racing && this.t0 === null && n > this.goBy) this.tryGo(true);
    const R = this.race(); if (!R || this.t0 === null || n < this.sendT) return; this.sendT = Math.max(n - 20, this.sendT + 1000 / HZ);
    if (!this.isHost) { if (R.human && !R.human.remote) this.post(this.link, this.pack(R.human, R.t)); return; }
    for (const r of R.racers) if (!r.remote) this.pack(r, R.t); for (const c of this.conns.values()) { const L = R.racers.filter(r => r.own !== c.pid && r.rec), b = new Uint8Array(L.length * REC); L.forEach((r, i) => b.set(new Uint8Array(r.rec), i * REC)); if (L.length) this.post(c, b.buffer); }
    if (this.racing) { const H = R.racers.filter(r => r.name && !r.left), d = H.filter(r => r.done); if (d.length && this.lateT === null) this.lateT = R.time + LATE; if (d.length === H.length || this.lateT !== null && R.time > this.lateT) { this.endT ??= n + (R.bt ? 2200 : 1200); if (n > this.endT) { this.endT = null; const L = R.standings().map(r => R.bt ? { i: r.idx, t: r.pt, d: true, p: r.pops, f: r.falls } : ({ i: r.idx, t: r.done ? r.time : r.est, d: r.done || !r.name || !!r.left })); this.cast({ k: 'end', rid: this.rid, L }); this.finish(L); this.room.racing = false; this.sync(); } } else this.endT = null; }
  }
  finish(L) { if (!Array.isArray(L) || L.length !== MAX || L.some(q => !int(q.i, 0, MAX - 1) || !fin(q.t))) return; const R = this.race(); if (R?.bt) { for (const q of L) if (int(q.p, 0, 999) && int(q.f, 0, 999)) Object.assign(R.racers[q.i], { pt: q.t, pops: q.p, falls: q.f }); R.updateRanks(); } this.racing = false; this.result = L; this.app.onEnd(); }
  close() { if (this.dead) return; if (!this.isHost) this.tell(this.link, { k: 'bye' }); this.dead = true; this.wk.terminate(); removeEventListener('pagehide', this.bye); const p = this.peer; for (const c of this.conns.values()) try { c.close(); } catch { } setTimeout(() => { try { p?.destroy(); } catch { } }, this.isHost ? 0 : 120); if (this.app.race?.net === this) this.app.race.net = null; }
}
