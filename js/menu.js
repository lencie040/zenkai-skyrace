import {submit, settings as skySettings, record as skyRecord} from './sky-link.mjs?v=1.15.0';
// 画面：タイトル、キャラ選択、コース選択、読み込み、一時停止、結果、あそびかた、設定
import * as THREE from '../lib/three.module.min.js?v=1.15.0';
import { CHARS, CHAR, STAT_NAMES, ITEMS, ICON } from './chars.js?v=1.15.0';
import { STAGES, CUPS, WORLDS, cupW, stageW, stageOf, keyOf, nameR } from './stages.js?v=1.15.0';
import { ARENAS, plan } from './arenas.js?v=1.15.0';
import { TIMES } from './battle.js?v=1.15.0';
import { BUNI, BW } from './bitems.js?v=1.15.0';
import { Track } from './track.js?v=1.15.0';
import { CLASSES, CPUS } from './racer.js?v=1.15.0';
import { CharModel, loadChar, TOON } from './model.js?v=1.15.0';
import { fmt, esc } from './hud.js?v=1.15.0';
import { LEVELS } from './quality.js?v=1.15.0';
import { getGhost, putGhost } from './ghost.js?v=1.15.0';
import { PASS, lockOf, goalOf, cleared, isOpen, topCpu, finish, left, winCpu } from './unlock.js?v=1.15.0';
const $ = s => document.querySelector(s), ui = $('#ui'), PTS = [15, 12, 10, 8, 6, 4, 2, 1], V = (x, y, z) => new THREE.Vector3(x, y, z);
const S = b => `<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${b}</svg>`;
const IC = {
  lock: S('<rect x="9" y="21" width="30" height="21" rx="3"/><path d="M15 21v-6a9 9 0 0 1 18 0v6M24 29v6"/>'),
  cup: S('<path d="M14 8h20v10c0 8-4 13-10 13S14 26 14 18ZM14 12H6c0 8 3 12 9 12M34 12h8c0 8-3 12-9 12M24 31v7M15 41h18"/>'), flag: S('<path d="M11 43V6M11 8c9-5 16 5 27 0v20c-11 5-18-5-27 0"/>'), net: S('<circle cx="16" cy="16" r="7"/><circle cx="34" cy="18" r="5.5"/><path d="M4 40c0-9 5-13 12-13s12 4 12 13M32 29c7 0 11 4 11 11"/>'),
  bal: S('<path d="M17 6c7 0 11 5 11 11 0 7-5 12-11 12S6 24 6 17 10 6 17 6ZM17 29c0 6 5 7 6 14M33 14c5 0 9 4 9 9 0 6-4 10-9 10-2 0-4-1-6-3M33 33c0 4-4 6-6 10"/>'), watch: S('<circle cx="24" cy="28" r="15"/><path d="M24 28V19M19 6h10M24 6v7M37 13l3 3"/>'), note: S('<path d="M17 37V11l23-5v26"/><circle cx="11.500" cy="37" r="5.500"/><circle cx="34.500" cy="32" r="5.500"/><path d="M17 19l23-5"/>'), book: S('<path d="M24 12c-5-4-11-4-18-3v29c7-1 13-1 18 3 5-4 11-4 18-3V9c-7-1-13-1-18 3ZM24 12v29"/>'), gear: S('<path d="M6 14h20M36 14h6M6 34h6M22 34h20"/><circle cx="31" cy="14" r="5"/><circle cx="17" cy="34" r="5"/>'),
};
const seg = (a, L, v, dis = '') => `<div class="seg">${L.map((n, i) => `<button data-a="${a}" data-i="${i}" aria-pressed="${i === v}"${dis}>${n}</button>`).join('')}</div>`, press = (q, f) => ui.querySelectorAll(q).forEach(b => b.setAttribute('aria-pressed', f(b)));
export const lapT = s => s.open ? '1本道' : `${s.laps}周`; // 周回数の書き方
export const photo = s => `<img class="ph${s.mir ? ' mir' : ''}" src="assets/stage/${s.id}.webp" alt="">`, mr = s => s.mir ? '<i class="mr">ミラー</i>' : '', diff = s => `<span class="df" aria-label="むずかしさ ${s.diff}">${'★'.repeat(s.diff)}<i>${'★'.repeat(5 - s.diff)}</i></span>`;
// かさね太鼓「封印ノーツ」の赤い粒、横線、崩れた四角い縁を、超過したマスだけに重ねる。
function statBar(value) {
  const extra = Math.max(0, Math.min(10, value - 10));
  const noise = extra ? `<canvas aria-hidden="true" width="${extra * 58}" height="32" style="width:${extra * 10}%"></canvas>` : '';
  return `<i style="--v:${Math.min(value, 10)}">${noise}</i><b${extra ? ' class="over"' : ''}>${value}</b>`;
}

function sealGauge(canvas) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function paint() {
    if (!canvas.isConnected) return;
    const t = performance.now();
    // レースやアイテム抽選の乱数には影響させない。
    let seed = 97 * (17 + Math.floor(t / 85)) + 131;
    const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    ctx.fillStyle = '#0d0006';
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = '#ff1034';
    ctx.shadowBlur = 5;
    for (let i = 0; i < w * h / 70; i++) {
      const size = 1 + rnd() * 3;
      ctx.fillStyle = i % 4 ? '#e51029' : '#ff8790';
      ctx.fillRect(rnd() * w, rnd() * h, size, size);
    }
    seed = Math.floor(t / 200) * 997 + 7919;
    ctx.shadowBlur = 0;
    for (let i = 0; i < 3; i++) if (rnd() > .45) {
      ctx.fillStyle = i % 2 ? '#ff3c5a88' : '#ff96a05a';
      ctx.fillRect(0, rnd() * h, w, 1 + rnd() * 2);
    }
    for (let x = 0; x < w; x += 58) {
      ctx.shadowBlur = 6;
      ctx.strokeStyle = '#ee1741';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, 1, 56, h - 2);
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.5;
      ctx.fillStyle = '#24000c';
      for (let i = 0; i < 8; i++) {
        const a = x + rnd() * 55, b = (i % 2 ? h - 5 : 0) - rnd() * 2;
        ctx.strokeStyle = i % 4 ? '#ff234f' : '#ff5376';
        ctx.fillRect(a, b, 6, 6);
        ctx.strokeRect(a, b, 6, 6);
      }
    }
    if (!still) setTimeout(paint, 85);
  }
  paint();
}

