import fs from 'fs';
import {pack, build} from './model-pack.mjs';
const [,,src,dst]=process.argv;
const ids=[1,3,5,6,7,9,10,11,12,13,14];
const T={Float32Array,Uint16Array,Uint32Array};
let tot=0;
for(const id of ids){const j=JSON.parse(fs.readFileSync(`${src}/${id}.json`)),bin=fs.readFileSync(`${src}/${id}.bin`);const d={};
 for(const k in j.arrs){const [t,o,l]=j.arrs[k];d[k]=new T[t](bin.buffer.slice(bin.byteOffset+o,bin.byteOffset+o+l*T[t].BYTES_PER_ELEMENT))}
 const hdr={id,kind:j.kind,hidden:j.hidden,face:!!j.face,skin:j.face?.skin,bones:j.bones.map(b=>[b.name,b.parent,...b.p.map(v=>+v.toFixed(4))]),springs:j.springs.map(s=>({i:s.i,tail:s.tail.map(v=>+v.toFixed(4)),stiff:s.stiff,drag:s.drag,grav:s.grav,group:s.group}))};
 const out=pack(hdr,build(d,hdr,[45000,13000]));tot+=out.length;fs.writeFileSync(`${dst}/${id}.bin`,out);console.log(id,hdr.verts,hdr.tris,out.length,'bones',hdr.bones.length)}
{const f=JSON.parse(fs.readFileSync(`${src}/face.json`));fs.writeFileSync(`${dst}/face.json`,JSON.stringify(f))}
console.log('total',tot)
