// 画面：タイトル、キャラ選択、コース選択、読み込み、一時停止、結果、あそびかた、設定
import * as THREE from 'three';
import { CHARS, CHAR, STAT_NAMES, ITEMS, ICON } from './chars.js';
import { STAGES, CUPS } from './stages.js';
import { Track } from './track.js';
import { CLASSES, CPUS } from './racer.js';
import { CharModel, loadChar, TOON } from './model.js';
import { fmt, esc } from './hud.js';
import { LEVELS } from './quality.js';
import { getGhost, putGhost } from './ghost.js';
const $ = s => document.querySelector(s), ui = $('#ui'), PTS = [15, 12, 10, 8, 6, 4, 2, 1], V = (x, y, z) => new THREE.Vector3(x, y, z);
const S = b => `<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${b}</svg>`;
const IC = {
  cup: S('<path d="M14 8h20v10c0 8-4 13-10 13S14 26 14 18ZM14 12H6c0 8 3 12 9 12M34 12h8c0 8-3 12-9 12M24 31v7M15 41h18"/>'), flag: S('<path d="M11 43V6M11 8c9-5 16 5 27 0v20c-11 5-18-5-27 0"/>'), net: S('<circle cx="16" cy="16" r="7"/><circle cx="34" cy="18" r="5.5"/><path d="M4 40c0-9 5-13 12-13s12 4 12 13M32 29c7 0 11 4 11 11"/>'),
  watch: S('<circle cx="24" cy="28" r="15"/><path d="M24 28V19M19 6h10M24 6v7M37 13l3 3"/>'), book: S('<path d="M24 12c-5-4-11-4-18-3v29c7-1 13-1 18 3 5-4 11-4 18-3V9c-7-1-13-1-18 3ZM24 12v29"/>'), gear: S('<path d="M6 14h20M36 14h6M6 34h6M22 34h20"/><circle cx="31" cy="14" r="5"/><circle cx="17" cy="34" r="5"/>'),
};
const seg = (a, L, v, dis = '') => `<div class="seg">${L.map((n, i) => `<button data-a="${a}" data-i="${i}" aria-pressed="${i === v}"${dis}>${n}</button>`).join('')}</div>`, press = (q, f) => ui.querySelectorAll(q).forEach(b => b.setAttribute('aria-pressed', f(b)));
const photo = s => `<img class="ph" src="assets/stage/${s.id}.webp" alt="">`, diff = s => `<span class="df" aria-label="むずかしさ ${s.diff}">${'★'.repeat(s.diff)}<i>${'★'.repeat(3 - s.diff)}</i></span>`;
const TIPS = ['カウントが「1」のあいだにドリフトボタンを押したままにすると、ロケットスタート。', 'ドリフトは青、橙、紫の順にたまる。紫まで待つほど長く加速する。', '羽を集めるほど最高速が上がる。10枚で最大。', '羽が5枚あれば、羽ばたきダッシュでいつでも加速できる。', '前の相手の真後ろにつき続けると、風よけで加速する。', 'ピンクの輪をくぐる瞬間にドリフトボタンを押すと、トリック加速。', '近道の中は、加速していないと失速する。加速アイテムを残しておこう。', '後ろを見ながらアイテムを使うと、後ろへ投げられる。', '守りの泡は、攻撃を1回ふせぐ。1位のときに持っておくと安心。'];

