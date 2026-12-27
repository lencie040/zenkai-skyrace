import { CHAR, ITEMS, ICON } from './chars.js';
import { DR, DRCOL, BASE } from './racer.js';
const $ = id => document.getElementById(id);
export const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), who = r => r.name || r.ch.name;
const again = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
export class Hud {
  constructor(app) { this.app = app; this.fl = 0; this.tn = 0; this.p = {}; this.ang = 0; }
  show(v) { $('hud').hidden = !v; if (!v) for (const i of ['speed', 'tint', 'flash', 'fog']) $(i).style.opacity = 0; }
  set(id, v) { if (this.p[id] !== v) { this.p[id] = v; $(id).textContent = v; return true; } }
  start(race) {
    this.p = {}; this.race = race; this.fl = this.tn = 0; for (const i of ['cnt', 'msg', 'cut']) $(i).className = ''; for (const i of ['cnt', 'msg', 'feed', 'warn', 's0', 's1', 'iname']) $(i).innerHTML = ''; $('laps').textContent = '/' + race.laps; this.sl = ['', ''];
    $('order').innerHTML = race.racers.map(r => `<li style="--c:${r.ch.col}"><img src="assets/icon/${r.ch.id}.webp" alt=""><span></span></li>`).join(''); this.li = [...$('order').children];
    const c = this.mc = document.createElement('canvas'); c.width = c.height = 360; const g = c.getContext('2d'), P = race.track.P; let a = 1e9, b = -1e9, d = 1e9, e = -1e9, lo = 1e9, hi = -1e9; for (const q of P) { a = Math.min(a, q.x); b = Math.max(b, q.x); d = Math.min(d, q.z); e = Math.max(e, q.z); lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); } const k = 312 / Math.max(b - a, e - d); this.mp = p => [180 - (p.x - (a + b) / 2) * k, 180 - (p.z - (d + e) / 2) * k]; g.lineCap = g.lineJoin = 'round'; const path = () => { g.beginPath(); P.forEach((q, i) => { const [x, y] = this.mp(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); }; path(); g.strokeStyle = '#1c2350'; g.lineWidth = 19; g.stroke(); for (let i = 0; i < P.length; i++) { const q = P[i], r = P[(i + 1) % P.length], h = (q.y - lo) / (hi - lo || 1); g.beginPath(); g.moveTo(...this.mp(q)); g.lineTo(...this.mp(r)); g.strokeStyle = `hsl(${210 - h * 10} ${60 + h * 30}% ${52 + h * 46}%)`; g.lineWidth = 10; g.stroke(); } const [x, y] = this.mp(P[0]); g.fillStyle = '#ffd34d'; g.fillRect(x - 11, y - 3, 22, 6);
  }
  count(n) { const e = $('cnt'); e.textContent = n || 'GO!'; again(e, 'on'); }
  msg(t) { const e = $('msg'); e.textContent = t; again(e, 'on'); }
  flash(c, k) { $('flash').style.background = c; this.fl = Math.max(this.fl, this.app.save.flash ? k : k * .3); }
  tint(c, t) { $('tint').style.background = c; this.tn = t; }
  feed(r, t, big) { const f = $('feed'), d = document.createElement('div'); d.style.setProperty('--c', r.ch.col); if (big) d.className = 'u'; d.innerHTML = `<img src="assets/icon/${r.ch.id}.webp" alt="">${r.name && !big ? `<b>${esc(r.name)}</b>` : ''}${t}`; f.append(d); while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => d.remove(), 3000); }
  cut(r) { const e = $('cut'), c = r.ch; e.style.setProperty('--c', c.col); e.style.setProperty('--c2', c.col2); e.innerHTML = `<img class="a${c.id}" src="assets/art/${c.id}.webp" alt=""><div><small>${c.uni.call}</small><strong>${c.uni.name}</strong></div>`; again(e, 'on'); }
  slot(i, r) {
    const roll = r.roul > 0 && i === Math.min(1, r.items.length), it = r.items[i], key = roll ? 'r' + Math.floor(this.race.t * 9) : it ? it + (it === 'triple' ? r.tri ?? 3 : '') : ''; if (this.sl[i] === key) return; this.sl[i] = key; const e = $('s' + i); e.className = 'slot' + (i ? '' : ' main'); if (!key) { e.innerHTML = ''; if (!i) $('iname').textContent = ''; return; }
    if (roll) { const P = r.ch.pool; e.innerHTML = ICON[P[Math.floor(this.race.t * 9) % P.length]]; e.classList.add('roll'); return; } if (it === 'uni') { e.classList.add('uni'); e.style.setProperty('--c', r.ch.col); e.innerHTML = `<img src="assets/icon/${r.ch.id}.webp" alt="">`; } else e.innerHTML = ICON[it]; if (!i) { e.classList.add('ready'); $('iname').textContent = it === 'uni' ? r.ch.uni.name : ITEMS[it].name + (it === 'triple' ? ` あと${r.tri ?? 3}` : ''); }
  }
  update(dt) {
    const R = this.race, r = R.human; if (this.set('rank', r.rank) && R.state === 'race') again($('rank'), 'pop'); this.set('lap', Math.min(R.laps, r.lap)); if (this.set('fe', r.fe)) { $('fe').parentNode.classList.toggle('full', r.fe >= 10); $('fe').parentNode.classList.toggle('rdy', r.fe >= 5); document.querySelector('.tb.dash').disabled = r.fe < 5; } this.set('time', fmt(r.done ? r.time : R.time)); this.set('spd', Math.round(r.v * 6.2)); this.slot(0, r); this.slot(1, r);
    const dg = $('dg'), l = r.lvl, k = !r.dr ? 0 : l > 2 ? 1 : (r.drT - (l ? DR[l - 1] : 0)) / (DR[l] - (l ? DR[l - 1] : 0)); dg.style.width = k * 100 + '%'; dg.style.background = r.dr ? l > 2 ? DRCOL[2] : DRCOL[l] : '#fff'; dg.parentNode.style.background = r.dr && l ? DRCOL[l - 1] + '88' : '';
    if ((this.ot = (this.ot || 0) - dt) < 0) { this.ot = .2; const o = $('order'); R.order.forEach((q, i) => { const e = this.li[q.idx]; e.className = q === r ? 'me' : ''; e.lastChild.textContent = `${i + 1} ${who(q)}`; if (o.children[i] !== e) o.insertBefore(e, o.children[i] || null); }); }
    let w = ''; if (r.missT > 0 && !r.done) w += '<span>攻撃がせまっている！</span>'; if (R.trainWarn && !r.done) w += '<span class="t">後ろから夢の列車！</span>'; if (w !== this.w) { this.w = w; $('warn').innerHTML = w; } if (w && (this.wt = (this.wt || 0) - dt) < 0) { this.wt = R.trainWarn && !(r.missT > 0) ? .5 : clampT(r.missG); R.app.audio.play(R.trainWarn && !(r.missT > 0) ? 'horn' : 'warn'); }
    $('wrong').className = r.out && R.state === 'race' && !r.done && !(r.bT > 0 || r.cape > 0 || r.star > 0) ? 'on' : ''; const g = $('map').getContext('2d'); g.clearRect(0, 0, 360, 360); g.drawImage(this.mc, 0, 0); for (const o of R.trains) { const [x, y] = this.mp(o.g.userData.cars[0].position); g.fillStyle = '#ff9ad0'; g.fillRect(x - 7, y - 7, 14, 14); } for (const q of [...R.order].reverse()) { const [x, y] = this.mp(q.p), me = q === r; g.beginPath(); g.arc(x, y, me ? 13 : 8.5, 0, 7); g.fillStyle = q.ch.col; g.fill(); g.lineWidth = me ? 5 : 3; g.strokeStyle = me ? '#ffd34d' : '#fff'; g.stroke(); }
    this.fl = Math.max(0, this.fl - dt * 1.8); $('flash').style.opacity = this.fl; this.tn -= dt; $('tint').style.opacity = this.tn > 0 ? Math.min(.22, this.tn * .3) : R.stopT > 0 ? .18 : 0; if (R.stopT > 0) $('tint').style.background = '#bfe6ff'; $('fog').style.opacity = r.fog > 0 ? Math.min(.93, r.fog) : 0; const sp = r.v / BASE, bo = r.bT > 0 || r.train > 0 || r.bolt > 0 || r.star > 0; this.ang += dt * 900; $('speed').style.opacity = R.state === 'race' && !r.done && this.app.save.flash ? Math.max(0, Math.min(.4, (sp - 1.02) * .9 + (bo ? .1 : 0))) : 0; $('speed').style.setProperty('--a', (Math.floor(this.ang / 37) * 37 % 360) + 'deg');
  }
}
const clampT = g => Math.max(.1, Math.min(.5, (g ?? 60) / 200));
