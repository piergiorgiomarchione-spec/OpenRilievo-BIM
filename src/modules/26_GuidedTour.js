const StartScreen=(()=>{
const by=id=>document.getElementById(id);
const titles=['Appartamento','Villetta','Palazzina'];
const captions=['Un piano','Due piani','Con garage'];
const number=v=>v.toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
function modal(title){
 const d=document.createElement('dialog');d.className='orSheet';d.setAttribute('aria-label',title);
 const heading=document.createElement('h2');heading.textContent=title;
 const exit=document.createElement('button');exit.textContent='×';exit.className='orClose';exit.setAttribute('aria-label','Chiudi');exit.onclick=()=>d.close();
 d.append(exit,heading);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});return d;
}
function stats(st){
 const floors=st.floors?.length?st.floors:[st];
 return floors.map(f=>{
  const rooms=f.rooms.filter(r=>!Utils.isRoomExternal(r));
  const area=rooms.reduce((sum,r)=>sum+Utils.computeRoomNetArea(r,f.walls,f.columns).netArea,0);
  const external=f.rooms.filter(Utils.isRoomExternal).reduce((sum,r)=>sum+Utils.polygonMetrics(r.poly).area,0);
  const volume=rooms.reduce((sum,r)=>sum+Utils.computeRoomNetArea(r,f.walls,f.columns).netArea*Utils.getRoomEffectiveHeight(r,f.height||st.roomHeight).hm,0);
  return {volume,code:f.code||'PT',rooms:rooms.length,area,external,h:f.height||st.roomHeight};
 });
}
function chooseDemo(){
 const d=modal("Carica DEMO");
 titles.forEach((name,i)=>{
  const b=document.createElement("button");b.textContent=name;b.onclick=()=>{d.close();details(i,true)};d.append(b)
 });
 d.showModal()
}
function details(i,fromPlan=false){
 const d=modal(titles[i]),rows=stats(ProjectStore.previewDemo(i));
 const sum=k=>rows.reduce((s,r)=>s+r[k],0),ext=sum('external');
 d.insertAdjacentHTML('beforeend','<div class="orDrawing">'+art(i)+'</div><div class="orMetrics"><b>'+number(sum("area"))+' m²<small>Superficie interna</small></b><b>'+number(sum("volume"))+' m³<small>Volume interno</small></b><b>'+sum("rooms")+'<small>Vani interni</small></b></div>'+
 rows.map(r=>'<p class="orFloor"><b>'+r.code+'</b> '+number(r.area)+' m² · '+number(r.volume)+' m³ · '+r.rooms+' vani <strong>H '+number(r.h)+' m</strong></p>').join('')+
 (ext?'<p>Balconi esclusi dal totale · '+number(ext)+' m²</p>':'')+(i===2?'<small>Inclusi box, cantine e spazi comuni. Due alloggi speculari per piano. Interno B arredato.</small>':'')+
 '<button class="orGo" id="openDemo">Apri '+titles[i].toLowerCase()+' →</button>');
 d.querySelector('#openDemo').onclick=async()=>{
  if(fromPlan){
   d.close();
   if(!await UI.askConfirm("Carica DEMO","Sostituire il rilievo aperto con la demo? Salva prima eventuali modifiche.","Carica DEMO"))return;
  }
  d.close();ProjectStore.resetDemo(i);if(!fromPlan)UI.setAppMode(i?'expert':'basic',{persist:false,notify:false});
  document.querySelector('[data-tab="plan2d"]').click();
   if(i){ProjectStore.state.layers.ABACHI_2D=false;by('btnAbaco2D')?.classList.remove('active');WebGL3D.showAllFloors3D=false}
   requestAnimationFrame(()=>{Plan2D.fitView();WebGL3D.resetCamera()});
 };
 d.showModal();
}
function init(){
 const list=by('orDemos'),toggle=by('btnLauncherDemo');
 if(list&&toggle){
 list.replaceChildren();
 titles.forEach((name,i)=>{
  const b=document.createElement('button');b.id='orDemo'+i;b.innerHTML=art(i)+'<b>'+name+'</b><small>'+captions[i]+'</small>';
  b.onclick=()=>details(i);list.append(b);
 });
 const showDemos=open=>{
  list.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open));
  toggle.querySelector('span').textContent=open?'Chiudi demo':'Apri demo';
 };
 showDemos(true);
 toggle.onclick=()=>showDemos(list.hidden);
 }
 if(by('orPrivacy'))by('orPrivacy').onclick=()=>{const d=modal('Modalità PA');d.insertAdjacentHTML('beforeend','<p>Nasconde gli indirizzi in archivio e disattiva le mappe online e la dettatura esterna. Restano disponibili i comandi digitati.</p>');d.showModal()};
 InstallLauncher.init();
 const logo=by('logoReplay'),svg=logo?.querySelector('svg');if(!svg)return;
 const mark=by('workspaceMark');
 if(mark)draw(mark,1);
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 function replay(auto){
  cancelAnimationFrame(svg.frame);
  if(auto&&motion.matches)return draw(svg,0);
  const start=performance.now(),duration=4800;
  function frame(t){
   const elapsed=Math.max(0,t-start);
   const ratio=Math.max(0,Math.min(1,(Math.min(elapsed,duration-elapsed)-350)/1650));
   draw(svg,ratio);
   if(elapsed<duration)svg.frame=requestAnimationFrame(frame);
  }
  frame(start);
 }
 logo.onclick=()=>replay(false);replay(true);
}
const planLines='M15 76V16H105V76H68 M55 76H15 M55 76V64A12 12 0 0 1 67 76 M58 16V35 M58 46V76 M58 46H70 M81 46H105 M58 35H69A11 11 0 0 0 58 24 M70 46V35A11 11 0 0 1 81 46 M15 50H28 M39 50H58 M28 50V61A11 11 0 0 0 39 50';
const plans='<path d="'+planLines+'" stroke-width="1.7"/><path d="M22 22H44V40H22Z M22 26H44 M33 22V26 M20 55H25V70H20Z M76 24H95V33H76Z M80 21H91M80 36H91 M76 55H97V62H76Z M87 66H97V72H87Z" stroke-width=".8"/><path stroke="#008882" stroke-width="3" d="M26 16H43 M73 16H95 M105 55V68 M27 76H43"/>';
function art(n,mode=0){
const green='#007e76';
let base=plans;
let draft='<path stroke="#88a4ab" stroke-width=".6" d="M6 80L116 78 M13 6V86 M107 8V85 M6 13H114 M8 83L110 80"/>';

if(mode===0&&n>0){
let h=n===1?46:62, x=n===1?13:21, w=n===1?59:47,l=n===1?34:27,z=80-h;
let face='<path fill="#fffdf7" stroke-width="1.5" d="M0 0H'+w+'V'+h+'H0Z"/>';
for(let k=0;k<(n===1?2:4);k++){let y=4+k*(n===1?22:15);face+='<g transform="translate(0 '+y+')"><path fill="#d8eeec" d="M6 0H17V9H6Z M'+(w-17)+' 0h11v9h-11Z"/><path d="M11 0V9 M'+(w-12)+' 0v9 M-2 11H'+(w+2)+' M3 6H20V11H3Z"/></g>'}
face+='<path d="M'+(w/2-4)+' '+h+'v-14h8v14"/>';
let side='<path fill="#e1e9e9" d="M0 0H'+l+'V'+h+'H0Z"/>';
for(let y=4;y<h-5;y+=n===1?22:15)side+='<path d="M5 '+y+'h6v9H5Z M17 '+y+'h6v9H17Z"/>';
let top=n===1?'<path fill="#fffaf0" d="M9 29L28 7 92 14 111 33 72 37Z"/><path fill="#d8edeb" d="M9 29L28 7 92 14 72 37Z"/><path d="M13 26L74 34 M25 13L88 20 M38 8V3H44V9 M69 38L92 14"/>' :'<path fill="white" d="M18 11L46 4 98 11 69 20 18 14Z M18 11L69 17 98 9 M68 17V21"/>';
let garage=n===2?'<path fill="white" d="M59 60L82 53 114 57V76L91 85 59 81Z"/><path fill="#d3e6e5" d="M91 64L114 57V76L91 85Z"/><path d="M59 60L91 64V85 M63 81V64L87 67V84 M63 68L87 71 M63 72L87 75 M63 76L87 79"/>':'';
base='<g transform="translate('+x+' '+(z-w*.13)+') skewY(7.4)">'+face+'</g><g transform="translate('+(x+w)+' '+z+') skewY(-16)">'+side+'</g>'+top+garage+'<path stroke="#668986" stroke-width=".7" d="M4 72L92 84 M2 74L72 82 M69 83L116 70 M103 74V51 M100 68L103 62 108 57 M9 76V60 M5 62Q1 55 6 53 Q11 45 14 55 Q16 63 5 62"/>';
draft='<path stroke="#9eaaa9" stroke-width=".55" d="M5 10L119 24 M4 70L118 85 M'+(x+w)+' 6V89 M'+x+' 7V84 M2 78L115 65"/>';
}
const shade=n?Array.from({length:10},(_,i)=>'<path d="M'+(n===1?73:69)+' '+(n===1?40+i*3:24+i*3)+'l'+(n===1?31:25)+' -14"/>').join(''):'<path d="M17 23L24 16M17 29L30 16M17 35L22 30M80 76L104 52M86 76L104 58M92 76L104 64"/>';
base+='<g opacity=".36" stroke-width=".65">'+shade+'</g>';
draft+='<path d="M3 73 Q47 80 114 83 M7 72L101 84 M29 7L114 18" stroke-width=".6" opacity=".36"/>';
return '<svg class="art" viewBox="0 0 120 92" aria-hidden="true" style="stroke:#173a51;stroke-width:1.45">'+(mode===0?draft+'<g transform="translate(1.15 -.95) rotate(-.6 60 46)" opacity=".34">'+base+'</g>':'')+base+'</svg>'}
function draw(svg,ratio){
const ease=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
const lift=ease((ratio-.14)/.86),shift=ease(ratio);
const a=Math.PI/4*shift,tilt=1-.5*shift;
let pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>[19*(x*Math.cos(a)-y*Math.sin(a)),19*(x*Math.sin(a)+y*Math.cos(a))]);
let near=pts.reduce((n,p,k)=>p[1]>pts[n][1]?k:n,0),p=(k,z)=>[pts[(k+4)%4][0],pts[(k+4)%4][1]*tilt+(1-2*z)*16*lift],s='';
function line(points,c,w=4,opacity=1){s+='<polyline points="'+points.map(x=>x.join(',')).join(' ')+'" stroke="'+c+'" stroke-width="'+w+'" opacity="'+opacity+'"/>'}
let blue='var(--mark-blue,#2352c9)',cyan='var(--mark-cyan,#089fc9)',green='var(--mark-green,#03afa6)';
if(lift<1){line([0,1,2,3,0].map(k=>p(k,0)),blue,3,1-lift);s+='<g transform="matrix('+[Math.cos(a),Math.sin(a)*tilt,-Math.sin(a),Math.cos(a)*tilt,0,16*lift].join(' ')+')" opacity="'+(1-lift)+'" stroke="'+green+'" stroke-width="2.8"><path d="M-3 -19V-6M-3 3V19M-19 2H-12M-6 2H-3M-3 -4H7M15 -4H19"/></g>'}
if(lift>0){for(let j of [-1,1]){let k=near+j;line([p(near,0),p(k,0),p(k,1)],j<0?blue:cyan,4,lift);line([p(k,1),p(near+2,1)],j<0?cyan:blue,4,lift);line([p(k,1),p(near,1)],j<0?blue:green,4,lift)}line([p(near,1),p(near,0)],green,4,lift)}
svg.innerHTML=s}

