// 画面の流れ：タイトル → キャラ選択 → コース選択 → レース → 結果
import * as THREE from '../lib/three.module.min.js?v=1.15.1';
import { KIND } from './forks.js?v=1.15.1';
import { CHAR, ITEMS } from './chars.js?v=1.15.1';
import { stageOf, keyOf } from './stages.js?v=1.15.1';
import { Race } from './race.js?v=1.15.1';
import { Battle } from './battle.js?v=1.15.1';
import { Rhythm } from './rhythm.js?v=1.15.1';
import { ARENAS } from './arenas.js?v=1.15.1';
import { BASE } from './racer.js?v=1.15.1';
import { Hud, fmt, who } from './hud.js?v=1.15.1';
import { Input } from './input.js?v=1.15.1';
import { Audio } from './audio.js?v=1.15.1';
import { Q, pixels, minPixels } from './quality.js?v=1.15.1';
import { Post } from './post.js?v=1.15.1';
import { menuUI } from './menu.js?v=1.15.1';
import { roomUI } from './room.js?v=1.15.1';
import { rhUI } from './rmenu.js?v=1.15.1';
import { Nav } from './nav.js?v=1.15.1';
import { migrate } from './unlock.js?v=1.15.1';
import { getGhost } from './ghost.js?v=1.15.1';
const $ = s => document.querySelector(s), ui = $('#ui'), KEY = 'zenkai-skyrace';