const BTIPS = ['相手の後ろにつくと、ねらいの輪が出る。輪が出ているあいだに投げよう。', '羽ばたきダッシュ中に体当たりすると、相手のふうせんを割れる。', '後ろを見ながらアイテムを使うと、追ってくる相手へ投げられる。', 'ドリフトすると、とても小さく曲がれる。後ろを取られたら切り返そう。', '追い星は、島や柱のかげに回りこむとかわせる。', '全部割られると2点失う。あと1つのときは、泡で守ろう。', '地図は、いつも自分の向いている方が上。'];
const TIPS = ['後ろの順位にいると、無敵で突き進む「ほうき星」が出ることがある。どのキャラでも出る。', 'カウントが「1」のあいだにドリフトボタンを押したままにすると、ロケットスタート。', 'ドリフトは青、橙、紫の順にたまる。紫まで待つほど長く加速する。', '羽を集めるほど最高速が上がる。10枚で最大。', '羽が5枚あれば、羽ばたきダッシュでいつでも加速できる。', '前の相手の真後ろにつき続けると、風よけで加速する。', 'ピンクの輪をくぐる瞬間にドリフトボタンを押すと、トリック加速。', '近道の中は、加速していないと失速する。加速アイテムを残しておこう。', '後ろを見ながらアイテムを使うと、後ろへ投げられる。', '守りの泡は、攻撃を1回ふせぐ。1位のときに持っておくと安心。'];

