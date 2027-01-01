// オンライン対戦の画面：入口、部屋、メニュー、結果
import { CHARS, CHAR } from './chars.js?v=1.15.0';
import { STAGES, stageOf, WORLDS, stageW } from './stages.js?v=1.15.0';
import { lockOf, isOpen } from './unlock.js?v=1.15.0';
import { ARENAS } from './arenas.js?v=1.15.0';
import { TIMES } from './battle.js?v=1.15.0';
import { photo, mr } from './menu.js?v=1.15.0';
import { CLASSES, CPUS } from './racer.js?v=1.15.0';
import { Net, why, cleanName } from './net.js?v=1.15.0';
import { esc, fmt, who } from './hud.js?v=1.15.0';
const ui = document.getElementById('ui'), $t = () => document.getElementById('touch');
const opts = (L, v) => L.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join(''), full = c => c.name === 'ルミフィア' || c.name === 'レンシェー' ? `${c.name}（${c.title}）` : c.name;

import {profile,beginRating,finishRating} from './sky-link.mjs?v=1.15.0';
export const roomUI = {
  showRating(n,box){
    if(!box)return
    const update=async(force=false)=>{
      const p=await profile(force)
      if(!box.isConnected||this.net!==n||this.screen!=='room')return
      box.replaceChildren()
      const line=document.createElement('div')
      box.append(line)
      if(p.error){
        line.textContent=p.error==='auth'?'レート戦は設定からDiscord連携':'お題を取得できませんでした'
        const retry=document.createElement('button')
        retry.textContent='再読込'
        retry.onclick=()=>update(true)
        box.append(retry)
        return
      }
      const q=p.task,r=n.room,stage=STAGES[q.stage]
      const time=new Date(p.until).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})
      const ok=!r.mode&&r.stage===q.stage&&r.lv===q.lv&&r.mir===q.mir&&r.cpus.slice(0,8-r.players.length).every(c=>c.lv===q.cpu)
      line.textContent=q.rank+'　'+p.points+' RP　｜　'+time+' まで　'+(ok?'条件一致':'今のお題')
      const desc=document.createElement('div')
      desc.textContent='★'+stage.diff+' '+stage.name+' ・ '+CLASSES[q.lv].name+' ・ CPU '+CPUS[q.cpu].name+' ・ '+(q.mir?'ミラー':'通常')
      box.append(desc)
      if(n.isHost&&!n.racing&&!r.racing){
        const apply=document.createElement('button')
        apply.textContent=ok?'設定済み':'お題を適用'
        apply.style.cssText='background:#192354;color:white;padding:.32em .9em;margin:.3em 0;font:inherit;cursor:pointer'
        apply.disabled=ok
        apply.onclick=()=>{
          if(Date.now()>=p.until)return update(true)
          if(!isOpen(this.save,lockOf(q.stage),0,q.lv)){desc.textContent='この速さでは未解放のコースです';return}
          r.cpus.forEach(c=>c.lv=q.cpu)
          this.rmW=stageW(q.stage)
          n.set({stage:q.stage,lv:q.lv,mir:q.mir,mode:0})
        }
        box.append(apply)
      }
      const rule=document.createElement('small')
      rule.style.display='block'
      rule.textContent='全員連携・人間2人以上で自動判定。1〜4位で加点。'
      box.append(rule)
      clearTimeout(this.ratingTimer)
      this.ratingTimer=setTimeout(()=>{if(box.isConnected)update(true)},Math.max(1000,p.until-Date.now()+300))
    }
    update()
  },

  online(msg = '', code = '') {
    this.screen = 'online'; const on = this.save.on ||= { name: '', cpus: [] };
    this.html(`<div class="box onl"><h2>オンライン対戦</h2>${msg ? `<p class="err" role="alert">${msg}</p>` : ''}<label class="row"><span>なまえ</span><input id="oname" maxlength="10" value="${esc(on.name)}" placeholder="プレイヤー" autocomplete="off" enterkeyhint="done"></label>
      <div class="two"><section><h3>部屋をつくる</h3><p>5けたの部屋番号が出るので、友だちに伝えよう。</p><button class="big a" data-a="mk">つくる</button></section><section><h3>部屋に入る</h3><label><span>部屋番号</span><input id="ocode" inputmode="numeric" maxlength="5" value="${esc(code)}" placeholder="12345" autocomplete="off" enterkeyhint="go"></label><button class="big a" data-a="in">入る</button></section></div>
      <p class="note">8人まで。足りないぶんはCPUが入ります。参加者どうしの端末が直接つながるので、知っている人とだけ遊んでください。</p><div class="row"><button class="big" data-a="b">もどる</button></div></div>`, 'veil');
    const nm = ui.querySelector('#oname'), cd = ui.querySelector('#ocode'), keep = () => { on.name = nm.value.trim() ? cleanName(nm.value) : ''; this.store(); }, num = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/\D/g, '').slice(0, 5);
    nm.onchange = keep; const go = () => { keep(); const c = num(cd.value); if (c.length !== 5) { this.online('部屋番号は5けたの数字です。', c); ui.querySelector('#ocode').focus(); return; } this.enter(c); }; cd.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) go(); };
    this.on({ b: () => this.title(), mk: () => { keep(); this.enter(); }, in: go });
  },
  async enter(code) { // code なし＝部屋をつくる
    const on = this.save.on, n = new Net(this); this.net?.close(); this.net = n; this.html(`<div class="box sm"><h2>${code ? '部屋に入っています…' : '部屋を用意しています…'}</h2><button class="big" data-a="x">やめる</button></div>`, 'veil'); this.on({ x: () => { n.close(); if (this.net === n) this.net = null; this.online('', code); } });
    try { await (code ? n.join(code, on.name, this.save.char) : n.host(on.name, this.save.char, { stage: this.save.stage, lv: this.save.lv, mode: +!!on.mode, mir: +!!this.save.mir, arena: this.save.arena, btT: this.save.btT, cpus: on.cpus })); if (this.net !== n || n.dead) return n.close(); if (this.screen === 'online') this.room(); }
    catch (e) { if (this.net !== n) return; n.close(); this.net = null; if (this.screen === 'online') this.online(why(e), code); }
  },
  // 部屋の中
  room() {
    const n = this.net; if (!n) return this.title(); this.screen = 'room'; this.menu = false; this.hud.show(false); this.audio.music(0, 118); this.tk = {}; this.auto = false; const old = this.race; this.race = null; old?.dispose(); this.drawRoom();
  },
  drawRoom() {
    const n = this.net, R = n.room, H = n.isHost, busy = R.racing || n.racing, cn = 8 - R.players.length, me = R.players.find(p => p.id === n.pid) || R.players[0], used = new Set([...R.players.map(p => p.ch), ...R.cpus.slice(0, cn).map(c => c.ch)]); const seg = (a, L, v) => `<div class="seg">${L.map((s, i) => `<button data-a="${a}" data-i="${i}" aria-pressed="${i === v}"${H && !busy ? '' : ' disabled'}>${s.name}</button>`).join('')}</div>`, shut = i => H && !R.mode && !isOpen(this.save, lockOf(i), 0, R.lv), W = this.rmS === R.stage ? this.rmW ?? stageW(R.stage) : stageW(R.stage), grid = (a, L, v) => `<div class="minic">${L.map((s, i) => a === 'st' && stageW(i) !== W ? '' : `<button data-a="${a}" data-i="${i}" aria-pressed="${i === v}"${a === 'st' && shut(i) ? ' class="no" disabled' : H && !busy ? '' : ' disabled'}>${photo(s)}<span>${s.name}</span></button>`).join('')}</div>`, row = (t, s) => `<div class="rw"><span>${t}</span>${s}</div>`, foc = document.activeElement?.id, top = ui.querySelector('.cfb')?.scrollTop || 0;
    const same = R.cpus.slice(0, cn).every(c => c.lv === R.cpus[0].lv);
    this.html(`<div class="hd"><button class="bk" data-a="b" data-stay>部屋を出る</button><h2>部屋番号 <b class="code">${esc(n.code)}</b></h2><button class="bk" data-a="cp">招待リンクをコピー</button></div>
      <div class="mem"><h3>出場する8人<small>${R.players.length}人＋CPU ${cn}人</small></h3><ol>${R.players.map(p => `<li class="${p === me ? 'me' : ''}" style="--c:${CHAR[p.ch].col}"><img src="assets/icon/${p.ch}.webp" alt=""><b>${esc(p.name)}</b><span>${full(CHAR[p.ch])}</span><em>${p.id === 0 ? '部屋主' : ''}${p === me ? ' あなた' : ''}</em></li>`).join('')}${R.cpus.slice(0, cn).map((c, i) => `<li class="cpu" style="--c:${CHAR[c.ch]?.col}"><img src="assets/icon/${c.ch}.webp" alt=""><b>CPU${i + 1}</b>${H && !busy ? `<select id="c${i}" data-s="ch" data-i="${i}" aria-label="CPU${i + 1}のキャラクター">${opts(CHARS.filter(q => q.id === c.ch || !used.has(q.id)).map(q => [q.id, full(q)]), c.ch)}</select><select id="l${i}" data-s="lv" data-i="${i}" aria-label="CPU${i + 1}の強さ">${opts(CPUS.map((q, k) => [k, q.name]), c.lv)}</select>` : `<span>${full(CHAR[c.ch] || CHARS[0])}</span><em>${CPUS[c.lv].name}</em>`}</li>`).join('')}</ol>${H && !busy && cn > 1 ? `<label class="all">CPUの強さをまとめて変える<select id="all">${same ? '' : '<option selected disabled>ばらばら</option>'}${opts(CPUS.map((q, k) => [k, q.name]), same ? R.cpus[0].lv : -1)}</select></label>` : ''}</div>
      <div class="cfg"><div class="cfb"><div id="rating" style="background:#fff1ba;color:#192354;padding:.65em .85em;border-left:.35em solid #fbbf24;line-height:1.55;margin-bottom:.6em">レートを確認中…</div><h3>あなたのキャラクター</h3><div class="mini">${CHARS.map(c => `<button data-a="c" data-id="${c.id}" style="--c:${c.col}" aria-pressed="${c.id === me.ch}" aria-label="${c.title} ${c.name}"><img src="assets/icon/${c.id}.webp" alt=""></button>`).join('')}</div><p class="sty">${full(CHAR[me.ch])}：${CHAR[me.ch].style}</p>${row('あそびかた', seg('mode', [{ name: 'レース' }, { name: 'バトル' }], R.mode))}${R.mode ? `${row('時間', seg('tm', TIMES.map(t => ({ name: t / 60 + '分' })), R.btT))}<h3>闘技場</h3>${grid('ar', ARENAS, R.arena)}` : `${row('コースの向き', seg('mir', [{ name: 'ふつう' }, { name: 'ミラー（左右逆）' }], R.mir))}${row('速さ', seg('lv', CLASSES, R.lv))}<div class="rw wdr"><h3>コース</h3><div class="seg">${WORLDS.map((s, i) => `<button data-a="wd" data-i="${i}" aria-pressed="${i === W}">${s}</button>`).join('')}</div></div>${grid('st', STAGES.map((_, i) => stageOf(i, R.mir)), R.stage)}`}</div>
      <div class="go">${H ? `<button class="big a" data-a="go"${busy || shut(R.stage) ? ' disabled' : ''}>スタート</button>` : ''}<p role="status">${busy ? '対戦中です。終わるまでお待ちください。' : shut(R.stage) ? 'このコースは、この速さではまだ開いていません。別のコースか速さを選んでください。' : H ? 'そろったらスタート。足りないぶんはCPUが飛びます。' : '部屋主がスタートするのを待っています。'}</p></div></div><div class="toast" aria-live="polite"></div>`, 'scr room');
    this.on({ b: () => this.leave(), cp: b => this.invite(b), wd: b => { this.rmW = +b.dataset.i; this.rmS = R.stage; this.drawRoom(); }, c: b => { this.save.char = +b.dataset.id; this.store(); n.me(+b.dataset.id); }, st: b => { this.save.stage = +b.dataset.i; this.store(); n.set({ stage: +b.dataset.i }); }, lv: b => { this.save.lv = +b.dataset.i; this.store(); n.set({ lv: +b.dataset.i }); }, mode: b => { this.save.on.mode = +b.dataset.i; this.store(); n.set({ mode: +b.dataset.i }); }, ar: b => { this.save.arena = +b.dataset.i; this.store(); n.set({ arena: +b.dataset.i }); }, tm: b => { this.save.btT = +b.dataset.i; this.store(); n.set({ btT: +b.dataset.i }); }, mir: b => { this.save.mir = !!+b.dataset.i; this.store(); n.set({ mir: +b.dataset.i }); }, go: () => { if (!shut(R.stage)) n.start(); } });
    this.showRating(n,ui.querySelector("#rating"));
    const keep = () => { this.save.on.cpus = R.cpus.map(c => c.lv); this.store(); n.sync(); }; ui.querySelectorAll('select[data-s]').forEach(s => s.onchange = () => { R.cpus[+s.dataset.i][s.dataset.s] = +s.value; keep(); }); const all = ui.querySelector('#all'); if (all) all.onchange = () => { R.cpus.forEach(c => { c.lv = +all.value; }); keep(); }; if (foc) document.getElementById(foc)?.focus({ preventScroll: true }); ui.querySelector('.cfb').scrollTop = top;
  },
  onRoom() { if (this.screen === 'room') this.drawRoom(); },
  note(t) { const e = ui.querySelector('.toast'); if (e) setTimeout(() => { const q = ui.querySelector('.toast'); if (q) { q.textContent = t; q.classList.remove('on'); void q.offsetWidth; q.classList.add('on'); } }, 30); },
  async invite() { const u = `${location.origin}${location.pathname}?room=${this.net.code}`; try { await navigator.clipboard.writeText(u); this.note('リンクをコピーしました'); } catch { this.note(`部屋番号は ${this.net.code} です`); } },
  leave() { this.net?.close(); this.net = null; this.menu = false; if (this.race && !this.auto) { const o = this.race; this.race = null; this.tk = {}; o.dispose(); } this.title(); },
  // 部屋主との通信が切れた
  onLost(inRace) { this.net = null; if (inRace && (this.screen === 'race')) { this.solo = true; this.hud.msg('通信が切れました。残りはCPUが飛びます'); if (this.menu) this.netMenu(); return; } if (this.screen === 'result') { this.solo = true; return this.results(); } if (this.screen === 'title' || this.screen === 'online') return; this.tk = {}; const o = this.race; this.race = null; o?.dispose(); this.auto = false; this.title(); this.online('部屋との通信が切れました。'); },

  // ---- レース ----
  async startNet(m) {
    this.net.ratingStart=beginRating(m,this.net.pid);
    this.net.ratingEnd=null;
    const n = this.net, def = m.mode ? ARENAS[m.arena] : stageOf(m.stage, m.mir); this.gp = null; this.ta = this.bt = false; this.menu = this.paused = this.auto = this.solo = false; this.stageI = m.stage; this.screen = 'load'; this.hud.show(false); this.loading(def); this.audio.music(null); await new Promise(r => setTimeout(r, 60)); if (this.net !== n || n.rid !== m.rid) return;
    const bar = ui.querySelector('.bar'), R = await this.make(def, m.lv, m.ros.map(r => r.ch), m.ros.findIndex(r => r.name && r.own === n.pid), k => bar?.style.setProperty('--v', k), m.ros); if (!R) return; if (this.net !== n) { if (this.race === R) { this.race = null; R.dispose(); this.leave(); } return; }
    this.enterRace(R, def); if (n.t0 === null) this.hud.msg('ほかの人を待っています'); n.loaded(); if (n.result) this.results();
  },
  netMenu() { // レースは止めずにメニューだけ出す
    if (this.menu) { this.menu = false; ui.innerHTML = ''; $t().hidden = !this.touch; this.input.pr.clear(); return; } this.menu = true; this.html(`<div class="box sm"><h2>メニュー</h2><p>オンラインでは${this.race?.bt ? 'バトル' : 'レース'}は止まりません。</p><button class="big a" data-a="r">続ける</button><button class="big" data-a="s">設定</button><button class="big" data-a="t">部屋を出る</button></div>`, 'veil'); this.on({ r: () => this.netMenu(), s: () => this.settings(true), t: () => this.leave() });
  },
  onEnd() { if (this.screen === 'race' || this.screen === 'result') { this.menu = false; this.results(); } },
  // オンラインの進行は実際の時計に合わせる。描画が間引かれても（裏の画面、重い端末）、たまったぶんを刻んで追いつく
  netStep() { const t = performance.now(), dt = Math.min(2, (t - (this.simT || t)) / 1000); this.simT = t; if (!this.race?.net || this.race.state === 'load' || dt <= 0) return; const n = Math.ceil(dt / .034); for (let i = 0; i < n && this.race?.net; i++) this.step(dt / n); },
  // バトルの結果。得点は部屋主が最後にそろえたもの
  netBt() {
    const R = this.race, n = R.net, end = n?.result, me = R.human, L = end ? end.map(q => R.racers[q.i]) : R.order; this.screen = 'result'; this.hud.show(false); clearTimeout(this.resT); const k = L.indexOf(me) + 1;
    this.html(`${this.mine(k, 0, null, `<div class="tm"><p><span>得点</span><b>${me.pt}点</b></p><p class="lp"><span>割った数</span><b>${me.pops}</b></p><p class="lp"><span>全部割られた</span><b>${me.falls}回</b></p></div>`)}<div class="res"><h2>${end && k === 1 ? '優勝！' : R.def.name}</h2><ol>${L.map((r, i) => `<li class="${r === me ? 'me' : ''}" style="--c:${r.ch.col};--i:${i}"><b>${i + 1}</b><img src="assets/icon/${r.ch.id}.webp" alt=""><span>${esc(who(r))}<small>${r.name ? r.left ? '途中で抜けました' : r.ch.raceName || r.ch.name : 'CPU・' + CPUS[r.cpuLv].name}</small></span><span>割った数 ${r.pops}</span><em>${r.pt}点</em></li>`).join('')}</ol><div class="row"><button class="big a" data-a="r"${end ? '' : ' disabled'}><span>${end ? '部屋へもどる' : '集計しています'}</span></button><button class="big" data-a="t"><span>部屋を出る</span></button></div></div>`, 'scr rs'); this.on({ r: () => this.room(), t: () => this.leave() });
    if (!end) this.resT = setTimeout(() => { if (this.screen === 'result' && this.race === R && R.net) this.netBt(); }, 700);
  },
  netResults() {
    if (this.race.bt) return this.netBt(); const R = this.race, n = R.net, end = n?.result, me = R.human, first = this.screen !== 'result'; this.screen = 'result'; this.hud.show(false); clearTimeout(this.resT); const L = end ? end.map(q => ({ r: R.racers[q.i], t: q.t, d: q.d })) : R.standings().map(r => ({ r, t: r.done ? r.time : r.est, d: r.done })), i = L.findIndex(q => q.r === me); if (first) { this.newB = null; if (me.done) this.best(me.time); }
    const t0 = L[0].d ? L[0].t : 0; this.html(`${this.mine(i + 1, me.done ? me.time : 0, me.laps)}<div class="res"><h2>${!me.done ? 'タイムアップ' : R.def.name + mr(R.def)}</h2><ol>${L.map((q, k) => `<li class="${q.r === me ? 'me' : ''}" style="--c:${q.r.ch.col};--i:${k}"><b>${k + 1}</b><img src="assets/icon/${q.r.ch.id}.webp" alt=""><span>${esc(who(q.r))}<small>${q.r.name ? q.r.left ? '途中で抜けました' : q.r.ch.raceName || q.r.ch.name : 'CPU・' + CPUS[q.r.cpuLv].name}</small></span><span>${q.d ? k && t0 ? '+' + (q.t - t0).toFixed(2) : fmt(q.t) : end ? 'ゴールならず' : '飛行中'}</span></li>`).join('')}</ol><div class="row"><button class="big a" data-a="r"${end ? '' : ' disabled'}><span>${end ? '部屋へもどる' : 'みんなを待っています'}</span></button><button class="big" data-a="t"><span>部屋を出る</span></button></div></div>`, 'scr rs'); this.on({ r: () => this.room(), t: () => this.leave() });
    if(end && n.ratingStart){
      const line=document.createElement('p')
      line.className='sub'
      line.textContent='レート集計中…'
      ui.querySelector('.res h2').after(line)
      n.ratingEnd ||= finishRating(n.ratingStart,n.cfg.match,end.map(q=>q.i))
      n.ratingEnd.then(text=>{line.textContent=text;if(this.screen==='room'&&this.net===n)this.showRating(n,ui.querySelector('#rating'))})
    }
    if (!end) this.resT = setTimeout(() => { if (this.screen === 'result' && this.race === R && R.net) this.netResults(); }, 700);
  },
};
