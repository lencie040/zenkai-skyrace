const algorithm={name:'ECDSA',namedCurve:'P-256'}
const encode=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
async function sign(key,msg){
  return encode(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(msg)))
}
export async function pair(value,old){
  if(!/^SK1\.\d{17,20}\.\d{17,20}\.[a-f0-9]{36}$/.test(value))throw Error('発行コードを確認してください')
  const [,guild,user]=value.split('.')
  const keys=old?.keys||await crypto.subtle.generateKey(algorithm,false,['sign','verify'])
  const pub=encode(await crypto.subtle.exportKey('raw',keys.publicKey))
  return {device:{guild,user,keys,pub},proof:'PAIR.'+pub+'.'+await sign(keys.privateKey,value)}
}
function storage(action){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('zenkai-skyrace-discord',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('keys')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      const db=req.result
      const tx=db.transaction('keys','readwrite')
      const store=tx.objectStore('keys')
      const op=action===null?store.delete('device'):action?store.put(action,'device'):store.get('device')
      tx.oncomplete=()=>{db.close();resolve(op.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
export async function record(code,device){
  const d=device===undefined?await storage():device
  if(!d)return code
  return 'TA.'+code+'.'+await sign(d.keys.privateKey,['TA',d.guild,d.user,code].join('.'))
}
export async function settings(){
  try{
    const old=await storage()
    const input=prompt((old?'端末 '+old.pub.slice(-10)+'（Discord ID '+old.user+'）\n':'')+
      'Discordの /sky code:link で発行した自分のコードを入力してください。\n連携状態は /sky code:status で確認できます。\n解除は /sky code:unlink 実行後、ここに DELETE と入力してください。')?.trim()
    if(!input)return
    if(input==='DELETE'){
      if(confirm('このブラウザの連携鍵を削除しますか？')){ await storage(null); for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k) }
      return
    }
    const {device,proof}=await pair(input,old)
    if(!confirm('Discord ID '+device.user+' と連携しますか？ 自分で発行したコードだけを使ってください。'))return
    await storage(device)
    prompt('確認コードをコピーして、5分以内にDiscordの /sky の code 欄へ貼り付けてください。Botの返信で連携完了です。',proof)
  }catch(e){alert('連携できませんでした。コードとブラウザの保存設定を確認してください。')}
}

const prefix='sky-ta-v1:'
const address='https://raw.githubusercontent.com/lencie040/zenkai-skyrace/sky-endpoint/endpoint.txt'
const options=()=>({signal:AbortSignal.timeout(10000),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'})
let active=false, latest
async function flush(){
  if(active)return
  active=true
  try{
    const jobs=Object.keys(localStorage).filter(k=>k.startsWith(prefix))
    if(!jobs.length)return
    const d=await storage()
    if(!d)return
    const response=await fetch(address+'?t='+Date.now(),options())
    const url=(await response.text()).trim()
    if(!response.ok||!/^https:\/\/[a-z0-9-]+\.ngrok(?:-free)?\.(app|dev)$/.test(url))return
    for(const key of jobs.filter(k=>k.startsWith(prefix+d.pub+":")).slice(-20).reverse()){
      const body=localStorage.getItem(key)
      if(!body?.startsWith(d.pub+':'))continue
      const r=await fetch(url+'/ta',{...options(),method:'POST',headers:{'ngrok-skip-browser-warning':'true'},body})
      if(r.status===204){
        localStorage.removeItem(key)
        if(latest?.key===key) latest.label.textContent='記録を送信しました'
      }
      else if(r.status===401||r.status===422)return 'Discord連携を確認してください'
      else break
    }
  }catch{}finally{active=false}
}
export async function submit(code,label){
  try{
    const d=await storage()
    if(!d)return
    const key=prefix+d.pub+':'+code
    localStorage.setItem(key,d.pub+':'+await record(code,d))
    latest={key,label}
    label.textContent='記録を送信中…'
    const error=await flush()
    label.textContent=localStorage.getItem(key)?error||'送信待ち（自動再送）':'記録を送信しました'
  }catch{label.textContent='送信できません。手動コピーをご利用ください'}
}
if(typeof window!=='undefined'){
  window.addEventListener('online',flush)
  window.addEventListener('pageshow',flush)
  setInterval(flush,60000)
}

let rateUrl, cachedProfile, nextCheck=0
async function rateCall(data){
  const d=await storage()
  if(!d)return {error:'auth'}
  if(!rateUrl){
    const r=await fetch(address+'?t='+Date.now(),options())
    const url=(await r.text()).trim()
    if(!r.ok||!/^https:\/\/[a-z0-9-]+\.ngrok(?:-free)?\.(app|dev)$/.test(url))throw Error()
    rateUrl=url
  }
  const msg=JSON.stringify({...data,at:Date.now()})
  const sig=await sign(d.keys.privateKey,'RATE1.'+d.guild+'.'+msg)
  const response=await fetch(rateUrl+'/rate',{...options(),method:'POST',headers:{'ngrok-skip-browser-warning':'true'},body:JSON.stringify({pub:d.pub,msg,sig})})
  if(!response.ok){rateUrl=null;throw Error()}
  return response.json()
}
export function profile(force=false){
  if(!force&&cachedProfile&&Date.now()<nextCheck)return cachedProfile
  nextCheck=Date.now()+30000
  return cachedProfile=rateCall({op:'profile'}).then(p=>{
    nextCheck=p.until?Math.min(Date.now()+120000,p.until):Date.now()+15000
    return p
  }).catch(()=>({error:'offline'}))
}
export function beginRating(m,pid){
  if(m.mode||typeof m.match!=='string')return
  const humans=m.ros.filter(r=>r.name).length,cpus=m.ros.filter(r=>!r.name)
  if(humans<2||cpus.some(c=>c.lv!==cpus[0].lv))return
  const slot=m.ros.findIndex(r=>r.name&&r.own===pid)
  const cfg=[m.stage,m.lv,cpus[0]?.lv??0,m.mir,humans]
  return rateCall({op:'start',id:m.match,slot,cfg}).catch(()=>({error:'offline'}))
}
export async function finishRating(start,id,order){
  try{
    const s=await start
    if(s?.error==='auth')return 'レート対象外（未連携）'
    if(s?.error==='clock')return '端末の時刻を確認してください'
    if(!s||s.error)return 'レート対象外'
    for(const ms of [0,1200,3200,6000]){
      if(ms)await new Promise(r=>setTimeout(r,ms))
      const res=await rateCall({op:'finish',id,order})
      if(res.pending)continue
      if(res.error)return '順位を確認できませんでした'
      cachedProfile=null
      if(res.change===null)return 'レート対象外（お題が違います）'
      return res.task.rank+'　'+res.points+' RP（'+(res.change>=0?'+':'')+res.change+'）'
    }
    return '全員の記録が未確認です'
  }catch{return '通信エラー・レート未確認'}
}
