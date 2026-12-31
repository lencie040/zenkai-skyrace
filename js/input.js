// 操作：キーボード・ゲームパッド・タッチ・マウス
import { RW, RH } from './songs.js?v=1.12.0';
export class Input {
  constructor(app) {
    this.app = app; this.k = new Set(); this.pr = new Set(); this.tx = this.ty = 0; this.tb = {}; this.gpPrev = [];
    addEventListener('keydown', e => { if (e.target.matches?.('input,select')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && app.screen === 'race') e.preventDefault(); if (!e.repeat) { this.pr.add(e.code); app.audio.init(); app.onKey(e); } this.k.add(e.code); });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => { this.k.clear(); this.mb.clear(); this.rest?.(); }); this.bindMouse();
  }
  // マウス：m は画面のどこを指しているか（左右・上下とも -1〜1）。リズムの指は fg（道の上のねらう位置）を直接動かす
  bindMouse() {
    const m = this.m = { x: 0, y: 0, on: false }, app = this.app, mb = this.mb = new Set(), play = () => app.screen === 'race' && !app.paused, aim = () => play() && (app.race?.rh || app.save.mouse), put = e => { m.x = e.clientX / innerWidth * 2 - 1; m.y = 1 - e.clientY / innerHeight * 2; }; let id = null, ox = 0, oy = 0;
    addEventListener('pointermove', e => { if (e.pointerType === 'touch') { const F = this.fg; if (e.pointerId !== id || !F || !play()) return; const g = 40 / Math.max(200, Math.min(270, innerWidth * .32)) * app.save.sens; F[0] = Math.max(2 - RW, Math.min(RW - 2, F[0] + (e.clientX - ox) * g)); F[1] = Math.max(1.6 - RH, Math.min(RH - 1.6, F[1] - (e.clientY - oy) * g)); ox = e.clientX; oy = e.clientY; } else { if (e.movementX || e.movementY || !m.seen) m.on = m.seen = true; put(e); } });
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { if (play() && app.race?.rh && !e.target.closest('button')) { id = e.pointerId; ox = e.clientX; oy = e.clientY; this.fg ||= [app.race.human.x, app.race.human.y]; app.audio.init(); } return; } put(e); if (aim() && !e.target.closest('button')) { mb.add(e.button); this.pr.add('m:' + e.button); if (e.button === 1) e.preventDefault(); } });
    const up = e => { if (e.pointerId === id) id = null; mb.delete(e.button); if (!e.buttons) mb.clear(); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    // 2つ目のボタンは pointerdown が来ないので mousedown でも受ける
    addEventListener('mousedown', e => { if (aim() && !e.target.closest('button') && !mb.has(e.button)) { mb.add(e.button); this.pr.add('m:' + e.button); } if (e.button === 1 && aim()) e.preventDefault(); }); addEventListener('mouseup', e => mb.delete(e.button)); addEventListener('contextmenu', e => { if (aim()) e.preventDefault(); }); addEventListener('wheel', e => { if (aim() && !app.race.rh && Math.abs(e.deltaY) > 3 && performance.now() - (this.wh || 0) > 350) { this.wh = performance.now(); this.pr.add('m:w'); } }, { passive: true });
  }
  // 指の操作は全部ゲームが受けとる。ブラウザの「連打で拡大」「下へ引いて閉じる・更新」「端からもどる」を起こさせない
  guard() {
    const o = { passive: false, capture: true }, no = e => { if (e.cancelable) e.preventDefault(); }, form = t => t.closest?.('input,select'); let sc = null, y0 = 0, x0 = 0, mv = false, last = 0;
    addEventListener('touchstart', e => { const t = e.target, p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; mv = false; for (sc = t.closest?.('#ui') ? t : null; sc && !(sc.scrollHeight > sc.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(sc).overflowY)); sc = sc.parentElement); if (e.touches.length > 1 || t.closest?.('#touch') || !t.closest?.('#ui,#rot')) no(e); }, o);
    addEventListener('touchmove', e => { const p = e.touches[0], d = p.clientY - y0; if (Math.hypot(p.clientX - x0, d) > 10) mv = true; if (form(e.target) && e.touches.length < 2) return; if (e.touches.length > 1 || !sc || (d > 0 ? sc.scrollTop <= 0 : sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1)) no(e); }, o);
    addEventListener('touchend', e => { const n = performance.now(), q = n - last < 400; last = n; if (e.target.closest?.('#touch')) return no(e); if (!q || e.defaultPrevented || form(e.target) || !e.target.closest?.('#ui,#rot')) return; no(e); if (!mv) e.target.closest('button')?.click(); }, o); // 続けて押したとき：拡大は止めて、押したことだけ伝える
    for (const n of ['gesturestart', 'gesturechange', 'dblclick']) addEventListener(n, no, o);
  }
  // 左がわ：指を置いた所がスティックの中心になる。右がわ：空いている所はどこでもドリフト
  bindTouch(root) {
    this.guard(); const zone = root.querySelector('.tz'), pad = root.querySelector('.tpad'), nub = pad.querySelector('i'), cv = (v, d) => Math.sign(v) * Math.pow(Math.max(0, Math.min(1, (Math.abs(v) - d) / (1 - d))), 1.25); let id = null, ox = 0, oy = 0;
    const mv = e => { const R = Math.max(42, Math.min(62, innerHeight * .15)) / this.app.save.sens; let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy), m = R * 1.35; if (d > m) { const k = 1 - m / d; ox += dx * k; oy += dy * k; dx -= dx * k; dy -= dy * k; } const x = dx / R, y = dy / R; this.tx = cv(x, .08); this.ty = -cv(y, .16 + .2 * Math.min(1, Math.abs(x))); pad.style.left = ox + 'px'; pad.style.top = oy + 'px'; nub.style.transform = `translate(${dx}px,${dy}px)`; }; // 横に曲がる間は、上下が勝手に入らないように遊びを広げる
    const up = e => { if (e && e.pointerId !== id) return; id = null; this.tx = this.ty = 0; nub.style.transform = pad.style.left = pad.style.top = ''; pad.classList.remove('on'); }, hold = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch { } };
    zone.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; hold(zone, e); ox = e.clientX; oy = e.clientY; pad.classList.add('on'); mv(e); this.app.audio.init(); }); zone.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, up);
    const T = {}; root.querySelectorAll('[data-t]').forEach(b => {
      const n = b.dataset.t, s = T[n] ||= new Set(), item = n === 'item'; let y0 = 0; const low = e => item && e.clientY - y0 > 20, off = e => { if (!s.delete(e.pointerId)) return; this.tb[n] = s.size > 0; b.classList.remove('on', 'dn'); if (item && e.type === 'pointerup') this.pr.add(low(e) ? 't:itemb' : 't:item'); };
      b.addEventListener('pointerdown', e => { hold(b, e); y0 = e.clientY; s.add(e.pointerId); this.tb[n] = true; if (!item) this.pr.add('t:' + n); b.classList.add('on'); this.app.audio.init(); }); b.addEventListener('pointermove', e => { if (item && s.has(e.pointerId)) b.classList.toggle('dn', low(e)); }); for (const q of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(q, off);
    });
    this.rest = () => { up(); for (const n in T) T[n].clear(); this.tb = {}; root.querySelectorAll('.on,.dn').forEach(b => b.classList.remove('on', 'dn')); };
  }
  read() {
    const k = this.k, h = (...c) => c.some(x => k.has(x)), p = (...c) => c.some(x => this.pr.has(x)); let st = (h('ArrowRight', 'KeyD') ? 1 : 0) - (h('ArrowLeft', 'KeyA') ? 1 : 0), pi = (h('ArrowUp', 'KeyW') ? 1 : 0) - (h('ArrowDown', 'KeyS') ? 1 : 0), dr = h('Space', 'ShiftLeft', 'ShiftRight'), dp = p('Space', 'ShiftLeft', 'ShiftRight'), it = p('KeyE', 'KeyZ', 'Enter'), bk = h('KeyQ', 'KeyC'), sw = p('KeyR', 'KeyX'), ds = p('KeyF', 'KeyV'), any = this.pr.size > 0;
    st += this.tx; pi += this.ty; const thr = p('t:itemb'); if (thr) it = true; if (this.tb.drift) dr = true; if (p('t:drift')) dp = true; if (p('t:item')) it = true; if (this.tb.back) bk = true; if (p('t:swap')) sw = true; if (p('t:dash')) ds = true;
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (g) { const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, b = i => g.buttons[i]?.pressed, e = i => b(i) && !this.gpPrev[i]; st += dz(g.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0); pi += -dz(g.axes[1] || 0) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0); if (b(0) || b(7)) dr = true; if (e(0) || e(7)) dp = true; if (e(1) || e(2) || e(6)) it = true; if (e(4)) sw = true; if (e(5)) ds = true; if (b(3)) bk = true; if (e(9)) this.app.pause(); if (g.buttons.some((x, i) => x.pressed && !this.gpPrev[i])) any = true; this.gpPrev = g.buttons.map(x => x.pressed); }
    if (Math.abs(st) + Math.abs(pi) > .3) { this.m.on = false; this.fg = null; } if (this.app.save.inv) pi = -pi; const R = this.app.race;
    if (this.app.save.mouse && !this.app.touch && R && !R.rh) { if (this.mb.has(0)) dr = true; if (p('m:0')) dp = true; if (p('m:2')) it = true; if (p('m:1')) ds = true; if (p('m:w')) sw = true; if (this.m.on && R.human?.p) { const [x, y] = this.spot(R), z = (v, d, w) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / w; st += z(this.m.x - x, .035, .42); pi += z(this.m.y - y, .05, .55); } } // 通常レース：キャラクターから見たポインターの向きへ曲がる
    this.pr.clear(); return { steer: Math.max(-1, Math.min(1, st)), pitch: Math.max(-1, Math.min(1, pi)), drift: dr, driftP: dp, itemP: it, swapP: sw, dashP: ds, back: bk, any, brake: false, ptr: this.m, thr, to: R?.rh ? this.fg : null };
  }
  spot(R) { const v = this.sv ||= R.human.p.clone(); v.copy(R.human.p).project(R.cam); return v.z > 1 || !isFinite(v.x) ? [0, 0] : [Math.max(-.6, Math.min(.6, v.x)), Math.max(-.6, Math.min(.6, v.y))]; }
}
