import fs from 'fs';import {MeshoptSimplifier as Si,MeshoptEncoder as En} from 'meshoptimizer';
const [,,src,dst]=process.argv;await Si.ready;await En.ready;Si.useExperimentalFeatures=true;
const ids=[1,3,5,6,7,9,10,11,12,13,14];
const T={Float32Array,Uint16Array,Uint32Array};
function pack(header,bufs){let off=0;header.b=bufs.map(([n,enc,count,stride,kind])=>{const r=[n,off,enc.length,count,stride,kind];off+=(enc.length+3)&~3;return r});
 let h=Buffer.from(JSON.stringify(header));const pad=(4-(h.length+4)%4)%4;h=Buffer.concat([h,Buffer.alloc(pad,32)]);
 const len=Buffer.alloc(4);len.writeUInt32LE(h.length);return Buffer.concat([len,h,...bufs.map(b=>Buffer.concat([Buffer.from(b[1]),Buffer.alloc((4-b[1].length%4)%4)]))])}
function build(d,hdr,tris){ // d: pos nor col mat out si sw idx
 const n=d.pos.length/3;
 const at=new Float32Array(n*7);for(let i=0;i<n;i++){at.set([d.nor[i*3],d.nor[i*3+1],d.nor[i*3+2],d.col[i*3]**.5,d.col[i*3+1]**.5,d.col[i*3+2]**.5,d.mat[i]/5],i*7)}
 const simp=(t)=>{if(d.idx.length/3<=t)return d.idx;const [r,e]=Si.simplifyWithAttributes(d.idx,d.pos,3,at,7,[.35,.35,.35,1,1,1,.6],null,t*3,.06,[]);return r};
 const l0=simp(tris[0]),l1=simp(tris[1]);
 // merge both LODs: vertex order by l1 first so a LOD1 uses the front of the buffer
 const map=new Int32Array(n).fill(-1);let c=0;const order=[];for(const L of [l1,l0])for(const v of L)if(map[v]<0){map[v]=c++;order.push(v)}
 const i0=new Uint32Array(l0.map(v=>map[v])),i1=new Uint32Array(l1.map(v=>map[v]));
 let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(const v of order)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],d.pos[v*3+k]);mx[k]=Math.max(mx[k],d.pos[v*3+k])}
 const sc=Math.max(...[0,1,2].map(k=>mx[k]-mn[k]));hdr.mn=mn;hdr.sc=sc;
 const P=new Uint8Array(c*8),A=new Uint8Array(c*8),K=new Uint8Array(c*8);const pv=new DataView(P.buffer);
 order.forEach((v,i)=>{for(let k=0;k<3;k++)pv.setUint16(i*8+k*2,Math.round((d.pos[v*3+k]-mn[k])/sc*65535),true);
  P[i*8+6]=d.mat[v];P[i*8+7]=Math.min(255,Math.round(d.out[v]*100));
  for(let k=0;k<3;k++){A[i*8+k]=Math.round(d.nor[v*3+k]*127)&255;A[i*8+4+k]=Math.round(Math.sqrt(Math.min(1,Math.max(0,d.col[v*3+k])))*255)}
  if(d.si){let w=[0,1,2,3].map(k=>Math.round(d.sw[v*4+k]*255));w[0]+=255-w.reduce((a,b)=>a+b);for(let k=0;k<4;k++){K[i*8+k]=d.si[v*4+k];K[i*8+4+k]=w[k]}}});
 const ev=(b,st)=>En.encodeVertexBuffer(b,b.length/st,st);
 const opt=ix=>{const [remap]=En.reorderMesh(ix.slice(),true,true);return ix};
 hdr.tris=[i0.length/3,i1.length/3];hdr.verts=c;
 return [['p',ev(P,8),c,8,'v'],['a',ev(A,8),c,8,'v'],...(d.si?[['k',ev(K,8),c,8,'v']]:[]),['i0',En.encodeIndexBuffer(new Uint8Array(i0.buffer),i0.length,4),i0.length,4,'i'],['i1',En.encodeIndexBuffer(new Uint8Array(i1.buffer),i1.length,4),i1.length,4,'i']];
}
let tot=0;
for(const id of ids){const j=JSON.parse(fs.readFileSync(`${src}/${id}.json`)),bin=fs.readFileSync(`${src}/${id}.bin`);const d={};
 for(const k in j.arrs){const [t,o,l]=j.arrs[k];d[k]=new T[t](bin.buffer.slice(bin.byteOffset+o,bin.byteOffset+o+l*T[t].BYTES_PER_ELEMENT))}
 const hdr={id,kind:j.kind,hidden:j.hidden,face:!!j.face,skin:j.face?.skin,bones:j.bones.map(b=>[b.name,b.parent,...b.p.map(v=>+v.toFixed(4))]),springs:j.springs.map(s=>({i:s.i,tail:s.tail.map(v=>+v.toFixed(4)),stiff:s.stiff,drag:s.drag,grav:s.grav,group:s.group}))};
 const out=pack(hdr,build(d,hdr,[45000,13000]));tot+=out.length;fs.writeFileSync(`${dst}/${id}.bin`,out);console.log(id,hdr.verts,hdr.tris,out.length,'bones',hdr.bones.length)}
{const f=JSON.parse(fs.readFileSync(`${src}/face.json`));fs.writeFileSync(`${dst}/face.json`,JSON.stringify(f))}
console.log('total',tot)
