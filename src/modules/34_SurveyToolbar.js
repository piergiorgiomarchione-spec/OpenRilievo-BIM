const SurveyToolbar=(()=>{
 let api;
 function mount(){
 const {sets,tools,icon}=ORToolGroups;
// Input layer. Keep slot configuration independent of the CAD commands.
const $=id=>document.getElementById(id);

const slotBox=$('prSlots'),bar=$('prBar'),toggle=$('prToggle'),menu=$('prMenu'),hint=$('prHint');
const expanded=()=>!bar.classList.contains('fold');
let trigger=null,shown=null,hold=null,hoverTimer=0,active='select',last=0;
const longPress=350;
window.addEventListener('contextmenu',e=>{if(hold?.opened || e.target.closest?.('#prBar,#prMenu'))e.preventDefault()},true);
const initial=sets.map(s=>s.items[0][0]);
const chosen=initial.slice();
const slot=i=>slotBox.children[i];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
function setButtons(){
 sets.forEach((g,i)=>{
  const b=document.createElement('button');b.type='button';b.className='prSlot';
  b.dataset.i=i;b.id='slot'+i;b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','prMenu');
  slotBox.append(b);
  b.addEventListener('pointerdown',e=>press(e,i));
  b.addEventListener('contextmenu',e=>{e.preventDefault();if(e.pointerType==='touch'||hold?.opened)return;openMenu(i,false)});
  b.addEventListener('click',e=>{e.preventDefault();if(e.detail===0&&!e.pointerType && !hold)choose(i,chosen[i])});
  b.addEventListener('keydown',e=>{
   if(['ArrowDown','ArrowUp','ContextMenu'].includes(e.key)||(e.shiftKey&&e.key==='F10')){
    e.preventDefault();openMenu(i,true,e.key==='ArrowUp')
   }else if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();const list=[...slotBox.children].filter(el=>el.offsetWidth);list[(list.indexOf(b)+(e.key==='ArrowRight'?1:-1)+list.length)%list.length].focus()
   }
  });
 });
 toggle.setAttribute('aria-controls','prSlots');
 toggle.onclick=()=>{stopGuide();fold(expanded());hideHint()};
 refresh();
}
function refresh(){
 sets.forEach((g,i)=>{
  const b=slot(i),t=tools[chosen[i]];
  b.dataset.tool=t.id;
  b.setAttribute('aria-label',t.short+' · '+t.title+'. Gruppo '+g.name+'. Tieni premuto per le alternative.');
  b.setAttribute('aria-pressed',String(t.id===active));
  b.classList.toggle('on',t.id===active);b.classList.toggle('recent',i===last);
  b.innerHTML=icon(t.id)+'<span>'+t.short+'</span><i></i>';
 });
 const open=expanded();
 toggle.innerHTML=icon(open?'hide':'open')+(!open?'<span>Strumenti</span>':'');
 toggle.setAttribute('aria-label',open?'Nascondi gli strumenti':'Mostra gli strumenti');toggle.setAttribute('aria-expanded',String(open));
}
function fold(collapsed){closeMenu();bar.classList.toggle('fold',collapsed);refresh()}
function clearPress(){
 if(!hold)return;
 const t=hold; hold=null;clearTimeout(t.timer);t.b.classList.remove('holding');
 try{if(t.b.hasPointerCapture(t.id))t.b.releasePointerCapture(t.id)}catch{}
}
function press(e,i){
 if(e.button!==0 && e.button!==2 || !e.isPrimary || hold)return;
 if($('orHelp').getAttribute('aria-pressed')==='true')return;
 const b=slot(i);e.preventDefault();hideHint();stopGuide();
 if(e.button===2){openMenu(i,false);return}
 if(trigger===b && !menu.hidden){closeMenu();return}
 closeMenu();
 b.focus({preventScroll:true});
 try{b.setPointerCapture(e.pointerId)}catch{}
 const start=performance.now();
 hold={b,id:e.pointerId,start,x:e.clientX,y:e.clientY,i,opened:false};
 b.classList.add('holding');
 hold.timer=setTimeout(()=>{if(hold?.b===b){hold.opened=true;openMenu(i,false)}},longPress);
}
function rowAt(e){return document.elementFromPoint(e.clientX,e.clientY)?.closest('#prMenu [data-option]')}
function hover(b){menu.querySelectorAll('.over').forEach(el=>el.classList.remove('over'));b?.classList.add('over')}
window.addEventListener('pointermove',e=>{
 if(!hold||e.pointerId!==hold.id)return;
 if(hold.opened){hover(rowAt(e));return}
 if(performance.now()-hold.start<longPress && Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>15)clearPress()
},true);
window.addEventListener('pointerup',e=>{
 if(!hold || hold.id!==e.pointerId)return;
 const {i,start,opened}=hold;
 const row=opened?rowAt(e):null;
 clearPress();e.preventDefault();
 if(row)choose(i,row.dataset.option);
 else if(!opened){
  if(performance.now()-start>=longPress)openMenu(i,false);else choose(i,chosen[i])
 }
},true);
window.addEventListener('pointercancel',e=>{if(hold?.id===e.pointerId){clearPress();closeMenu()}},true);
window.addEventListener('blur',()=>{clearPress();closeMenu();hideHint()});
document.addEventListener('pointerdown',e=>{
 hideHint();
 if(!menu.hidden && !menu.contains(e.target) && !trigger?.contains(e.target)){
  closeMenu();
  if(e.target.matches('canvas')){e.preventDefault();e.stopImmediatePropagation()}
 }
},true);
function closeMenu(focus=false){
 const prev=trigger;
 if(prev)prev.setAttribute('aria-expanded','false');
 menu.hidden=true;trigger=null;shown=null;if(focus)prev?.focus({preventScroll:true})
}
function openMenu(i,focus=false,reverse=false){
 stopGuide();hideHint();closeMenu();
 const group=i===-1?additional():sets[i];
 shown=i; trigger=i===-1?more:slot(i);
 trigger.setAttribute('aria-expanded','true');
 menu.setAttribute('aria-label',group.name);
 menu.innerHTML='<header><b>'+group.name+'</b><button aria-label="Chiudi menu">'+icon('x')+'</button></header>'+
 group.items.map(([id])=>{
  const t=tools[id],sel=chosen[i]===id;
  return '<button data-option="'+id+'" tabindex="-1" '+(i===-1?'role="menuitem"':'role="menuitemradio" aria-checked="'+sel+'"')+'>'+icon(id)+'<strong>'+t.title+'</strong>'+(sel?'<em>'+icon('tick')+'</em>':'')+(t.key?'<kbd>'+t.key+'</kbd>':'')+'</button>'
 }).join('');
 menu.querySelector('header button').onclick=()=>closeMenu(true);
 menu.querySelectorAll('[data-option]').forEach(b=>b.onclick=()=>choose(i,b.dataset.option));
 menu.hidden=false;
 positionMenu();
 if(focus){const list=menu.querySelectorAll('[data-option]');list[reverse?list.length-1:0].focus({preventScroll:true})}
}
function positionMenu(){
 if(!trigger||menu.hidden)return;
 const r=trigger.getBoundingClientRect(),width=menu.offsetWidth;
 const top=r.top-8,below=innerHeight-r.bottom-8,above=(top>=below);
 menu.style.maxHeight=Math.max(108,(above?top:below)-9)+'px';
 menu.style.left=clamp(r.left+r.width/2-width/2,8,innerWidth-width-8)+'px';
 menu.style.top=(above?top-menu.offsetHeight:r.bottom+8)+'px';
 menu.style.setProperty('--pin',clamp(r.left+r.width/2-parseFloat(menu.style.left),16,width-16)+'px');
 menu.classList.toggle('above',above);menu.scrollTop=0
}
function choose(i,id){
 closeMenu();stopGuide();hideHint();
 if(i>=0&&!expanded())fold(false);
 if(i>=0){chosen[i]=id;last=i;active=id;refresh()}
 execute(id);
 if(i>=0 && !document.querySelector('dialog[open],.modal-backdrop.open'))slot(i).focus({preventScroll:true})
}
function hideHint(){clearTimeout(hoverTimer);hint.hidden=true}
function tooltip(b){
 if(!menu.hidden||hold||guiding()||!b.isConnected||opened())return;
 const tool=tools[b.dataset.command||b.dataset.tool||''];
 const tip=b.dataset.hint||tool?.hint||(b===toggle?(expanded()?'Riduci la barra per avere più spazio sul disegno.':'Riapri i sei gruppi di strumenti.'):'');if(!tip)return;
 const r=b.getBoundingClientRect();
 hint.innerHTML='<b></b><span></span>';hint.firstChild.textContent=tool?.title||b.getAttribute('aria-label')||'';
 hint.lastChild.textContent=tip;
 if(b.classList.contains('prSlot'))hint.lastChild.textContent=tip+' Tieni premuto per altre opzioni.';
 hint.hidden=false;
 hint.style.left=clamp(r.left+r.width/2-hint.offsetWidth/2,7,innerWidth-hint.offsetWidth-7)+'px';
 hint.style.top=(r.top>hint.offsetHeight+12?r.top-hint.offsetHeight-9:r.bottom+9)+'px'
}
document.addEventListener('pointerover',e=>{
 if(e.pointerType!=='mouse'||e.buttons||hold)return;
 const b=e.target.closest('.prSlot,#prToggle,#prExtra');
 if(!b||b.contains(e.relatedTarget))return;
 hideHint();hoverTimer=setTimeout(()=>tooltip(b),720)
});
document.addEventListener('pointerout',e=>{const b=e.target.closest?.('button,select');if(b&&!b.contains(e.relatedTarget))hideHint()});
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&(hold||!menu.hidden||guiding()||armed)){
  e.stopImmediatePropagation();e.preventDefault();clearPress();hideHint();
  if(!menu.hidden)closeMenu(true);else if(guiding())stopGuide();else cancelTool();
  return
 }
 if(!hint.hidden && e.key==='Escape')hideHint();
 if(!menu.hidden){
  if(e.key==='Tab'){closeMenu(true);return}
  const keys=['ArrowDown','ArrowUp','Home','End','Enter',' '];
  if(keys.includes(e.key)){
   e.preventDefault();e.stopImmediatePropagation();const a=Array.from(menu.querySelectorAll('[data-option]')),idx=a.indexOf(document.activeElement);
   if(e.key==='Enter'||e.key===' '){if(idx>=0)a[idx].click();else if(document.activeElement===menu.querySelector('header button'))closeMenu(true);else a[0].focus();return}
   const j=e.key==='Home'?0:e.key==='End'?a.length-1:e.key==='ArrowDown'?(idx+1)%a.length:(idx<0?a.length-1:(idx-1+a.length)%a.length);
   a[j].focus();hover(null)
  }
  return
 }
 if(bar.hidden||opened()||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.closest?.('input,textarea,select,[contenteditable=true]')||document.querySelector('dialog[open],.modal-backdrop.open'))return;
 if(guiding()&&['ArrowRight','ArrowLeft'].includes(e.key)){
  e.preventDefault();e.stopImmediatePropagation();stepBy(e.key==='ArrowRight'?1:-1);return
 }
 if(e.key==='Escape'){if(!task.hidden)cancelTool();return}
 if(['wall-chain','wall-single','wall-arc','rect-room'].includes(Plan2D.activeTool)&&['r','f'].includes(e.key.toLowerCase()))return;
 const key=e.key==='-'?'−':e.key.toUpperCase();
 const t=Object.values(tools).find(t=>t.key&&t.key===key);
 if(!t)return;
 e.preventDefault();e.stopImmediatePropagation();const idx=sets.findIndex(g=>g.items.some(([k])=>k===t.id));
 choose(idx,t.id)
},true);

