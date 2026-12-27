// 操作：キーボード・ゲームパッド・タッチ
export class Input {
  constructor(app) {
    this.app = app; this.k = new Set(); this.pr = new Set(); this.tx = this.ty = 0; this.tb = {}; this.gpPrev = [];
    addEventListener('keydown', e => { if (e.target.matches?.('input,select')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && app.screen === 'race') e.preventDefault(); if (!e.repeat) { this.pr.add(e.code); app.audio.init(); app.onKey(e); } this.k.add(e.code); });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => this.k.clear());
  }
  bindTouch(root) {
    const pad = root.querySelector('.tpad'), nub = pad.querySelector('i'); let id = null, ox = 0, oy = 0; const mv = e => { const R = pad.clientWidth * .34, dx = e.clientX - ox, dy = e.clientY - oy, d = Math.hypot(dx, dy), k = d > R ? R / d : 1; this.tx = dx * k / R; this.ty = -dy * k / R; nub.style.transform = `translate(${dx * k}px,${dy * k}px)`; };
    pad.addEventListener('pointerdown', e => { id = e.pointerId; pad.setPointerCapture(id); const r = pad.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2; mv(e); this.app.audio.init(); }); pad.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); const up = e => { if (e.pointerId === id) { id = null; this.tx = this.ty = 0; nub.style.transform = ''; } }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    root.querySelectorAll('[data-t]').forEach(b => { const n = b.dataset.t, off = () => { this.tb[n] = false; b.classList.remove('on'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.tb[n] = true; this.pr.add('t:' + n); b.classList.add('on'); this.app.audio.init(); }); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); });
  }
  read() {
    const k = this.k, h = (...c) => c.some(x => k.has(x)), p = (...c) => c.some(x => this.pr.has(x)); let st = (h('ArrowRight', 'KeyD') ? 1 : 0) - (h('ArrowLeft', 'KeyA') ? 1 : 0), pi = (h('ArrowUp', 'KeyW') ? 1 : 0) - (h('ArrowDown', 'KeyS') ? 1 : 0), dr = h('Space', 'ShiftLeft', 'ShiftRight'), dp = p('Space', 'ShiftLeft', 'ShiftRight'), it = p('KeyE', 'KeyZ', 'Enter'), bk = h('KeyQ', 'KeyC'), sw = p('KeyR', 'KeyX'), ds = p('KeyF', 'KeyV'), any = this.pr.size > 0;
    if (Math.abs(this.tx) + Math.abs(this.ty) > .1) { st += this.tx * 1.15; pi += Math.abs(this.ty) > .22 ? this.ty : 0; } if (this.tb.drift) dr = true; if (p('t:drift')) dp = true; if (p('t:item')) it = true; if (this.tb.back) bk = true; if (p('t:swap')) sw = true; if (p('t:dash')) ds = true;
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (g) { const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, b = i => g.buttons[i]?.pressed, e = i => b(i) && !this.gpPrev[i]; st += dz(g.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0); pi += -dz(g.axes[1] || 0) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0); if (b(0) || b(7)) dr = true; if (e(0) || e(7)) dp = true; if (e(1) || e(2) || e(6)) it = true; if (e(4)) sw = true; if (e(5)) ds = true; if (b(3)) bk = true; if (e(9)) this.app.pause(); if (g.buttons.some((x, i) => x.pressed && !this.gpPrev[i])) any = true; this.gpPrev = g.buttons.map(x => x.pressed); }
    this.pr.clear(); if (this.app.save.inv) pi = -pi; return { steer: Math.max(-1, Math.min(1, st)), pitch: Math.max(-1, Math.min(1, pi)), drift: dr, driftP: dp, itemP: it, swapP: sw, dashP: ds, back: bk, any, brake: false };
  }
}
