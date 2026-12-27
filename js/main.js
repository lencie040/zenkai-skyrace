// 画面の流れ：タイトル → キャラ選択 → コース選択 → レース → 結果
import * as THREE from 'three';
import { CHARS, CHAR, STAT_NAMES, ITEMS, ICON } from './chars.js';
import { STAGES, CUPS } from './stages.js';
import { Track } from './track.js';
import { Race } from './race.js';
import { CLASSES, CPUS, BASE } from './racer.js';
import { CharModel, loadChar, TOON } from './model.js';
import { Hud, fmt, esc } from './hud.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Q, LEVELS, pixels, minPixels } from './quality.js';
import { Post } from './post.js';
import { roomUI } from './room.js';
const $ = s => document.querySelector(s), ui = $('#ui'), KEY = 'zenkai-skyrace', PTS = [15, 12, 10, 8, 6, 4, 2, 1];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

class App {
  constructor() {
    this.save = Object.assign({ char: 1, stage: 0, cup: 0, lv: 1, cpu: 1, assist: 1.1, inv: false, vol: .7, flash: true, gfx: 1, res: 2, best: {} }, (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })());
    this.mobile = matchMedia('(pointer:coarse)').matches; this.touch = this.mobile || new URLSearchParams(location.search).has('touch'); document.body.classList.toggle('touch', this.touch); this.audio = new Audio(this.save); this.hud = new Hud(this); this.input = new Input(this); this.screen = 'boot'; this.race = null; this.paused = false; this.auto = false; Q.gfx = this.save.gfx; Q.res = this.save.res; this.pr = pixels(devicePixelRatio, this.mobile); this.ft = 16;
    const r = this.r = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' }); r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; this.resize(); addEventListener('resize', () => this.resize());
    this.input.bindTouch($('#touch')); $('#tpause').onclick = () => this.pause(); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.screen === 'race' && !this.paused && !this.auto && !this.race?.net) this.pause(); this.audio.ctx?.suspend(); } else this.audio.ctx?.resume(); });
    ui.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.audio.init(); this.audio.play(b.classList.contains('a') ? 'ok' : 'ui'); } });
    let l = performance.now(); const f = t => { requestAnimationFrame(f); const dt = Math.min(.05, (t - l) / 1000); l = t; this.frame(dt); }; requestAnimationFrame(f);
  }
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { } }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.hpx = h * this.pr; for (const c of [this.race?.cam, this.show?.cam]) if (c) { c.aspect = w / h; c.updateProjectionMatrix(); } this.race?.fx?.resize(this.hpx, this.race.cam.fov); }
  frame(dt) {
    if (dt > 0 && this.screen === 'race' && !document.hidden) { this.ft += (dt * 1000 - this.ft) * .03; if (this.ft > 21 && this.pr > minPixels(devicePixelRatio, this.mobile) && (this.slowT = (this.slowT || 0) + dt) > 2) { this.pr *= .85; this.slowT = 0; this.ft = 16; this.resize(); } else if (this.ft < 20) this.slowT = 0; }
    if (this.race?.net && !this.auto) this.netStep(); else this.step(dt); if (!this.paused || (this.idle = (this.idle || 0) + 1) % 6 === 0) this.draw(); // 一時停止中は描き直しを減らして熱を抑える
  }
  step(dt) {
    const R = this.race, inp = this.input.read(); if (R && R.state !== 'load' && !this.paused && (this.auto ? this.screen !== 'select' && this.screen !== 'room' : this.screen === 'race' || this.screen === 'result')) { const n = dt > .024 ? 2 : 1; for (let i = 0; i < n; i++) { R.update(dt / n, inp); inp.driftP = inp.itemP = inp.swapP = inp.dashP = false; } if (!this.auto) { this.hud.update(dt); const h = R.human; this.audio.engine(Math.min(1.6, h.v / BASE), h.dr, R.state === 'race' && !h.done); if (R.state === 'race' && h.done && this.screen === 'race' && (this.endT -= dt) < 0) this.results(); } } else this.audio.engine(0, 0, false);
    if (this.show && this.screen === 'select') this.turn(dt);
  }
  draw() { if (this.screen === 'select' && this.show) this.r.render(this.show.scene, this.show.cam); else if (this.race && this.race.state !== 'load' && this.screen !== 'room') this.shot(this.race.scene, this.race.cam); }
  // 最高のときは、光のにじみなどの仕上げを通して描く
  shot(sc, cam) {
    if (Q.gfx < 3) { if (this.post) { this.post.dispose(); this.post = null; } this.r.setRenderTarget(null); this.r.render(sc, cam); return; }
    const R = this.race, P = this.post ||= new Post(this.r), b = R.def.th.bloom, h = R.human, q = this.save.flash ? 1 : .5; this.r.shadowMap.autoUpdate = false; if ((this.shN = (this.shN || 0) + 1) % 3 === 0 || this.shR !== R.world) { this.r.shadowMap.needsUpdate = true; this.shR = R.world; } P.size(innerWidth * this.pr, innerHeight * this.pr); P.render(sc, cam, { th: b[0], k: b[1] * q, sun: R.sunDir, ray: b[2] * q, col: R.sun.color, ab: this.save.flash && R.state === 'race' && (h.bT > 0 || h.star > 0) && !h.done ? .014 : 0 });
  }
  // 設定の切りかえをその場で反映する
  look() {
    const g = Q.gfx !== this.save.gfx, p = Q.res !== this.save.res; Q.gfx = this.save.gfx; Q.res = this.save.res; this.pr = pixels(devicePixelRatio, this.mobile); this.ft = 16; this.slowT = 0; this.resize(); const R = this.race; if (R && R.state !== 'load') { if (g || p) R.view(); if (p) R.lod(); }
  }
  onKey(e) { if (e.code === 'Escape' || e.code === 'KeyP') { if (this.screen === 'race') this.pause(); } }

  // ---- 画面 ----
  html(h, c) { ui.innerHTML = `<div class="${c}">${h}</div>`; $('#touch').hidden = true; return ui.firstChild; }
  on(m) { for (const k in m) ui.querySelectorAll(`[data-a="${k}"]`).forEach(b => b.onclick = () => m[k](b)); }
  async title() {
    this.screen = 'title'; this.gp = null; this.hud.show(false); this.paused = false; this.html(`<h1>全界<br>スカイ<em>レース</em></h1><p>飛べるなら、空がぜんぶコースになる。</p><div class="m"><button class="big a" data-a="gp">グランプリ</button><button class="big" data-a="one">1レース</button><button class="big" data-a="on">オンライン対戦</button><button class="big" data-a="how">あそびかた</button><button class="big" data-a="set">設定</button></div><span class="ver">Ver.0.5　登場キャラクター：天鳥界図鑑</span>`, 'scr title');
    this.on({ gp: () => { this.mode = 'gp'; this.select(); }, one: () => { this.mode = 'one'; this.select(); }, on: () => this.online(), how: () => this.how(), set: () => this.settings() }); ui.querySelector('.a').focus({ preventScroll: true }); this.audio.music(0, 118);
    if (!this.race || !this.auto) { this.auto = true; const q = Math.floor(Math.random() * STAGES.length), ids = CHARS.map(c => c.id).sort(() => Math.random() - .5).slice(0, 4); const R = await this.make(STAGES[q], 1, ids, ids[0]); if (R && this.auto) { R.introT = 9; R.state = 'race'; R.human.boost(1); } }
  }
  async make(def, lv, ids, me, onP, ros) {
    const tk = this.tk = {}; const old = this.race; this.race = null; old?.dispose(); const R = new Race(this, def, lv); try { await R.build(ids, me, CHAR, onP, ros); } catch (e) { console.error(e); if (this.tk === tk) this.fail(e); return null; } if (this.tk !== tk) { R.dispose(); return null; } this.race = R; R.cam.aspect = innerWidth / innerHeight; R.cam.updateProjectionMatrix(); R.fx.resize(this.hpx, R.cam.fov); return R;
  }
  fail(e) { this.html(`<div class="box"><h2>読みこめませんでした</h2><p>通信の状態をたしかめて、もう一度お試しください。</p><div class="row"><button class="big a" data-a="t">タイトルへ</button></div></div>`, 'veil'); this.on({ t: () => { this.auto = false; this.title(); } }); }

  select() {
    this.screen = 'select'; this.html(`<div class="hd"><button class="bk" data-a="b">もどる</button><h2>キャラクターを選ぼう</h2></div><div class="roster">${CHARS.map(c => `<button class="rc" data-a="c" data-id="${c.id}" style="--c:${c.col}" aria-pressed="false" aria-label="${c.title} ${c.name}"><img src="assets/icon/${c.id}.webp" alt=""></button>`).join('')}</div><div class="info"></div>`, 'scr sel'); this.on({ b: () => { this.title(); }, c: b => this.pick(+b.dataset.id) });
    if (!this.show) { const s = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff3dc', 3.1); sun.position.set(-2, 5, 6); s.add(sun, new THREE.HemisphereLight('#e6f0ff', '#b9b0e0', 1.9)); s.background = new THREE.Color('#8fd0ff'); const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, .1, 50), d = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.12, .1, 48), new THREE.MeshBasicMaterial({ color: '#ffffff' })); d.position.y = -.1; s.add(d); const d2 = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.2, .08, 48), new THREE.MeshBasicMaterial({ color: '#ffd34d' })); d2.position.y = -.17; s.add(d2); this.show = { scene: s, cam, a: 0, d2, sun: V(-2, 5, 6).normalize() }; }
    this.pick(this.save.char);
  }
  async pick(id) {
    const c = CHAR[id] || CHARS[0]; this.save.char = c.id; this.store(); ui.querySelectorAll('.rc').forEach(b => b.setAttribute('aria-pressed', +b.dataset.id === c.id)); const I = ui.querySelector('.info'); if (!I) return; I.style.setProperty('--c', c.col);
    I.innerHTML = `<div class="nm"><small>${c.title}</small><b>${c.name}</b><span class="el">${[...c.el].map(e => `<img src="assets/el/${e}.svg" alt="">`).join('')}</span></div><p>${c.style}</p><div class="st">${STAT_NAMES.map((n, i) => `<span>${n}</span><i style="--v:${c.st[i]}"></i>`).join('')}</div><div class="uni"><span class="ic"><img src="assets/icon/${c.id}.webp" alt=""></span><b>${c.uni.name}</b><span>${c.uni.desc}</span></div><div class="pl">${c.pool.map(i => `<span title="${ITEMS[i].name}">${ICON[i]}</span>`).join('')}</div><button class="big a" data-a="go">これで飛ぶ</button>`; this.on({ go: () => this.stage() });
    const S = this.show; S.want = c.id; S.d2.material.color.set(c.col); S.scene.background.set(c.col).lerp(new THREE.Color('#ffffff'), .55); try { const d = await loadChar(c.id); if (S.want !== c.id) return; S.m?.dispose(); S.m = new CharModel(d, 0, c.col2); S.scene.add(S.m.root); S.t = 0; } catch (e) { console.error(e); }
  }
  turn(dt) { const S = this.show, A = innerWidth / innerHeight, m = S.m, moc = m?.kind === 'mochi'; S.a += dt * .55; TOON.uTime.value += dt; const h = moc ? .95 : 1.75; S.cam.position.set(0, h * .62, h * (A < 1.4 ? 4.6 : 4)); S.cam.lookAt(0, h * .32, 0); S.cam.setViewOffset(innerWidth, innerHeight, innerWidth * .22, 0, innerWidth, innerHeight); S.cam.updateMatrixWorld(); TOON.uSunV.value.copy(S.sun).transformDirection(S.cam.matrixWorldInverse); if (m) { S.t += dt; m.root.rotation.y = Math.sin(S.a) * .75; m.root.position.y = .1 + .05 * Math.sin(S.a * 3); m.update(dt, { w: { [S.t < 1.1 ? 'cheer' : 'hover']: 1 }, speed: .08, steer: 0, flap: 5, amp: .3, face: S.t < 1.1 ? 'happy' : null }); } }

  path(def) { const t = new Track(def), P = t.P; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of P) { a = Math.min(a, -p.x); b = Math.max(b, -p.x); c = Math.min(c, -p.z); d = Math.max(d, -p.z); } const m = 60; return `<svg viewBox="${a - m} ${c - m} ${b - a + m * 2} ${d - c + m * 2}"><path d="M${P.filter((_, i) => i % 3 === 0).map(p => `${-p.x | 0} ${-p.z | 0}`).join('L')}Z" fill="none" stroke="#1c2350" stroke-width="44" stroke-linejoin="round"/><path d="M${P.filter((_, i) => i % 3 === 0).map(p => `${-p.x | 0} ${-p.z | 0}`).join('L')}Z" fill="none" stroke="#fff" stroke-width="24" stroke-linejoin="round"/></svg>`; }
  stage() {
    const gp = this.mode === 'gp', cup = i => CUPS.findIndex(c => c.st.includes(i)), on = i => gp ? cup(i) === this.save.cup : i === this.save.stage, lvb = `<div class="seg"><span>速さ</span>${CLASSES.map((c, i) => `<button data-a="lv" data-i="${i}" aria-pressed="${i === this.save.lv}">${c.name}</button>`).join('')}</div><div class="seg"><span>CPU</span>${CPUS.map((c, i) => `<button data-a="cpu" data-i="${i}" aria-pressed="${i === this.save.cpu}">${c.name}</button>`).join('')}</div>`; if (gp) { this.screen = 'title'; } this.screen = 'stage';
    this.html(`<div class="hd"><button class="bk" data-a="b">もどる</button><h2>${gp ? 'グランプリ：3コースを続けて飛ぶ杯を選ぼう' : 'コースを選ぼう'}</h2></div><div class="cards">${STAGES.map((s, i) => `<button class="sc" data-a="s" data-i="${i}" aria-pressed="${on(i)}" title="しかけ「${s.gim}」：${s.gimText}" style="--a:${s.th.sky[0]};--b:${s.th.sky[1]};--d:${s.th.sky[2]}"><span class="tx"><b>${gp ? `<i>${CUPS[cup(i)].name}　${CUPS[cup(i)].st.indexOf(i) + 1}</i>` : ''}${s.name}</b><small>${s.sub}</small><small class="gm"><em>${s.gim}</em>${s.gimText}</small><small>${this.save.best[s.id + this.save.lv] ? 'ベスト ' + fmt(this.save.best[s.id + this.save.lv]) : 'まだ記録なし'}</small></span>${this.path(s)}</button>`).join('')}</div><div class="opt"><div class="segs">${lvb}</div><button class="big a" data-a="go">スタート</button></div>`, 'scr stg');
    this.on({ b: () => this.select(), lv: b => { this.save.lv = +b.dataset.i; this.store(); this.stage(); }, cpu: b => { this.save.cpu = +b.dataset.i; this.store(); ui.querySelectorAll('[data-a=cpu]').forEach(q => q.setAttribute('aria-pressed', q === b)); }, s: b => { const i = +b.dataset.i; if (gp) this.save.cup = cup(i); else this.save.stage = i; this.store(); ui.querySelectorAll('.sc').forEach(q => q.setAttribute('aria-pressed', on(+q.dataset.i))); }, go: () => { const me = this.save.char, riv = CHARS.map(c => c.id).filter(i => i !== me).sort(() => Math.random() - .5).slice(0, 7); this.gp = gp ? { i: 0, cup: this.save.cup, riv, pt: Object.fromEntries([me, ...riv].map(i => [i, 0])) } : null; this.riv = riv; this.start(gp ? CUPS[this.save.cup].st[0] : this.save.stage); } });
  }
  async start(i) {
    this.auto = false; this.paused = this.solo = false; this.stageI = i; const def = STAGES[i], me = this.save.char; this.screen = 'load'; this.hud.show(false); this.loading(def); this.audio.music(null); await new Promise(r => setTimeout(r, 60));
    const ids = [...this.riv]; ids.splice(this.gp && this.gp.i ? 7 : 5, 0, me); const bar = ui.querySelector('i'), R = await this.make(def, this.save.lv, ids, me, k => bar.style.setProperty('--v', k)); if (R) this.enterRace(R, def);
  }
  loading(def) { this.html(`<b>${def.name}</b><span>${def.sub}</span><span>しかけ「${def.gim}」：${def.gimText}</span><i></i>`, 'load'); }
  enterRace(R, def) {
    try { this.r.compile(R.scene, R.cam); } catch { } this.screen = 'race'; this.endT = 3.2; ui.innerHTML = ''; $('#touch').hidden = !this.touch; this.hud.start(R); this.hud.show(true); this.hud.msg(def.name); this.audio.music(def.song, def.bpm); this.input.pr.clear();
  }
  pause() {
    if (this.screen !== 'race' || this.race?.human.done) return; if (this.race.net) return this.netMenu(); if (this.paused) { this.paused = false; ui.innerHTML = ''; $('#touch').hidden = !this.touch; return; } this.paused = true; this.html(`<div class="box" style="width:min(92vw,26em)"><h2>一時停止</h2><button class="big a" data-a="r">続ける</button>${this.solo ? '' : '<button class="big" data-a="a">はじめから</button>'}<button class="big" data-a="s">設定</button><button class="big" data-a="t">タイトルへ</button></div>`, 'veil'); this.on({ r: () => this.pause(), a: () => this.start(this.stageI), s: () => this.settings(true), t: () => this.title() }); if (this.touch) $('#touch').hidden = true;
  }
  best(t) { const R = this.race, k = R.def.id + R.lv, nb = !this.save.best[k] || t < this.save.best[k]; if (nb) { this.save.best[k] = t; this.store(); } return nb; }
  results() {
    if (this.race.net) return this.netResults(); const R = this.race, me = R.human; this.screen = 'result'; this.hud.show(false); const L = R.order.map(r => { if (!r.done) { const left = R.laps * R.track.L - r.prog; r.est = R.time + left / (r.top * 1.02); } return r; }); const T = r => r.done ? r.time : r.est; L.sort((a, b) => T(a) - T(b)); const nb = me.done && this.best(me.time), rank = L.indexOf(me); if (this.gp) L.forEach((r, i) => this.gp.pt[r.ch.id] += PTS[i]);
    const last = this.gp && this.gp.i >= 2, row = (id, i, a, b, nm) => `<li class="${id === me.ch.id && (!nm || nm === me.name) ? 'me' : ''}" style="--c:${CHAR[id].col}"><b>${i + 1}</b><img src="assets/icon/${id}.webp" alt=""><span>${nm ? esc(nm) : CHAR[id].name}<small> ${nm ? CHAR[id].name : CHAR[id].title}</small></span><span>${a}</span><span>${b}</span></li>`;
    this.html(`<div class="res"><h2>${rank ? `${rank + 1}位でゴール` : '1位でゴール！'}</h2>${nb ? '<p>ベストタイム更新！</p>' : ''}<ol>${L.map((r, i) => row(r.ch.id, i, fmt(T(r)), this.gp ? `+${PTS[i]}` : '', r.name)).join('')}</ol><div class="row">${this.gp ? `<button class="big a" data-a="n">${last ? '総合結果へ' : '順位表を見る'}</button>` : this.solo ? '<button class="big a" data-a="t">タイトルへ</button>' : `<button class="big a" data-a="a">もう一度</button><button class="big" data-a="s">コース選択</button><button class="big" data-a="t">タイトルへ</button>`}</div></div>`, 'scr');
    this.on({ a: () => this.start(this.stageI), s: () => this.stage(), t: () => this.title(), n: () => { const O = Object.entries(this.gp.pt).sort((a, b) => b[1] - a[1]), p = O.findIndex(o => +o[0] === me.ch.id); this.html(`<div class="res"><h2>${last ? CUPS[this.gp.cup].name + (p ? ` 総合${p + 1}位` : ' 優勝！') : `総合順位（${this.gp.i + 1}/3）`}</h2><ol>${O.map(([id, v], i) => row(+id, i, '', v + '点')).join('')}</ol><div class="row"><button class="big a" data-a="x">${last ? 'タイトルへ' : '次のコースへ'}</button></div></div>`, 'scr'); if (last && !p) this.audio.play('finish'); this.on({ x: () => { if (last) this.title(); else { this.gp.i++; this.start(CUPS[this.gp.cup].st[this.gp.i]); } } }); ui.querySelector('.a').focus({ preventScroll: true }); } }); ui.querySelector('.a').focus({ preventScroll: true });
  }
  how() {
    this.html(`<div class="box"><h2>あそびかた</h2><p>前へは自動で飛びます。上下左右に動いて、風の道のなかを3周しよう。</p><div class="keys">
      <span><kbd>← →</kbd><kbd>A D</kbd></span><span>曲がる</span><span><kbd>↑ ↓</kbd><kbd>W S</kbd></span><span>上がる・下がる</span><span><kbd>Space</kbd><kbd>Shift</kbd></span><span>曲がりながら押し続けてドリフト。青、橙、紫とたまり、離すとターボ</span><span><kbd>E</kbd><kbd>Z</kbd><kbd>Enter</kbd></span><span>アイテムを使う（後ろを見ながらだと後ろへ）</span><span><kbd>Q</kbd><kbd>C</kbd></span><span>後ろを見る</span><span><kbd>R</kbd><kbd>X</kbd></span><span>持っている2つのアイテムを入れ替える</span><span><kbd>F</kbd><kbd>V</kbd></span><span>羽ばたきダッシュ。羽を5枚使って加速</span><span><kbd>Esc</kbd><kbd>P</kbd></span><span>一時停止</span></div>
      <p>ゲームパッドとタッチでも遊べます。カウントが「1」のときにドリフトボタンを押したままにするとロケットスタート。ピンクの輪をくぐった瞬間にドリフトボタンでトリック加速。前の相手の真後ろにつくと、風よけで加速します。羽は10枚まで集めるほど速くなります。</p><p>緑の矢印と「近道」の門は近道の入口。普段は越えられない風の壁が、そこだけ開いています。中では加速していないと失速するので、かぜきり羽、風乗りマント、羽ばたきダッシュなどを使って突っ切ろう。</p><p>コースごとに固有のしかけがあります。あぶない物も、うまく使えば加速に変わります。グランプリは、3コースを続けて飛ぶ「そらの杯」と「ゆめの杯」の2つです。</p>
      <div class="itl">${Object.entries(ITEMS).map(([k, i]) => `<div>${ICON[k]}<span>${i.name}<br>${i.desc}</span></div>`).join('')}</div><p>このほかに、キャラクターごとの固有アイテムが1つあります。</p><p>「オンライン対戦」では、部屋番号を伝えて8人まで一緒に飛べます。足りないぶんはCPUが入り、強さは部屋主が1人ずつ選べます。</p><div class="row"><button class="big a" data-a="b">もどる</button></div></div>`, 'veil'); this.on({ b: () => this.title() });
  }
  settings(inRace) {
    const s = this.save, seg = (k, L) => `<div class="seg">${L.map(([v, n]) => `<button data-a="v" data-k="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${s[k] === v}">${n}</button>`).join('')}</div>`;
    this.html(`<div class="box"><h2>設定</h2><div class="row"><span>ハンドルアシスト</span>${seg('assist', [[0, 'なし'], [1.1, 'ふつう'], [2.6, '強い']])}</div><div class="row"><span>上下の操作</span>${seg('inv', [[false, '上で上昇'], [true, '上で下降']])}</div><div class="row"><span>音量</span>${seg('vol', [[0, 'なし'], [.35, '小'], [.7, '中'], [1, '大']])}</div><div class="row"><span>画面の光と集中線</span>${seg('flash', [[true, 'あり'], [false, 'ひかえめ']])}</div><div class="row"><span>グラフィック<small>背景や飾りの豪華さ</small></span>${seg('gfx', LEVELS.map((n, i) => [i, n]))}</div><div class="row"><span>画質<small>解像度と形の細かさ</small></span>${seg('res', LEVELS.map((n, i) => [i, n]))}</div><p class="note">動きが重いときや端末が熱くなるときは、どちらかを下げてください。</p><div class="row"><button class="big a" data-a="b">もどる</button></div></div>`, 'veil');
    this.on({ v: b => { const k = b.dataset.k; s[k] = JSON.parse(b.dataset.v); this.store(); this.audio.setVol(s.vol); if (k === 'gfx' || k === 'res') { ui.querySelectorAll(`[data-k=${k}]`).forEach(q => q.setAttribute('aria-pressed', q === b)); setTimeout(() => this.look(), 40); return; } if (this.race) this.race.assist = s.assist; this.settings(inRace); }, b: () => { if (inRace) { this.paused = this.menu = false; if (this.screen === 'race') this.pause(); } else this.title(); } });
  }
  // ---- レースのできごと ----
  onRace(t, r, a, b) {
    if (this.auto) return; const h = this.hud, S = this.audio, me = r?.human, R = this.race, h2 = R.human, snd = n => me ? S.play(n) : R.sound(n, r.s);
    switch (t) {
      case 'boost': if (me && R.state === 'race') S.play('boost'); break; case 'dash': snd('dash'); break; case 'mini': if (me) S.play('mini'); break; case 'drift': if (me) S.play('drift'); break; case 'charge': if (me) S.play('ch' + a); break;
      case 'feather': S.play('feather'); break; case 'box': if (me) S.play('box'); break; case 'got': if (me) S.play('got'); break; case 'use': if (a !== 'uni') snd('use'); break;
      case 'uni': h.feed(r, `「${r.ch.uni.name}」！`, true); S.play('uni'); if (me) h.cut(r); break; case 'hit': snd('hit'); if (me) { R.trauma = .8; if (a?.ch) h.feed(a, 'に当てられた！'); } else if (a?.human) h.feed(r, 'に当てた！'); break;
      case 'guard': snd('guard'); if (me) h.msg('ふせいだ！'); break; case 'reflect': snd('guard'); break; case 'bump': snd('bump'); if (me) R.trauma = Math.max(R.trauma, a ? .6 : .35); break; case 'knock': S.play('bump'); break; case 'trick': snd('trick'); if (me) h.msg('トリック！'); break; case 'slip': if (me) { S.play('slip'); h.msg('スリップストリーム！'); } break; case 'gust': if (me) { S.play('boost'); h.msg('すり抜け突風！'); } break; case 'leave': if (me) h.msg(r.fuel() || r.bT > 0 ? '近道だ！ 加速で突っ切れ！' : '加速がないと失速する！'); break; case 'short': if (me) { S.play('mini'); h.msg(`近道成功！ ${a}m 得した`); } else if (r.rank <= h2.rank + 1) h.feed(r, 'が近道した！'); break; case 'rescue': if (me) h.msg('風の精がコースへ戻してくれた'); break; case 'dash5': if (me) { S.play('boost'); h.msg('羽ばたきダッシュ！'); } break; case 'swapi': if (me) S.play('ui'); break;
      case 'hook': snd('hit'); if (me) h.feed(a, 'に鎖をかけられた！'); break; case 'steal': snd('hit'); if (me) h.feed(a, 'に横取りされた！'); else if (a.human) h.msg(b ? `「${b === 'uni' ? r.ch.uni.name : ITEMS[b].name}」を横取り！` : '羽を横取り！'); break; case 'gale': if (me) h.msg('向かい風だ！'); break; case 'heat': if (me) h.msg('熱風にのった！'); break; case 'mallow': snd('boing'); if (me) h.msg('ぽよん！'); break; case 'choco': snd('splat'); if (me) h.msg('チョコまみれ…'); break; case 'skim': if (me) { S.play('boost'); h.msg('すれすれ！ かぼちゃの風！'); } break; case 'hoop': if (me) { S.play('chime'); h.msg('氷の輪をくぐった！'); } break; case 'rocket': h.msg('ロケットスタート！'); break; case 'stall': S.play('stall'); h.msg('早すぎた…'); break; case 'wind': if (me) S.play('slip'); break;
      case 'rewind': snd('rewind'); if (me) h.msg('時間が巻き戻る…！'); break; case 'freeze': snd('freeze'); if (me) h.msg('時が止まった！'); break; case 'swap': if (a.human) h.msg(`${r.ch.name}と入れ替わった！`); break; case 'drop': if (a.human) h.msg('上から落ちてくる！'); break;
      case 'lap': if (me && a <= R.laps) { if (a === R.laps) { h.msg('ファイナルラップ！'); S.play('final'); S.fast = 1.12; } else { h.msg(`${a}周目`); S.play('lap'); } } break; case 'finish': if (me) { S.play('finish'); S.music(null); h.msg(r.rank === 1 ? '1位でゴール！' : `${r.rank}位でゴール`); } break;
    }
  }
}
Object.assign(App.prototype, roomUI);
const app = window.__app = new App(), inv = new URLSearchParams(location.search).get('room'); app.title(); if (/^\d{5}$/.test(inv || '')) app.online('', inv);
