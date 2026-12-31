// 炎の新春 レンシェー。通常版の最高画質データを原型に、着物・梅・炎の杖を同じ骨格に編み込む。
// meshoptimizer 0.24 で node tools/newyear-ren.mjs を実行。ブラウザでは完成済みの2種類の .bin を使う。
import fs from 'node:fs';
import * as T from '../lib/three.module.min.js';
import { MeshoptDecoder } from '../lib/meshopt_decoder.module.js';
import { build, pack } from './model-pack.mjs';

const dir = new URL('../assets/chars/', import.meta.url);
const raw = fs.readFileSync(new URL('hi/7.bin', dir));
const len = raw.readUInt32LE(0);
const h = JSON.parse(raw.subarray(4, 4 + len)), buffers = {};
await MeshoptDecoder.ready;
for (const [key, off, size, count, stride, type] of h.b) {
  const data = buffers[key] = new Uint8Array(count * stride);
  const decode = type === 'v' ? MeshoptDecoder.decodeVertexBuffer : MeshoptDecoder.decodeIndexBuffer;
  decode(data, count, stride, raw.subarray(4 + len + off, 4 + len + off + size));
}
const {sin, cos, PI, abs} = Math, TAU = 2 * PI;
const {smoothstep, lerp} = T.MathUtils;
const v = (x,y,z) => new T.Vector3(x,y,z);
const C = hex => new T.Color(hex);
const gold = 0xf2af48, light = 0xffdb83, amber = 0xc07428, ruby = 0xb31b29, red = 0x8d1423;
const wine = 0x550d1c, bark = 0x4a1520, silk = 0xffecd1, white = 0xfff6e8, fire = 0xf84914;
const bone = Object.fromEntries(h.bones.map(([name],i) => [name,i]));
const pos=[], nor=[], col=[], mat=[], out=[], si=[], sw=[], idx=[];
function vertex(p,n,color,material,edge,joint) {
  pos.push(...p); nor.push(...n); col.push(...C(color)); mat.push(material); out.push(edge);
  if (typeof joint === 'string') joint = bone[joint];
  const [a,b=0,w=0] = Array.isArray(joint) ? joint : [joint];
  if (!Number.isInteger(a) || !Number.isInteger(b)) throw Error('骨の割り当てを確認してください');
  si.push(a,b,0,0); sw.push(1-w,w,0,0);
}

// 頭、手足としっぽ。背中側からも裾の色がよく見えるよう毛先の赤を広くする。
const u16 = new DataView(buffers.p.buffer), n8 = new Int8Array(buffers.a.buffer);
const map = new Int32Array(h.verts).fill(-1);
for (let i=0; i<h.verts; i++) {
  const o=i*8, name=h.bones[buffers.k[o]][0], kind=buffers.p[o+6];
  const p=v(...[0,1,2].map(k=>u16.getUint16(o+k*2,true)/65535*h.sc+h.mn[k]));
  const n=v(...[0,1,2].map(k=>n8[o+k]/127));
  const rgb=C(0).fromArray([4,5,6].map(k=>(buffers.a[o+k]/255)**2));
  let c=rgb, m=kind;
  if (kind===2 && name!=='ahoge') {
    if (name.startsWith('bk')) continue;
    const tail=name.startsWith('tail');
    const shade = Math.min(1, rgb.r*1.06+.08);
    const y=p.y+.027*sin(p.x*36+p.z*12)+(tail?.36:0);
    c=C(0xbb1024).lerp(C(0xfc3a12),smoothstep(y,.41,.61))
      .lerp(C(0xff9840),smoothstep(y,.52,.80)).lerp(C(0xffd284),smoothstep(y,.68,1.07))
      .lerp(C(0xffd797),smoothstep(y,1.02,1.35)).multiplyScalar(shade);
    if (name==='head') c.lerp(C(0xffe4b5),smoothstep(rgb.b,.29,.48)*.62);
    if (tail) c.lerp(C(0xc01921),.58);
  } else if (/^[lst][LR]$/.test(name)) {
    if (kind===3) c=C(gold);
    else if (name[0]==='t') c=C(p.y<.025?0x411527:p.y<.035?gold:0x761827);
    else if (name[0]==='s' && p.y<.175) c=C(rgb.g>.23?ruby:0x771322);
    else c=C(0x40232a);
  } else if (kind!==0) continue;
  map[i]=mat.length;
  pos.push(...p); nor.push(...n); col.push(...c); mat.push(m); out.push(buffers.p[o+7]/100);
  for (let k=0;k<4;k++) {si.push(buffers.k[o+k]);sw.push(buffers.k[o+4+k]/255);}
}
const orig = new Uint32Array(buffers.i0.buffer);
for (let i=0;i<orig.length;i+=3) {
  const a=map[orig[i]], b=map[orig[i+1]], c=map[orig[i+2]];
  if (Math.min(a,b,c)>=0) idx.push(a,b,c);
}

