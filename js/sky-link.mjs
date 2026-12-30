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
      if(confirm('このブラウザの連携鍵を削除しますか？'))await storage(null)
      return
    }
    const {device,proof}=await pair(input,old)
    if(!confirm('Discord ID '+device.user+' と連携しますか？ 自分で発行したコードだけを使ってください。'))return
    await storage(device)
    prompt('確認コードをコピーして、5分以内にDiscordの /sky の code 欄へ貼り付けてください。Botの返信で連携完了です。',proof)
  }catch(e){alert('連携できませんでした。コードとブラウザの保存設定を確認してください。')}
}
