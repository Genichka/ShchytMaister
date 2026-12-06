/* ===== Геометрія щитка, трасування перемичок, малювання ===== */
const G = { W:840, X0:96, MW:54, INY:36 };
// CHX[c] — додаткова висота каналу c (0 — над рейкою 1, c — між рейками c і c+1, R — під останньою рейкою), щоб перемички
// йшли з відступом одна від одної; рахує fitChannels() перед кожним малюванням
let CHX=[]; const chx = c => CHX[c]||0, chxSum = () => CHX.reduce((a,v)=>a+(v||0),0);
const devTop = r => { let y=208+r*380; for(let c=0;c<=r;c++) y+=chx(c); return y; }, devBot = r => devTop(r)+240;
const busY = () => devBot(S.board.rails-1)+118+chx(S.board.rails), tbY = () => busY()+70, enclB = () => (S.board.tb&&groupsOf().length?tbY()+44:busY()+36), panelH = () => enclB()+10;
const fieldY = () => panelH()+34;
function fieldLayout(){ const out=[]; let x=24, row=0; for(const f of S.field){ const w=FT[f.type].fw; if(x+w>824&&x>24){ x=24; row++; } out.push({f,x,y:fieldY()+row*170}); x+=w+14; } return {items:out, rows:out.length?row+1:0}; }
const totalH = () => S.field.length ? fieldY()+fieldLayout().rows*170 : panelH();
let LSP={}, SSP={L:7,R:7}, LANEN={};
const LANE_SP = 12;   // відстань між паралельними перемичками в каналі, px (товщина перемички з обводкою — до 9,5 px)
const laneY = (c,s,i) => { const sp=LSP[c+s]||7; return s==="l" ? devTop(c)-20-sp*i : devBot(c-1)+20+sp*i; };
const sideX = (side,i) => side==="L" ? 86-(SSP.L||7)*i : 754+(SSP.R||7)*i;
const SW = {1.5:3,2.5:3.6,4:4.3,6:5,10:6,16:7,25:7.6,35:8.2,50:9};
function inputX(){ const m={}; let x=120; const multi=S.board.inputs.length>1, lw=inp=>(inp.label.length+(inp.inv?30:10))*5.8;   // ширина підпису «Ввід 2 · генератор · ~230 В»
  for(const inp of S.board.inputs){ inp.terms.forEach((t,i)=>{ m[inp.id+":"+t]=x+i*36; }); m[inp.id]=x; x+=Math.max(inp.terms.length*36+(multi?64:34),multi?lw(inp):0); } return m; }   // між вводами — місце для підпису
function busRow(){ const b=S.board, n=b.xn, m=b.xt.length, p=b.xpe, cnt=n+m+p, gaps=(m?2:1)*20, bx=b.bx||{};
  let sp=28; if(cnt*sp+gaps>600) sp=(600-gaps)/cnt; const pos={}; let x=bx.xn!=null?bx.xn:124;
  for(let i=0;i<n;i++){ pos["xn:"+i]=x; x+=sp; } x+=20-sp+sp;
  if(m){ b.xt.forEach(t=>{ pos["xt:"+t.k]=x; x+=sp; }); x+=20; }
  if(bx.xpe!=null) x=Math.max(x,Math.min(bx.xpe,800-(p-1)*sp)); else x+=Math.max(0,716-(x+(p-1)*sp)); for(let i=0;i<p;i++){ pos["xpe:"+i]=x; x+=sp; }
  let tsp=26, tgap=12; const tg=b.tb?groupsOf():[], tn=tg.reduce((a,g)=>a+tbTerms(g).length,0); if(tn){ const AV=740;   // колодка не виходить за рейку/корпус: звужуємо клеми й проміжки між групами
    if(tn*tsp+(tg.length-1)*tgap>AV){ tgap=tg.length>8?4:8; tsp=Math.max(8,Math.min(26,(AV-(tg.length-1)*tgap)/tn)); }
    const tw=tn*tsp+(tg.length-1)*tgap; let tx2=bx.tb!=null?Math.max(40+tsp/2,Math.min(bx.tb,800-tw+tsp/2)):420-tw/2+tsp/2; for(const g of tg){ for(const t of tbTerms(g)){ pos[tbK(g,t)]=tx2; tx2+=tsp; } tx2+=tgap; } }
  return {pos,sp,tsp}; }
let GEO=null;
function geoCache(){ GEO={inx:inputX(), bus:busRow()}; return GEO; }
function termX(d,t){ const def=T[d.type]; if(t.m!==undefined) return G.X0+(d.slot+t.m)*G.MW+G.MW/2;
  const side=def.terms.filter(x=>x.s===t.s), i=side.indexOf(t); return G.X0+(d.slot+(def.bx||0))*G.MW+(i+0.5)*((def.bw||def.w)*G.MW)/side.length; }   // bw — справжня ширина корпусу (може бути вужчою за місця на рейці)