class App {
  constructor() {
    this.save = Object.assign({ char: 1, stage: 0, cup: 0, lv: 1, cpu: 1, assist: 1.1, inv: false, vol: .7, mus: .7, se: .7, lag: 0, mouse: false, sens: 1, full: true, hs: 1, flash: true, gfx: 1, res: matchMedia('(pointer:coarse)').matches ? 1 : 2, best: {}, ta: {}, ghost: true, arena: 0, btT: 1, bt: {}, mir: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })()); migrate(this.save);
    this.mobile = matchMedia('(pointer:coarse)').matches; this.touch = this.mobile || new URLSearchParams(location.search).has('touch'); document.body.classList.toggle('touch', this.touch); this.audio = new Audio(this.save); this.hud = new Hud(this); this.input = new Input(this); this.nav = new Nav(this, ui); this.size(); this.screen = 'boot'; this.race = null; this.paused = false; this.auto = false; Q.gfx = this.save.gfx; Q.res = this.save.res; this.pr = pixels(devicePixelRatio, this.mobile); this.ft = 16;
    const r = this.r = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' }); r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; this.resize(); addEventListener('resize', () => this.resize());
    this.input.bindTouch($('#touch')); $('#tpause').addEventListener('pointerup', () => this.pause()); $('#rot button').hidden = !document.fullscreenEnabled; $('#rot button').onclick = () => this.full(true); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.screen === 'race' && !this.paused && !this.auto && !this.race?.net) this.pause(); this.audio.ctx?.suspend(); } else { this.audio.ctx?.resume(); if (this.screen === 'title') window.newer?.(); } });
    ui.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.full(); this.audio.init(); this.audio.play(b.classList.contains('a') ? 'ok' : 'ui'); } });
    let l = performance.now(); const f = t => { requestAnimationFrame(f); const dt = Math.min(.05, (t - l) / 1000); l = t; this.frame(dt); }; requestAnimationFrame(f);
  }
  // スマホ（対応しているブラウザ）では、全画面にして横向きに固定する
  full(f) { if (!this.mobile || !document.fullscreenEnabled || document.fullscreenElement || !this.save.full && !f) return; document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => { }); }
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { } }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.hpx = h * this.pr; for (const c of [this.race?.cam, this.show?.cam]) if (c) { c.aspect = w / h; c.updateProjectionMatrix(); } this.race?.fx?.resize(this.hpx, this.race.cam.fov); }
  frame(dt) {
    if (dt > 0 && this.screen === 'race' && !document.hidden) { this.ft += (dt * 1000 - this.ft) * .03; if (this.ft > 21 && this.pr > minPixels(devicePixelRatio, this.mobile) && (this.slowT = (this.slowT || 0) + dt) > (this.ft > 30 ? .7 : 2)) { this.pr *= this.ft > 30 ? .72 : .85; this.slowT = 0; this.ft = 16; this.resize(); } else if (this.ft < 20) this.slowT = 0; }
    if (this.race?.net && !this.auto) this.netStep(); else this.step(dt); this.nav.poll(dt); if (!this.paused || (this.idle = (this.idle || 0) + 1) % 6 === 0) this.draw(); // 一時停止中は描き直しを減らして熱を抑える
  }
  step(dt) {
    const R = this.race, inp = this.input.read(), aim = this.screen === 'race' && !this.paused && !this.auto && !!R && (R.rh || this.save.mouse) && this.input.m.on; if (aim !== this.aimC) document.body.classList.toggle('aim', this.aimC = aim); if (R && R.state !== 'load' && !this.paused && (this.auto ? this.screen !== 'select' && this.screen !== 'room' : this.screen === 'race' || this.screen === 'result')) { const n = dt > .024 ? 2 : 1; for (let i = 0; i < n; i++) { R.update(dt / n, inp); inp.driftP = inp.itemP = inp.swapP = inp.dashP = false; } if (!this.auto) { const h = R.human; if (R.rh) this.hud.rhUpdate(dt, R); else this.hud.update(dt); this.audio.engine(Math.min(1.6, h.v / BASE), h.dr, R.state === 'race' && !h.done && !R.rh); if (R.state === 'race' && h.done && this.screen === 'race' && (this.endT -= dt) < 0) this.results(); } } else this.audio.engine(0, 0, false);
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
  onKey(e) { if (e.code === 'Escape') this.nav.back(); else if (e.code === 'KeyP' && this.screen === 'race') this.pause(); else if (e.code === 'KeyR' && this.race?.rh && (this.screen === 'race' || this.screen === 'result') && !this.menu) this.play(); }

  // ---- レースの準備 ----
  async make(def, lv, ids, me, onP, ros) {
    const tk = this.tk = {}; const old = this.race; this.race = null; old?.dispose(); const R = new (def.rh ? Rhythm : def.arena ? Battle : Race)(this, def, lv); try { await R.build(ids, me, CHAR, onP, ros); } catch (e) { console.error(e); if (this.tk === tk) this.fail(e); return null; } if (this.tk !== tk) { R.dispose(); return null; } this.race = R; R.cam.aspect = innerWidth / innerHeight; R.cam.updateProjectionMatrix(); R.fx.resize(this.hpx, R.cam.fov); return R;
  }
  async start(i) {
    this.auto = false; this.paused = this.solo = false; this.stageI = i; const def = this.bt ? ARENAS[i] : stageOf(i, this.save.mir), me = this.save.char; this.screen = 'load'; this.hud.show(false); this.loading(def); this.audio.music(null); await new Promise(r => setTimeout(r, 60));
    this.ghostData = this.ta && this.save.ghost ? getGhost(keyOf(def) + this.save.lv) : null; const ids = [...this.riv]; ids.splice(this.gp && this.gp.i ? 7 : 5, 0, me); const bar = ui.querySelector('.bar'), R = await this.make(def, this.save.lv, ids, me, k => bar?.style.setProperty('--v', k)); if (R) this.enterRace(R, def);
  }
  enterRace(R, def) {
    try { this.r.compile(R.scene, R.cam); } catch { } this.screen = 'race'; this.endT = 3.2; ui.innerHTML = ''; $('#touch').hidden = !this.touch; this.hud.start(R); this.hud.show(true); this.hud.intro(def, this.nav.dev); this.audio.music(def.song, def.bpm); this.input.pr.clear();
  }
  // ---- レースのできごと ----
  onRace(t, r, a, b) {
    if (this.auto) return; const h = this.hud, S = this.audio, me = r?.human, R = this.race, h2 = R.human, snd = n => me ? S.play(n) : R.sound(n, r.s, r);
    switch (t) {
      case 'count': h.ready(); break; case 'go': h.go(); break;
      case 'boost': if (me && R.state === 'race') S.play('boost'); break; case 'dash': snd('dash'); break; case 'mini': if (me) S.play('mini'); break; case 'drift': if (me) S.play('drift'); break; case 'charge': if (me) S.play('ch' + a); break;
      case 'feather': S.play('feather'); break; case 'box': if (me) S.play('box'); break; case 'got': if (me) S.play('got'); break; case 'use': if (a === 'comet') { snd('comet'); if (me) h.msg('ほうき星！', '無敵で突っ走る'); else h.feed(r, 'がほうき星になった！'); } else if (a !== 'uni') snd('use'); break;
      case 'uni': h.feed(r, `「${r.ch.uni.name}」！`, true); S.play('uni'); if (me) h.cut(r); break; case 'hit': snd('hit'); if (me) { R.trauma = .8; if (a?.ch) h.feed(a, 'に当てられた！'); } else if (a?.human) h.feed(r, 'に当てた！'); break;
      case 'guard': snd('guard'); if (me) h.msg('ふせいだ！'); break; case 'reflect': snd('guard'); break; case 'bump': snd('bump'); if (me) R.trauma = Math.max(R.trauma, a ? .6 : .35); break; case 'knock': S.play('bump'); break; case 'trick': snd('trick'); if (me) h.msg('トリック！'); break; case 'slip': if (me) { S.play('slip'); h.msg('スリップストリーム！'); } break; case 'gust': if (me) { S.play('boost'); h.msg('すり抜け突風！'); } break; case 'leave': if (me) { const ok = r.fuel() || r.rush; h.msg(ok ? '近道だ！' : '失速する！', ok ? '加速で突っ切れ' : '近道は加速がないと進めない', !ok); }; break; case 'short': if (me) { S.play('mini'); h.msg('近道成功！', `${a}m 得した`); } else if (r.rank <= h2.rank + 1) h.feed(r, 'が近道した！'); break; case 'rescue': if (me) h.msg('風の精がコースへ戻してくれた'); break; case 'dash5': if (me) { S.play('boost'); h.msg('羽ばたきダッシュ！'); } break; case 'swapi': if (me) S.play('ui'); break;
      case 'hook': snd('hit'); if (me) h.feed(a, 'に鎖をかけられた！'); break; case 'steal': snd('hit'); if (me) h.feed(a, 'に横取りされた！'); else if (a.human) h.msg(R.bt ? 'ふうせんを横取り！' : b ? `「${b === 'uni' ? r.ch.uni.name : ITEMS[b].name}」を横取り！` : '羽を横取り！'); break; case 'gale': if (me) h.msg('向かい風だ！', '', true); break; case 'heat': if (me) h.msg('熱風にのった！'); break; case 'mallow': snd('boing'); if (me) h.msg('ぽよん！'); break; case 'choco': snd('splat'); if (me) h.msg('チョコまみれ…', '', true); break; case 'skim': if (me) { S.play('boost'); h.msg('すれすれ！ かぼちゃの風！'); } break; case 'hoop': if (me) { S.play('chime'); h.msg('氷の輪をくぐった！'); } break; case 'whirl': if (me) { S.play('boost'); h.msg('つむじにのった！'); } break; case 'volt': if (me) { S.play('chime'); h.msg('稲妻をかわした！'); } break; case 'dango': if (me) { S.play('boost'); h.msg('すれすれ！ だんごの風！'); } break; case 'squash': if (me) h.msg('ぺちゃんこ…', '', true); break; case 'gate': if (me) { S.play('chime'); h.msg('金の扉！ 時が加速！'); } break; case 'late': if (me) { S.play('rewind'); h.msg('時間がゆっくりに…', '', true); } break; case 'hole': if (me) { S.play('chime'); h.msg('光の輪をぬけた！'); } break; case 'under': if (me) { S.play('boost'); h.msg('ぎりぎりセーフ！'); } break; case 'rocket': h.msg('ロケットスタート！'); break; case 'stall': S.play('stall'); h.msg('早すぎた…', '', true); break; case 'wind': if (me) S.play('slip'); break;
      case 'snake': if (me) { S.play('boost'); h.msg('砂へびの橋をくぐった！'); } break; case 'pearl': if (me) { S.play('chime'); h.msg('真珠の加速！'); } break; case 'snap': if (me) h.msg('はさまれた！', '', true); break; case 'drip': if (me) S.play('dr' + Math.min(6, a)); break;
      case 'groove': if (me) { S.play('chime'); S.play('boost'); h.msg('ナイスリズム！'); } break; case 'trace': if (me) S.play('dr' + ((a - 1) % 6 + 1)); break; case 'write': if (me) { S.play('chime'); S.play('boost'); h.msg('書きあげた！', '線をなぞって大加速'); } break; case 'page': if (me) { S.play('boost'); h.msg('ページの風！'); } break;
      case 'papercut': if (me) h.msg('本にぶつかった！', '', true); break; case 'gleam': if (me) { S.play('chime'); S.play('boost'); h.msg('きらめきの加速！'); } break; case 'bonk': if (me) h.msg('鏡にはね返された！', '', true); break;
      case 'smash': snd('bigboom'); if (me) { S.play('boost'); h.msg('つみきをこわした！', '勢いのまま大加速'); } break; case 'peek': if (me) S.play('mini'); break; case 'crash': if (me) h.msg('つみきにぶつかった！', '加速していれば、こわして進める', true); break; case 'flip': if (me) { S.play('chime'); S.play('boost'); h.msg('打ち出された！'); } break; case 'flop': if (me) h.msg('フリッパーにつかえた…', '緑に光る側へ', true); break;
      case 'warp': if (me) { S.play('chime'); S.play('boost'); h.msg('ワープ！', `${a}m 先へ`); } break; case 'dodge': if (me) { S.play('boost'); h.msg('すき間をぬけた！'); } break; case 'chomp': if (me) h.msg('ドットの魔物にぶつかった！', '', true); break;
      case 'key': if (me) { S.play('got'); h.msg('鍵を手に入れた！', '次の扉がひらく'); } break; case 'unlock': if (me) { S.play('chime'); S.play('boost'); h.msg('扉がひらいた！', '鍵を使って大加速'); } break; case 'locked': if (me) h.msg('扉がしまっている…', '鍵がない時は、両わきを通ろう', true); break; case 'pressed': if (me) h.msg('ピストンにはじかれた！', '', true); break; case 'graze': if (me) { S.play('boost'); h.msg('ぎりぎりセーフ！'); } break;
      case 'stage': if (me) { S.play('chime'); h.msg('幕をくぐった！'); } break; case 'wrapped': if (me) h.msg('幕にくるまれた…', '', true); break; case 'clap': if (me) { S.play('chime'); S.play('boost'); h.msg('拍手かっさい！', '光をあびて大加速'); } break;
      case 'fork': if (me) { const k = KIND[a.type], d = { r: '右', l: '左', u: '上', d: '下' }[a.side]; S.play('mini'); h.msg(`分かれ道！ ${d}は${k.name}`, b ? `いま持っているもので突破できる！` : `${k.how}道。今は${{ r: '左', l: '右', u: '下', d: '上' }[a.side]}の「いつもの道」が安全`, !b); } break;
      case 'forkin': if (me) { S.play('ch2'); h.msg(KIND[a.type].name, KIND[a.type].hint); } else if (R.human.br === r.br || Math.abs(r.rank - h2.rank) < 2) h.feed(r, `が${KIND[a.type].name}に入った`); break;
      case 'forkout': if (me) { if (b > .6 && r.fkMiss < 2) { S.play('chime'); S.play('boost'); h.msg('突破！', `${b.toFixed(1)}秒 得した`); } else h.msg('ぬけた！'); } break;
      case 'smashS': S.play('chime'); h.msg('結晶をこわした！'); break; case 'sealgo': if (me) S.play('boost'); break; case 'forkfit': if (me) { S.play('chime'); S.play('boost'); h.msg('穴をぬけた！', '神わざ！'); } break; case 'sealbonk': if (me) h.msg('結晶にぶつかった！', '攻撃アイテムか、動く穴で突破', true); break;
      case 'netguard': if (me) { S.play('guard'); S.play('boost'); h.msg('雷をはじいた！'); } break; case 'netbonk': if (me) h.msg('びりびり…！', '守りのアイテムか、動く穴で突破', true); break;
      case 'gustin': if (me) h.msg('逆風で失速！', '加速アイテム、羽、緑の輪で進もう', true); break; case 'gring': if (me) S.play('dr3'); break;
      case 'lull': if (me) { S.play('chime'); h.msg('番人が眠った！', 'いまのうちに進もう'); } break; case 'caught': if (me) h.msg('見つかった！', 'じゃまアイテムで眠らせるか、目を閉じた時に', true); break; case 'blink': if (me) { S.play('chime'); S.play('boost'); h.msg('見られずにぬけた！', '神わざ！'); } break;
      case 'nectar': if (me) { S.play('boost'); h.msg('巣の門をぬけた！'); } break; case 'sticky': if (me) h.msg('みつでべたべた…', '', true); break; case 'bee': if (me) h.msg('はちにさされた！', '', true); break; case 'snip': if (me) { S.play('chime'); S.play('boost'); h.msg('はさみをくぐった！'); } break; case 'snipped': if (me) h.msg('ちょきん！', 'はさみに当たった', true); break; case 'tsuru': if (me) h.msg('折り鶴にぶつかった！', '', true); break;
      case 'hanabi': if (me) { S.play('chime'); S.play('boost'); h.msg('たまや！', '花火の中をぬけて大加速'); } break; case 'burnt': if (me) h.msg('花火にふれた！', '', true); break; case 'nezu': if (me) h.msg('ねずみ花火に当たった！', '', true); break;
      case 'awa': if (me) { S.play('chime'); S.play('boost'); h.msg('シャボンにつつまれた！', '少しの間まもられる'); } break; case 'awapop': if (me) h.msg('シャボンがはじけた！', '', true); break; case 'ahiru': if (me) h.msg('アヒルにぶつかった！', '', true); break; case 'jishaku': if (me) { S.play('chime'); S.play('boost'); h.msg('流れに乗った！'); } break; case 'pitari': if (me) h.msg('じしゃくにくっついた！', '赤い時は離れて飛ぼう', true); break; case 'tetsu': if (me) h.msg('鉄の玉に当たった！', '', true); break;
      case 'laser': if (me) { S.play('chime'); S.play('boost'); h.msg('すき間をぬけた！'); } break; case 'biri': if (me) h.msg('レーザーにふれた！', '', true); break; case 'drone': if (me) h.msg('ドローンに当たった！', '', true); break;
      case 'kasa': if (me) { S.play('chime'); S.play('boost'); h.msg('傘をくぐった！'); } break; case 'kasahit': if (me) h.msg('傘にはね返された！', '閉じている間にくぐろう', true); break; case 'kaeru': if (me) h.msg('かえるにぶつかった！', '', true); break; case 'ryu': if (me) { S.play('chime'); S.play('boost'); h.msg('竜の息をかわした！'); } break; case 'ryuhit': if (me) h.msg('竜の息をあびた！', '火のない側へよけよう', true); break; case 'koryu': if (me) h.msg('子竜にぶつかった！', '', true); break;
      case 'swing': if (me) { S.play('chime'); S.play('boost'); h.msg('重力で大加速！'); } break; case 'suikomi': if (me) h.msg('ブラックホールにつかまった！', 'まん中にふれないように', true); break; case 'ryusei': if (me) h.msg('流れ星に当たった！', '', true); break;
      case 'splash': if (me) { S.play('boost'); h.msg('水のカーテンをぬけた！'); } break; case 'soak': if (me) h.msg('滝にのまれた…', '', true); break; case 'kite': if (me) h.msg('たこにからまった！', '', true); break; case 'orb': if (me) h.msg('銀の玉にぶつかった！', '', true); break;
      case 'squeeze': if (me) { S.play('chime'); S.play('boost'); h.msg('しぼりたて！', 'しずくを集めて大加速'); } break; case 'sour': if (me) h.msg('すっぱい！', '', true); break; case 'juice': if (me) { S.play('boost'); h.msg('果汁の風！'); } break;
      case 'rewind': snd('rewind'); if (me) h.msg('時間が巻き戻る…！', '', true); break; case 'freeze': snd('freeze'); if (me) h.msg('時が止まった！'); break; case 'swap': if (a.human) h.msg(`${who(r)}と入れ替わった！`); break; case 'drop': if (a.human) h.msg('上から落ちてくる！', '', true); break;
      case 'pop': if (me) h.msg(`のこり${r.bal}つ`, a?.ch && a !== r ? '' : 'ふうせんが割れた', true); else if (a?.human) h.msg('+1点', 'ふうせんを割った！'); break; case 'back': if (me) h.msg('復活！'); break; case 'last': S.play('final'); S.fast = 1.12; h.msg('のこり30秒！'); break;
      case 'fall': if (me) { S.play('fall'); h.msg('ぜんぶ割られた…', b ? `${b}点を失った` : '', true); } else { if (a?.human) { S.play('trick'); h.msg('+1点', 'ぜんぶ割った！'); } h.feed(r, 'がぜんぶ割られた'); } break;
      case 'lap': if (me) { const L = r.laps ||= [], lt = R.time - L.reduce((x, y) => x + y, 0); if (L.length < R.laps) L.push(lt); r.lapS = fmt(lt); if (R.ta) { const d = h.board(); if (d) r.lapS += `　ベストより ${d}`; } } if (me && a <= R.laps) { const w = R.def.open ? '区間' : '周目'; if (a === R.laps) { h.msg(R.def.open ? 'さいごの区間！' : 'ファイナルラップ！', `${a - 1}${w} ${r.lapS}`); S.play('final'); S.fast = 1.12; } else { h.msg(`${a}${w}`, `${a - 1}${w} ${r.lapS}`); S.play('lap'); } } break; case 'finish': if (me) { S.play('finish'); S.music(null); h.msg(R.bt ? 'タイムアップ！' : R.ta ? 'ゴール！' : r.rank === 1 ? '1位でゴール！' : `${r.rank}位でゴール`); } break;
    }
  }
}
Object.assign(App.prototype, menuUI, roomUI, rhUI);
const app = window.__app = new App(), inv = new URLSearchParams(location.search).get('room'); app.title(); if (/^\d{5}$/.test(inv || '')) app.online('', inv);
