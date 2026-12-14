'use strict';
const BW=48,BH=32,BT=20,WW=BW*BT,WH=BH*BT,GV=WH/WW;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
let BR=null,EV=[];
const brParse=s=>{const a=new Array(BW*BH).fill(0);for(let i=0;i<a.length;i++)a[i]=clamp((+s[i])|0,0,6);return a;};
const beep=()=>{},brSpark=()=>{},vib=()=>{},nameOf=id=>id,brMini=()=>{},netSend=()=>{};
function brStats(p){
  const BB=BRS[p.br]||BRS[0],lv=clamp(p.lv|0,0,9),g=p.g||{};
  p.lv=lv;p.mhp=Math.round(BB.hp*(1+.07*lv)*(g.hp?1.2:1));p.dbase=(1+.05*lv)*(g.dmg?1.1:1);
  p.spm=g.spd?1.1:1;p.dr=g.arm?.88:1;p.sg=g.sup?1.3:1;p.hdl=g.rgn?150:240;p.hr=g.rgn?1.5:1;p.dm=p.dbase;p.hp=p.mhp;
}
const BRS=[
  {n:'SCATTER',col:'#e8883a',hp:260,spd:1.55,cd:50,rng:135,sp:5.4,d:22,cnt:5,spr:.55,bs:3,sup:'shot',desc:'Shotgun - hits hard up close'},
  {n:'BLAZE',col:'#e84a4a',hp:210,spd:1.7,cd:20,rng:190,sp:6.2,d:28,cnt:1,spr:0,bs:3,sup:'nova',desc:'Fast fire - ring blast super'},
  {n:'BOLT',col:'#4ab0e8',hp:180,spd:1.5,cd:64,rng:300,sp:9,d:92,cnt:1,spr:0,bs:3,sup:'laser',desc:'Sniper - piercing super'},
  {n:'GUARD',col:'#8a6ae0',hp:360,spd:1.4,cd:36,rng:95,sp:5,d:36,cnt:3,spr:.7,bs:4,sup:'shield',desc:'Tank - shield super'},
  {n:'RAVEN',col:'#a8a8c0',hp:200,spd:1.6,cd:46,rng:260,sp:8,d:60,cnt:1,spr:0,bs:3,sup:'burst',desc:'Marksman - rapid burst super'},
  {n:'TITAN',col:'#b06a3a',hp:420,spd:1.25,cd:44,rng:80,sp:4.6,d:48,cnt:3,spr:.9,bs:5,sup:'big',desc:'Heavy bruiser - giant shell super'},
  {n:'MEDIC',col:'#4ae8a0',hp:240,spd:1.55,cd:30,rng:170,sp:6,d:18,cnt:1,spr:0,bs:3,sup:'heal',desc:'Support - super heals 50% HP'},
  {n:'NINJA',col:'#d8d84a',hp:170,spd:2.0,cd:26,rng:150,sp:7.5,d:24,cnt:2,spr:.25,bs:3,sup:'pierce',desc:'Fast and fragile - piercing stars'},
  {n:'ROCKET',col:'#ff7ac8',hp:230,spd:1.45,cd:58,rng:220,sp:5.5,d:70,cnt:1,spr:0,bs:5,sup:'big',desc:'Slow heavy shells - huge blast super'},
  {n:'FROST',col:'#9ae8f0',hp:250,spd:1.5,cd:34,rng:200,sp:6.5,d:30,cnt:2,spr:.2,bs:3,sup:'shot',desc:'Twin shards - shotgun super'},
  {n:'VIPER',col:'#7ad83a',hp:190,spd:1.7,cd:40,rng:240,sp:7,d:40,cnt:3,spr:.35,bs:3,sup:'laser',desc:'Triple shot - sniper beam super'},
  {n:'KING',col:'#e8c030',hp:300,spd:1.5,cd:38,rng:140,sp:5.8,d:34,cnt:4,spr:1.0,bs:4,sup:'shield',desc:'Royal fan shot - shield super'}
];
const brT=(x,y)=>{const cx=Math.floor(x/BT),cy=Math.floor(y/BT);if(x<0||y<0||cx>=BW||cy>=BH)return 1;return BR.map[cy*BW+cx];};
const brSolid=(x,y)=>{const v=brT(x,y);return v===1||v===3||v===4;};
function brMove(p,dx,dy){
  const R=6;
  let nx=p.x+dx;if(!(brSolid(nx-R,p.y-R)||brSolid(nx+R,p.y-R)||brSolid(nx-R,p.y+R)||brSolid(nx+R,p.y+R)))p.x=nx;
  let ny=p.y+dy;if(!(brSolid(p.x-R,ny-R)||brSolid(p.x+R,ny-R)||brSolid(p.x-R,ny+R)||brSolid(p.x+R,ny+R)))p.y=ny;
}
function brLos(a,b){const d=Math.hypot(b.x-a.x,b.y-a.y),n=Math.ceil(d/6);for(let i=1;i<n;i++){const v=brT(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n);if(v===1||v===4)return false;}return true;}
const brInBush=p=>brT(p.x,p.y)===2;
function brHidden(q,viewer){
  if(!q||q===viewer||(BR.mode==='team'&&q.team===viewer.team))return false;
  if(!brInBush(q))return false;
  if(q.flash>0||q.hurt>0)return false;
  return Math.hypot(q.x-viewer.x,q.y-viewer.y)>64;
}
const brAlive=()=>Object.values(BR.pl).filter(p=>p.al);
function brFire(p,k,ang,remote){
  const B=BR,BB=BRS[p.br]||BRS[0];
  let cnt=BB.cnt,spr=BB.spr,d=BB.d*(p.dm||1),sp=BB.sp,rng_=BB.rng,pr=0,r=BB.bs,nova=0;
  if(k==='s'){
    if(BB.sup==='heal'){p.hp=Math.min(p.mhp,p.hp+p.mhp*.5);brSpark(p.x,p.y,18,'#6f6');if(!remote)p.sup=0;p.flash=40;return;}
    if(BB.sup==='shield'){p.sh=180;p.hp=Math.min(p.mhp,p.hp+p.mhp*.25);brSpark(p.x,p.y,16,'#9cf');if(!remote)p.sup=0;p.flash=40;return;}
    if(BB.sup==='shot'){cnt=9;spr=1.0;d*=1.1;}
    else if(BB.sup==='nova'){cnt=14;nova=1;d*=.9;}
    else if(BB.sup==='laser'){cnt=1;spr=0;d*=1.5;sp=12;rng_=380;pr=1;r=6;}
    else if(BB.sup==='burst'){cnt=5;spr=.14;d*=1.1;sp*=1.5;}
    else if(BB.sup==='big'){cnt=1;spr=0;d*=2.4;r=12;sp*=.9;rng_*=1.2;}
    else if(BB.sup==='pierce'){cnt=3;spr=.45;d*=1.4;pr=1;sp*=1.3;r=4;}
    if(!remote)p.sup=0;
  }else if(!remote)p.cd=BB.cd;
  for(let i=0;i<cnt;i++){
    const a=nova?i/cnt*Math.PI*2:ang+(cnt>1?(i/(cnt-1)-.5)*spr:0);
    B.sh.push({x:p.x+Math.cos(a)*10,y:p.y+Math.sin(a)*10,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,o:p.id,t:p.team,d,l:Math.ceil(rng_/sp),r,pr,hit:{},c:BB.col,s:k==='s'?1:0});
  }
  p.flash=40;p.la=B.t;p.a=ang;beep(p===B.me?240:180,.05,'square',.03);brSpark(p.x+Math.cos(ang)*12,p.y+Math.sin(ang)*12,3,'#ffe28a');
}
function brAuto(p){
  let best=null,bd=1e9;
  for(const q of Object.values(BR.pl)){if(!q.al||q.team===p.team)continue;if(brHidden(q,p))continue;const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<bd&&brLos(p,q)){bd=d;best=q;}}
  if(best&&bd<(BRS[p.br].rng+60))return Math.atan2(best.y-p.y,best.x-p.x);
  return p.fa!=null?p.fa:p.a;
}
function brCrate0(x,y){
  const i=Math.floor(y/BT)*BW+Math.floor(x/BT);
  BR.ch[i]=(BR.ch[i]===undefined?3:BR.ch[i])-1;brSpark(x,y,3,'#c08a3a');
  if(BR.ch[i]<=0){BR.map[i]=0;if(BR.mm){const g=BR.mm.getContext('2d');g.fillStyle='#6fb049';g.fillRect((i%BW)*2,Math.floor(i/BW)*2,2,2);}brSpark(x,y,10,'#c08a3a');if(i%3!==0)BR.cu.push({x:(i%BW)*BT+BT/2,y:Math.floor(i/BW)*BT+BT/2});}
}
function navA(GW,GH,cs,walk,sx,sy,gx,gy){
  const cl=(v,m)=>v<0?0:v>=m?m-1:v,cxy=(x,y)=>cl(Math.floor(y/cs),GH)*GW+cl(Math.floor(x/cs),GW);
  const si=cxy(sx,sy);let gi=cxy(gx,gy);
  if(si===gi)return[];
  if(!walk(gi)){let best=-1,bd=1e9;const gxc=gi%GW,gyc=(gi/GW)|0;for(let r=1;r<=4&&best<0;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const x=gxc+dx,y=gyc+dy;if(x<0||y<0||x>=GW||y>=GH)continue;const i=y*GW+x;if(walk(i)&&dx*dx+dy*dy<bd){bd=dx*dx+dy*dy;best=i;}}if(best<0)return[];gi=best;}
  const N=GW*GH,g=new Float32Array(N).fill(1e9),par=new Int32Array(N).fill(-1),closed=new Uint8Array(N);
  const gx0=gi%GW,gy0=(gi/GW)|0;
  const hf=i=>{const dx=Math.abs((i%GW)-gx0),dy=Math.abs(((i/GW)|0)-gy0);return Math.max(dx,dy)+.414*Math.min(dx,dy);};
  const H=[];const push=(f,i)=>{H.push([f,i]);let k=H.length-1;while(k>0){const p=(k-1)>>1;if(H[p][0]<=H[k][0])break;[H[p],H[k]]=[H[k],H[p]];k=p;}};
  const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let k=0;for(;;){let a=2*k+1,b=a+1,m=k;if(a<H.length&&H[a][0]<H[m][0])m=a;if(b<H.length&&H[b][0]<H[m][0])m=b;if(m===k)break;[H[m],H[k]]=[H[k],H[m]];k=m;}}return t;};
  g[si]=0;push(hf(si),si);let found=false;
  while(H.length){
    const [,i]=pop();if(closed[i])continue;closed[i]=1;if(i===gi){found=true;break;}
    const x=i%GW,y=(i/GW)|0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=GW||ny>=GH)continue;
      const ni=ny*GW+nx;if(closed[ni]||!walk(ni))continue;
      if(dx&&dy&&(!walk(y*GW+nx)||!walk(ny*GW+x)))continue;
      const ng=g[i]+(dx&&dy?1.414:1);if(ng<g[ni]){g[ni]=ng;par[ni]=i;push(ng+hf(ni),ni);}
    }
  }
  if(!found)return[];
  const out=[];for(let i=gi;i!==si&&i>=0;i=par[i])out.push({x:(i%GW+.5)*cs,y:(((i/GW)|0)+.5)*cs});
  return out.reverse();
}
function navNext(b,tx,ty,t,mk,clear,cs,ttl){
  let nv=b.nv;if(!nv)nv=b.nv={p:[],t:-999,gx:-1,gy:-1};
  const gk=Math.floor(tx/cs)+','+Math.floor(ty/cs);
  if(t-nv.t>(ttl||30)||nv.gk!==gk||!nv.p.length){nv.p=mk(b.x,b.y,tx,ty);nv.t=t;nv.gk=gk;}
  const P=nv.p;while(P.length&&Math.hypot(P[0].x-b.x,P[0].y-b.y)<cs*.55)P.shift();
  if(!P.length)return{x:tx,y:ty};
  let k=0;for(let i=Math.min(P.length-1,5);i>0;i--){if(clear(b,P[i])){k=i;break;}}
  if(k>0)P.splice(0,k);
  return P[0];
}
const brWalk=i=>{const v=BR.map[i];return v!==1&&v!==3&&v!==4;};
const brMkPath=(sx,sy,gx,gy)=>navA(BW,BH,BT,brWalk,sx,sy,gx,gy);
function brWay(b,tx,ty){return navNext(b,tx,ty,BR.t,brMkPath,(a,p)=>brLos(a,p)&&brLosW(a,p),BT,28);}
function brLosW(a,p){const dx=p.x-a.x,dy=p.y-a.y,l=Math.hypot(dx,dy)||1,nx=-dy/l*6,ny=dx/l*6;return brLos({x:a.x+nx,y:a.y+ny},{x:p.x+nx,y:p.y+ny})&&brLos({x:a.x-nx,y:a.y-ny},{x:p.x-nx,y:p.y-ny});}
function brBotAI(b){
  const B=BR,BB=BRS[b.br]||BRS[0];
  if(!b.al)return;
  if(b.cd>0)b.cd--;
  if(B.ph!=='go')return;
  let tg=null,bd=1e9;
  for(const q of Object.values(B.pl)){if(!q.al||q.team===b.team||brHidden(q,b))continue;const d=Math.hypot(q.x-b.x,q.y-b.y)+(brLos(b,q)?0:140);if(d<bd){bd=d;tg=q;}}
  let hx=0,hy=0;
  const gm=B.mode==='show'?brGasM():0;
  const out=gm>0&&(b.x<gm+14||b.x>WW-gm-14||b.y<gm*GV+14||b.y>WH-gm*GV-14);
  if(out){const w=brWay(b,WW/2,WH/2),dx=w.x-b.x,dy=w.y-b.y,l=Math.hypot(dx,dy)||1;hx=dx/l;hy=dy/l;}
  else if(b.ai>0){b.ai--;hx=Math.cos(b.hd);hy=Math.sin(b.hd);}
  else if(tg){
    const dx=tg.x-b.x,dy=tg.y-b.y,d=Math.hypot(dx,dy),want=Math.atan2(dy,dx),los=brLos(b,tg);
    b.a=angL(b.a,want,.14);
    if(d>BB.rng*.8||!los){if(los&&brLosW(b,tg)){hx=Math.cos(want);hy=Math.sin(want);}else{const w=brWay(b,tg.x,tg.y),wx=w.x-b.x,wy=w.y-b.y,wl=Math.hypot(wx,wy)||1;hx=wx/wl;hy=wy/wl;}}
    else if(d<BB.rng*.4){hx=-Math.cos(want);hy=-Math.sin(want);}
    else{if(B.t%90===((b.ah*13)|0))b.sd=-b.sd;let sa=want+b.sd*1.5;if(brSolid(b.x+Math.cos(sa)*16,b.y+Math.sin(sa)*16)){b.sd=-b.sd;sa=want+b.sd*1.5;}hx=Math.cos(sa);hy=Math.sin(sa);}
    if(los&&Math.abs(angD(b.a,want))<.22&&d<BB.rng*.95){
      if(b.sup>=100&&Math.random()<.04){brShoot(b,'s',b.a+(Math.random()-.5)*.1);}
      else if(b.cd<=0){brShoot(b,'n',b.a+(Math.random()-.5)*.2);b.cd=Math.round(BB.cd*1.35+Math.random()*16);}
    }
  }else{
    if(!b.wg||Math.hypot(b.wg.x-b.x,b.wg.y-b.y)<BT*1.2||B.t-(b.wgt||0)>600){let k=0,gx,gy;do{gx=(2+Math.random()*(BW-4))*BT;gy=(2+Math.random()*(BH-4))*BT;k++;}while(k<30&&!brWalk(Math.floor(gy/BT)*BW+Math.floor(gx/BT)));b.wg={x:gx,y:gy};b.wgt=B.t;}
    const w=brWay(b,b.wg.x,b.wg.y),dx=w.x-b.x,dy=w.y-b.y,l=Math.hypot(dx,dy)||1;hx=dx/l;hy=dy/l;
  }
  const ox=b.x,oy=b.y;brMove(b,hx*BB.spd*.92,hy*BB.spd*.92);
  if((hx||hy)&&Math.hypot(b.x-ox,b.y-oy)<BB.spd*.3){if(++b.stk>10){b.ai=30;b.hd=Math.random()*6.28;b.stk=0;}}else b.stk=0;
  if(hx||hy)b.fa=Math.atan2(hy,hx);
  if(!tg||out)b.a=angL(b.a,b.fa,.2);
}
const brGasM=()=>Math.min(380,Math.max(0,(BR.t-900)/60*5));
function brCheckEnd(){
  const B=BR,al=brAlive();
  if(B.mode==='team'){
    const a0=al.filter(p=>p.team===0).length,a1=al.filter(p=>p.team===1).length;
    if(a0&&a1)return;
    const w=a0?0:a1?1:-1;if(w>=0)B.sc[w]++;B.win=w;B.matchOver=(w>=0&&B.sc[w]>=2)?1:0;brSetPh('end');
  }else{
    if(al.length>1)return;
    B.win=al[0]?al[0].id:null;B.matchOver=1;brSetPh('end');
  }
}
const angD=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d;};
const angL=(a,b,k)=>a+angD(a,b)*k;
function brMk(r,i){
  const B=BRS[r.br|0]||BRS[0];
  const o={id:r.id,nm:r.nm||nameOf(r.id),team:r.team|0,br:r.br|0,idx:i,bot:!!r.bot,x:320,y:160,tx:320,ty:160,hp:B.hp,mhp:B.hp,al:1,a:0,fa:0,cd:0,sup:0,sh:0,dm:1,hurt:0,flash:0,kills:0,place:0,ai:0,hd:0,sd:Math.random()<.5?1:-1,ah:Math.random()*6,stk:0,lv:r.bot?(Math.random()*4|0):0,la:0,wk:0};brStats(o,0);return o;
}
function brRound(r){
  const B=BR;B.r=r;B.map=brParse(B.mapS);B.ch={};B.sh=[];B.cu=[];B.pt=[];B.t=0;B.cdT=190;B.ph='cd';B.win=null;B.endT=0;B.fr=null;B.st={l:null,a:null};
  const A=[],Bs=[],F=[];
  for(let i=0;i<B.map.length;i++){const x=(i%BW)*BT+BT/2,y=Math.floor(i/BW)*BT+BT/2,v=B.map[i];if(v===5)A.push([x,y]);else if(v===6)Bs.push([x,y]);else if(v===0)F.push([x,y]);}
  const cnt=[0,0];let k=0;
  for(const p of Object.values(B.pl)){
    brStats(p,p===B.me);p.al=1;p.cd=0;p.sup=0;p.sh=0;p.la=0;p.hurt=0;p.flash=0;p.place=0;p.stk=0;
    let L;
    if(B.mode==='team'){L=p.team===0?A:Bs;if(!L.length)L=(p.team===0?F.filter(f=>f[0]<WW/2):F.filter(f=>f[0]>=WW/2));const q=L[(cnt[p.team]++*3)%Math.max(1,L.length)]||[p.team?WW-80:80,WH/2];p.x=q[0];p.y=q[1];}
    else{L=A.concat(Bs);if(!L.length)L=F;const q=L[(k++*5)%Math.max(1,L.length)]||[WW/2,WH/2];p.x=q[0];p.y=q[1];}
    p.tx=p.x;p.ty=p.y;p.a=p.team===1&&B.mode==='team'||p.x>WW/2?Math.PI:0;p.fa=p.a;
  }
  
}
function brNextRound(){const B=BR;B.r++;brRound(B.r);netSend({t:'bst',ph:'cd',r:B.r,sc:B.sc,win:null,mo:0});}
/* ---------- server-only parts ---------- */
function brCrate(x,y){const i=Math.floor(y/BT)*BW+Math.floor(x/BT),b=BR.map[i];brCrate0(x,y);if(b===4&&BR.map[i]===0)EV.push(['c',i]);}
function brShoot(p,k,ang){
  brFire(p,k,ang,false);
  EV.push(['f',p.id,+ang.toFixed(2),k]);
  if(k==='s'){const s=(BRS[p.br]||BRS[0]).sup;if(s==='heal'||s==='shield')EV.push(['s',p.id]);}
}
function brDie(p,by){
  if(!p.al)return;
  p.place=brAlive().length;p.hp=0;p.al=0;
  const k=BR.pl[by];if(k&&k!==p&&k.team!==p.team)k.kills++;
  EV.push(['d',p.id,k&&k!==p?k.id:null,+p.x.toFixed(1),+p.y.toFixed(1)]);
}
function brHurt(p,d,by){if(!p.al||BR.ph!=='go')return;if(p.sh>0)d*=.35;d*=p.dr||1;p.hp-=d;p.hurt=10;if(p.hp<=0)brDie(p,by);}
function brSetPh(ph){const B=BR;B.ph=ph;if(ph==='end')B.endT=140;if(ph==='over')B.done=1;}