function termPos(key){
  const [o,k]=key.split(":"), R=S.board.rails, g=GEO||geoCache();
  if(S.board.inputs.some(i=>i.id===o)) return {x:g.inx[key], y:G.INY, c:0, s:"l"};
  if(o==="xn"||o==="xpe"||o==="xt"){ const x=g.bus.pos[key]; return x===undefined?null:{x, y:busY(), c:R, s:"u"}; }
  if(o==="tb"){ const x=g.bus.pos[key]; return x===undefined?null:{x, y:tbY(), c:R, s:"u"}; }
  const d=S.devices.find(x=>x.id===o); if(!d) return null; const t=T[d.type].terms.find(t=>t.k===k); if(!t) return null; const r=d.rail||0;
  if(t.s==="L"||t.s==="R") return {x:G.X0+d.slot*G.MW+t.sx, y:devTop(r)+t.sy, c:r, s:"l", side:t.s, d, r};
  const iy=T[d.type].iy||22;   // iy — відступ клем від верху й низу (низькі модулі, як клеми WAGO)
  return t.s==="top" ? {x:termX(d,t), y:devTop(r)+iy, c:r, s:"l"} : {x:termX(d,t), y:devBot(r)-iy, c:r+1, s:"u"};
}
// межі каналу c (між рейкою c-1 і c): куди можна відвести горизонтальну ділянку перемички пальцем чи мишею
const chanLim = c => { const R=S.board.rails; return [c===0?60:devBot(c-1)+4, c===R?(S.board.tb&&groupsOf().length?tbY()-20:busY()-14):devTop(c)-4]; };
const clampV = (v,[a,b]) => Math.max(a,Math.min(b,v));
function route(){
  const items=[], ends=[];
  const sideEnd=(P,O)=>{ if(!P.side) return; const up=O.y<P.y; P.c=up?P.r:P.r+1; P.s=up?"l":"u"; P.up=up; ends.push(P); };
  const pairs=S.wires.map(w=>[w,termPos(w.a),termPos(w.b)]).filter(([,A,B])=>A&&B);
  for(const [,A,B] of pairs){ sideEnd(A,B); sideEnd(B,A); }
  { const grp={}; for(const P of ends) (grp[P.d.id+P.side+P.up]||(grp[P.d.id+P.side+P.up]=[])).push(P);
    for(const L of Object.values(grp)){ const t=T[L[0].d.type], x0=G.X0+(L[0].d.slot+(t.bx||0))*G.MW, gw=(t.bx||0)*G.MW-6, sp=Math.max(2.5,Math.min(6,gw/(L.length+0.5)));
      L.sort((p,q)=>L[0].up?p.y-q.y:q.y-p.y).forEach((P,i)=>{ P.stub=P.x; P.x=P.side==="R"?x0+(t.bw||t.w)*G.MW+4+i*sp:x0-4-i*sp; }); } }
  for(const [w,A0,B0] of pairs){ let A=A0, B=B0;
    if(A.c===B.c){ const set=(A.s==="u"||B.s==="u")?"u":"l"; items.push({w,A,B,cross:false,set,span:Math.abs(A.x-B.x)}); }
    else { let sw=false; if(A.c>B.c){ [A,B]=[B,A]; sw=true; } const side=(A.x+B.x)/2<G.W/2?"L":"R", sx=sideX(side,0);
      items.push({w,A,B,sw,cross:true,side,span:Math.abs(A.x-sx)+Math.abs(B.x-sx)+Math.abs(A.c-B.c)*50}); } }
  const lanes={};
  const take=(key,a,b)=>{ const lo=Math.min(a,b)-7, hi=Math.max(a,b)+7, L=lanes[key]||(lanes[key]=[]);
    for(let i=0;;i++){ const q=L[i]||(L[i]=[]); if(!q.some(([p,r])=>lo<r&&p<hi)){ q.push([lo,hi]); return i; } } };
  items.sort((p,q)=>p.span-q.span);
  for(const it of items){ if(!it.cross) it.lane=take(it.A.c+it.set,it.A.x,it.B.x);
    else { const sx=sideX(it.side,3); it.la=take(it.A.c+it.A.s,it.A.x,sx); it.lb=take(it.B.c+it.B.s,it.B.x,sx); } }
  for(const side of ["L","R"]){ const cs=items.filter(i=>i.cross&&i.side===side).sort((p,q)=>(p.la+p.lb)-(q.la+q.lb)); cs.forEach((it,i)=>it.ls=i); SSP[side]=Math.max(2.2,Math.min(11,58/Math.max(1,cs.length-0.5))); }
  LSP={}; const R=S.board.rails, n=key=>(lanes[key]||[]).length; LANEN={}; for(const key of Object.keys(lanes)) LANEN[key]=n(key);
  for(const key of Object.keys(lanes)){ const c=parseInt(key), st=key.slice(-1); let avail;
    if(st==="l"&&c===0) avail=devTop(0)-20-92; else if(st==="u"&&c===R) avail=busY()-30-(devBot(R-1)+20);
    else avail=(devTop(c)-devBot(c-1)-40)*n(key)/Math.max(1,n(c+"u")+n(c+"l"));
    LSP[key]=Math.max(2.5,Math.min(LANE_SP,avail/Math.max(1,n(key)-0.5))); }
  const out={};
  for(const it of items){ const {A,B}=it;
    const w=it.w;
    if(!it.cross){ let y=laneY(A.c,it.set,it.lane); if(w.ry!=null) y=clampV(w.ry,chanLim(A.c)); out[w.id]=[[A.x,A.y],[A.x,y],[B.x,y],[B.x,B.y]]; }
    else { let sx=sideX(it.side,it.ls), ya=laneY(A.c,A.s,it.la), yb=laneY(B.c,B.s,it.lb);
      if(w.rx!=null) sx=clampV(w.rx,[20,820]); if(w.rya!=null) ya=clampV(w.rya,chanLim(A.c)); if(w.ryb!=null) yb=clampV(w.ryb,chanLim(B.c));
      out[w.id]=[[A.x,A.y],[A.x,ya],[sx,ya],[sx,yb],[B.x,yb],[B.x,B.y]]; out[w.id].sw=it.sw; }
    if(A.stub!==undefined) out[w.id].unshift([A.stub,A.y]); if(B.stub!==undefined) out[w.id].push([B.stub,B.y]); }   // sw — траса намальована від кінця b до a
  return out;
}
// Канали між рейками ростуть настільки, щоб паралельні перемички йшли з відступом LANE_SP (не більше +200 px на канал)
function fitChannels(){ CHX=[]; if(!S.wires.length) return; route(); const R=S.board.rails, n=k=>LANEN[k]||0, ch=[];
  ch[0]=LANE_SP*(n("0l")-0.5)-(devTop(0)-20-92);
  for(let c=1;c<R;c++) ch[c]=LANE_SP*(n(c+"u")+n(c+"l"))-(devTop(c)-devBot(c-1)-40);
  ch[R]=LANE_SP*(n(R+"u")-0.5)-(busY()-30-(devBot(R-1)+20));
  CHX=ch.map(v=>Math.max(0,Math.min(200,Math.ceil(v||0)))); }
