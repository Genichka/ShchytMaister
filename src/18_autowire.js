/* ===== Автопрокладання перемичок: повна схема з’єднань щитка (1 фаза, 3 фази, 2 вводи через АВР, 3 вводи через два АВР каскадом) =====
   wirePlan() перелічує всі потрібні перемички по кроках помічника:
     inwire — ввід → ввідний автомат;  bus — PE і нуль на шини;  jump — між модулями;  out — колодка XT2 і обладнання поза щитком.
   Пункт: {step, a, b, kind, sec, alt}. «xn:*» / «xpe:*» — будь-який вільний отвір шини.
   autoWire() прокладає всю схему одним натиском, а fixRatings() підганяє номінали й перерізи, щоб перевірка пройшла. */
const SWITCH_T = ["g2r","toq5","toq7","to219","sft232","to119"];
const N_OWN = ["rcbo","qfn","afdd"];            // групові модулі з власним полюсом N
const byPosD = (a,c) => ((a.rail||0)-(c.rail||0))||(a.slot-c.slot);
const isMain = d => (["qf2p","qf3p","qf4p"].includes(d.type)&&!d.group)||(d.type==="qf1p"&&d.inMain&&!d.group);
function mainsOf(){ return S.devices.filter(isMain).sort(byPosD); }
function wirePlan(){
  const b=S.board, kind=boardKind(b), three=kind==="3ph", n3=kind==="3src", two=kind==="2in"||kind==="2inv"||n3, out=[], use={};
  const K2=(d,t)=>d.id+":"+t, pos=(...ts)=>S.devices.filter(d=>ts.includes(d.type)).sort(byPosD);
  const same=(x,a,c)=>(x.a===a&&x.b===c)||(x.a===c&&x.b===a);
  const add=(step,a,c,k,sec,alt)=>{ if(!a||!c||a===c||out.some(x=>same(x,a,c))) return;
    out.push({step,a,b:c,kind:k,sec:sec||2.5,alt}); for(const q of [a,c]) use[q]=(use[q]||0)+1; };
  // відгалуження (реле фаз, УЗІП): з рівноцінних клем беремо ту, де ще менше двох перемичок
  const tap=c=>c.filter(Boolean).find(q=>(use[q]||0)<2)||c.find(Boolean);
  const mains=mainsOf(), feeds=b.inputs.filter(i=>i.terms.some(t=>/^L/.test(t)));
  if(!mains.length||!feeds.length) return out;
  const m0=mains[0], PHW=three?["L1","L2","L3"]:["L"];
  const tops=m=>T[m.type].terms.filter(x=>x.s==="top"&&x.r!=="N"&&x.r!=="C").map(x=>K2(m,x.k));
  const bots=m=>T[m.type].terms.filter(x=>x.s==="bot"&&x.r!=="N"&&x.r!=="C").map(x=>K2(m,x.k));
  const nT=m=>{ const t=T[m.type].terms.find(x=>x.s==="top"&&x.r==="N"); return t?K2(m,t.k):null; };
  const nB=m=>{ const t=T[m.type].terms.find(x=>x.s==="bot"&&x.r==="N"); return t?K2(m,t.k):null; };
  const rc4=three?pos("rcd4")[0]:null, rc1=!three?pos("rcd")[0]:null, kvs=!three?pos("kv","tovpd1"):[], kvM=b.kvMode, kvIn=two&&!n3&&kvs.length&&(kvM==="both"||kvM==="in1"||kvs.length>=2)?[kvs[0],kvM==="in1"?null:kvs[1]||null]:null, kv=!kvIn?kvs[0]||null:null, kvf=three?pos("kvf","kvf2")[0]:null;
  const spd=!three?pos("spdac")[0]:null, spd3=three?pos("spd3")[0]:null, sws=two?pos(...SWITCH_T):[], sw=sws[0]||null;
  const secMain=Math.max(...mains.map(m=>secFor(protIn(m))));
  const MI=(()=>{ if(!two) return [m0]; const f0=build({allOpen:true}), res=[], left=mains.slice();
    feeds.forEach((inp,ix)=>{ const L=inp.id+":"+inp.terms[0], m=left.find(q=>tops(q).some(k=>f0(k)===f0(L))); if(m){ res[ix]=m; left.splice(left.indexOf(m),1); } });
    feeds.forEach((inp,ix)=>{ if(!res[ix]&&left.length) res[ix]=left.shift(); }); return res; })();
  // 1. Ввід → ввідний автомат; два вводи — кожен на свій автомат
  feeds.forEach((inp,ix)=>{ const m=two?MI[ix]:m0; if(!m) return; const sec=secFor(protIn(m)), ph=tops(m);
    for(const t of inp.terms){ if(t==="PE") continue;
      if(t==="N"){ if(m.type!=="qf1p") add("inwire",inp.id+":N",nT(m)||(rc4?K2(rc4,"t4"):"xn:*"),"N",sec); }   // ввідний 1P: нуль вводу не через автомат — його беруть далі прямо з клеми вводу
      else { const q=ph[t==="L"?0:+t.slice(1)-1]; if(q) add("inwire",inp.id+":"+t,q,t==="L"?"L":t,sec); } } });
  const pe=b.inputs.find(i=>i.terms.includes("PE")); if(pe&&b.xpe) add("bus",pe.id+":PE","xpe:*","PE",secMain);
  // 2. Після ввідного: для двох вводів — через АВР, для трьох — через два АВР каскадом
  // Перемикач вводів: вхід I (L1/N1) і вхід II (L2/N2) → вихід {ph, n}; TO119G (1P) перемикає лише фазу — нуль вводу II окремо (n2j)
  const swWire=(sw,L1,N1,s1,L2,N2,s2)=>{
    if(sw.type==="g2r"){ add("jump",L1,K2(sw,"IL"),"L",s1); add("jump",N1,K2(sw,"IN"),"N",s1); add("jump",L2,K2(sw,"IIL"),"L",s2); add("jump",N2,K2(sw,"IIN"),"N",s2); return {ph:[K2(sw,"L")],n:K2(sw,"N")}; }
    if(sw.type==="toq5"||sw.type==="toq7"){ add("jump",L1,K2(sw,"RA"),"L",s1); add("jump",N1,K2(sw,"NA"),"N",s1); add("jump",L2,K2(sw,"RB"),"L",s2); add("jump",N2,K2(sw,"NB"),"N",s2);
      add("jump",K2(sw,"RA"),K2(sw,"AR"),"L",1.5); add("jump",K2(sw,"NA"),K2(sw,"AN"),"N",1.5); add("jump",K2(sw,"RB"),K2(sw,"BR"),"L",1.5); add("jump",K2(sw,"NB"),K2(sw,"BN"),"N",1.5);
      return {ph:[K2(sw,"RL")],n:K2(sw,"NL")}; }
    if(sw.type==="to119"){ add("jump",L1,K2(sw,"2"),"L",s1); add("jump",L2,K2(sw,"4"),"L",s2); return {ph:[K2(sw,"1")],n:N1,n2j:[N2,s2]}; }
    add("jump",L1,K2(sw,"2"),"L",s1); add("jump",N1,K2(sw,"6"),"N",s1); add("jump",L2,K2(sw,"4"),"L",s2); add("jump",N2,K2(sw,"8"),"N",s2); return {ph:[K2(sw,"1")],n:K2(sw,"5")}; };
  let ph, n, n2j=[];                                // n2j — нулі вводів, які TO119G (1P) не перемикає: з’єднуються з нулем вводу 1 перед ПЗВ
  if(two){ const m1=MI[0], m2=MI[1], m3=n3?MI[2]:null;
    if(!m2||(n3&&!m3)||!sw||(n3&&sws.length<2)){ out.push({step:"jump",bad:true,ok:false,t:!m2||(n3&&!m3)?(n3?"Поставте три ввідні автомати: мережа, генератор і вихід інвертора (2P або 1P з роллю «Ввідний»)":"Поставте другий ввідний автомат для вводу 2: 2P або 1P (у картці автомата 1P — «Роль → Ввідний»)")
      :n3?"Поставте два модулі АВР: QA1 — мережа ↔ генератор, QA2 — далі ↔ інвертор (GEYA G2R-63, TOQ5 або TOQ7)":"Поставте АВР: GEYA G2R-63, модуль АВР, TOQ5/TOQ7 або перемикач I–0–II TO219G / TO119G — без нього вводи нема чим перемикати"}); return out; }
    let L1=K2(m1,"b1"), L2=K2(m2,"b1"); const N1=nB(m1)||feeds[0].id+":N", N2=nB(m2)||feeds[1].id+":N", s1=secFor(protIn(m1)), s2=secFor(protIn(m2));
    // два реле напруги — кожен ввід через своє: ввідний → реле (фаза через реле, нуль — лише на вимір) → АВР
    if(kvIn&&kvIn[0]){ add("jump",L1,K2(kvIn[0],"t2"),"L",s1); add("jump",N1,K2(kvIn[0],"t1"),"N",1.5); L1=K2(kvIn[0],"b2"); }
    if(kvIn&&kvIn[1]){ add("jump",L2,K2(kvIn[1],"t2"),"L",s2); add("jump",N2,K2(kvIn[1],"t1"),"N",1.5); L2=K2(kvIn[1],"b2"); }
    let r=swWire(sw,L1,N1,s1,L2,N2,s2); if(r.n2j) n2j.push(r.n2j);
    // три вводи: вихід QA1 (мережа / генератор) — на ввід I QA2, вихід інвертора — на ввід II QA2
    if(n3){ const L3=K2(m3,"b1"), N3=nB(m3)||feeds[2].id+":N", s3=secFor(protIn(m3)), s12=Math.max(s1,s2);
      r=swWire(sws[1],r.ph[0],r.n,s12,L3,N3,s3); if(r.n2j) n2j.push(r.n2j); }
    ph=r.ph; n=r.n; }
  else { ph=bots(m0); n=nB(m0)||(feeds[0].id+":N"); }
  const ph0=ph.slice(), n0=n;                       // точки до реле й ПЗВ — для відгалужень
  // 3. Реле напруги (1 фаза): фаза через реле, нуль — лише на вимір
  if(kv){ add("jump",ph[0],K2(kv,"t2"),"L",secMain); add("jump",n,K2(kv,"t1"),"N",1.5,["xn:0"]); ph=[K2(kv,"b2")]; }
  // 4. ПЗВ: фази й нуль через нього, нижній N — на шину N
  let nPost=n, next=[];
  if(rc4){ ["t1","t2","t3"].forEach((t,i)=>add("jump",ph[i],K2(rc4,t),PHW[i],secMain)); add("jump",n,K2(rc4,"t4"),"N",secMain);
    next=["t1","t2","t3"].map(t=>K2(rc4,t)); ph=["b1","b2","b3"].map(t=>K2(rc4,t)); nPost=K2(rc4,"b4"); }
  else if(rc1){ add("jump",ph[0],K2(rc1,"t1"),"L",secMain); add("jump",n,K2(rc1,"t2"),"N",secMain); next=[K2(rc1,"t1")]; ph=[K2(rc1,"b1")]; nPost=K2(rc1,"b2"); }
  // TO119G: нуль вводу 2 — до нуля вводу 1 перед ПЗВ (на шину N після ПЗВ не можна — ПЗВ спрацює від небалансу)
  for(const [nj,sj] of n2j) add("jump",nj,rc1?K2(rc1,"t2"):"xn:*","N",sj);
  // 5. Групи: трифазні модулі шлейфом по L1–L3, однофазні — по черзі на L1, L2, L3 (рівномірне навантаження)
  const G=groupsOf(), qms=pos("qm"), single=G.filter(g=>!g3(g)), multi=[...G.filter(g3),...(three?qms:[])].sort(byPosD), phK={};
  let prev3=ph.slice();
  if(three) for(const d of multi){ const tt=d.type==="qm"?["1","3","5"]:["t1","t2","t3"];
    tt.forEach((t,i)=>add("jump",prev3[i],K2(d,t),PHW[i],secMain)); prev3=tt.map(t=>K2(d,t));
    if(d.type==="qf4p") add("jump","xn:*",K2(d,"t4"),"N",secFor(protIn(d))); }
  const prev=three?prev3.slice():ph.slice();
  single.sort(byPosD).forEach((g,j)=>{ const p=three?j%3:0; phK[g.id]=PHW[p];
    add("jump",prev[p],K2(g,"t1"),PHW[p],secMain); prev[p]=K2(g,"t1");
    if(N_OWN.includes(g.type)) add("jump","xn:*",K2(g,"t2"),"N",secFor(protIn(g))); });
  // 6. Шина N: її живить нижня N ПЗВ (або ввідний, якщо ПЗВ немає)
  const fieldN=S.field.some(f=>["motor1","lamp","boiler","floor"].includes(f.type));
  if(b.xn&&(single.length||G.some(g=>g.type==="qf4p")||tbOn()||fieldN)) add("bus",nPost,"xn:*","N",secMain);
  // 7. Відгалуження: реле контролю фаз, УЗІП — одразу після ввідного (до ПЗВ)
  if(kvf){ ["L1","L2","L3"].forEach((t,i)=>add("jump",tap([ph0[i],next[i]]),K2(kvf,t),PHW[i],1.5)); add("jump",tap([n0,rc4&&K2(rc4,"t4")]),K2(kvf,"N"),"N",1.5); }
  if(spd3){ ["L1","L2","L3"].forEach((t,i)=>add("jump",tap([ph0[i],next[i]]),K2(spd3,t),PHW[i],4)); add("jump",tap([n0,rc4&&K2(rc4,"t4")]),K2(spd3,"N"),"N",4); add("bus",K2(spd3,"pe"),"xpe:*","PE",4); }
  if(spd){ add("jump",tap([ph0[0],kv?K2(kv,"t2"):next[0]]),K2(spd,"L"),"L",4); add("jump",tap([n0,kv?K2(kv,"t1"):rc1&&K2(rc1,"t2")]),K2(spd,"N"),"N",4); add("bus",K2(spd,"pe"),"xpe:*","PE",4); }
  // 8. Колодка XT2: кабель кожної групи
  const nOf=g=>N_OWN.includes(g.type)?K2(g,"b2"):g.type==="qf4p"?K2(g,"b4"):"xn:*";
  if(tbOn()) for(const g of G){ const sec=g.group.sec||2.5;
    (g3(g)?["L1","L2","L3"]:["L"]).forEach((t,i)=>add("out",K2(g,"b"+(i+1)),tbK(g,t),g3(g)?t:(phK[g.id]||"L"),sec));
    if(tbTerms(g).includes("N")) add("out",nOf(g),tbK(g,"N"),"N",sec,["xn:0"]);
    add("out","xpe:*",tbK(g,"PE"),"PE",sec); }
  // 9. Обладнання поза щитком (клеми XT1): двигун 3~ — від автомата двигуна, прилади 230 В — кожен від своєї групи
  const used=new Set();
  for(const f of S.field){ const m=f.map;
    if(f.type==="motor3"){ const q=qms.find(x=>!used.has(x.id)), g=q||G.filter(g3).find(x=>!used.has(x.id)); if(!g) continue; used.add(g.id);
      const src=q?["2","4","6"].map(t=>K2(q,t)):tbOn()?["L1","L2","L3"].map(t=>tbK(g,t)):["b1","b2","b3"].map(t=>K2(g,t));
      ["U","V","W"].forEach((t,i)=>add("out",src[i],m[t],["L1","L2","L3"][i],2.5));
      if(m.PE) add("out",!q&&tbOn()?tbK(g,"PE"):"xpe:*",m.PE,"PE",2.5); }
    else if(["motor1","lamp","boiler","floor"].includes(f.type)){ const g=single.find(x=>!used.has(x.id))||single[single.length-1]; if(!g) continue; used.add(g.id);
      const sec=g.group.sec||2.5, L=tbOn()?tbK(g,"L"):K2(g,"b1"), N=tbOn()?tbK(g,"N"):nOf(g);
      add("out",L,m.L,phK[g.id]||"L",sec); add("out",N,m.N,"N",sec,["xn:0"]); if(m.PE) add("out",tbOn()?tbK(g,"PE"):"xpe:*",m.PE,"PE",sec); } }
  return out; }