export const menuUI = {
  html(h, c) { const nw = ui.firstElementChild?.dataset.c !== c; ui.innerHTML = `<div class="${c}${nw ? ' in' : ''}" data-c="${c}">${h}</div>`; $('#touch').hidden = true; return ui.firstChild; },
  on(m) { for (const k in m) ui.querySelectorAll(`[data-a="${k}"]`).forEach(b => b.onclick = () => m[k](b)); },
  focus(q = '.big.a') { ui.querySelector(q)?.focus({ preventScroll: true }); },
  hint() { const p = this.nav.dev === 'pad'; return this.touch ? '' : `<p class="keyh"><span><kbd>${p ? '十字キー' : '矢印'}</kbd>えらぶ</span><span><kbd>${p ? 'A' : 'Enter'}</kbd>決定</span><span><kbd>${p ? 'B' : 'Esc'}</kbd>もどる</span></p>`; },
  async title() {
    const it = (a, i, t, d, c = '') => `<button class="big ${c}" data-a="${a}">${IC[i]}<span>${t}${d ? `<small>${d}</small>` : ''}</span></button>`;
    this.screen = 'title'; this.gp = null; this.ta = false; this.hud.show(false); this.paused = false; this.html(`<h1>全界<br>スカイ<em>レース</em></h1><p class="cat">飛べるなら、空がぜんぶコースになる。</p><div class="m">${it('gp', 'cup', 'グランプリ', '3コースの合計点で優勝をねらう', 'a')}<div class="two md">${it('one', 'flag', '1レース', 'CPUと1戦だけ')}${it('ta', 'watch', 'タイムアタック', '1人で記録に挑戦')}</div>${it('on', 'net', 'オンライン対戦', '部屋番号で8人まで')}<div class="two">${it('how', 'book', 'あそびかた')}${it('set', 'gear', '設定')}</div></div>${this.hint()}<span class="ver">Ver.0.8　登場キャラクター：天鳥界図鑑</span>`, 'scr title');
    this.on({ gp: () => { this.mode = 'gp'; this.select(); }, one: () => { this.mode = 'one'; this.select(); }, ta: () => { this.mode = 'ta'; this.select(); }, on: () => this.online(), how: () => this.how(), set: () => this.settings() }); this.focus(); this.audio.music(0, 118);
    if (!this.race || !this.auto) { this.auto = true; const q = Math.floor(Math.random() * STAGES.length), ids = CHARS.map(c => c.id).sort(() => Math.random() - .5).slice(0, 4); const R = await this.make(STAGES[q], 1, ids, ids[0]); if (R && this.auto) { R.introT = 9; R.state = 'race'; R.human.boost(1); } }
  },
  fail() { this.html(`<div class="box sm"><h2>読みこめませんでした</h2><p>通信の状態をたしかめて、もう一度お試しください。</p><button class="big a" data-a="t">タイトルへ</button></div>`, 'veil'); this.on({ t: () => { this.auto = false; this.title(); } }); },

  // ---- キャラクター ----
  select() {
    this.screen = 'select'; this.html(`<div class="hd"><button class="bk" data-a="b">もどる</button><h2>キャラクターを選ぼう</h2></div><div class="roster">${CHARS.map(c => `<button class="rc" data-auto data-a="c" data-id="${c.id}" style="--c:${c.col}" aria-pressed="false" aria-label="${c.title} ${c.name}"><img src="assets/icon/${c.id}.webp" alt=""></button>`).join('')}<button class="rc rnd" data-a="r"><b>?</b>おまかせ</button></div><div class="info"></div>`, 'scr sel');
    this.on({ b: () => this.title(), c: b => this.pick(+b.dataset.id), r: () => { const L = CHARS.filter(c => c.id !== this.save.char); this.pick(L[Math.floor(Math.random() * L.length)].id); } });
    if (!this.show) {
      const s = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff3dc', 3.1); sun.position.set(-2, 5, 6); s.add(sun, new THREE.HemisphereLight('#e6f0ff', '#b9b0e0', 1.9)); const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, .1, 50), disc = (a, b, h, y, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 48), new THREE.MeshBasicMaterial({ color: c })); m.position.y = y; s.add(m); return m; };
      disc(1, 1.08, .1, -.1, '#ffffff'); const d2 = disc(1.18, 1.24, .1, -.2, '#ffd34d'); disc(1.24, 1.1, .16, -.33, '#1c2350'); const sh = new THREE.Mesh(new THREE.CircleGeometry(.34, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1c2350', transparent: true, opacity: .16 })); sh.position.y = -.045; s.add(sh); const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 576; s.background = new THREE.CanvasTexture(cv); s.background.colorSpace = THREE.SRGBColorSpace; this.show = { scene: s, cam, a: 0, d2, cv, sun: V(-2, 5, 6).normalize() };
    }
    this.pick(this.save.char); this.focus('.rc[aria-pressed=true]');
  },
  backdrop(c) { // キャラの色の斜め帯
    const S = this.show, g = S.cv.getContext('2d'), mix = (a, k) => '#' + new THREE.Color(a).lerp(new THREE.Color('#ffffff'), k).getHexString(); g.fillStyle = mix(c.col, .52); g.fillRect(0, 0, 1024, 576); const band = (x, w, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x + 150, 0); g.lineTo(x + 150 + w, 0); g.lineTo(x + w - 150, 576); g.lineTo(x - 150, 576); g.fill(); }; band(70, 430, mix(c.col, .7)); band(150, 270, mix(c.col2, .62)); band(560, 26, mix(c.col, .72)); band(612, 12, mix(c.col, .72)); S.scene.background.needsUpdate = true;
  },
  async pick(id) {
    const c = CHAR[id] || CHARS[0]; this.save.char = c.id; this.store(); press('.rc[data-id]', b => +b.dataset.id === c.id); const I = ui.querySelector('.info'); if (!I) return; I.style.setProperty('--c', c.col);
    I.innerHTML = `<div class="nm"><small>${c.title}</small><b>${c.name}</b><span class="el">${[...c.el].map(e => `<img src="assets/el/${e}.svg" alt="">`).join('')}</span></div><p class="sty">${c.style}</p><div class="st">${STAT_NAMES.map((n, i) => `<span>${n}</span><i style="--v:${c.st[i]}"></i><b>${c.st[i]}</b>`).join('')}</div><div class="uni"><span class="ic"><img src="assets/icon/${c.id}.webp" alt=""></span><b><small>固有</small>${c.uni.name}</b><span>${c.uni.desc}</span></div><div class="pl">${c.pool.map(i => `<span title="${ITEMS[i].desc}">${ICON[i]}<small>${ITEMS[i].name}</small></span>`).join('')}</div><button class="big a" data-a="go"><span>これで飛ぶ</span></button>`; this.on({ go: () => this.stage() });
    const S = this.show; S.want = c.id; S.d2.material.color.set(c.col); this.backdrop(c); try { const d = await loadChar(c.id); if (S.want !== c.id) return; S.m?.dispose(); S.m = new CharModel(d, 0, c.col2); S.scene.add(S.m.root); S.t = 0; } catch (e) { console.error(e); }
  },
  turn(dt) { const S = this.show, A = innerWidth / innerHeight, m = S.m, moc = m?.kind === 'mochi'; S.a += dt * .55; TOON.uTime.value += dt; const h = moc ? .95 : 1.75; S.cam.position.set(0, h * .62, h * (A < 1.4 ? 5 : 4.55)); S.cam.lookAt(0, h * .32, 0); S.cam.setViewOffset(innerWidth, innerHeight, innerWidth * .225, innerHeight * .095, innerWidth, innerHeight); S.cam.updateMatrixWorld(); TOON.uSunV.value.copy(S.sun).transformDirection(S.cam.matrixWorldInverse); if (m) { S.t += dt; m.root.rotation.y = Math.sin(S.a) * .75; m.root.position.y = .1 + .05 * Math.sin(S.a * 3); m.update(dt, { w: { [S.t < 1.1 ? 'cheer' : 'hover']: 1 }, speed: .08, steer: 0, flap: 5, amp: .3, face: S.t < 1.1 ? 'happy' : null }); } },

  // ---- コース ----
  // 地図と全長（一度つくったら使い回す）
  course(def) {
    const C = this.crs ||= {}; if (C[def.id]) return C[def.id]; const t = new Track(def), P = t.P; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of P) { a = Math.min(a, -p.x); b = Math.max(b, -p.x); c = Math.min(c, -p.z); d = Math.max(d, -p.z); } const m = 50, D = `M${P.filter((_, i) => i % 3 === 0).map(p => `${-p.x | 0} ${-p.z | 0}`).join('L')}Z`, ln = t.cuts.map(q => `M${-q.A.x | 0} ${-q.A.z | 0}L${-q.B.x | 0} ${-q.B.z | 0}`).join(''), w = Math.max(b - a, d - c) / 30;
    return C[def.id] = { L: t.L, svg: `<svg viewBox="${a - m} ${c - m} ${b - a + m * 2} ${d - c + m * 2}" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${ln}" stroke="#1c9a5b" stroke-width="${w * .7}" stroke-dasharray="${w * 1.3} ${w * 1.5}"/><path d="${D}" stroke="#1c2350" stroke-width="${w * 2}"/><path d="${D}" stroke="#fff" stroke-width="${w}"/><circle cx="${-P[0].x | 0}" cy="${-P[0].z | 0}" r="${w * 1.5}" fill="#ffd34d" stroke="#1c2350" stroke-width="${w * .5}"/></svg>` };
  },
  stage() {
    const gp = this.mode === 'gp', ta = this.mode === 'ta', sv = this.save; this.screen = 'stage';
    const card = (s, i) => `<button class="sc" data-auto data-a="s" data-i="${i}" aria-pressed="${i === sv.stage}">${photo(s)}<span class="cp"><b>${s.name}</b>${diff(s)}</span></button>`, cup = (c, i) => `<button class="cupc" data-auto data-a="s" data-i="${i}" aria-pressed="${i === sv.cup}"><span class="ct">${IC.cup}<b>${c.name}</b><small></small></span><span class="c3">${c.st.map((k, j) => `<span>${photo(STAGES[k])}<em>${j + 1}</em><small>${STAGES[k].name}</small></span>`).join('')}</span></button>`;
    this.html(`<div class="hd"><button class="bk" data-a="b">もどる</button><h2>${gp ? '杯を選ぼう' : 'コースを選ぼう'}</h2></div><div class="${gp ? 'cups' : 'cards'}">${gp ? CUPS.map(cup).join('') : STAGES.map(card).join('')}</div><div class="info crs"><div class="det"></div><div class="rule"><div><span>速さ</span>${seg('lv', CLASSES.map(c => c.name), sv.lv)}</div>${ta ? `<div><span>ゴースト<small class="ghn"></small></span>${seg('gh', ['なし', 'あり'], +sv.ghost)}</div><p class="note">CPUとアイテムの箱はなし。「三連の羽」を持ってスタート。</p>` : `<div><span>CPUの強さ</span>${seg('cpu', CPUS.map(c => c.name), sv.cpu)}</div>`}</div><button class="big a" data-a="go"><span>スタート</span></button></div>`, 'scr stg' + (gp ? ' gp' : ''));
    const det = () => {
      const e = ui.querySelector('.det'); if (gp) { const c = CUPS[sv.cup], b = sv.cups?.[sv.cup + '-' + sv.lv]; e.innerHTML = `<div class="nm"><small>3コースを続けて飛び、合計点で競う</small><b>${c.name}</b></div><ol class="cl">${c.st.map(k => `<li>${this.course(STAGES[k]).svg}<div><b>${STAGES[k].name}</b>${diff(STAGES[k])}<small>しかけ：${STAGES[k].gim}</small></div></li>`).join('')}</ol><p class="bt"><span>最高成績</span><b>${b ? b === 1 ? '優勝' : b + '位' : '記録なし'}</b></p>`; ui.querySelectorAll('.cupc').forEach((q, i) => { const v = sv.cups?.[i + '-' + sv.lv]; q.querySelector('.ct small').textContent = v ? v === 1 ? '優勝' : `最高${v}位` : ''; }); return; }
      const s = STAGES[sv.stage], c = this.course(s), k = s.id + sv.lv, rc = ta && sv.ta?.[k]?.[0], gh = ta && getGhost(k), b = ta ? rc?.t : sv.best[k]; e.innerHTML = `<div class="nm"><small>${s.sub}</small><b>${s.name}</b></div><div class="mp">${c.svg}<dl><dt>むずかしさ</dt><dd>${diff(s)}</dd><dt>1周の長さ</dt><dd>${Math.round(c.L / 10) * 10}m</dd><dt>近道</dt><dd>${s.cuts.length}か所</dd></dl></div><div class="gm"><b>しかけ：${s.gim}</b><p>${s.gimText}</p></div><p class="bt"><span>${ta ? 'タイムアタックの記録' : 'ベストタイム'}</span><b>${rc ? `<img src="assets/icon/${rc.c}.webp" alt="${CHAR[rc.c]?.name || ''}">` : ''}${b ? fmt(b) : '記録なし'}</b></p>`;
      if (ta) ui.querySelector('.ghn').textContent = gh ? `　${CHAR[gh.c]?.name || ''} ${fmt(gh.t)}` : '　1回完走すると出る';
    }; det();
    this.on({ b: () => this.select(), lv: b => { sv.lv = +b.dataset.i; this.store(); press('[data-a=lv]', q => q === b); det(); }, gh: b => { sv.ghost = !!+b.dataset.i; this.store(); press('[data-a=gh]', q => q === b); }, cpu: b => { sv.cpu = +b.dataset.i; this.store(); press('[data-a=cpu]', q => q === b); }, s: b => { sv[gp ? 'cup' : 'stage'] = +b.dataset.i; this.store(); press('[data-a=s]', q => q === b); det(); }, go: () => { const me = sv.char, riv = CHARS.map(c => c.id).filter(i => i !== me).sort(() => Math.random() - .5).slice(0, ta ? 0 : 7); this.ta = ta; this.gp = gp ? { i: 0, cup: sv.cup, riv, pt: Object.fromEntries([me, ...riv].map(i => [i, 0])) } : null; this.riv = riv; this.start(gp ? CUPS[sv.cup].st[0] : sv.stage); } }); this.focus('[data-auto][aria-pressed=true]');
  },
  loading(def) { const g = this.gp; this.html(`${photo(def)}<div class="lc"><small>${g ? `${CUPS[g.cup].name}　第${g.i + 1}レース` : this.ta ? 'タイムアタック' : def.sub}</small><b>${def.name}</b><p class="gm"><em>${def.gim}</em>${def.gimText}</p><i class="bar"></i><p class="tip">${TIPS[Math.floor(Math.random() * TIPS.length)]}</p></div>`, 'load'); },

  // ---- レース中のメニュー ----
  pause() {
    if (this.screen !== 'race' || this.race?.human.done) return; if (this.race.net) return this.netMenu(); if (this.paused) { this.paused = false; ui.innerHTML = ''; $('#touch').hidden = !this.touch; this.input.pr.clear(); return; } const R = this.race, h = R.human; this.paused = true;
    this.html(`<div class="box sm"><div class="pt"><h2>一時停止</h2><p>${R.def.name}<br>${Math.min(R.laps, h.lap)}周目　${R.ta ? '' : h.rank + '位　'}${fmt(R.time)}</p></div><button class="big a" data-a="r"><span>続ける</span></button>${this.solo ? '' : '<button class="big" data-a="a"><span>はじめから</span></button>'}<button class="big" data-a="s"><span>設定</span></button><button class="big" data-a="t"><span>やめてタイトルへ</span></button></div>`, 'veil'); this.on({ r: () => this.pause(), a: () => this.start(this.stageI), s: () => this.settings(true), t: () => this.title() }); this.focus();
  },

  // ---- 結果 ----
  best(t) { const R = this.race, k = R.def.id + R.lv, o = this.save.best[k], nb = !o || t < o; this.newB = nb ? o ? o - t : 0 : null; if (nb) { this.save.best[k] = t; this.store(); } return nb; },
  // 左がわの大きな順位と周回タイム
  mine(rank, t, laps, h = '') { const b = laps?.length ? Math.min(...laps) : 0; return `<div class="mine">${rank ? `<div class="rk" data-r="${rank}"><b>${rank}</b><span>位</span></div>` : ''}${t ? `<div class="tm"><p><span>タイム</span><b>${fmt(t)}</b>${this.newB != null ? `<em>ベスト更新${this.newB ? ` −${this.newB.toFixed(2)}` : ''}</em>` : ''}</p>${(laps || []).map((l, i) => `<p class="lp${l === b ? ' q' : ''}"><span>${i + 1}周目</span><b>${fmt(l)}</b></p>`).join('')}</div>` : ''}${h}</div>`; },
  results() {
    if (this.race.net) return this.netResults(); if (this.race.ta) return this.taResults(); const R = this.race, me = R.human; this.screen = 'result'; this.hud.show(false); const L = R.order.map(r => { if (!r.done) { const left = R.laps * R.track.L - r.prog; r.est = R.time + left / (r.top * 1.02); } return r; }), T = r => r.done ? r.time : r.est; L.sort((a, b) => T(a) - T(b)); this.newB = null; if (me.done) this.best(me.time); const G = this.gp, rank = L.indexOf(me) + 1, last = G && G.i >= 2, t0 = T(L[0]); if (G) { G.old = this.table().map(o => o[0]); L.forEach((r, i) => { G.pt[r.ch.id] += PTS[i]; }); }
    const li = (r, i) => `<li class="${r === me ? 'me' : ''}" style="--c:${r.ch.col};--i:${i}"><b>${i + 1}</b><img src="assets/icon/${r.ch.id}.webp" alt=""><span>${r.name ? esc(r.name) : r.ch.name}<small>${r.name ? r.ch.name : r.ch.title}</small></span><span>${i ? '+' + (T(r) - t0).toFixed(2) : fmt(t0)}</span>${G ? `<em>+${PTS[i]}</em>` : ''}</li>`;
    this.html(`${this.mine(rank, me.done ? me.time : 0, me.laps)}<div class="res"><h2>${R.def.name}</h2><ol>${L.map(li).join('')}</ol><div class="row">${G ? `<button class="big a" data-a="n"><span>${last ? '総合結果へ' : '総合順位へ'}</span></button>` : this.solo ? '<button class="big a" data-a="t"><span>タイトルへ</span></button>' : `<button class="big a" data-a="a"><span>もう一度</span></button><button class="big" data-a="s"><span>コース選択</span></button><button class="big" data-a="t"><span>タイトルへ</span></button>`}</div></div>`, 'scr rs');
    this.on({ a: () => this.start(this.stageI), s: () => this.stage(), t: () => this.title(), n: () => this.total(last) }); this.focus();
  },
  // タイムアタック：コースと速さごとに、速い順で5つまで残す
  taResults() {
    const R = this.race, me = R.human, k = R.def.id + R.lv, A = (this.save.ta ||= {})[k] ||= [], old = A[0], e = { t: me.time, l: me.laps, c: me.ch.id }; this.screen = 'result'; this.hud.show(false); A.push(e); A.sort((a, b) => a.t - b.t); A.length = Math.min(5, A.length); const i = A.indexOf(e); this.newB = i ? null : old ? old.t - e.t : 0; if (i >= 0) this.store(); const g = getGhost(k); if (!g || e.t < g.t || Math.abs(g.L - R.track.L) > 1) putGhost(k, R.rec.pack(me, R.track.L));
    const li = (q, j) => `<li class="${q === e ? 'me' : ''}" style="--c:${CHAR[q.c].col};--i:${j}"><b>${j + 1}</b><img src="assets/icon/${q.c}.webp" alt=""><span>${CHAR[q.c].name}<small>${CHAR[q.c].title}</small></span><span>${fmt(q.t)}</span></li>`;
    this.html(`${this.mine(0, e.t, e.l)}<div class="res"><h2>${i ? R.def.name : '新記録！'}</h2><p class="sub">${i ? `ベストまで あと${(e.t - A[0].t).toFixed(2)}秒` : R.def.name}　速さ：${CLASSES[R.lv].name}</p><ol>${A.map(li).join('')}</ol><div class="row"><button class="big a" data-a="a"><span>もう一度</span></button><button class="big" data-a="s"><span>コース選択</span></button><button class="big" data-a="t"><span>タイトルへ</span></button></div></div>`, 'scr rs');
    this.on({ a: () => this.start(this.stageI), s: () => this.stage(), t: () => this.title() }); this.focus();
  },
  table() { return Object.entries(this.gp.pt).sort((a, b) => b[1] - a[1]).map(([i, v]) => [+i, v]); },
  total(last) { // グランプリの総合順位。最後は表彰台
    const G = this.gp, O = this.table(), me = this.save.char, p = O.findIndex(o => o[0] === me) + 1, cup = CUPS[G.cup].name, top = O[0][1] || 1; let nb = false; if (last) { const C = this.save.cups ||= {}, k = G.cup + '-' + this.save.lv; if (!C[k] || p < C[k]) { nb = true; C[k] = p; this.store(); } }
    const li = ([id, v], i) => { const m = G.i ? G.old.indexOf(id) - i : 0; return `<li class="${id === me ? 'me' : ''}" style="--c:${CHAR[id].col};--i:${i};--v:${(v / top).toFixed(3)}"><b>${i + 1}</b><img src="assets/icon/${id}.webp" alt=""><span>${CHAR[id].name}<small>${CHAR[id].title}</small></span><u class="${m > 0 ? 'up' : m < 0 ? 'dn' : ''}">${m > 0 ? '▲' + m : m < 0 ? '▼' + -m : ''}</u><i></i><em>${v}点</em></li>`; };
    const pod = [1, 0, 2].map(i => `<div class="p${i + 1}" style="--c:${CHAR[O[i][0]].col}"><img src="assets/art/${O[i][0]}.webp" alt=""><b>${i + 1}</b></div>`).join('');
    this.html(`${last ? `<div class="pod">${pod}</div>` : this.mine(p, 0)}<div class="res tot"><h2>${last ? `${cup} ${p === 1 ? '優勝！' : `総合${p}位`}` : `${cup} 総合順位`}</h2><p class="sub">${last ? nb ? '最高成績を更新しました' : 'おつかれさまでした' : `${G.i + 1}/3レース終了　次は「${STAGES[CUPS[G.cup].st[G.i + 1]].name}」`}</p><ol>${O.map(li).join('')}</ol><div class="row"><button class="big a" data-a="x"><span>${last ? 'タイトルへ' : '次のコースへ'}</span></button></div></div>`, 'scr rs tt' + (last ? ' fin' : '')); if (last && p === 1) this.audio.play('finish');
    this.on({ x: () => { if (last) this.title(); else { G.i++; this.start(CUPS[G.cup].st[G.i]); } } }); this.focus();
  },

  // ---- あそびかた ----
  how(tab = 0) {
    const K = [['曲がる', '← →　A D', 'スティック・十字キー', '左のパッド'], ['上がる・下がる', '↑ ↓　W S', 'スティック・十字キー', '左のパッド'], ['ドリフト・トリック', 'Space　Shift', 'A　R2', 'ドリフト'], ['アイテムを使う', 'E　Z　Enter', 'B　X　L2', 'アイテム'], ['羽ばたきダッシュ', 'F　V', 'R1', '羽ダッシュ'], ['アイテムの入れ替え', 'R　X', 'L1', '入替'], ['後ろを見る', 'Q　C', 'Y', '後ろ'], ['一時停止', 'Esc　P', 'Start', 'Ⅱ']];
    const D = [['ドリフトターボ', '曲がりながらドリフトを押し続け、離すと加速。青、橙、紫の順に長くなる。'], ['ロケットスタート', 'カウントが「1」のあいだにドリフトを押したままにする。早すぎると失敗。'], ['トリック', 'ピンクの輪をくぐった瞬間にドリフトを押す。'], ['スリップストリーム', '前の相手の真後ろにつき続けると、風よけで加速する。'], ['羽', '集めるほど最高速が上がり、10枚で最大。5枚使って羽ばたきダッシュもできる。'], ['近道', '緑の矢印と「近道」の門が目印。中では加速していないと失速する。加速アイテムや羽ばたきダッシュで突っ切ろう。']];
    const B = [`<p>前へは自動で飛びます。上下左右に動いて、風の道のなかを3周しよう。</p><table class="ky"><thead><tr><th></th><th>キーボード</th><th>ゲームパッド</th><th>タッチ</th></tr></thead><tbody>${K.map(r => `<tr><th>${r[0]}</th>${r.slice(1).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="note">後ろを見ながらアイテムを使うと、後ろへ投げられます。</p>`, `<div class="tc">${D.map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</div>`, `<div class="itl">${Object.entries(ITEMS).map(([k, i]) => `<div>${ICON[k]}<span><b>${i.name}</b>${i.desc}</span></div>`).join('')}</div><p class="note">このほかに、キャラクターごとの固有アイテムが1つあります。出やすいアイテムもキャラクターで違います。</p>`, `<div class="cg">${STAGES.map(s => `<div>${photo(s)}<span><b>${s.name}</b><em>${s.gim}</em>${s.gimText}</span></div>`).join('')}</div>`];
    this.html(`<div class="box how"><div class="bh"><h2>あそびかた</h2>${seg('tb', ['操作', '加速のコツ', 'アイテム', 'コースのしかけ'], tab)}</div><div class="scroll">${B[tab]}</div><button class="big a" data-a="b"><span>もどる</span></button></div>`, 'veil'); this.on({ b: () => this.title(), tb: b => { this.how(+b.dataset.i); this.focus(`[data-a=tb][data-i="${b.dataset.i}"]`); } }); if (!tab) this.focus('[data-a=tb]');
  },

  // ---- 設定 ----
  settings(inRace) {
    const s = this.save, row = (k, n, L, d = '') => `<div class="sr"><span>${n}${d ? `<small>${d}</small>` : ''}</span><div class="seg">${L.map(([v, t]) => `<button data-a="v" data-k="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${s[k] === v}">${t}</button>`).join('')}</div></div>`, vol = [[0, 'なし'], [.35, '小'], [.7, '中'], [1, '大']], lv = LEVELS.map((n, i) => [i, n]);
    this.html(`<div class="box set"><h2>設定</h2><div class="scroll"><section><h3>操作</h3>${row('assist', 'ハンドルアシスト', [[0, 'なし'], [1.1, 'ふつう'], [2.6, '強い']])}${row('inv', '上下の操作', [[false, '上で上昇'], [true, '上で下降']])}<h3>音</h3>${row('vol', '全体', vol)}${row('mus', '曲', vol)}${row('se', '効果音', vol)}</section><section><h3>画面</h3>${row('gfx', 'グラフィック', lv, '背景や飾りの豪華さ')}${row('res', '画質', lv, '解像度と形の細かさ')}${row('hs', 'レース中の表示', [[.85, '小'], [1, '中'], [1.15, '大']])}${row('flash', '光と集中線', [[true, 'あり'], [false, 'ひかえめ']])}<p class="note">動きが重いときや端末が熱くなるときは、グラフィックか画質を下げてください。</p></section></div><button class="big a" data-a="b"><span>もどる</span></button></div>`, 'veil');
    this.on({ v: b => { const k = b.dataset.k; s[k] = JSON.parse(b.dataset.v); this.store(); press(`[data-k=${k}]`, q => q === b); this.audio.mix(s); this.size(); if (this.race) this.race.assist = s.assist; if (k === 'gfx' || k === 'res') setTimeout(() => this.look(), 40); }, b: () => { if (inRace) { this.paused = this.menu = false; if (this.screen === 'race') this.pause(); else ui.innerHTML = ''; } else this.title(); } }); this.focus('[data-k=assist][aria-pressed=true]');
  },
  size() { $('#hud').style.setProperty('--hk', this.save.hs); },
};
