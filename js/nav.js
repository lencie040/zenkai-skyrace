// メニューの操作：矢印キー・ゲームパッドで選ぶ（マウスとタッチはふつうに押せる）
const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
export class Nav {
  constructor(app, ui) {
    this.app = app; this.ui = ui; this.prev = []; this.rep = 0; this.dir = null; this.dev = app.touch ? 'touch' : 'key';
    addEventListener('keydown', e => {
      if (e.code !== 'Tab' && !DIR[e.code] && e.code !== 'Enter' && e.code !== 'Space') return; this.dev = 'key'; if (!this.open()) return; this.mark(true); const el = document.activeElement, d = DIR[e.code];
      if (d) { if (el?.tagName === 'SELECT' || el?.tagName === 'INPUT' && d[0]) return; e.preventDefault(); this.move(d); }
      else if (e.code === 'Enter' && !e.repeat && this.chosen(el)) { e.preventDefault(); this.press(); }
    });
    addEventListener('pointerdown', e => { this.mark(false); this.dev = e.pointerType === 'touch' ? 'touch' : 'key'; }, true);
  }
  open() { return !!this.ui.firstElementChild && this.app.screen !== 'load'; }
  mark(v) { document.body.classList.toggle('kb', v); }
  // 選択ずみのカードをもう一度決定したら、そのまま次へ進む
  chosen(el) { return el && this.ui.contains(el) && el.hasAttribute('data-auto') && el.getAttribute('aria-pressed') === 'true'; }
  list() { return [...this.ui.querySelectorAll('button,select,input')].filter(e => !e.disabled && e.offsetParent); }
  move(d) {
    const L = this.list(), a = document.activeElement; if (!L.length) return; let to = null;
    if (!L.includes(a)) to = this.ui.querySelector('[data-auto][aria-pressed=true]') || this.ui.querySelector('.big.a:not(:disabled)') || L[0];
    else {
      const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = 1e9;
      for (const e of L) {
        if (e === a) continue; const q = e.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, along = x * d[0] + y * d[1]; if (along < 4) continue;
        const gap = d[0] ? Math.max(0, d[0] > 0 ? q.left - r.right : r.left - q.right) : Math.max(0, d[1] > 0 ? q.top - r.bottom : r.top - q.bottom), side = d[0] ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right), off = Math.abs(d[0] ? y : x);
        if (d[0] && side > r.height * 1.5) continue; const k = gap + side * 3 + off * .35 + along * .05; if (k < best) { best = k; to = e; }
      }
      if (!to) { if (d[1]) for (const s of this.ui.querySelectorAll('.scroll')) if (s.scrollHeight > s.clientHeight + 2) { s.scrollBy({ top: d[1] * 90, behavior: 'smooth' }); break; } return; }
    }
    if (to.hasAttribute('data-auto') && !a?.hasAttribute('data-auto')) to = this.ui.querySelector('[data-auto][aria-pressed=true]') || to; // 外から戻るときは、選択中のカードへ
    to.focus(); if (to.hasAttribute('data-auto')) { if (to.getAttribute('aria-pressed') !== 'true') to.click(); } else this.app.audio.play('ui');
  }
  press() {
    const el = document.activeElement; if (!el || !this.ui.contains(el)) return this.move([0, 1]); if (this.chosen(el)) { const g = this.ui.querySelector('[data-a=go]'); if (g) return g.click(); }
    if (el.tagName === 'SELECT') { let i = el.selectedIndex; do i = (i + 1) % el.options.length; while (el.options[i].disabled); el.selectedIndex = i; el.dispatchEvent(new Event('change')); } else el.click();
  }
  back() { const b = this.ui.querySelector('[data-a=b]:not([data-stay])'); if (b) b.click(); else if (this.app.screen === 'race') this.app.pause(); }
  poll(dt) {
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return; const now = g.buttons.map(b => b.pressed), hit = i => now[i] && !this.prev[i]; if (now.some((v, i) => v && !this.prev[i])) this.dev = 'pad';
    if (this.open()) {
      const x = g.axes[0] || 0, y = g.axes[1] || 0, d = now[12] || y < -.55 ? 'ArrowUp' : now[13] || y > .55 ? 'ArrowDown' : now[14] || x < -.55 ? 'ArrowLeft' : now[15] || x > .55 ? 'ArrowRight' : null;
      if (d && (d !== this.dir || (this.rep -= dt) < 0)) { this.rep = d === this.dir ? .13 : .4; this.dev = 'pad'; this.mark(true); this.move(DIR[d]); } this.dir = d;
      if (hit(0)) { this.mark(true); this.press(); } else if (hit(1)) this.back();
    } this.prev = now;
  }
}