function step(){
  const B=BR;B.t++;
  const all=Object.values(B.pl);
  for(const p of all){
    if(p.hurt>0)p.hurt--;if(p.flash>0)p.flash--;if(p.sh>0)p.sh--;
    if(B.ph==='go'&&p.al&&B.t-p.la>=(p.hdl||240)&&p.hp<p.mhp)p.hp=Math.min(p.mhp,p.hp+p.mhp*.02/60*(p.hr||1));
  }
  if(B.ph==='cd'){if(B.cdT>0)B.cdT--;if(B.cdT<=0)brSetPh('go');}
  else if(B.ph==='go'&&B.t>220)brCheckEnd();
  else if(B.ph==='end'){B.endT--;if(B.endT<=0){if(B.matchOver)brSetPh('over');else brNextRound();}}
  const live=B.ph==='go';
  for(const p of all){
    if(p.bot){
      brBotAI(p);
      if(B.mode==='show'&&live&&p.al){const gm=brGasM();if(gm>0&&B.t%30===0&&(p.x<gm||p.x>WW-gm||p.y<gm*GV||p.y>WH-gm*GV))brHurt(p,8,null);}
      continue;
    }
    if(p.cd>0)p.cd--;
    if(!live||!p.al){p.fq=null;continue;}
    const I=p.inp;
    if(I&&B.t-I.t<30){
      let mx=I.mx,my=I.my;const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l;}
      const BB=BRS[p.br]||BRS[0],sp=BB.spd*(p.spm||1);
      if(mx||my){brMove(p,mx*sp,my*sp);p.fa=Math.atan2(my,mx);}
      p.a=I.a;if(!(I.a===I.a))p.a=0;
    }
    const f=p.fq;p.fq=null;
    if(f){
      const a=f.a!=null?f.a:brAuto(p);
      if(f.k==='n'&&p.cd<=0)brShoot(p,'n',a);
      else if(f.k==='s'&&p.sup>=100)brShoot(p,'s',a);
    }
    if(B.mode==='show'){const gm=brGasM();if(gm>0&&B.t%30===0&&(p.x<gm||p.x>WW-gm||p.y<gm*GV||p.y>WH-gm*GV))brHurt(p,8,null);}
    for(let i=B.cu.length-1;i>=0;i--){const o=B.cu[i];if(Math.hypot(o.x-p.x,o.y-p.y)<13){B.cu.splice(i,1);p.hp=Math.min(p.mhp,p.hp+p.mhp*.18);p.dm=Math.min((p.dbase||1)+.8,p.dm+.08);EV.push(['p',+o.x.toFixed(1),+o.y.toFixed(1)]);}}
  }
  for(const b of B.sh){
    b.l--;
    for(let s=0;s<2&&!b.dead;s++){
      b.x+=b.vx/2;b.y+=b.vy/2;
      const v=brT(b.x,b.y);
      if(v===1||v===4){if(v===4)brCrate(b.x,b.y);EV.push(['h',+b.x.toFixed(1),+b.y.toFixed(1)]);b.dead=1;break;}
      for(const p of all){
        if(!p.al||p.id===b.o||p.team===b.t||b.hit[p.id])continue;
        if(Math.hypot(p.x-b.x,p.y-b.y)>b.r+7)continue;
        brHurt(p,b.d,b.o);
        EV.push(['h',+b.x.toFixed(1),+b.y.toFixed(1)]);
        const sh_=B.pl[b.o];if(sh_&&!b.s)sh_.sup=Math.min(100,sh_.sup+b.d*.35*(sh_.sg||1));
        if(b.pr)b.hit[p.id]=1;else{b.dead=1;break;}
      }
    }
    if(b.l<=0)b.dead=1;
  }
  B.sh=B.sh.filter(b=>!b.dead);
}
const r1=v=>Math.round(v*10)/10;
class BrSim{
  /* cfg: {mode,map,mn,ro:[{id,nm,br,bot,team}]}  send(m): broadcast to everyone in the room */
  constructor(cfg,send){
    this.send=send;this.acc=0;this.last=Date.now();this.dead=0;this.n=0;
    BR=null;
    const map=new Array(BW*BH).fill(0);for(let i=0;i<map.length;i++)map[i]=clamp((+cfg.map[i])|0,0,6);
    const B={host:1,mode:cfg.mode==='team'?'team':'show',mapS:cfg.map,mn:cfg.mn||'',map,ch:{},pl:{},sh:[],pt:[],cu:[],t:0,ph:'cd',cdT:190,r:1,sc:[0,0],endT:0,win:null,matchOver:0,st:{l:null,a:null},nb:0};
    this.B=B;BR=B;EV=[];
    cfg.ro.forEach((r,i)=>{const o=brMk(r,i);if(!r.bot){o.lv=0;o.g={};}else o.g={};brStats(o);B.pl[r.id]=o;if(r.bot)B.nb++;});
    brRound(1);
  }
  join(id,j){            /* player reports brawler / level / gears during the countdown */
    const B=this.B,p=B.pl[id];if(!p||p.bot||B.ph!=='cd'||B.r!==1)return;
    BR=B;
    p.br=clamp(j.br|0,0,BRS.length-1);p.lv=clamp(j.lv|0,0,9);
    const g={};if(Array.isArray(j.g))for(const k of j.g.slice(0,2))if(['spd','hp','dmg','arm','sup','rgn'].includes(k))g[k]=1;
    p.g=g;brStats(p);
    if(typeof j.nm==='string')p.nm=j.nm.slice(0,16);
  }
  input(id,m){
    const B=this.B,p=B.pl[id];if(!p||p.bot)return;
    if(m.t==='bi'){const mx=+m.mx,my=+m.my,a=+m.a;if(mx===mx&&my===my&&a===a)p.inp={mx:clamp(mx,-1,1),my:clamp(my,-1,1),a,t:B.t};}
    else if(m.t==='bf'){if(m.k==='n'||m.k==='s')p.fq={k:m.k,a:(typeof m.a==='number'&&m.a===m.a)?m.a:null};}
    else if(m.t==='bjoin')this.join(id,m);
  }
  drop(id){const p=this.B.pl[id];if(!p||p.bot)return;BR=this.B;if(p.al&&this.B.ph==='go')brDie(p,null);p.gone=1;}
  tick(now){
    if(this.dead)return;
    this.acc+=Math.min(250,now-this.last);this.last=now;
    while(this.acc>=1000/60){
      this.acc-=1000/60;
      BR=this.B;step();
      if(++this.n%3===0)this.snap();
      if(this.B.done){this.snap();this.dead=1;return;}
    }
  }
  snap(){
    const B=this.B;
    const pl=Object.values(B.pl).map(p=>[p.id,r1(p.x),r1(p.y),+p.a.toFixed(2),Math.round(p.hp),p.mhp,p.al?1:0,p.sh,Math.round(p.sup),p.br,p.flash,p.hurt,p.cd,p.kills,p.place,+p.dm.toFixed(2),p.lv|0,p.nm]);
    const m={t:'bsn',tt:B.t,ph:B.ph,r:B.r,sc:B.sc,win:B.win,mo:B.matchOver?1:0,cdT:B.cdT,pl,sh:B.sh.map(b=>[r1(b.x),r1(b.y),+b.vx.toFixed(2),+b.vy.toFixed(2),b.r,b.pr?1:0,b.s?1:0,b.c]),cu:B.cu.map(o=>[o.x,o.y]),ev:EV};
    EV=[];this.send(m);
  }
}
module.exports={BrSim};