function rpath(pts,r=7){
  const p=pts.filter((q,i)=>i===0||q[0]!==pts[i-1][0]||q[1]!==pts[i-1][1]); let d="M"+p[0][0]+" "+p[0][1];
  for(let i=1;i<p.length-1;i++){ const [x0,y0]=p[i-1],[x1,y1]=p[i],[x2,y2]=p[i+1];
    const l1=Math.hypot(x1-x0,y1-y0), l2=Math.hypot(x2-x1,y2-y1), rr=Math.min(r,l1/2,l2/2);
    if(rr<1||(x0===x1&&x1===x2)||(y0===y1&&y1===y2)){ d+=" L"+x1+" "+y1; continue; }
    d+=` L${(x1-(x1-x0)/l1*rr).toFixed(1)} ${(y1-(y1-y0)/l1*rr).toFixed(1)} Q${x1} ${y1} ${(x1+(x2-x1)/l2*rr).toFixed(1)} ${(y1+(y2-y1)/l2*rr).toFixed(1)}`; }
  const q=p[p.length-1]; return d+" L"+q[0]+" "+q[1];
}
const screw = (x,y,r=11) => `<circle class="screw" cx="${x}" cy="${y}" r="${r}"/><path class="screw-x" d="M${x-r*0.55} ${y}h${r*1.1}M${x} ${y-r*0.55}v${r*1.1}"/>`;
// Підпис під модулем між кольоровою смугою (до y+193) і нижніми гвинтами (від y+207): один рядок до 7,2 px,
// два рядки — до 6 px; якщо й так не влазить — дрібніше (до 4,8), обрізаємо лише в крайньому разі
function capLines(cap,w){ const cw=w-6, words=String(cap).split(/\s+/).filter(Boolean), txt=words.join(" ");
  const mc=fs=>Math.max(4,Math.floor(cw/(fs*0.56)));
  for(let fs=7.2;fs>=5.99;fs-=0.4) if(txt.length<=mc(fs)) return {fs:+fs.toFixed(1),lines:txt?[txt]:[],y0:203};
  let last=null;
  for(let fs=6;fs>=4.79;fs-=0.4){ const maxc=mc(fs), lines=[]; let cur="";
    for(const wd of words){ if((cur+" "+wd).trim().length>maxc&&cur){ lines.push(cur); cur=wd; } else cur=(cur+" "+wd).trim(); } if(cur) lines.push(cur);
    last={fs:+fs.toFixed(1),lines,maxc}; if(lines.length<=2&&lines.every(l=>l.length<=maxc)) break; }
  const lines=last.lines.slice(0,2).map((l,i)=>l.length>last.maxc||(i===1&&last.lines.length>2)?l.slice(0,last.maxc-1)+"…":l);
  return {fs:last.fs,lines,y0:lines.length>1?205.5-last.fs-1:203}; }