// 衣装と装飾はひとつのスキンメッシュにまとめる。細い金線は輪郭線を細くする。
function add(g, color, joint, m=1, edge=.36) {
  const start=mat.length, {position:P, normal:N}=g.attributes;
  for(let i=0;i<P.count;i++){
    const p=v().fromBufferAttribute(P,i);
    vertex(p,v().fromBufferAttribute(N,i),typeof color==='function'?color(p,i):color,m,edge,
      typeof joint==='function'?joint(p,i):joint);
  }
  if (g.index) for (const n of g.index.array) idx.push(start+n);
  else for(let i=0;i<P.count;i++) idx.push(start+i);
}
function ell(j,p,r,c,m=1,rz=0,edge=.28) {
  const g = new T.SphereGeometry(1,10,7).scale(...r).rotateZ(rz).translate(...p);
  add(g,c,j,m,edge);
}
function jewel(j,p,r,c) {
  add(new T.OctahedronGeometry(1).scale(...r).translate(...p), c,j,5,.2);
}
function line(j,points,w,c,m=3,loop=false,edge=.14) {
  const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)),loop);
  add(new T.TubeGeometry(curve,Math.max(6,points.length*3),w,6,loop),c,j,m,edge);
}
function loop(j,p,rx,ry,w,c,m=3,angle=0) {
  const [x,y,z]=p;
  line(j,Array.from({length:14},(_,i)=>{
    const a=i*TAU/14,u=cos(a)*rx,t=sin(a)*ry;
    return [x+u*cos(angle)-t*sin(angle),y+t*cos(angle)+u*sin(angle),z];
  }),w,c,m,true);
}
function grid(rows, n, point, closed=true) {
  const xyz=[],tri=[], count=closed?n:n+1;
  for(let j=0;j<rows;j++) for(let k=0;k<count;k++){
    xyz.push(...point(j,k/n));
    if(!j || k===n) continue;
    const a=(j-1)*count+k,b=(j-1)*count+(k+1)%count;
    tri.push(a,a+count,b, b,a+count,b+count);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setIndex(tri); g.computeVertexNormals();
  return g;
}
// 断面ごとに太さを変えた曲線。房飾り、炎、髪の流れに使う。
function sweep(j,path,c,m=1,edge=.38,n=12) {
  const axis=path.map(a=>v(...a));
  const frames=axis.map((p,i)=>{
    const tangent=axis[Math.min(i+1,axis.length-1)].clone().sub(axis[Math.max(0,i-1)]).normalize();
    const u=v().crossVectors(tangent,v(0,0,1)).normalize();
    return [u,v().crossVectors(u,tangent).normalize()];
  });
  add(grid(path.length,n,(k,t)=>axis[k].clone()
    .addScaledVector(frames[k][0],path[k][3]*cos(t*TAU))
    .addScaledVector(frames[k][1],(path[k][4]??path[k][3])*sin(t*TAU))),c,j,m,edge);
}
function tassel(j,x,y,z,L,color) {
  ell(j,[x,y,z],[L*.115,L*.13,L*.115],gold,3);
  sweep(j,[[x,y,z,.002],[x,y-L*.12,z,L*.069],[x+.003,y-L*.74,z,L*.14],[x+.004,y-L,z,L*.175],[x+.004,y-L,z,.001]],color,1,.21);
  for(let i=-1;i<=1;i++)line(j,[[x+i*L*.04,y-L*.16,z+L*.06],[x+.003+i*L*.09,y-L*.71,z+L*.12],[x+.004+i*L*.126,y-L*.98,z+L*.14]],L*.0095,color===ruby?0xf6482e:light,1);
}
function flower(j,x,y,z,r,c) {
  for(let i=0;i<5;i++) {
    const a=i*TAU/5, p=[x+r*.54*sin(a),y+r*.54*cos(a),z];
    ell(j,p,[r*.45,r*.495,r*.184],gold,3,-a,.13);
    ell(j,[p[0],p[1],z+r*.065],[r*.406,r*.443,r*.176],c,1,-a,.1);
    if(r>.022) {
      const q=[x+sin(a)*r*.41,y+cos(a)*r*.41,z+r*.26];
      line(j,[[x,y,z+r*.22],q],r*.021,light);
      ell(j,q,[r*.047,r*.047,r*.04],light,4);
    }
  }
  ell(j,[x,y,z+r*.21],[r*.19,r*.19,r*.13],gold,3);
}
function bow(j,x,y,z,r) {
  for(const s of [-1,1]){
    const p=[x+s*r*.54,y-r*.10,z];
    loop(j,p,r*.49,r*.295,r*.094,gold,3,-s*.36);
    loop(j,[p[0],p[1],z+r*.061],r*.485,r*.292,r*.068,ruby,1,-s*.36);
  }
  ell(j,[x,y,z+r*.08],[r*.196,r*.24,r*.19],gold,3);
  jewel(j,[x,y,z+r*.24],[r*.11,r*.16,r*.06],ruby);
}

// 頭頂のはね毛と、両頬を包む内巻きの毛束。
const blond=0xffd791;
sweep('ahoge',[[.019,1.44,.04,.04],[.084,1.477,.022,.053],[.164,1.489,.01,.052],
  [.213,1.518,-.008,.039],[.245,1.558,-.02,.02],[.251,1.608,-.031,.001]],blond,2,.66,18);
sweep('ahoge',[[.085,1.45,.01,.032],[.162,1.458,.006,.046],[.23,1.458,.0,.028],[.26,1.48,-.01,.001]],0xffd184,2,.52);
for(const s of [-1,1]){
  sweep('head',[[.166*s,1.338,.126,.032],[.214*s,1.254,.143,.045],[.227*s,1.159,.148,.041],
    [.216*s,1.063,.155,.036],[.192*s,1.001,.17,.021],[.147*s,.964,.184,.001]],blond,2,.56);
}

// 後ろ髪の7本のボーン列をそのまま使い、根元から毛先まで滑らかに重みを移す。
// 両側の髪は肩の後ろに回し、内外で長さとカールの向きを変える。
for(let n=0;n<7;n++) {
  const joint=bone['bk'+n+'0'], a=(3-n)*.63, side=Math.sign(a);
  const hairBone=({y})=>{
    for(let i=0;i<3;i++) {
      const y0=h.bones[joint+i+1][3];
      if(y>y0-.085) return [joint+i,joint+i+1,1-smoothstep(y,y0-.085,y0+.085)];
    }
    return joint+3;
  };
  const outer=abs(n-3)===3;
  for(let layer=0;layer<2;layer++){
    const end=(outer?.405:.35)+.042*cos(n*2.1)+layer*.116;
    const path=new T.CatmullRomCurve3([
      v(.162,1.378,.024),v(.246,1.246,.081),v(.273,1.065,.098),
      v(.278+layer*.034,.896,.112),v(.311+layer*.042,.748,.117),
      v(.353+layer*.035,end+.164,.099),v(.348+layer*.048,end+.068,.068),
      v(.313+layer*.099,end+.016,.031),v(.252+layer*.196,end,.0006)
    ]);
    const rows=33, points=Array.from({length:rows},(_,i)=>path.getPoint(i/(rows-1)));
    const g=grid(rows,14,(k,u)=>{
      const {x:r,y,z:w}=points[k], t=k/(rows-1), twist=a+side*(.075*sin(t*8)+layer*.12-.082*smoothstep(t,.3,.585));
      const b=u*TAU, width=w*(layer?.67:1), deep=width*.56*(1+.14*cos(3*b));
      const p=points[Math.max(0,k-1)],q=points[Math.min(k+1,rows-1)], angle=Math.atan2(q.x-p.x,p.y-q.y);
      const R=r+deep*cos(b)*cos(angle), X=width*sin(b);
      return [R*sin(twist)-X*cos(twist),y+deep*cos(b)*sin(angle),-R*cos(twist)-X*sin(twist)];
    });
    add(g,(p,i)=>{
      const u=(i%14)*TAU/14,t=p.y-end+.026*sin(u*3+n);
      return C(0xb91128).lerp(C(0xf62d12),smoothstep(t,.012,.174))
        .lerp(C(0xff9132),smoothstep(t,.138,.356)).lerp(C(0xffcf7e),smoothstep(t,.32,.64))
        .lerp(C(blond),smoothstep(p.y,.88,1.17)).multiplyScalar(.92+.08*cos(u*3));
    },hairBone,2,layer?.43:.59);
  }
}

// 梅のかんざし。金輪の中に結び目を置き、しずくと房を下げる。
line('head',[[.146,1.246,.21],[.191,1.307,.19],[.247,1.349,.14],[.314,1.395,.094]],.009,bark,1);
for(const [x,y,z,dx] of [[.293,1.43,.134,.012],[.34,1.408,.11,.04],[.317,1.452,.109,.016]]){
  line('head',[[.26,1.35,.135],[x-dx,1.383,z],[x,y,z]],.0046,bark,1);
  ell('head',[x,y,z],[.011,.015,.011],ruby,1,-.28);
  ell('head',[x,y-.009,z],[.012,.006,.011],gold,3);
}
for(const [x,y,a] of [[.213,1.395,.97],[.287,1.34,1.06],[.3,1.366,1.34]])ell('head',[x,y,.157],[.014,.042,.008],gold,3,a);
loop('head',[.258,1.297,.167],.026,.028,.005,gold);
flower('head',.244,1.366,.182,.049,ruby);
flower('head',.191,1.335,.208,.032,white);
bow('head',.273,1.258,.175,.039);
line('head',[[.274,1.252,.176],[.277,1.218,.176],[.284,1.194,.176]],.003,gold);
jewel('head',[.273,1.215,.188],[.012,.022,.009],0xff7705);
tassel('head',.284,1.193,.176,.07,ruby);

// 衣の輪郭。周方向のひだ・裾模様と、元モデルの8本のスカートの骨を共有する。
function skirt(p) {
  const a=(Math.atan2(p.x,p.z/.91)/TAU+1)*8;
  const i=Math.floor(a)%8, w=a-Math.floor(a);
  if (p.y>.70) return bone.hips;
  if (p.y>.63) return [bone.hips,bone['k'+(Math.round(a)%8)],smoothstep(.70-p.y,0,.07)];
  return [bone['k'+i],bone['k'+((i+1)%8)],w];
}
function robe(j,rows,color,opt={}) {
  const {n=80,fold=0,pleats=16,open=0,wave=0,lobes=8,edge=.54,m=1,depth=.91}=opt;
  const g=grid(rows.length,n,(i,t)=>{
    const [y,r]=rows[i], f=i/(rows.length-1), gap=open*f;
    const a=gap+t*(TAU-2*gap), u=sin(a*pleats), R=r+fold*u*(.35+f*.65);
    return [R*sin(a),y+wave*f*f*cos(a*lobes),R*depth*cos(a)];
  },!open);
  add(g,(p,i)=>{
    const k=Math.floor(i/(n+(open?1:0)));
    const c=Array.isArray(color)?color[k]:color;
    return C(c).multiplyScalar(1+Math.min(.14,fold*11)*sin(Math.atan2(p.x,p.z/depth)*pleats));
  },j,m,edge);
}
// 襟、胴、帯
robe('chest',[[.961,.047],[.928,.061],[.901,.106],[.838,.112],[.778,.091],[.735,.088]],silk,{fold:.004,n:56});
robe('chest',[[.985,.075],[.956,.066],[.92,.056],[.90,.06]],white,{fold:.007,n:60,pleats:15});
robe('spine',[[.814,.099],[.786,.1],[.737,.102],[.705,.112]],wine);
robe('hips',[[.779,.108],[.772,.111],[.758,.113],[.706,.118],[.696,.116]], [gold,red,red,wine,gold]);
for(let i=0;i<2;i++){
  const points=Array.from({length:80},(_,k)=>{
    const a=k*TAU/80,t=a*16+i*PI,r=.114+.004*cos(t);
    return [r*sin(a),.738+.005*sin(t),r*.92*cos(a)];
  });
  line('hips',points,.007,i?ruby:gold,i?1:3,true);
}
// 白いフリル、炎の形に切り替わる朱の裾、金の縁取りをした外衣
robe(skirt,[[.699,.103],[.575,.174],[.474,.223],[.438,.24],[.417,.262],[.421,.23],[.482,.181],[.53,.05]],
  [silk,silk,white,0xffdeaf,white,silk,0xe8a979,0x8c311e],{n:132,fold:.013,wave:.022,lobes:11,pleats:33});
robe(skirt,[[.704,.101],[.576,.187],[.49,.231],[.455,.259],[.426,.276],[.419,.278],[.413,.276]],
  [wine,red,0x981626,0xcf251c,fire,light,gold],{fold:.012,wave:.041,lobes:9,pleats:9,n:108});
robe(skirt,[[.715,.112],[.647,.158],[.578,.204],[.54,.231],[.514,.248],[.507,.25]],
  [white,silk,white,silk,0xffdfac,gold],{fold:.009,open:.21,wave:.01,n:90});
robe(skirt,[[.707,.118],[.672,.147],[.607,.206],[.579,.238],[.572,.242]],
  [wine,red,0x8e1220,0xdf5b23,light],{open:1.09,fold:.004,wave:.009,n:66});
robe(skirt,[[.699,.121],[.673,.15],[.655,.171],[.646,.18]],
  [red,wine,red,gold],{open:1.22,wave:.006,n:56});
for(const s of [-1,1]){
  const j=skirt(v(s*.107,.558,.19));
  line(j,[[.064*s,.544,.223],[.097*s,.557,.197],[.122*s,.59,.156],[.133*s,.613,.131]],.0038,bark,1);
  flower(j,s*.102,.559,.199,.021,ruby);
  flower(j,s*.124,.59,.163,.012,white);
  for(let k=0;k<3;k++) {
    const y=.527+.019*k;
    ell(j,[s*(.083+.009*k),y,.216-.015*k],[.005,.013,.003],gold,3,-s*.68);
  }
}
// 前垂れは前の骨に沿わせる
add(grid(8,10,(k,t)=>{
  const u=t*2-1, w=k/7;
  return [u*(.031+w*.009),.71-w*.156+.023*abs(u)*w*w,.111+w*.101-.004*u*u];
},false),(p,i)=>i%11===0||i%11===10||i>=77?light:0xd65a1d,skirt,3,.3);
bow('hips',0,.735,.121,.054);
loop('hips',[0,.741,.125],.021,.029,.0043,gold);
tassel('hips',-.013,.711,.137,.082,light);
tassel('hips',.015,.706,.143,.094,ruby);

// 肩を包む二枚のケープと、初日の出の留め具。
robe('chest',[[.961,.057],[.932,.113],[.904,.146],[.863,.187],[.81,.207],[.797,.224],[.789,.226]],
  [gold,wine,red,0x88121f,0x781528,0xae2223,light],{open:.71,wave:.022,lobes:3,pleats:10,fold:.004,depth:.82});
robe('chest',[[.968,.064],[.949,.105],[.923,.137],[.883,.181],[.873,.191]],
  [amber,wine,red,red,gold],{open:.61,wave:.01,lobes:3,depth:.86});
for(const s of [-1,1]) {
  for(let i=0;i<3;i++)ell('chest',[s*(.054+i*.006),.911-i*.022,.135],[.01,.03,.009],gold,3,-s*(.6+i*.54));
  flower('chest',s*.125,.855,.133,.019,s>0?gold:white);
  flower('chest',s*.149,.844,.12,.01,white);
}
ell('chest',[0,.897,.139],[.05,.053,.014],wine);
loop('chest',[0,.897,.15],.048,.048,.006,gold);
for(let i=-4;i<=4;i++){
  const a=i*.34;
  line('chest',[[.017*sin(a),.897+.017*cos(a),.156],[.04*sin(a),.897+.04*cos(a),.156]],.0019,light);
}
ell('chest',[0,.897,.158],[.019,.018,.006],0xff891b,4);
jewel('chest',[0,.875,.163],[.014,.025,.009],0xff5200);
tassel('chest',0,.847,.168,.062,ruby);

// 振袖、カフス、足首の紅梅
for(const s of [-1,1]){
  const side=s>0?'L':'R', arm='a'+side, fore='f'+side, shin='s'+side, shoe='t'+side;
  sweep(arm,[[.09*s,.912,0,.014],[.106*s,.885,0,.054],[.148*s,.811,0,.055],[.166*s,.762,0,.054],[.175*s,.74,0,.047]],silk,1,.46,22);
  function sleeve(rows,c,pleat,m=1) {
    const g=grid(rows.length,48,(k,t)=>{
      const [x,y,w]=rows[k], a=t*TAU, r=w+pleat*sin(12*a), low=(sin(a)*s+1)*.5;
      return [s*x+r*.87*sin(a),y+r*.46*sin(a)*s-.032*(1-low)**2*k/(rows.length-1),r*cos(a)];
    });
    add(g,c,fore,m,.4);
  }
  sleeve([[.154,.794,.046],[.164,.76,.058],[.186,.726,.073],[.202,.687,.089],[.217,.661,.098]],white,.003);
  sleeve([[.206,.681,.093],[.209,.676,.095],[.214,.664,.099],[.216,.66,.10]],gold,.003,3);
  sleeve([[.21,.67,.084],[.218,.647,.089],[.223,.634,.097],[.223,.634,.052],[.222,.638,.025]],silk,.007);
  line(fore,[[.155*s,.725,.064],[.193*s,.715,.081],[.221*s,.729,.073]],.003,bark,1);
  flower(fore,.188*s,.718,.086,.018,ruby);
  flower(fore,.214*s,.731,.076,.01,gold);
  line(shin,[[.051*s,.167,.049],[.075*s,.199,.047],[.074*s,.222,.043],[.089*s,.25,.029]],.004,gold);
  loop(shin,[.067*s,.138,.046],.026,.014,.0045,gold,3,s*.35);
  jewel(shin,[.067*s,.14,.058],[.014,.022,.008],0xf8ab36);
  flower(shin,.104*s,.138,.049,.019,white);
  tassel(shin,.119*s,.122,.048,.046,ruby);
  line(shoe,[[.026*s,.055,.047],[.067*s,.064,.077],[.107*s,.055,.047]],.004,gold);
}

// 漆塗りの杖、炎の宝珠、紅白の梅。持ち手を原点に手首と一緒に動かす。
const prop='prop', px=-.245, pz=.04;
sweep(prop,[[px,1.03,pz,.012],[px,.94,pz,.017],[px,.71,pz,.016],[px,.52,pz,.014],[px,.19,pz,.012],[px,.1,pz,.01],[px,.076,pz,.001]],
  0x571622,1,.55,16);
for (const y of [.105,.12,.295,.513,.685,.704,.876,.913,.937]) {
  const w=y>.83?.023:.018;
  sweep(prop,[[px,y+.009,pz,w*.65],[px,y+.006,pz,w],[px,y-.006,pz,w],[px,y-.009,pz,w*.65]],gold,3,.2);
}
for(let i=0;i<3;i++) line(prop,Array.from({length:32},(_,k)=>{
  const a=k/31*TAU*2;return [px+.015*sin(a),.181+.23*i+k*.0058,pz+.015*cos(a)];
}),.0018,gold);
jewel(prop,[px,.09,pz],[.014,.032,.014],gold);
for(const s of [-1,1]){
  sweep(prop,[[px,.909,pz,.018],[px+.016*s,.962,pz,.017],[px+.061*s,1.012,pz,.014],
    [px+.087*s,1.074,pz,.01],[px+.083*s,1.13,pz,.001]],gold,3,.25);
  line(prop,[[px,.941,pz],[px+s*.084,.997,pz],[px+s*.112,1.056,pz],[px+s*.119,1.11,pz]],.006,bark,1);
  ell(prop,[px+s*.119,1.11,pz],[.012,.021,.012],ruby,1,-.4*s);
  ell(prop,[px+s*.087,.995,pz],[.017,.053,.009],gold,3,-s*1.13);
}
sweep(prop,[[px,.974,pz,.001],[px,1.02,pz,.055],[px,1.064,pz,.069],[px-.009,1.11,pz,.049],[px-.025,1.158,pz,.026],[px+.004,1.214,pz,.001]],0xff500a,4,.28,18);
sweep(prop,[[px,.984,pz+.012,.001],[px+.016,1.035,pz+.027,.054],[px+.023,1.087,pz+.026,.043],
  [px,1.125,pz+.025,.027],[px+.012,1.165,pz+.03,.001]],0xffb414,4,.12);
jewel(prop,[px,1.055,pz+.074],[.042,.074,.023],0xff4807);
jewel(prop,[px,1.046,pz+.094],[.021,.039,.013],0xffdf4e);
flower(prop,px-.097,1.042,pz+.022,.036,ruby);
flower(prop,px-.061,1.019,pz+.037,.027,white);
bow(prop,px,.923,pz+.031,.052);
tassel(prop,px-.049,.899,pz+.025,.081,ruby);
tassel(prop,px-.024,.886,pz+.028,.096,light);

const data = {pos:Float32Array.from(pos), nor:Float32Array.from(nor), col:Float32Array.from(col),
  mat,out,si,sw,idx:Uint32Array.from(idx)};
if (![pos,nor,col,mat,out,si,sw].every(a=>a.every(Number.isFinite))) throw Error('頂点に無効な値があります');
for (const [file,target] of [['16.bin',[45000,13000]], ['hi/16.bin',[78000,45000]]]) {
  const header={...h,id:16};
  const encoded=pack(header,build(data,header,target));
  fs.writeFileSync(new URL(file,dir),encoded);
  console.log(file,header.verts,'頂点',header.tris,'三角形',encoded.length,'バイト');
}