export const menuUI = {
  html(h, c) { const nw = ui.firstElementChild?.dataset.c !== c; ui.innerHTML = `<div class="${c}${nw ? ' in' : ''}" data-c="${c}">${h}</div>`; $('#touch').hidden = true; this.input.rest(); return ui.firstChild; },
  on(m) { for (const k in m) ui.querySelectorAll(`[data-a="${k}"]`).forEach(b => b.onclick = () => m[k](b)); },
  focus(q = '.big.a') { ui.querySelector(q)?.focus({ preventScroll: true }); },
  hint() { const p = this.nav.dev === 'pad'; return this.touch ? '' : `<p class="keyh"><span><kbd>${p ? '十字キー' : '矢印'}</kbd>えらぶ</span><span><kbd>${p ? 'A' : 'Enter'}</kbd>決定</span><span><kbd>${p ? 'B' : 'Esc'}</kbd>もどる</span></p>`; },
  async title() {
    const it = (a, i, t, d, c = '') => `<button class="big ${c}" data-a="${a}">${IC[i]}<span>${t}${d ? `<small>${d}</small>` : ''}</span></button>`;
    this.screen = 'title'; this.gp = null; this.ta = this.bt = false; this.hud.show(false); this.paused = false; this.html(`<h1>全界<br>スカイ<em>レース</em></h1><p class="cat">飛べるなら、空がぜんぶコースになる。</p><div class="m">${it('gp', 'cup', 'グランプリ', '3コースの合計点で優勝をねらう', 'a')}<div class="two md">${it('one', 'flag', '1レース', 'CPUと1戦だけ')}${it('ta', 'watch', 'タイムアタック', '1人で記録に挑戦')}</div><div class="two md">${it('bt', 'bal', 'バトル', 'アイテムを当て合う')}${it('rh', 'note', 'リズム', '曲に合わせて輪をくぐる')}</div><div class="two on1">${it('on', 'net', 'オンライン')}${it('how', 'book', 'あそびかた')}${it('set', 'gear', '設定')}</div></div>${this.hint()}<span class="ver">Ver.${window.VER}　登場キャラクター：天鳥界図鑑</span>`, 'scr title');
    this.on({ gp: () => { this.mode = 'gp'; this.select(); }, one: () => { this.mode = 'one'; this.select(); }, ta: () => { this.mode = 'ta'; this.select(); }, bt: () => { this.mode = 'bt'; this.select(); }, rh: () => { this.mode = 'rh'; this.select(); }, on: () => this.online(), how: () => this.how(), set: () => this.settings() }); this.focus(); this.audio.music(0, 118);
    if (!this.race || !this.auto) { this.auto = true; const L = STAGES.map((_, i) => i).filter(i => isOpen(this.save, lockOf(i), 0, 0)), q = L[Math.floor(Math.random() * L.length)], ids = CHARS.map(c => c.id).sort(() => Math.random() - .5).slice(0, 4); const R = await this.make(STAGES[q], 1, ids, ids[0]); if (R && this.auto) { R.introT = 9; R.state = 'race'; R.human.boost(1); } }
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
    I.innerHTML = `<div class="nm"><small>${c.title}</small><b>${c.name}</b><span class="el">${[...c.el].map(e => `<img src="assets/el/${e}.svg" alt="">`).join('')}</span></div><p class="sty">${c.style}</p><div class="st">${STAT_NAMES.map((n, i) => `<span>${n}</span>${statBar(c.st[i])}`).join('')}</div><div class="uni"><span class="ic"><img src="assets/icon/${c.id}.webp" alt=""></span><b><small>固有</small>${c.uni.name}</b><span>${c.uni.desc}</span></div><div class="pl">${c.pool.filter(i => this.mode !== 'bt' || BW[i]).map(i => `<span title="${ITEMS[i].desc}">${ICON[i]}<small>${ITEMS[i].name}</small></span>`).join('')}</div><button class="big a" data-a="go"><span>これで飛ぶ</span></button>`; this.on({ go: () => this.stage() }); if (this.mode === 'bt') { I.querySelector('.uni>span:last-child').textContent = BUNI[c.id]; } if (this.mode === 'rh') { I.querySelectorAll('.st,.uni,.pl').forEach(e => e.remove()); I.querySelector('.sty').hidden = true; I.querySelector('.sty').insertAdjacentHTML('afterend', '<ul class="ru rr0"><li>曲といっしょに、一本道を<b>1回だけ</b>飛ぶ</li><li>音に合わせて並んだ<b>輪をくぐった数</b>がスコア</li><li>赤と白のしかけに当たると、少しのあいだ動けない</li><li>キャラクターの性能は<b>関係なし</b>。好きな子で飛ぼう</li></ul>'); }
    I.querySelectorAll('.st canvas').forEach(sealGauge);
    const S = this.show; S.want = c.id; S.d2.material.color.set(c.col); this.backdrop(c); try { const d = await loadChar(c.id); if (S.want !== c.id) return; S.m?.dispose(); S.m = new CharModel(d, 0, c.col2); S.scene.add(S.m.root); S.t = 0; } catch (e) { console.error(e); }
  },
  turn(dt) { const S = this.show, A = innerWidth / innerHeight, m = S.m, moc = m?.kind === 'mochi'; S.a += dt * .55; TOON.uTime.value += dt; const h = moc ? .95 : 1.75; S.cam.position.set(0, h * .62, h * (A < 1.4 ? 5 : 4.55)); S.cam.lookAt(0, h * .32, 0); S.cam.setViewOffset(innerWidth, innerHeight, innerWidth * .225, innerHeight * .095, innerWidth, innerHeight); S.cam.updateMatrixWorld(); TOON.uSunV.value.copy(S.sun).transformDirection(S.cam.matrixWorldInverse); if (m) { S.t += dt; m.root.rotation.y = Math.sin(S.a) * .75; m.root.position.y = .1 + .05 * Math.sin(S.a * 3); m.update(dt, { w: { [S.t < 1.1 ? 'cheer' : 'hover']: 1 }, speed: .08, steer: 0, flap: 5, amp: .3, face: S.t < 1.1 ? 'happy' : null }); } },

  // ---- コース ----
  // 地図と全長（一度つくったら使い回す）
  course(def) {
    const C = this.crs ||= {}; const K = keyOf(def); if (C[K]) return C[K]; const t = new Track(def), P = t.P; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of [...P, ...t.forks.flatMap(F => F.P)]) { a = Math.min(a, -p.x); b = Math.max(b, -p.x); c = Math.min(c, -p.z); d = Math.max(d, -p.z); } const ln2 = L => `M${L.filter((_, i) => i % 3 === 0).map(p => `${-p.x | 0} ${-p.z | 0}`).join('L')}`, D = t.open ? ln2([...P.slice(t.brk + 1 + Math.round(80 / t.ds)), ...P.slice(0, Math.round((t.goal + 40) / t.ds))]) : ln2(P) + 'Z', FK = t.forks.map(F => ln2(F.P)).join(''), ln = t.cuts.map(q => `M${-q.A.x | 0} ${-q.A.z | 0}L${-q.B.x | 0} ${-q.B.z | 0}`).join(''), w = Math.max(b - a, d - c) / 30, m = Math.max(50, w * 1.9);
    const E = t.open && t.pos(t.goal, 0, 0); return C[K] = { L: t.open ? t.goal : t.L, forks: t.forks.length, svg: `<svg viewBox="${a - m} ${c - m} ${b - a + m * 2} ${d - c + m * 2}" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${ln}" stroke="#1c9a5b" stroke-width="${w * .7}" stroke-dasharray="${w * 1.3} ${w * 1.5}"/>${FK ? `<path d="${FK}" stroke="#1c2350" stroke-width="${w * 2.1}"/><path d="${FK}" stroke="#ff7a2a" stroke-width="${w * 1.2}"/>` : ''}<path d="${D}" stroke="#1c2350" stroke-width="${w * 2}"/><path d="${D}" stroke="#fff" stroke-width="${w}"/><circle cx="${-P[0].x | 0}" cy="${-P[0].z | 0}" r="${w * 1.5}" fill="#ffd34d" stroke="#1c2350" stroke-width="${w * .5}"/>${E ? `<circle cx="${-E.x | 0}" cy="${-E.z | 0}" r="${w * 1.5}" fill="#ff3a5a" stroke="#1c2350" stroke-width="${w * .5}"/>` : ''}</svg>` };
  },
  stage() {
    if (this.mode === 'rh') return this.songs(); if (this.mode === 'bt') return this.arena(); const gp = this.mode === 'gp', ta = this.mode === 'ta', sv = this.save, SG = k => stageOf(k, sv.mir), cq = i => i + '-' + sv.lv + (sv.mir ? 'm' : ''), W = gp ? cupW(sv.cup) : stageW(sv.stage), wL = (gp ? CUPS : STAGES).map((_, i) => i).filter(i => (gp ? cupW : stageW)(i) === W); this.screen = 'stage'; const okS = i => isOpen(sv, lockOf(i), ta ? 0 : sv.cpu, sv.lv), okC = i => isOpen(sv, i, sv.cpu, sv.lv), ok = () => gp ? okC(sv.cup) : okS(sv.stage);
    const card = (s, i) => `<button class="sc" data-auto data-a="s" data-i="${i}" aria-pressed="${i === sv.stage}">${photo(s)}<span class="lk">${IC.lock}</span><span class="cp"><b>${s.name}</b>${diff(s)}</span></button>`, cup = (c, i) => `<button class="cupc" data-auto data-a="s" data-i="${i}" aria-pressed="${i === sv.cup}"><span class="ct">${IC.cup}<b>${c.name}</b><small></small></span><span class="lk">${IC.lock}</span><span class="c3">${c.st.map((k, j) => `<span>${photo(SG(k))}<em>${j + 1}</em><small>${STAGES[k].name}</small></span>`).join('')}</span></button>`;
    this.html(`<div class="hd"><button class="bk" data-a="b">もどる</button><h2>${gp ? '杯を選ぼう' : 'コースを選ぼう'}</h2><div class="wds" role="group" aria-label="界">${seg('wd', WORLDS, W)}</div></div><div class="${gp ? 'cups' : 'cards'}${gp ? ['', ' few', ' two', ' tri'][wL.length] || '' : wL.length < 4 ? ' ar' : wL.length < 7 ? ' six' : wL.length < 10 ? ' nine' : ''}">${wL.map(i => gp ? cup(CUPS[i], i) : card(SG(i), i)).join('')}</div><div class="info crs"><div class="det"></div><div class="rule"><div><span>コースの向き</span>${seg('mir', ['ふつう', 'ミラー（左右逆）'], +!!sv.mir)}</div><div><span>速さ</span>${seg('lv', CLASSES.map(c => c.name), sv.lv)}</div>${ta ? `<div><span>ゴースト</span>${seg('gh', ['なし', 'あり'], +sv.ghost)}</div><p class="note"><b class="ghn"></b>CPU・箱なし、三連の羽つき。</p>` : `<div><span>CPUの強さ</span>${seg('cpu', CPUS.map(c => c.name), sv.cpu)}</div>`}</div><button class="big a" data-a="go"><span>スタート</span></button></div>`, 'scr stg' + (gp ? ' gp' : ta ? ' tac' : ''));
    // まだ開いていないとき：どの杯が残っているかと、今開いている組み合わせ
    const need = () => { const cup = gp ? sv.cup : lockOf(sv.stage), c = ta ? 0 : sv.cpu, w = ta ? `速さ「${CLASSES[sv.lv].name}」` : `CPU「${CPUS[c].name}」・速さ「${CLASSES[sv.lv].name}」`, op = CLASSES.map((q, v) => [q.name, topCpu(sv, cup, v)]).filter(q => q[1] >= 0); return `<div class="nd"><p>${w}で飛ぶには、同じかそれより上の設定で、3つの杯すべてで優勝しよう。</p><ul>${CUPS[cup].need.map(k => { const y = cleared(sv, k, c, sv.lv); return `<li class="${y ? 'y' : ''}"><b>${CUPS[k].name}</b><span>${y ? '優勝' : 'まだ'}</span></li>`; }).join('')}</ul>${op.length && !ta ? `<small>今飛べるのは、${op.map(([n, t]) => `${n}：${CPUS[t].name}${t ? 'まで' : ''}`).join('　')}</small>` : ''}</div>`; };
    const det = () => {
      ui.querySelectorAll('[data-a=s]').forEach(q => q.classList.toggle('no', !(gp ? okC : okS)(+q.dataset.i))); const go = ui.querySelector('[data-a=go]'), y = ok(); go.disabled = !y; go.firstChild.textContent = y ? 'スタート' : 'まだ飛べない';
      const e = ui.querySelector('.det'); if (gp) { const c = CUPS[sv.cup], b = sv.cups?.[cq(sv.cup)], wc = winCpu(sv, cq(sv.cup)); e.innerHTML = `<div class="nm"><small>3コースを続けて飛び、合計点で競う</small><b>${c.name}${mr(SG(0))}</b></div><ol class="cl">${c.st.map(k => `<li>${this.course(SG(k)).svg}<div><b>${nameR(STAGES[k])}</b>${diff(STAGES[k])}<small>${lapT(STAGES[k])}　しかけ：${STAGES[k].gim}</small></div></li>`).join('')}</ol><p class="bt"><span>最高成績</span><b>${b ? b === 1 ? '優勝' + (wc ? `（CPU：${wc}）` : '') : b + '位' : '記録なし'}</b></p>`; if (!y) e.innerHTML = `<div class="nm"><small>むずかしさは${c.st.map(k => '★' + STAGES[k].diff).join('、')}</small><b>${c.name}</b></div>${need()}`; ui.querySelectorAll('.cupc').forEach(q => { const k = cq(+q.dataset.i), v = sv.cups?.[k], w = winCpu(sv, k); q.querySelector('.ct small').textContent = v ? v === 1 ? '優勝' + (w && '・' + w) : `最高${v}位` : ''; }); return; }
      const s = SG(sv.stage), c = this.course(s), k = keyOf(s) + sv.lv, rc = ta && sv.ta?.[k]?.[0], gh = ta && getGhost(k), b = ta ? rc?.t : sv.best[k]; e.innerHTML = `<div class="nm"><small>${s.sub}</small><b>${nameR(s)}${mr(s)}</b></div><div class="mp">${c.svg}<dl><dt>むずかしさ</dt><dd>${diff(s)}</dd><dt>${s.open ? '1本道' : '長さ'}</dt><dd>${Math.round(c.L / 10) * 10}m${s.open ? '' : `×${s.laps}周`}</dd><dt>${c.forks ? '分かれ道' : '近道'}</dt><dd>${c.forks || s.cuts.length}か所</dd></dl></div><div class="gm"><b>しかけ：${s.gim}</b><p>${s.gimText}</p></div><p class="bt"><span>${ta ? 'タイムアタックの記録' : 'ベストタイム'}</span><b>${rc ? `<img src="assets/icon/${rc.c}.webp" alt="${CHAR[rc.c]?.name || ''}">` : ''}${b ? fmt(b) : '記録なし'}</b></p>`; if (!y) e.innerHTML = `<div class="nm"><small>${s.sub}</small><b>${nameR(s)}${mr(s)}</b></div><p class="bt"><span>むずかしさ</span>${diff(s)}</p>${need()}`;
      if (ta) ui.querySelector('.ghn').textContent = gh ? `ゴースト：${CHAR[gh.c]?.name || ''} ${fmt(gh.t)}　` : 'ゴーストは1回完走すると出る。';
    }; det();
    this.on({ b: () => this.select(), wd: b => { const w = +b.dataset.i; if (w === W) return; if (gp) sv.cup = CUPS.findIndex((_, i) => cupW(i) === w); else sv.stage = STAGES.findIndex((_, i) => stageW(i) === w); this.store(); this.stage(); this.focus('[data-a=wd][aria-pressed=true]'); }, mir: b => { sv.mir = !!+b.dataset.i; this.store(); press('[data-a=mir]', q => q === b); ui.querySelectorAll('.scr .ph').forEach(p => p.classList.toggle('mir', sv.mir)); det(); }, lv: b => { sv.lv = +b.dataset.i; this.store(); press('[data-a=lv]', q => q === b); det(); }, gh: b => { sv.ghost = !!+b.dataset.i; this.store(); press('[data-a=gh]', q => q === b); }, cpu: b => { sv.cpu = +b.dataset.i; this.store(); press('[data-a=cpu]', q => q === b); det(); }, s: b => { sv[gp ? 'cup' : 'stage'] = +b.dataset.i; this.store(); press('[data-a=s]', q => q === b); det(); }, go: () => { if (!ok()) return; const me = sv.char, riv = CHARS.map(c => c.id).filter(i => i !== me).sort(() => Math.random() - .5).slice(0, ta ? 0 : 7); this.ta = ta; this.bt = false; this.gp = gp ? { i: 0, cup: sv.cup, cpu: sv.cpu, lv: sv.lv, riv, pt: Object.fromEntries([me, ...riv].map(i => [i, 0])) } : null; this.riv = riv; this.start(gp ? CUPS[sv.cup].st[0] : sv.stage); } }); this.focus('[data-auto][aria-pressed=true]');
  },
  // バトルの闘技場
  arena() {
    const sv = this.save; this.screen = 'stage'; this.html(`<div class="hd"><button class="bk" data-a="b">もどる</button><h2>闘技場を選ぼう</h2></div><div class="cards ar">${ARENAS.map((s, i) => `<button class="sc" data-auto data-a="s" data-i="${i}" aria-pressed="${i === sv.arena}">${photo(s)}<span class="cp"><b>${s.name}</b>${diff(s)}</span></button>`).join('')}</div><div class="info crs"><div class="det"></div><div class="rule"><div><span>時間</span>${seg('tm', TIMES.map(t => t / 60 + '分'), sv.btT)}</div><div><span>CPUの強さ</span>${seg('cpu', CPUS.map(c => c.name), sv.cpu)}</div></div><button class="big a" data-a="go"><span>スタート</span></button></div>`, 'scr stg');
    const det = () => { const s = ARENAS[sv.arena], b = sv.bt?.[s.id + '-' + sv.btT + '-' + sv.cpu]; ui.querySelector('.det').innerHTML = `<div class="nm"><small>${s.sub}</small><b>${s.name}</b></div><div class="mp">${plan(s)}<ul class="ru"><li>ふうせんを割ると<b>1点</b></li><li>3つとも割られると<b>2点失う</b></li><li>時間切れで<b>点の多い人が勝ち</b></li></ul></div><div class="gm"><b>しかけ：${s.gim}</b><p>${s.gimText}</p></div><p class="bt"><span>最高成績</span><b>${b ? `${b[0]}位　${b[1]}点` : '記録なし'}</b></p>`; }; det();
    this.on({ b: () => this.select(), tm: b => { sv.btT = +b.dataset.i; this.store(); press('[data-a=tm]', q => q === b); det(); }, cpu: b => { sv.cpu = +b.dataset.i; this.store(); press('[data-a=cpu]', q => q === b); det(); }, s: b => { sv.arena = +b.dataset.i; this.store(); press('[data-a=s]', q => q === b); det(); }, go: () => { this.bt = true; this.ta = false; this.gp = null; this.riv = CHARS.map(c => c.id).filter(i => i !== sv.char).sort(() => Math.random() - .5).slice(0, 7); this.start(sv.arena); } }); this.focus('[data-auto][aria-pressed=true]');
  },
  btResults() {
    const R = this.race, me = R.human, L = R.order, k = R.def.id + '-' + this.save.btT + '-' + this.save.cpu, o = (this.save.bt ||= {})[k], nb = !this.solo && (!o || me.rank < o[0] || me.rank === o[0] && me.pt > o[1]); this.screen = 'result'; this.hud.show(false); if (nb) { this.save.bt[k] = [me.rank, me.pt]; this.store(); }
    this.html(`${this.mine(me.rank, 0, null, `<div class="tm"><p><span>得点</span><b>${me.pt}点</b>${nb && me.pt ? '<em>最高成績</em>' : ''}</p><p class="lp"><span>割った数</span><b>${me.pops}</b></p><p class="lp"><span>全部割られた</span><b>${me.falls}回</b></p></div>`)}<div class="res"><h2>${me.rank === 1 ? '優勝！' : R.def.name}</h2><ol>${L.map((r, i) => `<li class="${r === me ? 'me' : ''}" style="--c:${r.ch.col};--i:${i}"><b>${i + 1}</b><img src="assets/icon/${r.ch.id}.webp" alt=""><span>${r.name ? esc(r.name) : r.ch.name}<small>${r.name ? r.ch.name : r.ch.title}</small></span><span>割った数 ${r.pops}</span><em>${r.pt}点</em></li>`).join('')}</ol><div class="row">${this.solo ? '<button class="big a" data-a="t"><span>タイトルへ</span></button>' : '<button class="big a" data-a="a"><span>もう一度</span></button><button class="big" data-a="s"><span>闘技場選択</span></button><button class="big" data-a="t"><span>タイトルへ</span></button>'}</div></div>`, 'scr rs');
    this.on({ a: () => this.start(this.stageI), s: () => { this.mode = 'bt'; this.stage(); }, t: () => this.title() }); this.focus();
  },
  loading(def) { const g = this.gp; this.html(`${photo(def)}<div class="lc"><small>${def.arena ? 'ふうせんバトル' : g ? `${CUPS[g.cup].name}　第${g.i + 1}レース` : this.ta ? 'タイムアタック' : def.sub}</small><b>${nameR(def)}${mr(def)}</b><p class="gm"><em>${def.gim}</em>${def.gimText}</p><i class="bar"></i><p class="tip">${(L => L[Math.floor(Math.random() * L.length)])(def.arena ? BTIPS : TIPS)}</p></div>`, 'load'); },

  // ---- レース中のメニュー ----
  pause() {
    if (this.screen !== 'race' || this.race?.human.done) return; if (this.race.net) return this.netMenu(); if (this.race.rh) return this.rhPause(); if (this.paused) { this.paused = false; ui.innerHTML = ''; $('#touch').hidden = !this.touch; this.input.pr.clear(); return; } const R = this.race, h = R.human; this.paused = true;
    this.html(`<div class="box sm"><div class="pt"><h2>一時停止</h2><p>${R.def.name}${mr(R.def)}<br>${R.bt ? `${h.pt}点　` : `${Math.min(R.laps, h.lap)}${R.def.open ? '区間' : '周目'}　`}${R.ta ? '' : h.rank + '位　'}${R.bt ? 'のこり' + fmt(R.left) : fmt(R.time)}</p></div><button class="big a" data-a="r"><span>続ける</span></button>${this.solo ? '' : '<button class="big" data-a="a"><span>はじめから</span></button>'}<button class="big" data-a="s"><span>設定</span></button><button class="big" data-a="t"><span>やめてタイトルへ</span></button></div>`, 'veil'); this.on({ r: () => this.pause(), a: () => this.start(this.stageI), s: () => this.settings(true), t: () => this.title() }); this.focus();
  },

  // ---- 結果 ----
  best(t) { const R = this.race, k = keyOf(R.def) + R.lv, o = this.save.best[k], nb = !o || t < o; this.newB = nb ? o ? o - t : 0 : null; if (nb) { this.save.best[k] = t; this.store(); } return nb; },
  // 左がわの大きな順位と周回タイム
  mine(rank, t, laps, h = '') { const b = laps?.length ? Math.min(...laps) : 0; return `<div class="mine">${rank ? `<div class="rk" data-r="${rank}"><b>${rank}</b><span>位</span></div>` : ''}${t ? `<div class="tm"><p><span>タイム</span><b>${fmt(t)}</b>${this.newB != null ? `<em>ベスト更新${this.newB ? ` −${this.newB.toFixed(2)}` : ''}</em>` : ''}</p>${(laps || []).map((l, i) => `<p class="lp${l === b ? ' q' : ''}"><span>${i + 1}${this.race?.def.open ? '区間' : '周目'}</span><b>${fmt(l)}</b></p>`).join('')}</div>` : ''}${h}</div>`; },
  results() {
    if (this.race.rh) return this.rhResults(); if (this.race.net) return this.netResults(); if (this.race.ta) return this.taResults(); if (this.race.bt) return this.btResults(); const R = this.race, me = R.human; this.screen = 'result'; this.hud.show(false); const L = R.order.map(r => { if (!r.done) { const left = R.goal - r.prog; r.est = R.time + left / (r.top * 1.02); } return r; }), T = r => r.done ? r.time : r.est; L.sort((a, b) => T(a) - T(b)); this.newB = null; if (me.done) this.best(me.time); const G = this.gp, rank = L.indexOf(me) + 1, last = G && G.i >= 2, t0 = T(L[0]); if (G) { G.old = this.table().map(o => o[0]); L.forEach((r, i) => { G.pt[r.ch.id] += PTS[i]; }); }
    const li = (r, i) => `<li class="${r === me ? 'me' : ''}" style="--c:${r.ch.col};--i:${i}"><b>${i + 1}</b><img src="assets/icon/${r.ch.id}.webp" alt=""><span>${r.name ? esc(r.name) : r.ch.name}<small>${r.name ? r.ch.name : r.ch.title}</small></span><span>${i ? '+' + (T(r) - t0).toFixed(2) : fmt(t0)}</span>${G ? `<em>+${PTS[i]}</em>` : ''}</li>`;
    this.html(`${this.mine(rank, me.done ? me.time : 0, me.laps)}<div class="res"><h2>${R.def.name}${mr(R.def)}</h2><ol>${L.map(li).join('')}</ol><div class="row">${G ? `<button class="big a" data-a="n"><span>${last ? '総合結果へ' : '総合順位へ'}</span></button>` : this.solo ? '<button class="big a" data-a="t"><span>タイトルへ</span></button>' : `<button class="big a" data-a="a"><span>もう一度</span></button><button class="big" data-a="s"><span>コース選択</span></button><button class="big" data-a="t"><span>タイトルへ</span></button>`}</div></div>`, 'scr rs');
    this.on({ a: () => this.start(this.stageI), s: () => this.stage(), t: () => this.title(), n: () => this.total(last) }); this.focus();
  },
  // タイムアタック：コースと速さごとに、速い順で5つまで残す
  taResults() {
    const R = this.race, me = R.human, k = keyOf(R.def) + R.lv, A = (this.save.ta ||= {})[k] ||= [], old = A[0], e = { t: me.time, l: me.laps, c: me.ch.id }; this.screen = 'result'; this.hud.show(false); A.push(e); A.sort((a, b) => a.t - b.t); A.length = Math.min(5, A.length); const i = A.indexOf(e); this.newB = i ? null : old ? old.t - e.t : 0; if (i >= 0) this.store(); const g = getGhost(k); if (!g || e.t < g.t || Math.abs(g.L - R.track.L) > 1) putGhost(k, R.rec.pack(me, R.track.L));
    const li = (q, j) => `<li class="${q === e ? 'me' : ''}" style="--c:${CHAR[q.c].col};--i:${j}"><b>${j + 1}</b><img src="assets/icon/${q.c}.webp" alt=""><span>${CHAR[q.c].name}<small>${CHAR[q.c].title}</small></span><span>${fmt(q.t)}</span></li>`;
    this.html(`${this.mine(0, e.t, e.l)}<div class="res"><h2>${i ? R.def.name : '新記録！'}</h2><p class="sub">${i ? `ベストまで あと${(e.t - A[0].t).toFixed(2)}秒` : R.def.name}${mr(R.def)}　速さ：${CLASSES[R.lv].name}</p><ol>${A.map(li).join('')}</ol><div class="row"><button class="big a" data-a="a"><span>もう一度</span></button><button class="big" data-a="s"><span>コース選択</span></button><button class="big" data-a="t"><span>タイトルへ</span></button></div></div>`, 'scr rs');
    this.on({ a: () => this.start(this.stageI), s: () => this.stage(), t: () => this.title() }); this.focus();
    const copy = document.createElement('button');
    copy.textContent = 'Discord用にコピー';
    const status = document.createElement('small');
    document.querySelector('#ui .res .sub').append('　',status);
    if(me.done) submit(k + '-' + Math.round(e.t * 1000) + '-' + e.c,status);
    document.querySelector('#ui .res .row').append(copy);
    copy.onclick = async () => {
      let cmd;
      try { cmd = await skyRecord(k + '-' + Math.round(e.t * 1000) + '-' + e.c); }
      catch { alert('連携情報を読み込めません。ブラウザの保存設定をご確認ください。'); return; }
      try {
        await navigator.clipboard.writeText(cmd);
        copy.textContent = 'コピーしました';
      } catch { window.prompt('Discord用コード', cmd); }
    };
  },
  table() { return Object.entries(this.gp.pt).sort((a, b) => b[1] - a[1]).map(([i, v]) => [+i, v]); },
  total(last) { // グランプリの総合順位。最後は表彰台
    const G = this.gp, O = this.table(), me = this.save.char, p = O.findIndex(o => o[0] === me) + 1, cup = CUPS[G.cup].name, top = O[0][1] || 1; let nb = false, un = null; if (last) { const k = G.cup + '-' + this.save.lv + (this.save.mir ? 'm' : ''), w0 = this.save.win?.[k] || 0; un = finish(this.save, G.cup, G.cpu, G.lv, p, this.save.mir); const C = this.save.cups ||= {}; nb = !C[k] || p < C[k] || (this.save.win?.[k] || 0) > w0; C[k] = Math.min(C[k] || p, p); this.store(); }
    const goal = goalOf(G.cup), gn = CUPS[goal]?.name, rest = left(this.save, goal, G.cpu, G.lv), star = !last || goal < 0 ? '' : un ? `<p class="unl">${IC.cup}<span><b>「${gn}」が開いた！</b>速さ「${CLASSES[un[1]].name}」・CPU「${CPUS[un[0]].name}」${un[0] ? 'まで' : 'で'}飛べます</span></p>` : p <= PASS && rest.length ? `<p class="unl">${IC.lock}<span><b>${cup}をクリア！</b>「${gn}」まで、この設定であと${rest.join('・')}</span></p>` : p > PASS && !isOpen(this.save, goal, G.cpu, G.lv) ? `<p class="unl">${IC.lock}<span>優勝すると、「${gn}」に近づきます</span></p>` : '';
    const li = ([id, v], i) => { const m = G.i ? G.old.indexOf(id) - i : 0; return `<li class="${id === me ? 'me' : ''}" style="--c:${CHAR[id].col};--i:${i};--v:${(v / top).toFixed(3)}"><b>${i + 1}</b><img src="assets/icon/${id}.webp" alt=""><span>${CHAR[id].name}<small>${CHAR[id].title}</small></span><u class="${m > 0 ? 'up' : m < 0 ? 'dn' : ''}">${m > 0 ? '▲' + m : m < 0 ? '▼' + -m : ''}</u><i></i><em>${v}点</em></li>`; };
    const pod = [1, 0, 2].map(i => `<div class="p${i + 1}" style="--c:${CHAR[O[i][0]].col}"><img src="assets/art/${O[i][0]}.webp" alt=""><b>${i + 1}</b></div>`).join('');
    this.html(`${last ? `<div class="pod">${pod}</div>` : this.mine(p, 0)}<div class="res tot"><h2>${last ? `${cup} ${p === 1 ? '優勝！' : `総合${p}位`}` : `${cup} 総合順位`}</h2><p class="sub">${last ? nb ? '最高成績を更新しました' : 'おつかれさまでした' : `${G.i + 1}/3レース終了　次は「${STAGES[CUPS[G.cup].st[G.i + 1]].name}」`}</p><ol>${O.map(li).join('')}</ol><div class="row"><button class="big a" data-a="x"><span>${last ? 'タイトルへ' : '次のコースへ'}</span></button>${star}</div></div>`, 'scr rs tt' + (last ? ' fin' : '')); if (last && p === 1) this.audio.play('finish');
    this.on({ x: () => { if (last) this.title(); else { G.i++; this.start(CUPS[G.cup].st[G.i]); } } }); this.focus();
  },

  // ---- あそびかた ----
  how(tab = 0) {
    const K = [['曲がる', '← →　A D', 'スティック・十字キー', '左がわに指を置いて左右'], ['上がる・下がる', '↑ ↓　W S', 'スティック・十字キー', '左がわに指を置いて上下'], ['ドリフト・トリック', 'Space　Shift', 'A　R2', 'ドリフト（右がわの空いた所でもよい）'], ['アイテムを使う', 'E　Z　Enter', 'B　X　L2', '右下のアイテムの絵'], ['羽ばたきダッシュ', 'F　V', 'R1', 'ダッシュ（羽5枚で出る）'], ['アイテムの入れ替え', 'R　X', 'L1', '次のアイテムの絵'], ['後ろを見る', 'Q　C', 'Y', '後ろ'], ['一時停止', 'Esc　P', 'Start', 'Ⅱ']];
    const D = [['ドリフトターボ', '曲がりながらドリフトを押し続け、離すと加速。青、橙、紫の順に長くなる。'], ['ロケットスタート', 'カウントが「1」のあいだにドリフトを押したままにする。早すぎると失敗。'], ['トリック', 'ピンクの輪をくぐった瞬間にドリフトを押す。'], ['スリップストリーム', '前の相手の真後ろにつき続けると、風よけで加速する。'], ['羽', '集めるほど最高速が上がり、10枚で最大。5枚使って羽ばたきダッシュもできる。'], ['近道', '緑の矢印と「近道」の門が目印。中では加速していないと失速する。加速アイテムや羽ばたきダッシュで突っ切ろう。'], ['重さと押し合い', '重いほど相手を強く押し出せる。軽いキャラは、上下にかわして輪をねらおう。'], ['重さと速さ', '重いほどダッシュ後の勢いが長持ち。障害物や攻撃に当たっても、速さが落ちにくい。']];
    const B = [`<p>前へは自動で飛びます。上下左右に動いて、風の道のなかを、決まった数だけ周回しよう。ゴールまで1本道のコースもあります。</p><table class="ky"><thead><tr><th></th><th>キーボード</th><th>ゲームパッド</th><th>タッチ</th></tr></thead><tbody>${K.map(r => `<tr><th>${r[0]}</th>${r.slice(1).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="note">${this.touch ? 'アイテムのボタンを下へはらうと、後ろへ投げられます。' : '後ろを見ながらアイテムを使うと、後ろへ投げられます。'}${this.touch ? '' : '<br>設定の「通常レースのマウス操作」を「あり」にすると、ポインターの方へ曲がります。左ボタンでドリフト、右ボタンでアイテム、ホイールを押すと羽ばたきダッシュ、回すとアイテムの入れ替え。'}</p>`, `<div class="tc">${D.map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</div>`, `<div class="itl">${Object.entries(ITEMS).map(([k, i]) => `<div>${ICON[k]}<span><b>${i.name}</b>${i.desc}</span></div>`).join('')}</div><p class="note">ほうき星は、8人なら5位より後ろのときに、どのキャラクターでも出ることがあります。後ろほど出やすく、上位まで上がると早めに切れます。バトルでは出ません。<br>このほかに、キャラクターごとの固有アイテムが1つあります。出やすいアイテムもキャラクターで違います。</p>`, `<div class="cg">${STAGES.map(s => `<div>${photo(s)}<span><b>${s.name}</b><em>${s.gim}</em>${s.gimText}</span></div>`).join('')}</div><p class="note">${CUPS.filter(c => c.need).map(c => `「${c.name}」の3コースは、${c.need.map(k => CUPS[k].name).join('・')}のすべてで優勝すると開きます。`).join('<br>')}<br>CPUの強さと速さごとに開き、強いCPUや速いクラスで優勝すると、それより下もまとめて開きます。</p>`, `<p>広い空を自由に飛び回り、アイテムを当て合うモードです。時間切れのときに、いちばん点の多い人が勝ち。</p><div class="tc">${[['ふうせん', '1人3つ。相手のふうせんを1つ割るごとに1点。'], ['全部割られたら', '2点を失い、ふうせん3つで復活する。途中で脱落はしない。'], ['ねらいの輪', '当てられそうな相手に、金色の輪が出る。出ているときに投げると当たりやすい。'], ['体当たり', '羽ばたきダッシュ（羽5枚）か、かぜきり羽の加速中にぶつかると割れる。'], ['後ろへ投げる', '後ろを見ながらアイテムを使うと、追ってくる相手をねらえる。'], ['ふうせんの横取り', '「かすめ風」は、近くの相手のふうせんを1つ自分のものにする。最大5つ。']].map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</div><h3 class="hh">闘技場のしかけ</h3><div class="cg">${ARENAS.map(s => `<div>${photo(s)}<span><b>${s.name}</b><em>${s.gim}</em>${s.gimText}</span></div>`).join('')}</div>`, `<p>曲といっしょに、一本道を1回だけ飛びます。${this.touch ? '画面を指でなぞる' : 'マウスのポインターを動かす'}と、キャラクターがついてきます。</p><div class="tc">${[['輪', '音に合わせて並んでいる。くぐった数がスコア。外側の細い輪が縮んで重なったときがくぐる瞬間。'], ['金色の輪', '曲の大事なところにある。くぐると花火が上がる。'], ['動く輪', 'むずかしいほど増える。拍に合わせてとび移り、くぐる直前に止まる。'], ['赤と白のしかけ', '当たると少しのあいだ動けず、コンボも切れる。ゴールまでの時間は変わらない。'], ['進む速さ', '曲のテンポで決まる。内側と外側のどちらを飛んでも、着く時間は同じ。'], ['やり直し', this.touch ? '一時停止の「はじめから」で、すぐにやり直せる。' : 'Rキーで、すぐにやり直せる。矢印キーやゲームパッドでも飛べる。']].map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</div><p class="note">音が遅れて聞こえるときは、設定の「音のずれ」で合わせられます。</p>`];
    this.html(`<div class="box how"><div class="bh"><h2>あそびかた</h2>${seg('tb', ['操作', '加速のコツ', 'アイテム', 'コースのしかけ', 'バトル', 'リズム'], tab)}</div><div class="scroll">${B[tab]}</div><button class="big a" data-a="b"><span>もどる</span></button></div>`, 'veil'); this.on({ b: () => this.title(), tb: b => { this.how(+b.dataset.i); this.focus(`[data-a=tb][data-i="${b.dataset.i}"]`); } }); if (!tab) this.focus('[data-a=tb]');
  },

  // ---- 設定 ----
  settings(inRace) {
    const s = this.save, row = (k, n, L, d = '') => `<div class="sr"><span>${n}${d ? `<small>${d}</small>` : ''}</span><div class="seg">${L.map(([v, t]) => `<button data-a="v" data-k="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${s[k] === v}">${t}</button>`).join('')}</div></div>`, vol = [[0, 'なし'], [.35, '小'], [.7, '中'], [1, '大']], lv = LEVELS.map((n, i) => [i, n]);
    this.html(`<div class="box set"><h2>設定</h2><div class="scroll"><section><h3>アカウント</h3><button type="button" id="skyLink">Discord連携</button><h3>操作</h3>${row('assist', 'ハンドルアシスト', [[0, 'なし'], [1.1, 'ふつう'], [2.6, '強い']])}${this.touch ? row('sens', '指の感度', [[.75, '低い'], [1, 'ふつう'], [1.35, '高い']], '高いほど、少しの動きで大きく動く') + (document.fullscreenEnabled ? row('full', '全画面', [[true, 'あり'], [false, 'なし']]) : '') : row('mouse', '通常レースのマウス操作', [[false, 'なし'], [true, 'あり']], 'ポインターの方へ曲がる。左でドリフト、右でアイテム')}${row('inv', '上下の操作', [[false, '上で上昇'], [true, '上で下降']])}<h3>音</h3>${row('vol', '全体', vol)}${row('mus', '曲', vol)}${row('se', '効果音', vol)}${row('lag', '音のずれ', [[0, 'なし'], [.05, '小'], [.1, '中'], [.2, '大']], 'リズムで音が遅れて聞こえるとき')}</section><section><h3>画面</h3>${row('gfx', 'グラフィック', lv, '背景や飾りの豪華さ')}${row('res', '画質', lv, '解像度と形の細かさ')}${row('hs', 'レース中の表示', [[.85, '小'], [1, '中'], [1.15, '大']])}${row('flash', '光と集中線', [[true, 'あり'], [false, 'ひかえめ']])}<p class="note">動きが重いときや端末が熱くなるときは、グラフィックか画質を下げてください。</p></section></div><button class="big a" data-a="b"><span>もどる</span></button></div>`, 'veil');
    document.getElementById('skyLink').onclick = skySettings;
    this.on({ v: b => { const k = b.dataset.k; s[k] = JSON.parse(b.dataset.v); this.store(); press(`[data-k=${k}]`, q => q === b); this.audio.mix(s); this.size(); if (this.race) this.race.assist = s.assist; if (k === 'gfx' || k === 'res') setTimeout(() => this.look(), 40); }, b: () => { if (inRace) { this.paused = this.menu = false; if (this.screen === 'race') this.pause(); else ui.innerHTML = ''; } else this.title(); } }); this.focus('[data-k=assist][aria-pressed=true]');
  },
  size() { $('#hud').style.setProperty('--hk', this.save.hs); },
};