return {init,modal,stats,chooseDemo};
})();
const GuidedTour=(()=>{
 const key='openrilievo_seen_hints_v108',by=id=>document.getElementById(id);
 const voiceSteps=[
  ['Usa il microfono','Crea stanza 4 × 3','Tocca il microfono e detta la misura. Di’ «quattro per tre» per disegnare una stanza di 12 m².'],
  ['Aggiungi una finestra','Aggiungi finestra 140 × 160 su parete 1.1','Detta le misure in centimetri e di’ «uno punto uno». Vedrai il disegno prendere forma dalle tue parole.']
 ];
 const lessons=[
 ['Crea il tuo primo vano','Premi «Crea vano» e inserisci 4 × 3 m oppure usa il microfono e detta «Crea vano 4 per 3». Altezza 2,70 m.','Crea vano · 4 × 3 m'],
 ['Seleziona la parete 1.2','Clicca sulla parete 1.2, lunga 3,00 m.',''],
 ['Aggiungi una finestra','Esegui il comando di esempio sulla parete selezionata.','Esegui'],
 ['Inserisci la porta di ingresso','Sulla parete 1.1 inserisci una porta da 90 × 210 cm.','Inserisci porta'],
 ['Controlla il modello','Controlla la porta sulla 1.1 e la finestra sulla 1.2. Il vano misura 12,00 m² e 32,40 m³.','Passa al 3D'],
 ['Conserva una copia','La finestra è sul lato destro. Crea uno ZIP di esercitazione. Nei tuoi progetti usa Salvataggio → Salva progetto.','Scarica ZIP di prova'],
 ...voiceSteps.map(([title,cmd,msg],i)=>[title,msg,i?'Fine':'Avanti →'])
 ];
 const courses=[
 ['Voce e comandi','Apri Comandi. Digita oppure attiva il microfono e detta la misura. Controlla la frase e premi ▶.','Quale comando crea una stanza di 12 m²?','Crea stanza 4 per 3','Crea stanza 4 per 4','Moltiplica larghezza e profondità.'],
 ['Vani adiacenti','Seleziona il muro condiviso. Indica il codice della parete e la profondità del nuovo vano.','Dove agganci il vano per estendere il lato destro della stanza 1?','Parete 1.2','Parete 1.4','Nella stanza rettangolare di prova la 1.4 è a sinistra.'],
 ['PDF catastale','In Expert apri PDF catastale. Verifica una distanza nota dopo il riconoscimento e prima di accettare la geometria.','Una parete ricostruita misura 3,60 m. Il laser legge 4 m. Quale valore inserisci come misura reale?','4,00 m','3,60 m','Usa la misura del sopralluogo per ricalcolare la scala.'],
 ['Foto parete','Seleziona il muro, apri Foto parete e indica gli spigoli in ordine. Controlla le aperture prima di confermarle.','Come rettifichi una parete?','Indico i quattro spigoli','Seleziono solo il centro','Gli spigoli individuano la prospettiva del muro.'],
 ['Foto 360°','Nella scheda Foto 360 associa la panoramica al vano. Controlla gli elementi suggeriti prima di accettarli.','Quale immagine usi per esplorare tutto il vano?','Panoramica sferica','Prospetto rettificato','Un prospetto descrive un solo lato.'],
 ['Impianti e radiatori','Apri Impianti in Expert. Posiziona il terminale sul muro e controllane le proprietà.','Manca il radiatore nel modello. Come procedi?','Verifico se esistono altri terminali','Segno sempre il vano come freddo','Potrebbe esserci uno split o un altro terminale.'],
 ['Abachi e RAI','Controlla superficie del pavimento, superficie illuminante e parte apribile. Verifica i requisiti applicabili al caso reale.','Qual è il rapporto tra 1,50 m² apribili e 12 m² di pavimento?','1/8','1/12','Dividi la superficie apribile per quella del vano.'],
 ['Esporta DXF e IFC','In Expert apri Esporta. Controlla il file generato nel programma di destinazione.','Per scambiare un modello BIM con proprietà scegli…','IFC','DXF 2D','Il DXF 2D serve per la tavola CAD.'],
 ['Salvataggio e ripristino','In Salvataggio scegli Salva progetto. Conserva lo ZIP fuori dal browser. Controlla gli allegati e prova Importa.','Cosa rimane se cancelli i dati del sito?','Lo ZIP conservato nella cartella personale','L’archivio del browser','La cancellazione può rimuovere i dati locali.'],
 ['Misure e muri','Scegli il primo punto. Punta nella direzione voluta e digita la lunghezza. Invio conferma il segmento, ✓ conclude.','Come termini il muro concatenato?','Premo ✓ Fine','Aggiungo un altro vertice','Un nuovo vertice aggiunge un segmento.'],
 ['Infissi','Seleziona la parete. Imposta larghezza e altezza, poi verifica la quota del davanzale.','La finestra è alta 1,40 m, il davanzale è a 1 m. Dove arriva la sommità?','2,40 m','1,40 m','Somma altezza e quota del davanzale.'],
 ['Arredi','Seleziona un arredo per accedere alle proprietà. Per gli armadi, + e − modificano il numero di moduli.','Come accorci un armadio modulare?','Rimuovo un modulo con −','Cambio zoom','Lo zoom modifica solo la vista.']
 ];
 let dialog,step=0,model,tip,pick=false;
 function seen(){try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
 function mark(k){try{localStorage.setItem(key,JSON.stringify({...seen(),[k]:Date.now()}))}catch{}}
 function resetFeatureHints(){SurveyToolbar.reset();try{localStorage.removeItem(key)}catch{} Utils.toast('Suggerimenti riattivati.')}
 function showFeatureHint(k,msg,n=0){
  if(pick||dialog?.open||seen()[k]||seen().mute||by('modeLauncher').classList.contains('open'))return false;
  tip?.remove();const el=tip=document.createElement('div');el.className='orHint';el.dataset.hint=k;el.setAttribute('role','region');el.setAttribute('aria-label','Suggerimento');
  el.innerHTML='<p></p><div><button>Ho capito</button><button>Mostrami come</button><button>Disattiva</button></div>';
  el.querySelector('p').textContent=msg;document.body.append(el);
  queueMicrotask(()=>{
   const box=document.querySelector('.modal-backdrop.open:not(#modeLauncher) > .modal');
   if(box&&el.isConnected)box.querySelector('h3')?.after(el);
  });
  el.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{el.remove();mark(i===2?'mute':k);if(i===1)lesson(n)});
  setTimeout(()=>{if(el.isConnected)el.remove()},11500);return true;
 }
 function close(){dialog?.close();dialog=null;model=null}
 function sheet(title){
  close();tip?.remove();const d=dialog=StartScreen.modal(title);
  d.addEventListener('keydown',e=>e.stopPropagation());
  d.addEventListener('close',()=>{if(dialog===d){dialog=null;model=null}});
  return d;
 }
 function lesson(n){
  const [name,body,q,yes,no,hint]=courses[n],d=sheet(name);
  d.insertAdjacentHTML('beforeend','<p></p><strong></strong><div class="answers"></div><p role="status"></p><button class="orGo">Tutte le lezioni</button>');
  d.querySelector('p').textContent=body;d.querySelector('strong').textContent=q;
  for(const a of Math.random()<.5?[yes,no]:[no,yes]){
   const b=document.createElement('button');b.textContent=a;b.onclick=()=>{
    d.querySelector('[role=status]').textContent=a===yes?'Corretto. Puoi provare lo strumento nel disegno.':hint;
    if(a===yes){mark('lesson'+n);b.className='orGo';d.querySelectorAll('.answers button').forEach(x=>x.disabled=true)}
   };d.querySelector('.answers').append(b)
  }
  d.lastElementChild.onclick=help;d.showModal()
 }
 const tools={
  bbRoom:1,btnQuickRoom:1,btnVoiceBar:0,bbMic:0,dockbbMic:0,dockbbCatasto:2,btnBgPlanModal:2,bbCatasto:2,mmWallPhoto:3,btnModeEqui:4,bbMep:5,fm12:5,btnExportModal:7,btnProjectModal:8,btnToolWall:9,bbWall:9,btnPickWallChain:9,bbOpenings:10,btnBasicActOpening:10,bbFurniture:11
 };
 function topic(el){return tools[el.id]??({photo360:4,schedules:6}[el.dataset.tab])}
 function stopPick(){pick=false;by('orPick')?.remove();by('orHelp').setAttribute('aria-pressed','false')}
 function help(){
  if(pick){stopPick();return}
  const d=sheet('Aiuto e percorsi guidati');
  d.insertAdjacentHTML('beforeend','<button class="orGo" id="orToolbarTour">Barra degli strumenti · 14 passi</button><button class="orGo" id="orTour">Primo rilievo · 8 passi</button><button id="orExplain">Spiegami uno strumento</button><button id="orReset">Riattiva suggerimenti</button><h3>Impara facendo</h3><small>Mini lezioni con una domanda di verifica</small>');
  by('orTour').onclick=()=>start();by('orReset').onclick=()=>{resetFeatureHints();close()};
  by('orExplain').onclick=()=>{close();pick=true;by('orHelp').setAttribute('aria-pressed','true');const p=document.createElement('button');p.id='orPick';p.textContent='Tocca un comando per scoprirlo · Annulla ×';p.onclick=stopPick;document.body.append(p)};
  courses.forEach(([name],i)=>{const b=document.createElement('button');b.textContent=(seen()['lesson'+i]?'✓ ':'')+name+' ›';b.onclick=()=>lesson(i);d.append(b)});d.showModal()
 }
 function createRoom(){
  const s=ProjectStore.createEmptyState(),poly=[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}];
  s.name='Esercitazione 4 × 3';s.projectId=Utils.uid('tour');
  s.rooms.push({id:'r1',globalId:Utils.ifcGuid(),code:'VANO 01',ifcClass:'IfcSpace',use:'Stanza',height:2.7,isTrueInner:true,floorMat:'parquet',poly});
  s.walls=poly.map((p,i)=>({id:'w'+i,globalId:Utils.ifcGuid(),wallCode:'1.'+(i+1),ifcClass:'IfcWall',wallType:'external',height:2.7,thickness:.3,innerSide:1,x1:p.x,y1:p.y,x2:poly[(i+1)%4].x,y2:poly[(i+1)%4].y}));
  return s
 }
 function exportTraining(){
  const data=JSON.stringify(model),manifest={format:'OpenRilievo_PortableZip_v1',appVersion:Exporters.APP_VERSION_TAG,projectId:model.projectId,projectName:model.name,revision:1,createdAt:new Date().toISOString(),projectJsonSha256:Security.sha256Hex(data),photosExpected:0,photosIncluded:0,photosExcluded:0,isPartial:false,media:[]};
  const zip=Exporters.buildPortableZipBlob([{name:'manifest.json',content:JSON.stringify(manifest)},{name:'progetto.json',content:data}]);
  const a=document.createElement('a');a.href=URL.createObjectURL(zip);a.download='OpenRilievo_Esercitazione.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
function scene(k){
if(k>4)return '<svg class="scene" viewBox="0 0 310 184"><g stroke="#224662" stroke-linejoin="round"><path fill="#f3e4c9" d="M25 111L130 66 284 106 177 161Z"/><path fill="#ecf1f8" d="M25 111V54L130 9V66Z"/><path fill="#cfe4ee" fill-rule="evenodd" d="M130 9L284 49V106L130 66Z M176 36L238 52V84L176 68Z"/><path fill="#effcfc" stroke="#00877a" stroke-width="2" d="M176 36L238 52V84L176 68Z M207 44V76"/><path fill="#d2dde9" d="M25 111V101L177 151 284 96V106L177 161Z"/><path stroke-width="3" d="M25 54L130 9 284 49" fill="none"/><path d="M75 127L109 138V150L75 139Z" fill="#fff"/><path d="M75 127L99 115V65L75 77Z" fill="#b7793b"/><circle cx="94" cy="94" r="2" fill="#fff"/></g></svg>';
if(!k)return '<div class="scene blank">Tavola vuota</div>';
return '<div class="scene phase'+k+'"><div class="floor"><b>VANO 01</b><br>12,00 m²<br>32,40 m³<span class="dim3">3,00 m</span>'+(k>3?'<div class="entry"></div>':'')+(k>2?'<div class="window"></div>':'')+'</div>'+[1,2,3,4].map(n=>'<button class="wall w'+n+(n===2&&k<3?' focus':'')+'" '+(k===1?'':'disabled')+'>1.'+n+'</button>').join('')+'</div>'}

 function start(){
  const d=sheet('Primo rilievo');d.id='orPractice';d.insertAdjacentHTML('beforeend','<div id="orLesson"></div>');render(0);d.showModal()
 }
 function render(k){
  step=k;
  const panel=by('orLesson');
  if(k>=6){
   const english=typeof AppLocale!=="undefined"&&AppLocale.isEnglish();
   const stepsEN=[['Use the microphone','Create room 4 by 3 metres','In plan view, tap the microphone and dictate four by three metres to draw a 12 m² room.'],['Add a window','Add window 140 by 160 centimetres on wall 1.1','Say the dimensions in centimetres and the wall code one point one. Check the preview before applying.']];
   const [title,cmd,hint]=(english?stepsEN:voiceSteps)[k-6];
   const desc=k===6&&!english?hint.replace('Tocca il microfono','In pianta, tocca il microfono'):hint;
   panel.innerHTML='<span id="tourStepBadge">'+(english?'Step ':'Passo ')+(k+1)+(english?' / 8 · Voice example':' / 8 · Esempio vocale')+'</span><progress max="8" value="'+(k+1)+'"></progress>'+
    '<svg class="scene" viewBox="0 0 310 184" aria-label="Stanza di quattro metri per tre'+(k===7?' con finestra sulla parete 1.1':'')+'" role="img">'+
    '<path d="M37 24H205V150H37Z" stroke="#1b374b" stroke-width="7" fill="#fff"/><g text-anchor="middle" fill="#153b53" font-size="13"><text x="121" y="14">4,00 m</text><text x="17" y="86" transform="rotate(-90 17 86)">3,00 m</text><text x="121" y="80" font-size="20" font-weight="bold">12 m²</text><text x="121" y="173">1.1</text>'+
    (k===7?'<g stroke="#008778"><rect x="91.6" y="145" width="58.8" height="10" fill="#d4fff9" stroke-width="2"/><path d="M92 150H150M121 145V155"/></g><text x="121" y="130" fill="#00685b">140 × 160 cm</text>':'')+
    '</g><circle cx="264" cy="94" r="32" fill="#d2faf3" stroke="#068373" stroke-width="2"/><text x="264" y="105" text-anchor="middle" font-size="30">🎤</text></svg>'+
    '<h3>'+title+'</h3><div class="prSay">«'+cmd+'»</div><p>'+desc+'</p><button id="btnTourNext" class="orGo">'+(english?(k===7?'Finish':'Next →'):lessons[k][2])+'</button><button id="btnTourPrev">'+(english?'Back':'Indietro')+'</button>';
   by('btnTourNext').onclick=()=>k===7?close():render(7);
   by('btnTourPrev').onclick=()=>render(k-1);
   dialog.scrollTop=0;by('btnTourNext').focus({preventScroll:true});return
  }
  const [title,msg,cta]=lessons[k];
  panel.innerHTML='<span id="tourStepBadge">Passo '+(k+1)+' / 8 · Prova separata</span><progress max="8" value="'+(k+1)+'"></progress>'+scene(k)+'<h3>'+title+'</h3><p>'+msg+'</p>'+(k===2?'<code>Aggiungi finestra 120×150 su parete 1.2</code>':'')+(k===3?'<code>Inserisci porta di ingresso su 1.1</code>':'')+'<p role="status"></p>'+(cta?'<button class="orGo" id="btnTourNext">'+cta+'</button>':'')+(k?'<button id="btnTourPrev">Indietro</button>':'');
  if(k===5){
   const skip=document.createElement('button');skip.textContent='Prosegui senza scaricare';skip.onclick=()=>render(6);by('btnTourNext').after(skip)
  }
  const feedback=msg=>panel.querySelector('[role=status]').textContent=msg;
  if(k===1)panel.querySelectorAll('.wall').forEach((b,i)=>b.onclick=()=>{if(model.walls[i].wallCode==='1.2')render(2);else feedback('Hai toccato '+b.textContent+'. Prova il lato destro.')});
  if(k===1)panel.querySelector(".floor").onclick=e=>{
   const rect=e.currentTarget.getBoundingClientRect();
   if(e.clientX>=rect.right-18)render(2)
  };
  if(k)by('btnTourPrev').onclick=()=>render(k-1);
  if(cta)by('btnTourNext').onclick=()=>{
   if(!k)model=createRoom();
   if(k===2)model.openings=[{id:'f1',globalId:Utils.ifcGuid(),ifcClass:'IfcWindow',code:'F1',kind:'window',hostWallId:model.walls[1].id,distanceFromStart:1.5,width:1.2,height:1.5,zElevation:1,side:1,leaves:2}];
   if(k===3)model.openings=[model.openings[0],{id:'p0',globalId:Utils.ifcGuid(),ifcClass:'IfcDoor',code:'P0',kind:'door',isEntrance:true,hostWallId:model.walls[0].id,distanceFromStart:2,width:.90,height:2.1,zElevation:0,side:1,leaves:1}];
   if(k===5)exportTraining();
   render(k+1)
  };
  dialog.scrollTop=0
 }
 function init(){
  StartScreen.init();by('orHelp').onclick=help;
  document.addEventListener('keydown',e=>{if(pick&&e.key==='Escape')stopPick()},true);
  document.addEventListener('click',e=>{
   const el=e.target.closest('button,[role=tab],label[for]');if(!el||el.closest('.orSheet,.orHint,#modeLauncher')||el.id==='orPick'||el.id==='orHelp')return;
   const n=topic(el);
   if(tip?.isConnected){mark(tip.dataset.hint);tip.remove()}
   if(pick){
    e.preventDefault();e.stopImmediatePropagation();stopPick();
    if(n!==undefined)return lesson(n);
    const d=sheet('Strumento');const p=document.createElement('p');p.textContent=el.title||el.getAttribute('aria-label')||el.innerText||'Consulta la guida dei comandi.';d.append(p);d.showModal();return
   }
   // Tool descriptions remain available on demand, without covering an active flyout.
  },true)
 }
 return {init,start,close,voiceSteps,finishAndStartOwnSurvey:close,showFeatureHint,resetFeatureHints,getStepCount:()=>lessons.length,help}
})();
