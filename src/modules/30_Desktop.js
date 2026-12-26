const Desktop12=(()=>{
 const $=id=>document.getElementById(id);
 const expert=()=>document.body.classList.contains("mode-expert");
 const st=()=>ProjectStore.state;
 let fm=false;
 function roomMark(c,r,s,w,h){
  const rai=Utils.computeRoomRAI(r,s.walls,s.openings,s.rooms,Schedules.getRaiRatio(),Schedules.getGlassFactor());
  c.save();
  if(["ok","ko","pending"].includes(rai.status)){
   c.beginPath();c.arc(w/2-2,-h/2+2,4.2,0,Math.PI*2);c.fillStyle=rai.status==="ok"?"#008454":rai.status==="pending"?"#efaa12":"#d72434";c.fill();c.strokeStyle="white";c.lineWidth=1;c.stroke();
  }
  if(r.ceilingType&&Number.isFinite(r.hcs)){
   c.translate(0,h/2+8);c.fillStyle="rgba(255,255,255,.92)";c.fillRect(-32,-7,64,14);
   c.fillStyle=r.hcs>=r.height?"#c21b25":"#192835";c.textAlign="left";c.font="bold 11px sans-serif";c.fillText("*h",-29,4);
   c.font="italic 8px sans-serif";c.fillText("cs",-17,6);c.font="11px sans-serif";c.fillText("="+r.hcs.toFixed(2).replace(".",",")+" m",-8,4);
  }c.restore();
 }
 function hatch(c,w,a,b,d,scale,isR=true){
  if(w.wallType!=="partition")return;
  const p=Utils.wallConstruction(w),dry=p.dry,t=w.thickness*scale,l=Math.hypot(b.x-a.x,b.y-a.y);
  if(t<3||l<1||p.explicitLayers)return;
  c.save();c.clip();c.translate(a.x,a.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
  if((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x)<0)c.scale(1,-1);
  const skin=p.plaster*scale,h=t-2*skin;
  if(h<=0){c.restore();return;}
  c.fillStyle=isR?"#edeae4":"#f6f6f6";c.fillRect(-t,0,l+2*t,t);
  c.fillStyle=dry?"#f9fafb":isR?"#d98a37":"#dadada";c.fillRect(-t,skin,l+2*t,h);
  c.strokeStyle=dry?"#455360":isR?"#9d573c":"#777";c.lineWidth=.55;c.strokeRect(-t,skin,l+2*t,h);
  // Nominal block length 25 cm: schematic alveoli stay in the actual 5/8/10/12 cm core.
  // Manufacturer-specific hole layout is not implied by the schematic.
  const step=(dry?.6:.25)*scale;
  if(step>=3)for(let i=0;i<l;i+=step){
   if(dry){c.beginPath();c.moveTo(i+skin*.5,skin);c.lineTo(i,skin);c.lineTo(i,t-skin);c.lineTo(i+skin*.5,t-skin);c.stroke();}
   else{
    // Reference 25 × 12 cm section: four columns, two rows (8 holes).
    // The thinner types retain the same nominal 25 cm pitch, with one row at 5 cm.
    const rows=({5:1,8:2,10:2,12:2}[p.brick]??(p.core<=.055?1:2)),cols=4,web=Math.min(.010*scale,h/(rows*3+1));
    c.strokeStyle=isR?"#9d573c":"#777";c.lineWidth=.55;c.strokeRect(i,skin,step,h);
    c.fillStyle=isR?"#fffdf8":"#ffffff";c.strokeStyle=isR?"#b46648":"#888";
    for(let x=0;x<cols;x++)for(let y=0;y<rows;y++){
      const W=(step-(cols+1)*web)/cols,H=(h-(rows+1)*web)/rows;
      if(W<.75||H<.75)continue;
      const X=i+web+x*(W+web),Y=skin+web+y*(H+web);
      c.beginPath();c.rect(X,Y,W,H);
      c.fill();if(H>2.5)c.stroke()
    }
   }
  }c.restore();
 }
 function shower(c,s,w,h){
  const x=s.right?1:s.left?-1:0,y=x?0:s.bottom?-1:1;
  c.save();c.strokeStyle="#263846";c.fillStyle="#b9dbe8";c.lineWidth=1.6;c.beginPath();c.moveTo(w*x*.48,h*y*.48);c.lineTo(w*x*.24,h*y*.24);c.stroke();c.beginPath();c.arc(w*x*.24,h*y*.24,Math.max(3,Math.min(w,h)*.085),0,Math.PI*2);c.fill();c.stroke();c.restore();
 }
 function config(o){
  let a=[],n=Number(o.boxType)%10;
  for(let i=0;i<n;i++){
   let k=o.frutti?.[i];a[i]=k==="S"&&i<n-1?"S":k==="C"?"C":"B";
   if(a[i]==="S")a[++i]="-";
  }return a;
 }
 function plate(c,o,color){
  if(!fm||!expert()||o.kind!=="outlet"||!/^50[345]$/.test(o.boxType))return false;
  const a=config(o),x=-a.length*5;c.fillStyle="#fff";c.strokeStyle=o.inVoid?"#c00":color?"#9b4a12":"#333";c.lineWidth=1.3;
  c.fillRect(x-2,-8,a.length*10+4,16);c.strokeRect(x-2,-8,a.length*10+4,16);
  a.forEach((v,i)=>{if(v==="-")return;const u=x+i*10,b=v==="S"?20:10;
   c.strokeRect(u,-6,b,12);if(v==="S"){c.beginPath();c.arc(u+10,0,5,0,7);c.stroke();}
   if(v==="B"){c.fillStyle="#333";for(const y of [-3,0,3])c.fillRect(u+4,y-1,2,2);}
   if(v==="C"){c.fillStyle="#bbc1c8";c.fillRect(u+1,-5,8,10);}
  });return true;
 }
 function inspector(o,body,addS,addN){
  const type=ProjectStore.selected?.type;
  if(type==="room"||type==="room_vertex"){
   if(Utils.isRoomExternal(o))return;
   addS("Controsoffitto",o.ceilingType||"",[["","Assente"],["tile","Lastre 60 × 60 cm"],["full","Pieno"]],k=>{
    if(!k){delete o.ceilingType;delete o.hcs;return}
    o.ceilingType=k;o.hcs=Math.min(o.hcs||2.4,+(o.height-.1).toFixed(2));
   });
   if(o.ceilingType)addN("Quota hcs (m)",o.hcs,.01,v=>{if(v>0&&v<o.height)o.hcs=v;else Utils.toast("Quota fuori dal vano");});
   if(expert())addS("Riscaldamento",o.heatSurvey||"",[["","Da verificare"],["no","Non riscaldato"],["yes","Riscaldato"]],async v=>{if(await VillaTools.confirmHeat(o,ProjectStore.state,v)&&ProjectStore.state.rooms.includes(o))o.heatSurvey=v;ProjectStore.emit("p")});
  }
  if(type==="furniture"&&["sink","wc","bidet","shower","bath"].includes(o.kind)){
   for(const [key,name] of [["cold","Acqua fredda"],["hot","Acqua calda"],["drain","Scarico"]])addS(name,o[key]||"ND",[["ND","Da verificare"],["SI","Presente"],["NO","Assente"]],v=>o[key]=v);
  }
  if(type!=="electrical")return;
  if(o.kind==="outlet"&&expert()&&/^50[345]$/.test(o.boxType)){
   addS("Placca FM",o.boxType,["503","504","505"].map(v=>[v,v]),v=>{o.boxType=v;o.L=.12+.03*(Number(v)-503);o.label="Presa "+v;o.variant="outlet_"+v;o.frutti=config(o);});
   const a=config(o);a.forEach((k,i)=>{if(k==="-")return;
    const items=[["B","Bipasso"],["C","Copriforo"]];if(i<a.length-1)items.push(["S","Schuko · 2 posti"]);
    addS("Posto "+(i+1),k,items,v=>{a[i]=v;if(v==="S")a[i+1]="-";else if(k==="S")a[i+1]="C";o.frutti=config({...o,frutti:a});});
   });
  }
  if(o.kind==="panel"){
   const label=document.createElement("label");label.textContent="Foto quadro · solo JPEG o PNG";label.style.gridColumn="1/-1";
   const input=document.createElement("input");input.type="file";input.accept="image/jpeg,image/png";input.style.maxWidth="100%";label.append(input);
   if(/^data:image\/jpeg;base64,/.test(o.boardPhoto)){
    const im=new Image();im.src=o.boardPhoto;im.alt="Quadro elettrico";im.style.width="100%";label.append(im);
    const del=document.createElement("button");del.type="button";del.textContent="Elimina foto";del.onclick=e=>{e.preventDefault();ProjectStore.snapshot();delete o.boardPhoto;ProjectStore.emit("p");};label.append(del);
   }
   input.onchange=async()=>{try{
    const f=input.files[0];if(!f)return;if(f.size>20e6||!(await Security.validateMagicBytes(f)).ok||!/^image\/(png|jpeg)$/.test(f.type))throw Error();
    const im=await createImageBitmap(f),c=document.createElement("canvas"),k=Math.min(1,1200/Math.max(im.width,im.height));if(!im.width||!im.height||im.width*im.height>40000000){im.close();throw Error('Dimensione foto non valida')}
    c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));c.getContext("2d").drawImage(im,0,0,c.width,c.height);im.close();
    if(!st().electrical.includes(o))return;ProjectStore.snapshot();o.boardPhoto=c.toDataURL("image/jpeg",.76);ProjectStore.emit("p");
   }catch{Utils.toast("Foto non leggibile o oltre 20 MB");}};body.append(label);
  }
 }
 function voice(t,find){
  if(!/contro\s*soffitto/i.test(t))return null;
  t=t.replace(/\b(?:locale|camera)(?=\s*\d)/ig,"vano");
  const q=find(t),o=q.room;
  if(!o||(!q.explicit&&st().rooms.length>1&&ProjectStore.selected?.type!=="room")||Utils.isRoomExternal(o)){Utils.toast("Indica il vano interno");return {ok:false};}
  const del=/rimuovi|elimina|togli|senza/.test(t);
  const n=t.replace(/(?:vano|stanza)\s*\d+/g,"").replace(/60\s*(?:x|×|per|\*)\s*60/g,"").match(/\d+(?:[.,]\d+)?/);
  let h=n?Number(n[0].replace(",",".")):o.hcs;if(h>10)h/=100;
  if(!del&&!(h>0&&h<o.height)){Utils.toast("Esempio • controsoffitto a lastre quota 2,40 vano 1");return {ok:false};}
  ProjectStore.snapshot();if(del){delete o.ceilingType;delete o.hcs;}else{o.hcs=h;o.ceilingType=/lastr|60|pannell/.test(t.replace(/\d+[.,]60/,""))?"tile":/pieno/.test(t)?"full":o.ceilingType||"full";}
  ProjectStore.emit("p");Utils.toast(o.code+" · "+(del?"controsoffitto rimosso":"hcs "+h+" m"));return {ok:true,intent:"ceiling"};
 }
 function missing(){
  const s=st(),sources=s.electrical.filter(e=>["radiator","ac_split","fancoil"].includes(e.kind)&&e.hvacMode!=="cool").map(e=>{
   const p=ProjectStore.getHostedWorld(e);if(!p?.wall)return null;const d=Utils.getWallMountedOffset(p.wall,e.side,.12);
   return [p.x+p.nx*d,p.y+p.ny*d];
  }).filter(Boolean);
  return s.rooms.filter(r=>!Utils.isRoomExternal(r)&&r.poly?.length&&!sources.some(([x,y])=>Utils.pointInPoly(x,y,r.poly)));
 }
 function review(){
  const dlg=document.createElement("dialog");dlg.className="dialog12";
  dlg.innerHTML='<h2>Controllo qualità</h2><p></p><div></div><button class="btn">Chiudi</button> <button class="btn primary">Conferma</button>';
  const s=st(),high=s.openings.filter(o=>o.kind==="window"&&o.height+o.zElevation>(s.walls.find(w=>w.id===o.hostWallId)?.height||s.roomHeight)+1e-6);
  dlg.querySelector("p").textContent=high.length?"Finestre oltre parete • "+high.map(o=>o.code).join(", "):"Nessuna finestra oltre parete.";
  const summary=document.createElement('p'),issues=typeof CheckRC!=="undefined"?CheckRC?.scan?.()||[]:null
  if(!issues){Utils.toast("Controllo qualità non disponibile");return}
  summary.textContent=issues.length?'Edificio · '+issues.length+' controlli da rivedere. '+issues.slice(0,15).join(' • '):'Edificio · nessun conflitto rilevato su aperture, incontri a T e passo delle scale.'
  dlg.querySelector('p').after(summary)
  const list=dlg.querySelector("div"),checks=[];
  if(expert()){
   const rooms=missing();list.textContent=rooms.length?"Nessun radiatore, split caldo o ventilconvettore rilevato. Conferma se il vano è non riscaldato.":"Nessun vano interno senza terminale rilevato.";
   for(const r of rooms){
    const l=document.createElement("label"),a=document.createElement("select");l.textContent=r.code+" · "+r.use;
    for(const [k,v] of [["","Da verificare"],["no","Sì, non riscaldato"],["yes","No, altro sistema"]])a.add(new Option(v,k));
    a.value=r.heatSurvey||"";l.append(a);list.append(l);checks.push([a,r]);
   }
  }
  dlg.querySelector("button").onclick=()=>dlg.close();
  dlg.querySelector(".primary").onclick=async()=>{for(const [a,r] of checks)if(a.value!==r.heatSurvey&&!await VillaTools.confirmHeat(r,ProjectStore.state,a.value))return;if(checks.some(([,r])=>!ProjectStore.state.rooms.includes(r)))return;if(checks.length){ProjectStore.snapshot();checks.forEach(([a,r])=>r.heatSurvey=a.value);ProjectStore.emit("p");}dlg.close();};
  dlg.onclose=()=>dlg.remove();document.body.append(dlg);dlg.showModal();
 }
 function guide(){
  const d=document.createElement("dialog");d.className="dialog12";
  d.innerHTML='<h2>Da dove comincio?</h2><p>Scegli un comando per vedere come usarlo.</p>';
  for(const [a,b] of [
   ["Vano","Crea vano → imposta le misure. A voce puoi dire «Crea un vano 4 per 3»."],
   ["Muri concatenati","Clicca il primo vertice, punta la direzione e digita 3,50. Invio fissa il tratto e continua. ✓ Fine termina la catena. Esc abbandona il tratto provvisorio."],
   ["Dati e posizione","Dati progetto riapre indirizzo e proprietà. In pianta puoi dire «Comune di Sulmona» e «Proprietà Rossi Mario». In Dati progetto scegli Elenco Comuni oppure Usa GPS e conferma la proposta. Mappa apre le opzioni geografiche e climatiche."],
   ["Proprietà","Doppio clic sul vano per impostare il controsoffitto. Prova «Controsoffitto a lastre quota 2,40 vano 1»."],
   ["Impianto FM","In Expert scegli Impianti → Prese o Quadro elettrico. Apri le proprietà per comporre la placca o allegare una foto."],
   ["Verifica","Controllo qualità segnala finestre fuori altezza e in Expert i vani senza terminali rilevati. Il punto RAI è verde per esito geometrico positivo, rosso sotto soglia e ambra se mancano dati verificati."]]){
   const f=document.createElement("details"),t=document.createElement("summary");t.textContent=a;f.append(t,document.createTextNode(b));d.append(f);
  }
  const done=document.createElement("button");done.className="btn primary";done.textContent="Torna al disegno";done.onclick=()=>d.close();d.append(done);document.body.append(d);d.showModal();d.onclose=()=>d.remove();
 }
 function init(){
  if($("cs12"))$("cs12").onclick=()=>{$("cs12").setAttribute("aria-pressed",String($("cs12").getAttribute("aria-pressed")!=="true"));WebGL3D.rebuildScene();WebGL3D.render();};
  const gps=$("btnDetectGPS");if(gps)$("scMapBox")?.prepend(gps);
  if($("fm12"))$("fm12").onclick=()=>{fm=!fm;$("fm12").setAttribute("aria-pressed",String(fm));if(fm)st().layers.IMPIANTI_FM=true;Plan2D.render()};
  if($("center12"))$("center12").onclick=()=>document.querySelector('[data-tab="view3d"]').classList.contains("active")?WebGL3D.resetCamera():Plan2D.fitView();
  if($("fitKitchen"))$("fitKitchen").onclick=()=>{const f=ProjectStore.getSelectedObj();if(f?.kind==="kitchen")ProjectStore.fitKitchenToNearestWall(f.id);};
  if($("review12"))$("review12").onclick=review;
  document.addEventListener("click",ev=>{
   const b=ev.target.closest("button");if(!b)return;
   const tip={btnPickWallChain:"Clic iniziale, punta, digita la misura e premi Invio. ✓ Fine conclude.",btnQuickRoom:"Imposta larghezza e profondità. La prima misura è il lato orizzontale.",btnBgPlanModal:"Verifica la scala su un muro misurato.",fm12:"Doppio clic sulla presa per configurare la placca.",btnToolWall:"Scegli un muro singolo o una catena di segmenti."}[b.id];
   if(tip&&b.id==="fm12")GuidedTour.showFeatureHint("v12"+b.id,tip);
  },true);
  let frame=0;function update(){
   cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
    const n=expert()?missing().filter(r=>!r.heatSurvey).length:0;
    if($("review12")){$("review12").textContent=n?"Calore da verificare · "+n:"Controllo qualità";$("review12").classList.toggle("warn12",n>0);}
   });
  }
  ProjectStore.subscribe(update);update();
 }
 window.addEventListener("DOMContentLoaded",init);
 function ceiling(tris,p,h,tile){
  // Clip horizontal bands to each pair of edges of the room polygon.
  const ys=[...new Set(p.map(v=>v.y))].sort((a,b)=>a-b);
  if(tile)for(let y=ys[0]+.6,stop=ys.at(-1),n=0;y<stop&&n++<500;y+=.6)ys.push(y);
  ys.sort((a,b)=>a-b);
  const point=(x,y)=>[x,h,-y,0,1,0,.91,.93,.95,1];
  for(let i=1;i<ys.length;i++){
   const lo=ys[i-1],hi=ys[i],mid=(lo+hi)/2;if(hi-lo<.001)continue;
   const cuts=[];
   p.forEach((v,j)=>{const u=p[(j+1)%p.length];if((u.y>mid)!==(v.y>mid))cuts.push(y=>v.x+(u.x-v.x)*(y-v.y)/(u.y-v.y));});
   cuts.sort((a,b)=>a(mid)-b(mid));
   for(let j=1;j<cuts.length;j+=2){
    const l=cuts[j-1],r=cuts[j],a=point(l(lo),lo),b=point(r(lo),lo),c=point(r(hi),hi),d=point(l(hi),hi);
    tris.push(...a,...b,...c,...a,...c,...d);
    if(tile){
     const line=(x,y,u,v)=>{
      const q=(x,y)=>[x,h+.002,-y,0,1,0,.35,.41,.45,1],w=x===u?.008:0,z=y===v?.008:0;
      tris.push(...q(x,y),...q(u,v),...q(u+w,v+z),...q(x,y),...q(u+w,v+z),...q(x+w,y+z));
     };
     line(l(lo),lo,r(lo),lo);
     for(let x=Math.ceil(l(mid)/.6)*.6,n=0;x<r(mid)&&n++<500;x+=.6)line(x,lo,x,hi);
    }
   }
  }
 }
 return {ceiling,guide,inspector,roomMark,hatch,shower,plate,voice,config,missing,review};
})();