let armed=null;
const task=$('prTask'),more=$('prExtra');
const pressControl=id=>$(id)?.click();
const is3D=()=>UI.getActiveTab()==='view3d';
const plan=()=>{if(UI.getActiveTab()!=='plan2d')UI.switchTab('plan2d')};
function additional(){
 const planActions=['pdf','structures','fire','ortho','survey','join','thermal','photo','bases','save','calculate','guide'];
 const direct=is3D()?planActions.filter(t=>!['ortho','survey'].includes(t)):planActions.filter(t=>!['join','thermal','photo','bases'].includes(t));
 return {name:'Altri strumenti',items:direct.map(k=>[k])}
}
function execute(id){
 if(["furniture","table","sofa"].includes(id))ProjectStore.setFurnitureMode(true);
 else if(["wall","partition","chain","arc","boundary","rect","room","triangle","close","door","window","french","tilt","windows","structures","mep","rad","fire","join"].includes(id)&&ProjectStore.furnitureMode)ProjectStore.setFurnitureMode(false);
 if(id==='guide'){startGuide();return}
 if(id==='fit'){if(is3D())WebGL3D.resetCamera();else Plan2D.fitView();return}
 if(['zoomIn','zoomOut'].includes(id)){
  (is3D()?WebGL3D:Plan2D).zoomBy(id==='zoomIn'?1.3:1/1.3);return
 }
 if(id==='select'){cancelTool();pressControl(is3D()?'btnSelect3D':'btnToolSelect');return}
 if(id==='save'){ProjectStore.saveNow(true);return}
 const cmd={calculate:'bbCalcCasa',join:'btnJoinWalls3D',thermal:'btnThermal3D',photo:'btnPhotoMesh3D',bases:'btnWallBases3D'};
 if(cmd[id]){pressControl(cmd[id]);return}
 if(armed)cancelTool(false);
 if(id==='wall'&&is3D()){
  if(!$('btnDrawWall3D').classList.contains('active'))pressControl('btnDrawWall3D');
  return
 }
 if(id==='close'&&is3D()){pressControl('btnCloseRoom3D');return}
 cancelTool(false);
 const cat={windows:'infissi',furniture:'arredi',mep:'impianti',structures:'strutture',fire:'antincendio'};
 if(cat[id]){UI.openCatalog(cat[id]);return}
 if(is3D()&&['door','window','french','tilt'].includes(id)){
  if(typeof OpeningReview!=="undefined"&&OpeningReview.active){cancelTool();return Utils.toast("Chiudi la revisione infissi per inserire una nuova apertura.")}
  WebGL3D.setSelectMode3D(true);ProjectStore.setSelected(null,false);
  armed=id;active=id;refresh();WebGL3D.canvas.style.cursor='crosshair';
  document.getElementById("pane-view3d").classList.add("placing7");
  task.querySelector('span').textContent=tools[id].title+' · Tocca il muro nel punto di inserimento';
  task.hidden=false;return
 }
 plan();active=id;refresh();
 if(id==='pdf'){pressControl('btnBgPlanModal');return}
 if(id==='survey'){setTimeout(()=>pressControl('btnToolsMenu'),0);return}
 if(id==='ortho'){pressControl('btnOrtho');Utils.toast(SnapEngine.ortho?'Vincolo ortogonale attivo':'Vincolo ortogonale disattivato');return}
 if(id==='snap'){pressControl('btnSnap');Utils.toast(SnapEngine.enabled?'Agganci attivi':'Agganci disattivati');return}
 if(['room','triangle','close'].includes(id)){pressControl({room:'btnQuickRoom',triangle:'btnTriangulateBar',close:'btnCloseRoom2D'}[id]);return}
 ProjectStore.setSelected(null,false);
 if(['door','window','french','tilt','sofa','table','rad'].includes(id)){
  armed=id;Plan2D.canvas.style.cursor='crosshair'
 }else{
  Plan2D.setDrawWallType(id==='partition'?'partition':'external');
  Plan2D.setTool(({partition:'wall-single',wall:'wall-single',chain:'wall-chain',arc:'wall-arc',boundary:'wall-boundary',rect:'rect-room'})[id]);
 }
 task.querySelector('span').textContent=tools[id].hint;task.hidden=false
}
function cancelTool(reset=true){
 if(armed&&document.getElementById("pane-view3d").classList.contains("placing7")){
  document.getElementById("pane-view3d").classList.remove("placing7");WebGL3D.canvas.style.cursor="";
 }
 armed=null;task.hidden=true;
 if(Plan2D.activeTool!=='select')Plan2D.setTool('select');
 Plan2D.canvas.style.cursor='';
 if(reset){active='select';refresh()}
}
function put(pt,wallHit7=null){
 const st=ProjectStore.state, id=armed;
 const [cat,family,vid]=({
  door:['infissi','door','door_80'],window:['infissi','window','win_1a'],tilt:['infissi','door','tilt'],french:['infissi','french_door','pf_1a'],
  sofa:['arredi','sofa','2p'],table:['arredi','table'],rad:['impianti','radiator','alluminio']
 })[id];
 const idx=BIM_CATALOG[cat].findIndex(x=>x.family===family),fam=BIM_CATALOG[cat][idx];
 const vi=vid?fam.variants.findIndex(v=>v.id===vid):0,v=fam.variants[vi];
 let d,wall;
 if(cat==='arredi'){
  if(!st.rooms.some(r=>Utils.pointInPoly(pt.x,pt.y,r.poly)))return Utils.toast('Indica un punto interno a un vano.')
 }else{
  const match=wallHit7||st.walls.filter(w=>w.wallType!=='parapet').map(w=>{
    const v=Utils.wallVec(w),off=Utils.getWallOffsets(w).dMid,dx=v.nx*off,dy=v.ny*off;
    return {w,...Utils.projectPointOnSegment(pt.x,pt.y,w.x1+dx,w.y1+dy,w.x2+dx,w.y2+dy)}
  }).sort((a,b)=>a.dist-b.dist)[0];
  if(!match||(!wallHit7&&match.dist*Plan2D.scale>26))return Utils.toast('Tocca più vicino alla parete.');
  wall=match.w;const len=Utils.wallVec(wall).len, size=v.width||v.L;
  if(len<size+.099 || (v.height||0)+(v.zElevation||0)>wall.height+.001)return Utils.toast('Serve una parete più grande.');
  const span7=Utils.getWallClearSpan(wall,st.walls);
  if(wallHit7&&span7.clearLen<size+.099)return Utils.toast('Tratto utile troppo corto.');
  d=clamp(match.t*len,size/2+.05+(wallHit7?span7.startTrim:0),len-size/2-.05-(wallHit7?span7.endTrim:0));
  if(cat==='infissi'&&st.openings.some(o=>o.hostWallId===wall.id&&Math.abs(d-o.distanceFromStart-o.width/2)<(o.width+size)/2+.04))
    return Utils.toast('Qui c’è già un’apertura. Scegli un tratto libero.');
  if(cat==='infissi'&&Utils.hasOpeningTWallClash({distanceFromStart:d-size/2,width:size},wall,st.walls))return Utils.toast('Una parete incrocia questa apertura.');
  ProjectStore.setSelected({type:'wall',id:wall.id},false)
 }
 UI.insertCatalogVariant(cat,idx,vi);
 const obj=ProjectStore.getSelectedObj();
 if(!obj||obj===wall)return;
 if(cat==='arredi'){obj.x=pt.x;obj.y=pt.y}
 else obj.distanceFromStart=+(d-(v.width||0)/2).toFixed(3);
 cancelTool(false);ProjectStore.emit('place');Utils.toast(tools[id].title+' · inserimento completato',1450);
}
const flag='or-guide-120',coach=$('prCoach'),ring=$('prRing');
let guidePos=-1,highlight,seenNow=false;
const guiding=()=>guidePos>=0;
const steps=[
 ['#slot2','Un tasto, più strumenti','Tocca Muro per disegnare. Tieni premuto per scegliere un tramezzo, una catena o un arco.',2],
 ['#slot0','Seleziona o avvicina','Tocca la freccia e scegli un oggetto. Tienila premuta per trovare anche lo zoom e gli agganci.',0],
 ['#slot1','Disegna un vano','Tocca Vano per inserire le misure. Nel gruppo trovi anche il disegno per diagonali.',1],
 ['#slot3','Inserisci una porta','Tocca un tratto libero di muro. Tieni premuto il pulsante per passare a una finestra o a una portafinestra.',3],
 ['#slot4','Arredi','Tocca Arredi per aprire il catalogo. Tieni premuto per inserire subito un divano o un tavolo.',4],
 ['#slot5','Impianti','Apri il catalogo oppure tieni premuto per scegliere un radiatore o i dispositivi antincendio.',5],
 ['#prExtra','Altri strumenti','Qui trovi il PDF catastale e il salvataggio. La freccia in fondo alla barra nasconde gli strumenti.'],
 ['[data-tab="view3d"]','Passa al modello 3D','Trascina per ruotare il modello. Con più piani puoi scegliere il livello da modificare.'],
 ['[data-tab="schedules"]','Controlla le superfici','Apri gli abachi per controllare aree e volumi. Torna in pianta per continuare il rilievo.'],
 ['#orHelp','La guida resta qui','Tocca il punto interrogativo e scegli Barra degli strumenti. Sul computer usa anche il clic destro per aprire i gruppi.'],
 ...GuidedTour.voiceSteps.map(([title,cmd,msg])=>['#btnFloatMic',title,'<span class="prSay">«'+cmd+'»</span>'+msg]),
 ['#btnThemeToggle','Cambia tema','Tocca il cubo per passare dal tema chiaro al tema scuro e viceversa.'],
 ['#orHelp','La guida completa','Se vuoi saperne di più, <a href="https://openrilievo.it/guida-strumenti.html" target="_blank" rel="noopener">guarda la pagina dedicata</a>.<label id="hideGuide20"><input type="checkbox" id="noGuide20"> Non ripetere più queste istruzioni</label>']
];
function stopGuide(done=false){
 if(!guiding())return;
 guidePos=-1;coach.hidden=ring.hidden=true;seenNow=true;
 highlight?.removeAttribute('aria-describedby');highlight=null;
 try{if(done){if($('noGuide20')?.checked)localStorage.setItem(flag,'yes');else if($('noGuide20')||localStorage.getItem(flag)!=='yes')localStorage.removeItem(flag)}}catch{}
}
function startGuide(pos=0){
 clearPress();closeMenu();hideHint();stopGuide();
 plan();fold(false);guidePos=Number.isInteger(pos)&&pos>=0&&pos<steps.length?pos:0;showStep()
}
function firstUse(){
 if(!UI.isBootReady()||seenNow||guiding()||hold||!menu.hidden||armed||Plan2D.activeTool!=='select'||UI.getActiveTab()!=='plan2d'||!bar.offsetWidth||document.querySelector('.modal-backdrop.open,dialog[open],.orHint,#inspector.open,.orTour,#orPick'))return;
 try{if(localStorage.getItem(flag)==='yes')return}catch{}
 let pos=0;try{pos=Number(localStorage.getItem(flag))||0}catch{}startGuide(pos)
}
function stepBy(n){
 guidePos=Math.max(0,guidePos+n);
 if(guidePos>=steps.length){const target=highlight||$('orHelp');stopGuide(true);target.focus({preventScroll:true});return}
 showStep()
}
function showStep(){
 let [selector,name,text,trial]=steps[guidePos],end=guidePos===steps.length-1;
 if(end&&UI.isPaMode())text='In modalità PA puoi consultare i suggerimenti locali. Il collegamento esterno è disattivato.';
 if(Number.isInteger(trial) && chosen[trial]!==initial[trial]){
  name=sets[trial].name;
  text="Ora vedi "+tools[chosen[trial]].title+". Tieni premuto per cambiare strumento. La nuova icona prenderà il suo posto."
 }
 highlight?.removeAttribute('aria-describedby');
 highlight=document.querySelector(selector);
 if(selector==='#btnFloatMic'&&!highlight?.offsetWidth)highlight=$('btnMicToggle');
 if(!highlight||!highlight.offsetWidth){stepBy(1);return}
 highlight.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 highlight.setAttribute('aria-describedby','prStep');
 try{if(localStorage.getItem(flag)!=='yes')localStorage.setItem(flag,String(guidePos))}catch{}
 coach.hidden=ring.hidden=false;
 coach.innerHTML='<header><b>Guida &nbsp; '+(guidePos+1)+' / '+steps.length+'</b><button id="prSkip" '+(end?'hidden':'')+'>Salta</button></header>'+
 '<div id="prStep" aria-live="polite"><strong>'+name+'</strong><p>'+text+'</p></div>'+
 '<footer><button id="prPrev" aria-label="Passaggio precedente" '+(!guidePos?'hidden':'')+'>←</button>'+
 '<div>'+steps.map((s,i)=>'<i class="'+(i===guidePos?'now':'')+'"></i>').join('')+'</div>'+
 '<button id="prNext">'+(end?'Fine ✓':'Avanti →')+'</button></footer>';
 if(end){const check=$('noGuide20');try{check.checked=localStorage.getItem(flag)==='yes'}catch{}check.onchange=()=>{try{if(check.checked)localStorage.setItem(flag,'yes');else localStorage.removeItem(flag)}catch{}}}
 $('prSkip').onclick=()=>stopGuide(true);
 $('prNext').onclick=()=>stepBy(1);$('prPrev').onclick=()=>stepBy(-1);
 positionGuide();$('prNext').focus({preventScroll:true})
}
function positionGuide(){
 if(!guiding())return;
 const r=highlight.getBoundingClientRect(),c=r.left+r.width/2,w=coach.offsetWidth,h=coach.offsetHeight;
 const top=r.top>h+20,x=clamp(c-w/2,10,innerWidth-w-10);
 Object.assign(ring.style,{left:r.left-3+'px',top:r.top-3+'px',width:r.width+6+'px',height:r.height+6+'px'});
 coach.classList.toggle('above',top);
 coach.style.setProperty('--pin',clamp(c-x,18,w-18)+'px');
 coach.style.left=x+'px';coach.style.top=clamp(top?r.top-h-16:r.bottom+16,7,innerHeight-h-7)+'px'
}
function refreshView(){
 if(armed&&is3D()!==document.getElementById("pane-view3d").classList.contains("placing7"))cancelTool();
 const visible=['plan2d','view3d'].includes(UI.getActiveTab());
 if(bar.hidden===visible)bar.hidden=!visible;
 if(!visible){stopGuide();closeMenu();hideHint()}
 if(!task.hidden && !armed && Plan2D.activeTool==='select')task.hidden=true;
}
function opened(){return !!document.querySelector('dialog[open],.modal-backdrop.open,#inspector.open')}
function silent(){
 if(!opened()&&!guiding()&&UI.getActiveTab()==='plan2d'&&bar.offsetWidth&&!hold)firstUse();
}
task.querySelector('button').onclick=()=>cancelTool();
setButtons();refreshView();
more.innerHTML=icon('four')+'<span>Altri</span>';
more.onclick=()=>{if(shown===-1)closeMenu();else openMenu(-1,true)};
more.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();openMenu(-1,true,e.key==='ArrowUp')}};
const pendingTouches=new Set();
let pendingTap=null;
document.addEventListener('pointerdown',e=>{
 if(guiding()&&!coach.contains(e.target))stopGuide();
 if(!task.hidden&&!e.target.closest('#prBar,#prTask,#prMenu,#prExtra,#workspace,#furnLock28'))cancelTool();
 if(!armed||e.target!==Plan2D.canvas||e.button!==0)return;
 pendingTouches.add(e.pointerId);
 pendingTap=pendingTouches.size===1&&e.isPrimary?{x:e.clientX,y:e.clientY,id:e.pointerId,tool:armed}:null;
},true);
document.addEventListener('pointermove',e=>{
 if(pendingTap?.id===e.pointerId&&Math.hypot(e.clientX-pendingTap.x,e.clientY-pendingTap.y)>7)pendingTap=null;
},true);
function endTap(e){
 if(!pendingTouches.delete(e.pointerId))return;
 const prev=pendingTap;pendingTap=null;
 if(e.type!=='pointerup'||!prev||prev.tool!==armed||prev.id!==e.pointerId||Math.hypot(e.clientX-prev.x,e.clientY-prev.y)>7)return;
 const r=Plan2D.canvas.getBoundingClientRect();
 const point=Plan2D.screenToWorld(e.clientX-r.left,e.clientY-r.top);
 queueMicrotask(()=>{if(armed===prev.tool)put(point)});
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,endTap,true);
window.addEventListener('blur',()=>{pendingTap=null;pendingTouches.clear()});
document.addEventListener('click',e=>{
 if(e.target.closest('#btnWallStop,#btnWallCommit,#btnQrCancel,#btnQrConfirm'))setTimeout(()=>cancelTool(),0);
 if(e.target.closest('#orToolbarTour')){GuidedTour.close();setTimeout(startGuide,25)}
});
new MutationObserver(refreshView).observe($('pane-plan2d'),{attributes:true,attributeFilter:['class']});
new MutationObserver(refreshView).observe($('pane-view3d'),{attributes:true,attributeFilter:['class']});
new MutationObserver(()=>{if(opened()){stopGuide();hideHint();closeMenu()}}).observe($('modeLauncher'),{attributes:true,attributeFilter:['class']});
ProjectStore.subscribe((s,sel,reason)=>{
 if(['load_proj','reset','undo','redo'].includes(reason)){cancelTool();stopGuide();closeMenu()}
 requestAnimationFrame(refreshView)
});
new ResizeObserver(()=>{positionGuide();positionMenu()}).observe(bar);
window.addEventListener('resize',()=>{positionGuide();positionMenu()});
document.querySelectorAll('.topbar,.tabs-shell').forEach(el=>el.addEventListener('scroll',positionGuide,true));
return {firstUse,stopGuide,startGuide,placing:()=>!!armed&&is3D()&&$('pane-view3d').classList.contains('placing7'),place3:(w,t)=>put(null,{w,t}),reset(){seenNow=false;try{localStorage.removeItem(flag)}catch{}}};

 }
 return {init(){if(!api)api=mount()},placing:()=>api?.placing(),place3:(w,t)=>api?.place3(w,t),firstUse:()=>api?.firstUse(),reset:()=>api?.reset(),open:()=>api?.startGuide()}
})();