// Номінали й перерізи, з якими перевірка не пройде: ПЗВ і реле слабші за ввідний, автомат групи завеликий для кабелю
function fixRatings(){ const fix=[], mains=mainsOf(); if(!mains.length) return fix; const mainIn=Math.min(...mains.map(protIn));
  for(const d of S.devices){ const t=T[d.type];
    if((d.type==="rcd"||d.type==="rcd4"||d.type==="kv"||d.type==="tovpd1")&&inA(d.rating)<mainIn){ const r=t.ratings.find(x=>inA(x)>=mainIn)||t.ratings[t.ratings.length-1];
      if(r!==d.rating){ fix.push(`${desig(d)}: ${d.rating} → ${r}${t.unit||""}`); d.rating=r; } } }
  for(const Q of S.devices.filter(d=>T[d.type].In)){ const In=T[Q.type].In; for(const m of mains) if(protIn(m)>In){ const r=[...T[m.type].ratings].reverse().find(x=>inA(x)<=In&&x[0]===String(m.rating)[0])||[...T[m.type].ratings].reverse().find(x=>inA(x)<=In);
      if(r&&r!==m.rating){ fix.push(`${desig(m)}: ${m.rating} → ${r} (під ${desig(Q)} ${In} А)`); m.rating=r; } } }
  for(const g of groupsOf()){ const In=inA(g.rating); if(In>CAB[g.group.sec]){ const s=secFor(In); fix.push(`${desig(g)}: кабель ${fmt(g.group.sec,1)} → ${fmt(s,1)} мм²`); g.group.sec=s; } }
  return fix; }