const desPill = (cx,y,des) => { const pw=Math.max(38,des.length*7+12); return `<rect x="${cx-pw/2}" y="${y}" width="${pw}" height="15" rx="7.5" fill="#fade2a" stroke="#b39800"/>`+tx(cx,y+11,des,{fs:9.5,fw:700,ff:"var(--mono)",fill:"#222"}); };
function devSVG(d){
  const t=T[d.type], r=d.rail||0, x=G.X0+(d.slot+(t.bx||0))*G.MW+1, w=(t.bw||t.w)*G.MW-2, y=devTop(r), cx=x+w/2, on=d.on&&!d.trip, heat=S.heat[d.id]||0, H=240;
  let s=`<g data-dev="${d.id}">`;
  if(heat>0.15) s+=`<rect class="heat" x="${x-3}" y="${y-3}" width="${w+6}" height="${H+6}" rx="6" fill="none" stroke="var(--orange)" stroke-width="3"/>`;
  if(S.selDev===d.id) s+=`<rect x="${x-3}" y="${y-3}" width="${w+6}" height="${H+6}" rx="6" fill="none" stroke="var(--blue)" stroke-width="2.5"/>`;
  const fillB=t.body||devFill(d), bh=t.bh||H, iy=t.iy||22; s+=`<rect class="devb" x="${x}" y="${y+(H-bh)/2}" width="${w}" height="${bh}" rx="${t.bh?2:4}"${fillB?` style="fill:${fillB}"`:""}/>`+(t.full?"":`<rect class="devf" x="${x+3}" y="${y+46}" width="${w-6}" height="118" rx="2"${t.faceFill?` style="fill:${t.faceFill}"`:""}/>`);
  const sr=t.sr||(t.terms.filter(q=>q.s==="top").length>w/27?9:11);
  const bx=t.terms.filter(q=>q.s==="bot").map(q=>termX(d,q)).sort((a,c)=>a-c), side=bx.every((v,i)=>!i||v-bx[i-1]>=44);
  for(const tm of t.terms){ const X=termX(d,tm);
    if(tm.s==="top") s+=screw(X,y+iy,sr)+(tm.nl?"":tx(X,y+iy+20,tm.l,{fs:6.8}));   // nl — підпис малює сам модуль
    else if(tm.s==="bot"){ const lw=String(tm.l).length*3.9, pv=bx.filter(v=>v<X-1).pop(), nx=bx.find(v=>v>X+1);   // підпис нижньої клеми — збоку від гвинта, щоб не налазив на наклейку і сусідній гвинт
      const fitL=X-sr-2-lw>=Math.max(x+2,pv!==undefined?pv+sr+2:-1e9), fitR=X+sr+2+lw<=Math.min(x+w-2,nx!==undefined?nx-sr-2:1e9);
      s+=screw(X,y+H-iy,sr)+(tm.nl?"":side&&(fitL||fitR)
        ? ((X<cx-w/5&&fitL)||!fitR ? tx(X-sr-2,y+H-iy+3,tm.l,{fs:6.8,a:"end"}) : tx(X+sr+2,y+H-iy+3,tm.l,{fs:6.8,a:"start"})) : tx(X,y+H-iy+19,tm.l,{fs:6})); } }
  const bn=brandName(d), shp=shopFor(d), own=t.maker||brandOf(d)!=="eua";   // модуль є в «Замовити» — замість напису EnergyUA маленька наліпка QR; дотик — великий код
  if(shp){ const sz=w<60?15:17, [qx,qy]=t.qrPos?t.qrPos({x,y,w,cx}):[cx,y+40]; s+=qrSticker(shp,qx,qy,sz); if(own&&w>=100&&!t.noBrand) s+=tx(cx+sz/2+4,y+55,bn,{fs:6.4,fw:700,a:"start",fill:"#2f6fdf"}); }   // qrPos — модуль сам каже, де клеїти QR; noBrand — логотип малює сам модуль
  else if(!t.noBrand) s+=tx(cx,y+56,bn,{fs:bn.length>9?6.2:7,fw:700,fill:t.maker?"#2f6fdf":undefined});
  if(t.face) s+=t.face(d,{x,y,w,cx,on});
  if(!t.full){ const des=desig(d);   // full — позначення й підпис модуль малює сам (desPill)
  s+=desPill(cx,y+168,des);
  const gc=d.group?d.group.color:(d.capColor||"#8f93a2"); s+=`<rect x="${x+2}" y="${y+188}" width="${w-4}" height="5" fill="${gc}"/>`;
  const cl=capLines(d.group?d.group.name:(d.cap||t.cap||t.short),w);
  cl.lines.forEach((ln,i)=>{ s+=tx(cx,y+cl.y0+i*(cl.fs+1),ln,{fs:cl.fs}); }); }
  if(S.mode==="test"&&S.sim&&S.sim.I&&S.sim.I[d.id]!==undefined&&(t.prot||t.rcd||t.meter)){ const I=S.sim.I[d.id], tw=Math.min(w-8,46), ov=I>protIn(d)&&t.prot;
    s+=`<rect x="${cx-tw/2}" y="${y+155}" width="${tw}" height="9.5" rx="2" fill="#16181c"/>`+tx(cx,y+162.4,fmt(I,I<10?1:0)+" А",{fs:7,ff:"var(--mono)",fw:600,fill:ov?"#ff6b5a":I>0.05?"#5fe36b":"#7c828c"}); }
  if(d.trip) s+=`<circle cx="${x+w-8}" cy="${y+8}" r="7" fill="var(--red)"/><text x="${x+w-8}" y="${y+12}" font-size="10" font-weight="700" text-anchor="middle" fill="#fff">!</text>`;
  return s+"</g>";
}
function renderEmpty(){ const svg=$("svg"); svg.setAttribute("viewBox","0 0 600 120"); let s="";   // сітку малює CSS (.scroller.empty) — на все поле
  s+=`<text x="300" y="52" text-anchor="middle" font-size="30" font-weight="600" fill="var(--muted)">Немає відкритого щитка</text><text x="300" y="90" text-anchor="middle" font-size="17" fill="var(--muted)">Складіть власний щиток з нуля або відкрийте приклад</text>`;
  svg.innerHTML=s; }