// Прокласти весь щиток за схемою. Перемички між модулями зі схеми, яких у ній немає, прибираються; перемички до інших модулів лишаються.
// Модулі, які за схемою помічника мають бути підключені, а на щитку стоять зовсім без перемичок (напр. друге реле напруги після оновлення)
function planGaps(){ if(S.noDoc||!S.wires.length) return []; let plan; try{ plan=wirePlan(); }catch(e){ return []; } if(!plan.length||plan.some(x=>x.bad)) return [];
  const ids=new Set(plan.flatMap(x=>[x.a,x.b]).map(k=>String(k).split(":")[0]));
  return S.devices.filter(d=>ids.has(d.id)&&!S.wires.some(w=>w.a.startsWith(d.id+":")||w.b.startsWith(d.id+":"))); }
// однакові виправлення — одним рядком: «QF3…QF8: кабель 2,5 → 4,0 мм²»
const fixShort = L => { const m=new Map(); for(const f of L){ const i=f.indexOf(": "); const k=i>0?f.slice(i+2):f, d=i>0?f.slice(0,i):""; (m.get(k)||m.set(k,[]).get(k)).push(d); }
  return [...m].map(([k,ds])=>ds[0]?`${ds.length>2?ds[0]+"…"+ds[ds.length-1]:ds.join(", ")}: ${k}`:k); };