function render(){ if(S.noDoc){ renderEmpty(); return; } 
  geoCache(); fitChannels(); const R=S.sim||{liveW:new Set()}, svg=$("svg"), H=totalH(), B=busY(), b=S.board, inx=GEO.inx; let s="";
  svg.setAttribute("viewBox",`-56 0 952 ${H+36}`);   // поля з боків і знизу — під розмірні лінії
  s+=`<rect class="encl" x="14" y="70" width="812" height="${enclB()-70}" rx="10"/><rect class="encl-in" x="26" y="82" width="788" height="${enclB()-94}" rx="6"/>`;
  { const eb=enclB(), mm=px=>Math.round(px/G.MW*17.5), ex=-24, ey=eb+24;   // розміри корпуса: модуль DIN 17,5 мм = ширина слота на схемі
    s+=`<g class="dim"><path d="M14 70H${ex-6}M14 ${eb}H${ex-6}M${ex} 70V${eb}M${ex-4} 76L${ex} 70L${ex+4} 76M${ex-4} ${eb-6}L${ex} ${eb}L${ex+4} ${eb-6}`+
      `M14 ${eb}V${ey+6}M826 ${eb}V${ey+6}M14 ${ey}H826M20 ${ey-4}L14 ${ey}L20 ${ey+4}M820 ${ey-4}L826 ${ey}L820 ${ey+4}"/></g>`+
      `<text class="dim-t" x="420" y="${ey-6}">≈ ${mm(812)} мм</text><text class="dim-t" x="${ex-8}" y="${(70+eb)/2}" transform="rotate(-90 ${ex-8} ${(70+eb)/2})">≈ ${mm(eb-70-chxSum())} мм</text>`; }   // розмір корпуса — без запасу на відступи перемичок
  for(const [cx,cy] of [[44,100],[796,100],[44,enclB()-30],[796,enclB()-30]]) s+=`<circle cx="${cx}" cy="${cy}" r="6" fill="none" stroke="var(--muted)" stroke-width="1.5"/>`;
  for(let r=0;r<b.rails;r++) s+=`<rect class="rail" x="40" y="${devTop(r)+64}" width="760" height="46" rx="2" opacity=".55"/><rect class="rail" x="40" y="${devTop(r)+74}" width="760" height="26" opacity=".9"/>`;
  const used=S.devices.reduce((a,d)=>a+T[d.type].w,0);
  s+=`<text class="lab" x="810" y="78" font-size="10" text-anchor="end">${b.rails>1?"ЩРН-"+12*b.rails:"ЩРН-12"} · ${12*b.rails} модулів · зайнято ${used}</text>`;
  const bp=GEO.bus.pos, sp=GEO.bus.sp, xs=k=>bp[k];
  if(b.xn){ s+=`<rect x="${xs("xn:0")-16}" y="${B-12}" width="${xs("xn:"+(b.xn-1))-xs("xn:0")+32}" height="24" rx="3" fill="#2f6fdf"/>`+tx(xs("xn:0")-16,B-18,"N · XN1",{c:"lab",fs:10,a:"start"}); }
  if(b.xpe){ const a=xs("xpe:0")-16, w=xs("xpe:"+(b.xpe-1))-xs("xpe:0")+32; s+=`<rect x="${a}" y="${B-12}" width="${w}" height="24" rx="3" fill="#f2c400"/>`;
    for(let i=0;i<b.xpe;i++) s+=`<rect x="${xs("xpe:"+i)-7}" y="${B-12}" width="14" height="24" fill="#2e9a3e" opacity=".85"/>`; s+=tx(a,B-18,"PE · XPE1",{c:"lab",fs:10,a:"start"}); }
  if(b.xt.length){ const a=xs("xt:"+b.xt[0].k)-14, z=xs("xt:"+b.xt[b.xt.length-1].k)+14; s+=`<rect x="${a}" y="${B-14}" width="${z-a}" height="28" rx="2" fill="#7c8590"/>`+tx(a,B-18,"XT1 · до обладнання",{c:"lab",fs:10,a:"start"});
    for(const t of b.xt){ const x=xs("xt:"+t.k); s+=`<text class="lab" x="${x+3}" y="${B+20}" font-size="7.5" text-anchor="end" transform="rotate(-60 ${x+3} ${B+20})">${esc(t.l)}</text>`; } }
  if(b.tb&&groupsOf().length){ const TY=tbY(), ts=GEO.bus.tsp, gs=groupsOf(), all=gs.flatMap(g=>tbTerms(g).map(t=>bp[tbK(g,t)]));
    s+=`<rect class="rail" x="${Math.min(...all)-22}" y="${TY-13}" width="${Math.max(...all)-Math.min(...all)+44}" height="26" rx="2" opacity=".9"/>`+tx(Math.min(...all)-22,TY-18,"XT2 · клемна колодка відхідних ліній",{c:"lab",fs:10,a:"start"});
    for(const g of gs){ const ts2=tbTerms(g), x0=bp[tbK(g,ts2[0])], x1=bp[tbK(g,ts2[ts2.length-1])];
      for(const t of ts2){ const X=bp[tbK(g,t)], c=t==="N"?"#2f6fdf":t==="PE"?"#f2c400":"#9aa0a6"; s+=`<rect x="${X-ts/2+1}" y="${TY-15}" width="${ts-2}" height="30" rx="2" fill="${c}" stroke="#555" stroke-width=".8"/>`+(t==="PE"?`<rect x="${X-ts/2+1}" y="${TY+4}" width="${ts-2}" height="5" fill="#2e9a3e"/>`:"")+screw(X,TY,ts<22?Math.max(4,ts*0.38):9); }
      s+=`<rect x="${x0-ts/2+1}" y="${TY+17}" width="${x1-x0+ts-2}" height="4" fill="${g.group.color}"/>`+tx((x0+x1)/2,TY+31,ts<20?desig(g):desig(g)+" · "+ts2.join(" "),{c:"lab",fs:ts<20?6.5:7.5}); } }
  for(const k of Object.keys(bp)) if(!/^tb:/.test(k)) s+=screw(bp[k],B,sp<26?9:11);
  for(const inp of b.inputs){ const src=S.src[inp.id]||{}, x0=inx[inp.id];
    if(inp.inv){ const live=srcLive(inp,src), st=!src.on?"вимкнено":src.fault>0?"захист":src.low?"АКБ розряджена":"~230 В";
      s+=tx(x0-16,12,`${inp.label} · ${st} · АКБ ${Math.round(src.soc??80)} %`,{c:"lab",fs:9.5,a:"start",fill:live?"var(--green)":src.on?"var(--red)":undefined}); }
    else s+=tx(x0-16,12,inp.label+(inp.terms.every(t=>t==="PE")?"":" · "+(src.on?"~"+Math.round(src.U*(inp.terms.includes("L1")?1.732:1))+" В":"0 В")),{c:"lab",fs:9.5,a:"start",fill:src.on?"var(--green)":undefined});
    for(const t of inp.terms){ const x=inx[inp.id+":"+t]; s+=`<rect x="${x-16}" y="20" width="32" height="32" rx="3" fill="var(--panel2)" stroke="var(--line)"/>`+screw(x,G.INY)+tx(x,64,t,{c:"lab",fs:8.5}); } }
  if(S.mode==="mount") for(let r=0;r<b.rails;r++) for(let i=0;i<SLOTS;i++){ if(devAt(r,i)) continue; const fits=!S.pick||freeAt(r,i,T[S.pick].w,S.moveDev?S.devices.find(x=>x.id===S.moveDev):undefined);
    s+=`<rect class="slot" data-slot="${r}:${i}" x="${G.X0+i*G.MW+3}" y="${devTop(r)}" width="${G.MW-6}" height="240" rx="4" style="${S.pick&&fits?"stroke:var(--blue);opacity:1":""}${S.pick&&!fits?";opacity:.2":""}${!S.pick&&S.slotTo&&S.slotTo[0]===r&&S.slotTo[1]===i?"stroke:var(--orange);stroke-width:3;opacity:1":""}"/>`+tx(G.X0+i*G.MW+G.MW/2,devTop(r)+130,String(r*12+i+1),{c:"lab",fs:10}); }
  for(const d of S.devices) s+=devSVG(d);
  if(S.comb){ const cr=S.comb.rail||0, cov=S.devices.filter(d=>d.type==="qf1p"&&(d.rail||0)===cr&&d.slot>=S.comb.from&&d.slot<=S.comb.to).map(d=>G.X0+d.slot*G.MW+G.MW/2), y=devTop(cr);
    if(cov.length){ const a=Math.min(...cov)-10, z=Math.max(...cov)+10; for(const x of cov) s+=`<rect x="${x-3}" y="${y-10}" width="6" height="24" fill="var(--brass)"/>`;
      s+=`<rect x="${a}" y="${y-14}" width="${z-a}" height="9" rx="2" fill="var(--brass)" stroke="#9b7d22"/>`+tx(a,y-18,`Гребінка 1P · ${cov.length} мод.`,{c:"lab",fs:8.5,a:"start"}); } }
  if(S.field.length){ for(const {f,x,y:fy} of fieldLayout().items){ const ft=FT[f.type], cx=x+ft.fw/2; let k=0;
      for(const tk of ft.terms){ const key=f.map[tk], X=bp[key]; if(X===undefined) continue;
        s+=`<path d="M${X} ${B+12} V${enclB()+6+k*3} H${cx-12+k*5} V${fy}" fill="none" stroke="#6b7380" stroke-width="2.4" stroke-linejoin="round"/>`; k++; }
      s+=`<g data-field="${f.id}" style="cursor:pointer">${ft.draw(f,x,fy)}</g>`+(S.selDev===f.id?`<rect x="${x-3}" y="${fy-3}" width="${ft.fw+6}" height="156" rx="10" fill="none" stroke="var(--blue)" stroke-width="2.5"/>`:""); } }
  const P=route();
  for(const w of S.wires){ const pts=P[w.id]; if(!pts) continue; const d=rpath(pts), sw=SW[w.sec]||4, col=wHex(w), pe=wColKey(w)==="pe";
    const dw=`data-w="${w.id}"`;
    if(S.selWire===w.id) s+=`<path ${dw} class="wsel${S.moveEnd?" moving":""}" d="${d}" stroke-width="${sw+10}"/>`;
    s+=`<path ${dw} class="wire" d="${d}" stroke="${wDark(w)?"#8a9099":"var(--encl-in)"}" stroke-width="${sw+2.5}"/>`;
    if(pe) s+=`<path ${dw} class="wire" d="${d}" stroke="var(--wPEy)" stroke-width="${sw}"/><path ${dw} class="wire" d="${d}" stroke="var(--wPEg)" stroke-width="${sw}" stroke-dasharray="9 9" stroke-linecap="butt"/>`;
    else s+=`<path ${dw} class="wire" d="${d}" stroke="${col}" stroke-width="${sw}"/>`;
    const fl=R.flow&&R.flow[w.id];
    if(fl){ const dur=Math.max(0.35,1.5-Math.log10(1+fl.I)*0.7).toFixed(2);   // більший струм — швидший рух
      const ab=(fl.dir>0)!==!!pts.sw;   // рух від кінця a до b? (траса між каналами могла бути побудована у зворотному порядку)
      s+=`<path class="flow" data-fw="${w.id}" d="${ab?d:rpath(pts.slice().reverse())}" stroke-width="${Math.max(1.5,sw-2.5)}" style="animation-duration:${dur}s"/>`; }
    else if(R.liveW.has(w.id)) s+=`<path class="flow idle" d="${d}" stroke-width="${Math.max(1.5,sw-2.5)}"/>`;
    for(const [x,y] of [pts[0],pts[pts.length-1]]) s+=`<circle cx="${x}" cy="${y}" r="4" fill="var(--brass)"/>`;
    if(S.selWire===w.id){ const ends=[["a",pts[0]],["b",pts[pts.length-1]]]; for(const [e,[x,y]] of ends) s+=`<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="var(--blue)" stroke-width="2.5"${S.moveEnd&&S.moveEnd.end===e?' stroke-dasharray="4 3"':""}/>`; }
    if(!S.moveEnd&&!S.demo) s+=`<path class="wire-hit" data-wire="${w.id}" d="${d}"/>`; }
  if(S.mode==="wire"&&typeof gHL==="function"){ const hl=gHL(); if(hl.length&&S.hlSig!==hl.join()){ S.hlSig=hl.join(); requestAnimationFrame(()=>scrollToKeys(hl)); } hl.forEach((k,i)=>{ const p=termPos(k); if(p) s+=`<circle class="ghl" cx="${p.x}" cy="${p.y}" r="17"/><text class="ghl-t" x="${p.x}" y="${p.y-22}" text-anchor="middle">${i?"2":"1"}</text>`; }); }
  if(S.mode==="wire"){ for(const k of allTermKeys()){ const p=termPos(k); if(!p) continue;
      if(S.pend===k) s+=`<circle class="term-sel" cx="${p.x}" cy="${p.y}" r="14"/>`;
      else if(S.moveEnd){ const mw=wireById(S.moveEnd.id); if(mw&&kindFits(mw.kind,termRole(k))) s+=`<circle class="term-ok" cx="${p.x}" cy="${p.y}" r="12"/>`; }
      else if(S.pend&&kindFits(S.wireKind,termRole(k))) s+=`<circle class="term-ok" cx="${p.x}" cy="${p.y}" r="12"/>`;
      s+=`<circle class="term-hit" data-term="${k}" cx="${p.x}" cy="${p.y}" r="15"/>`; } }
  if(S.demo&&Array.isArray(S.demoFocus)) for(const id of S.demoFocus){ const b=devBox(id); if(b) s+=`<rect class="dfoc" x="${b.x0-6}" y="${b.y0-6}" width="${b.x1-b.x0+12}" height="${b.y1-b.y0+12}" rx="12"/>`; }
  s+=`<g class="eclose" data-closeboard role="button" aria-label="Закрити щиток"><title>Закрити щиток</title><circle cx="826" cy="70" r="14"/><path d="M820 64l12 12M832 64l-12 12"/></g>`;
  svg.innerHTML=s;
}

// Прямокутник апарата (модуль на рейці або обладнання поза щитком) у координатах креслення
function devBox(id){ const d=S.devices.find(x=>x.id===id); if(d&&T[d.type]){ const x=G.X0+d.slot*G.MW; return {x0:x,y0:devTop(d.rail),x1:x+T[d.type].w*G.MW,y1:devBot(d.rail)}; }
  const it=fieldLayout().items.find(i=>i.f.id===id); if(it){ const ft=FT[it.f.type]; return {x0:it.x,y0:it.y,x1:it.x+ft.fw,y1:it.y+(ft.fh||150)}; } return null; }
// Прокрутити щиток так, щоб підсвічені клеми було видно
function scrollToKeys(keys){ const sc=$("scroller"), svg=$("svg"), vb=svg.viewBox.baseVal; if(!vb||!vb.width) return; const k=svg.clientWidth/vb.width, ps=keys.map(termPos).filter(Boolean); if(!ps.length) return;
  const y0=Math.min(...ps.map(p=>p.y))*k, y1=Math.max(...ps.map(p=>p.y))*k, x0=(Math.min(...ps.map(p=>p.x))-vb.x)*k, x1=(Math.max(...ps.map(p=>p.x))-vb.x)*k, H=sc.clientHeight, W=sc.clientWidth;
  const ty=y1-y0<H-60?(y0+y1)/2-H/2:y0-40, tx2=x1-x0<W-60?(x0+x1)/2-W/2:x0-30; sc.scrollTo({top:Math.max(0,ty),left:Math.max(0,tx2),behavior:"smooth"}); }