function autoWire(){ const plan=wirePlan(), bad=plan.find(x=>x.bad);
  if(!mainsOf().length){ toast("Спершу поставте ввідний автомат","w"); return false; }
  if(bad){ toast(bad.t,"w"); return false; }
  const sig0=elecSnap(), fix=fixShort(fixRatings()), lc=loadCut(); for(const x of lc.cut) x.l.on=false;
  if(lc.cut.length) fix.push(`вимкнено в тесті: ${cutNames(lc.cut)}`);
  const own=k=>{ const p=k.split(":"); return p[0]==="tb"?"tb:"+p[1]:p[0]==="xt"?k:p[0]; };
  const known=new Set(["xn","xpe",...S.board.inputs.map(i=>i.id),...plan.flatMap(x=>[own(x.a),own(x.b)])]);
  const before=S.wires.length; S.wires=S.wires.filter(w=>![w.a,w.b].every(k=>known.has(own(k)))); const removed=before-S.wires.length;
  let added=0; for(const it of plan){ const f0=build({allOpen:true}), m=x=>x==="xn:*"?"xn:0":x==="xpe:*"?"xpe:0":x;
    if(f0(m(it.a))===f0(m(it.b))) continue; gConnect(it); added++; }
  { const f1=build({allOpen:true}); for(const X of S.devices.filter(d=>d.type==="sockex")) if(S.board.xpe&&f1(K(X,"PE"))!==f1("xpe:0")){ gConnect({a:"xpe:*",b:K(X,"PE"),kind:"PE",sec:2.5}); fix.push(`${desig(X)}: PE розетки на шину XPE1`); added++; } }   // розетка без заземлення
  S.pend=null; S.selWire=null; S.selDev=null; S.mode="wire"; commit();
  logp("ok",`Помічник проклав перемички (${added}) за схемою${fix.length?"; виправлено: "+fix.join(", "):""}`);
  checkNow();
  const e=S.lastCheck?S.lastCheck.errors:0; S.fixNoop=e&&elecSnap()===sig0?elecSnap():null;   // нічого не змінилось, а помилки лишились — автоматично їх не виправити
  if(e&&S.chk){ const f=S.chk.list.find(c=>c.sev==="e"); toast(`${S.fixNoop?"Автоматично це не виправити":"Лишилось помилок: "+e}. ${f?"Перша: «"+f.t+"» — що робити, написано під нею.":""}`,"w"); return false; }
  toast(`Щиток зібрано: перемичок — ${added}${fix.length?"; виправлено: "+fix.join("; "):""}. Перевірка пройдена${removed?" · «Назад» поверне попередні перемички":""}`,"ok");
  return !e; }
document.addEventListener("click",e=>{ if(e.target.closest("[data-gall]")) autoWire(); });
