// Configuratore DXF, quantità e planimetria sperimentale. Nessuna richiesta di rete.
const Workshop=(()=>{
 const C=Cad19,$=id=>document.getElementById(id),esc=Security.escHtml;
 const uses=['Soggiorno','Camera singola','Camera doppia','Cucina','Soggiorno + angolo cottura','Disimpegno','Corridoio','W.C.','Antibagno','Bagno','Balcone','Vano scale','Studio','Garage','Locale tecnico','Ripostiglio'];
 const materials={parquet:'Parquet',ceramica:'Ceramica',marmo:'Marmo',cotto:'Cotto / Esterno',gres:'Gres',altro:'Altro'};
 const mat=u=>/balcon|terraz|estern/i.test(u)?'cotto':/garage|tecnico|cottura/i.test(u)?'gres':/bagno|cucina|w\.?c/i.test(u)?'ceramica':/corrido|disimp|scal/i.test(u)?'marmo':'parquet';
 const options=(rows,v)=>Object.entries(rows).map(([k,t])=>'<option value="'+esc(k)+'" '+(k===String(v)?'selected':'')+'>'+esc(t)+'</option>').join('');
 const words=a=>Object.fromEntries(a.map(x=>[x,x]));
 const fmt=x=>Number(x).toFixed(2).replace('.',',');
 const changeUse=(r,u)=>{r.use=u;r.isExternal=/balcon|terraz|loggi|patio|estern|portic|giardin|cortil/i.test(u);if(!r.floorManual)r.floorMat=mat(u)};
 function save(b,name,type){
  const a=document.createElement('a'),url=URL.createObjectURL(b instanceof Blob?b:new Blob([b],{type}));
  a.download=name;a.href=url;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),40000)
 }
 function csv(rows,file){
  const q=x=>'"'+(typeof x==='number'?fmt(x):String(x??'').replace(/^([\s]*[=+@-])/,"'$1")).replace(/"/g,'""')+'"';
  save('\ufeff'+rows.map(row=>row.map(q).join(';')).join('\r\n'),file+'.csv','text/csv;charset=utf-8')
 }
 function sheet(title){
  const d=document.createElement('dialog');d.className='or19';d.setAttribute('aria-label',title);
  d.innerHTML='<header><div><small>OpenRilievo BIM &nbsp; / &nbsp; v__OR_VERSION__</small><h2>'+esc(title)+'</h2></div><button aria-label="Chiudi" class="out19">✕</button></header><main></main><footer></footer>';
  document.body.appendChild(d);d.querySelector('.out19').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();return d
 }
 function floor(id){
  const r=ProjectStore.state.rooms.find(r=>r.id===id);if(!r||document.querySelector('dialog.or19[open]'))return;
  ProjectStore.setSelected(null,false);
  const d=sheet('Pavimento · '+r.code),a=Utils.computeRoomNetArea(r,ProjectStore.state.walls,ProjectStore.state.columns).netArea;
  d.querySelector('main').innerHTML='<p>'+esc(r.use)+' · '+fmt(a)+' m²</p><label>Finitura<select id="mat19">'+options({auto:'Automatica · '+materials[mat(r.use)],...materials},r.floorManual||mat(r.use)!==r.floorMat?r.floorMat:'auto')+'</select></label>';
  d.querySelector('footer').innerHTML='<button class="solid19">Applica</button>';
  d.querySelector('.solid19').onclick=()=>{ProjectStore.snapshot();r.floorManual=$('mat19').value!=='auto';r.floorMat=r.floorManual?$('mat19').value:mat(r.use);d.close();ProjectStore.emit('p')}
 }
 function fit(){
  if(UI.getActiveTab()==='view3d'){WebGL3D.resize();WebGL3D.resetCamera();WebGL3D.render()}
  if(UI.getActiveTab()==='plan2d')Plan2D.fitView()
 }
 function init(){
  const p=$('qrPreset'),u=$('qrUse'),m=$('qrMat');
  p.innerHTML=options(words([...uses,'Altro']),'Soggiorno');
  m.innerHTML=options(materials,'parquet');
  const auto=()=>{if(m.dataset.manual!=='1')m.value=mat(u.value)};
  function choose(){
   const custom=p.value==='Altro';u.hidden=!custom;
   u.value=custom?'':p.value;if(custom)u.focus();auto()
  }
  p.onchange=choose;u.addEventListener('input',auto);m.onchange=()=>m.dataset.manual='1';
  const hint=document.createElement('small');hint.className='qrHint20';hint.textContent='Proposto in base alla destinazione. Puoi cambiarlo.';m.after(hint);
  new MutationObserver(()=>{if(!$('modalQuickRoom').classList.contains('open')){delete m.dataset.manual;p.value='Soggiorno';choose()}}).observe($('modalQuickRoom'),{attributes:true,attributeFilter:['class']});
  window.addEventListener('keydown',e=>{if(e.key==='Home'&& !e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.target.closest?.('input,textarea,select,button,[contenteditable=true]')&&!document.querySelector('dialog[open],.modal-backdrop.open')){e.preventDefault();fit()}});
  for(const canvas of [$('canvas2D'),$('canvas3D')]){
   let last=-1000;
   canvas.addEventListener('pointerdown',e=>{if(e.button===1){if(e.timeStamp-last<420)fit();last=e.timeStamp}},true);
   canvas.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
  }
  for(const ev of ['pointerup','pointercancel','blur'])window.addEventListener(ev,()=>{if(ProjectStore.contact){ProjectStore.releaseContact();requestAnimationFrame(()=>UI.getActiveTab()==='view3d'?WebGL3D.render():Plan2D.render())}});
  const rescue=document.createElement('button');rescue.id='recover19';rescue.hidden=true;rescue.textContent='Centra · Zoom pagina';document.body.appendChild(rescue);
  rescue.onclick=()=>{fit();Utils.toast('Riduci lo zoom della pagina con due dita o usa Ctrl + 0. Home centra il modello.',5500)};
  const vv=window.visualViewport;
  function restore(){
   if(!vv)return;
   rescue.hidden=vv.scale<1.035||!!document.querySelector('dialog[open]');
   rescue.style.transform='translate('+(vv.offsetLeft+6)+'px,'+(vv.offsetTop+6)+'px) scale('+(1/vv.scale)+')';
   for(const node of [$('prBar'),$('bar3DControls'),document.querySelector('.topbar')]){
    if(!node)continue;
    if(vv.scale>1.035){
     const root=node.offsetParent?.getBoundingClientRect()||{left:0,top:0};
     const bar=node.id==='prBar',top=node.classList.contains('topbar'),ratio=1/vv.scale;
     node.style.setProperty('--pin19x',((vv.offsetLeft-root.left)+(bar?vv.width*.5:0))+'px');
     node.style.setProperty('--pin19y',((vv.offsetTop-root.top)+(bar?vv.height-node.offsetHeight*ratio-5:(top?36:93)*ratio))+'px');
     node.style.setProperty('--pin19s',String(ratio));node.classList.add('pin19')
    }else node.classList.remove('pin19')
   }
  }
  vv?.addEventListener('resize',restore);vv?.addEventListener('scroll',restore);window.addEventListener('resize',restore);
  $('workspace').addEventListener('wheel',e=>{
   if(!e.ctrlKey||e.target.closest('canvas,input,textarea,select,dialog')||!['plan2d','view3d'].includes(UI.getActiveTab()))return;
   e.preventDefault();(UI.getActiveTab()==='view3d'?WebGL3D:Plan2D).zoomBy(Math.exp(-Utils.clamp(e.deltaY,-80,80)*.007))
  },{passive:false});
 }
 const key='or-cad-preset-v1',weights=[0,5,9,13,15,18,20,25,30,35,40,50,53,60,70,80,90,100,106,120,140,158,200,211];
 function valid(s){
  const names=new Set(['0','DEFPOINTS']);
  for(const k of Object.keys(C.layers)){
   const [name,c,w]=s.table[k];if(!/^[A-Z0-9_-]{1,60}$/.test(name)||names.has(name)||!(Number.isInteger(c)&&c>=1&&c<=255)||!weights.includes(w))throw Error('Controlla nome, colore e spessore di '+k+'. Usa nomi distinti.');
   names.add(name)
  }
  for(const v of [s.text,s.dim,s.spacing])if(!Number.isFinite(v)||v<.3||v>8)throw Error('Misura su carta da 0,3 a 8 mm.');
  return s
 }
 function load(){try{return valid(JSON.parse(localStorage.getItem(key)))}catch{return C.standard()}}
 function open(mode){
  if(mode==='doc' && AppLocale.isEnglish()){Utils.toast("DOCFA export is available only in the Italian edition.");return false;}
  UI.closeModals();
  const st=ProjectStore.state,levels=ProjectStore.getAllFloorsData(),f=levels.find(q=>q.id===st.activeFloorId)||levels[0];
  const cat=mode==='doc',qty=mode==='qty',d=sheet(cat?'DOCFA · sperimentale':qty?'Quantità per artigiani':'Configura il DXF');
  if(cat)d.dataset.docfa='1';
  d.classList.add('wide19');
  const root=d.querySelector('main'),footer=d.querySelector('footer');
  let s=load(),profile='Completo',active=new Set(C.profiles.Completo),scale=100,paper='A4',step=0,rindex=0,polys=[],view,zoom=1,selected=0,rows=[],ok=false,msg='';
  const costs={deduct:true,min:0,waste:5,coats:2,coverage:10},base=Security.sanitizeFileName(st.name||'Rilievo','Rilievo').slice(0,70)+'_'+Security.sanitizeFileName(f.code||'PT','PT');
  const titles=cat?['Tavola','Poligoni','Verifica']:qty?['Quantità','Criteri','Infissi e impianti']:['Profilo','Layer','Vani','Standard','Verifica'];
  const button=(a,t,on=false)=>'<button data-cmd="'+a+'" type="button" class="'+(on?'chosen19':'')+'">'+esc(t)+'</button>';
  const sel=(id,lab,choices,value)=>'<label>'+esc(lab)+'<select id="'+id+'">'+options(choices,value)+'</select></label>';
  const num=(id,label,v,min=0,max=100,step=.1)=>'<label>'+esc(label)+'<input type="number" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></label>';
  const check=(id,t,b)=>'<label class="tick19"><input type="checkbox" id="'+id+'" '+(b?'checked':'')+'>'+esc(t)+'</label>';
  const table=list=>'<div class="scroll19"><table>'+list.map((r,i)=>'<tr>'+r.map(v=>i?'<td>'+esc(typeof v==='number'?fmt(v):v)+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')+'</table></div>';
  if(cat)try{polys=C.suggest(f)}catch(err){msg=err.message}
  const areaSum=()=>Object.entries(polys.reduce((sum,e)=>{if(e.kind!=='-')sum[e.kind]=(sum[e.kind]||0)+C.area(e.p);return sum},{})).map(([k,v])=>k+' · '+fmt(v)+' m²').join('   /   ');
  root.innerHTML='<div class="left19"><div class="mini19"><b>'+esc(f.code+' · '+f.name)+'</b><span>'+button('minus','−')+button('center','Centra')+button('plus','+')+'</span></div><div id="canvas19"></div><div id="summary19"></div></div><aside><nav>'+titles.map((v,i)=>button('step'+i,v)).join('')+'</nav><div id="editor19"></div></aside>';
  footer.innerHTML='<span id="warn19" role="status"></span>'+(qty?'':button('csv','CSV'))+(!cat&&!qty&&levels.length>1?button('all','ZIP · Tutti i piani'):'')+'<button class="solid19" data-cmd="export">'+(qty?'Esporta CSV':'Esporta DXF')+'</button>';
  const panel=$('editor19'),canvas=$('canvas19'),info=$('summary19');
  function report(t){$('warn19').textContent=t}
  function validatePolys(){
   if(!polys.some(o=>o.kind!=='-'))throw Error('Inserisci almeno un poligono.');
   for(const [i,row] of polys.entries()){
    if(row.kind==='-')continue;
    if(row.holes)throw Error('Fori interni nella proposta. Usa «Per vano» e correggi i confini.');
    const a=C.area(row.p),u=ORClip.union([row.p]);
    if(row.p.length<3||u.length!==1||u[0].length!==1||a<.01||Math.abs(a-C.area(u[0][0]))>.0001)throw Error('Contorno non valido · '+(i+1));
    for(const other of polys.slice(0,i)){
     if(other.kind!=='-'&&ORClip.intersection([row.p],[other.p]).some(q=>C.area(q[0])>.00001))throw Error('Poligoni sovrapposti · '+(i+1))
    }
   }
  }
  function recalc(){
   let error='';
   try{
    if(qty){
     rows=C.takeoff(f,costs);const sum=k=>rows.reduce((v,r)=>v+r[k],0);
     canvas.innerHTML='<div class="tot19">'+[['Pavimenti',sum('net'),'m²'],['Pareti',sum('face'),'m²'],['Soffitti',sum('ceil'),'m²'],['Battiscopa',sum('base'),'m'],['Pavimento con sfrido',sum('order'),'m²'],['Pittura stimata',sum('paint'),'L']].map(([l,v,u])=>'<div><small>'+l+'</small><b>'+fmt(v)+' '+u+'</b></div>').join('')+'</div>';
     info.textContent='Stima del piano · '+costs.waste+'% sfrido · '+costs.coats+' mani · '+costs.coverage+' m²/L per mano'
    }else{
     view=cat?C.docfa(f,scale,paper,polys):C.model(f,valid(s),scale,[...active]);
     canvas.innerHTML=C.preview(view);canvas.firstElementChild.style.width=(zoom*100)+'%';
     info.textContent=cat?paper+' · 1:'+scale+' · '+areaSum():active.size+' layer scelti · '+view.E.filter(e=>e.t==='block').length+' blocchi · '+view.E.filter(e=>e.t==='dim').length+' quote';
     if(view.issue)throw Error(view.issue);
     if(!view.E.length)throw Error('Nessun elemento da esportare.');
     if(cat){validatePolys();if(!ok)error='Conferma i poligoni in Verifica.'}
    }
   }catch(e){error=e.message;view=null}
   report(error||msg);msg='';
   for(const b of footer.querySelectorAll('[data-cmd=export],[data-cmd=all]'))b.disabled=!!error
  }
  const metrics=[['net','Pavimento m²'],['order','Con sfrido m²'],['gross','Pareti lorde m²'],['cuts','Detrazioni m²'],['face','Pareti m²'],['ceil','Soffitti m²'],['base','Battiscopa m'],['paint','Pittura L']];
  function stock(){
   const list=[...f.openings,...f.electrical],groups=new Map();
   for(const e of list){
    const names={door:'Porta',window:'Finestra',french_door:'Portafinestra',aperture:'Apertura',outlet:'Presa',switch:'Interruttore',ceiling_light:'Punto luce',radiator:'Radiatore',panel:'Quadro elettrico',ac_split:'Climatizzatore',fancoil:'Ventilconvettore',basculante:'Basculante',battente:'Porta a battente',scorrevole:'Porta scorrevole'};
    const cat=e.kind==="door"?(e.doorType||"door"):e.kind,detail=e.variant&&e.variant!==cat?' · '+e.variant:'';
    const type=(names[cat]||e.label||cat)+detail,k=[type,e.width||e.L,e.height||e.H].join('|');
    if(!groups.has(k))groups.set(k,[type,e.width||e.L||'',e.height||e.H||'',0]);
    groups.get(k)[3]++
   }
   return [['Tipo','L m','H m','N.'],...[...groups.values()].map(q=>[...q.slice(0,3),String(q[3])])]
  }
  function measures(){return [['Codice','Uso','Finitura',...metrics.map(m=>m[1])],...rows.map(r=>[r.code,r.use,r.mat,...metrics.map(([k])=>r[k])]),['Totale piano','','',...metrics.map(([k])=>rows.reduce((s,r)=>s+r[k],0))]]}
  function draw(){
   recalc();
   root.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('chosen19',i===step));
   const scaleSel=sel('sc19',cat?'Scala':'Scala annotazioni',cat?{100:'1:100',200:'1:200'}:{50:'1:50',100:'1:100',200:'1:200'},scale);
   let h='';
   if(qty){
    if(!step)h='<h3>Finiture per vano</h3>'+table(measures())+'<p>Scorri la tabella per tutte le misure. Per cartongesso e intonaco sono indicate superfici geometriche delle facce interne. Le lastre e le strutture richiedono un progetto di posa.</p>';
    if(step===1)h=check('deduct','Sottrai aperture dalle pareti',costs.deduct)+num('min','Sottrai da questa area (m²)',costs.min,0,500,.01)+num('waste','Sfrido (%)',costs.waste)+num('coats','Mani di pittura',costs.coats,1,10,1)+num('coverage','Resa (m²/L per mano)',costs.coverage,.1,100)+'<p>Pareti = perimetro interno × altezza media meno aperture riconosciute. Una porta comune si detrae su entrambe le facce. Battiscopa al netto dei passaggi a pavimento. Sfrido su pavimento ordinato e pittura. Gli esterni contribuiscono solo al pavimento. Soffitti in proiezione, esclusi risvolti e spallette.</p>';
    if(step===2)h='<h3>Dotazioni del piano</h3>'+table(stock())
   }else if(cat){
    if(!step)h='<p>Una sola unità immobiliare sul piano attivo. La proposta comprende anche i muri. Controlla pertinenze, muri comuni, altezze e classi prima dell’uso.</p>'+scaleSel+sel('paper19','Formato',{A4:'A4',A3:'A3'},paper)+button('step1','Controlla i poligoni →');
    if(step===1){
     const r=polys[selected];
     h=button('suggest','Involucro')+button('single','Per vano')+'<p>«Per vano» riparte dalle superfici interne. Correggi i vertici in metri per includere le porzioni murarie pertinenti.</p>';
     if(r)h+=sel('which19','Poligono',Object.fromEntries(polys.map((q,i)=>[i,(i+1)+' · '+q.kind+' · '+fmt(C.area(q.p))+' m²'])),selected)+sel('kind19','Tipo proposto',{'A':'A · Principali e diretti','B':'B · Indiretti comunicanti','C':'C · Indiretti non comunicanti','D':'D · Balconi comunicanti','E':'E · Balconi non comunicanti','F':'F · Aree scoperte','G':'G · Non rilevanti','-':'Escludi'},r.kind)+'<div class="vertices19">'+r.p.map(([x,y],i)=>'<div><span>'+(i+1)+'</span>'+num('x'+i,'X',x,-1e8,1e8,.001)+num('y'+i,'Y',y,-1e8,1e8,.001)+button('pluspt'+i,'+')+button('delpt'+i,'−')+'</div>').join('')+'</div>'+button('step2','Verifica →')
    }
    if(step===2)h=table([['N.','Tipo','m²'],...polys.map((q,i)=>[String(i+1),q.kind,C.area(q.p)])])+'<p>DXF 2000 · Docfa_Poligoni. Aree geometriche non ponderate. Il Nord è '+(st.northConfirmed?'confermato':'da verificare')+'. Verifica l’importazione in una pratica di prova, comprese posizione, scala e superfici. Nessun NTF generato.</p>'+check('ok19','Ho verificato classi e perimetri della singola unità',ok)
   }else{
    if(!step)h=scaleSel+'<h3>Profilo di esportazione</h3>'+Object.keys(C.profiles).map((k,i)=>'<button class="prof19 '+(profile===k?'chosen19':'')+'" data-cmd="prof'+k+'"><b>'+k+'</b><span>'+['Tutti i layer e gli attributi','Muri, aperture, arredi e vani','Dotazioni su base architettonica','Muri, aperture, scale e pilastri'][i]+'</span></button>').join('')+'<p>Modello in metri 1:1 · DXF 2010. Anteprima schematica. Codici e dimensioni delle aperture in centimetri.</p>';
    if(step===1)h=button('allOn','Tutti')+button('allOff','Nessuno')+check('hatch19','Campitura sul layer dei muri',s.hatch)+Object.entries(C.layers).map(([k,[name]])=>check('ly'+k,name,active.has(k))).join('');
    if(step===2){
     const r=f.rooms[rindex];
     h=r?sel('r19','Vano',Object.fromEntries(f.rooms.map((r,i)=>[i,r.code+' · '+r.use])),rindex)+sel('use19','Destinazione',words([...uses,r.use]),r.use)+sel('floor19','Pavimento',{auto:'Automatico · '+materials[mat(r.use)],...materials},r.floorManual||r.floorMat!==mat(r.use)?r.floorMat:'auto')+'<p>La modifica aggiorna il rilievo corrente. Puoi annullarla dopo la chiusura. Una finitura manuale resta valida al cambio d’uso.</p>':'<p>Nessun vano nel piano.</p>'
    }
    if(step===3)h='<h3>Il mio standard CAD</h3>'+button('save','Salva sul dispositivo')+button('default','Predefiniti')+num('text','Testi (mm su carta)',s.text,.3,8)+num('dim','Quote (mm su carta)',s.dim,.3,8,.05)+sel('pat19','Campitura muri',{righe:'Righe a 45°',pieno:'Pieno'},s.pattern)+num('spacing','Passo righe (mm su carta)',s.spacing,.3,8)+'<p>Nome layer, colore ACI (1–255), spessore in mm. L’anteprima distingue le categorie. I valori personalizzati si applicano al file CAD.</p>'+Object.entries(s.table).map(([k,[name,col,lw]])=>'<small>'+esc(C.layers[k][0])+'</small><div class="spec19"><input aria-label="Nome '+k+'" id="n_'+k+'" maxlength="60" value="'+esc(name)+'"><input aria-label="ACI '+k+'" id="c_'+k+'" type="number" min="1" max="255" value="'+col+'"><select aria-label="Spessore '+k+'" id="w_'+k+'">'+options(Object.fromEntries(weights.map(w=>[w,fmt(w/100)])),lw)+'</select></div>').join('');
    if(step===4)h='<h3>'+esc(profile)+' · 1:'+scale+'</h3>'+table([['Layer','Entità'],...[...active].map(k=>[s.table[k][0],String(view?.E.filter(e=>e.k===k).length||0)])])+'<p>Quote native senza vincolo geometrico. Blocchi con attributi standard. I testi di misura degli infissi sono separati dalle catene di quote. Controlla gli ingombri delle scritte e il verso di apertura nel CAD.</p>'
   }
   panel.innerHTML=h;panel.scrollTop=0
  }
  function generate(all){
   if(cat && AppLocale.isEnglish())return;
   if(qty){csv([...measures(),[],['Sfrido %',costs.waste,'Mani',costs.coats,'Resa m²/L',costs.coverage,'Detrazioni',costs.deduct?'Sì':'No','Soglia m²',costs.min],[],...stock()],base+'_Quantita');return}
   recalc();if(!view||cat&&!ok)return;
   if(all){
    const entries=levels.map((l,i)=>({name:(i+1)+'_'+Security.sanitizeFileName(l.code||'Piano','Piano')+'_'+scale+'.dxf',content:C.write(C.model(l,s,scale,[...active]))}));
    save(Exporters.buildPortableZipBlob(entries),base+'_CAD.zip','application/zip')
   }else save(C.write(view),base+(cat?'_DOCFA_TEST_'+paper:'_CAD')+'_'+scale+'.dxf','application/dxf')
  }
  d.addEventListener('click',ev=>{
   const a=ev.target.closest('button')?.dataset.cmd;if(!a||cat&&AppLocale.isEnglish())return;
   try{
    if(a==='export'||a==='all')return generate(a==='all');
    if(a==='csv')return csv(cat?[['N','Classe','Area mq'],...polys.map((p,i)=>[String(i+1),p.kind,C.area(p.p)])]:measuresForFloor(),base+(cat?'_Poligoni':'_Vani'));
    if(['minus','center','plus'].includes(a)){zoom=a==='center'?1:Math.max(1,Math.min(5,zoom*(a==='plus'?1.5:1/1.5)));if(canvas.firstElementChild)canvas.firstElementChild.style.width=zoom*100+'%';if(zoom===1)canvas.scrollTo(0,0);return}
    if(a.startsWith('step'))step=+a.slice(4);
    if(a.startsWith('prof')){profile=a.slice(4);active=new Set(C.profiles[profile])}
    if(a==='allOn'||a==='allOff'){active=new Set(a==='allOn'?C.profiles.Completo:[]);profile=a==='allOn'?'Completo':'Personalizzato'}
    if(a==='save'){localStorage.setItem(key,JSON.stringify(valid(s)));msg='Standard salvato'}
    if(a==='default'){s=C.standard();localStorage.removeItem(key);msg='Predefiniti ripristinati'}
    if(a==='single'||a==='suggest'){polys=a==='suggest'?C.suggest(f):f.rooms.map(r=>({kind:Utils.isRoomExternal(r)?'D':'A',p:r.poly.map(v=>[v.x,v.y])}));selected=0;ok=false}
    if(a.startsWith('pluspt')||a.startsWith('delpt')){
     const p=polys[selected].p,i=+a.match(/\d+/)[0];ok=false;
     if(a.startsWith('plus'))p.splice(i+1,0,p[i].map((x,j)=>(x+p[(i+1)%p.length][j])/2));else if(p.length>3)p.splice(i,1)
    }
    draw()
   }catch(e){report(e.message)}
  });
  const measuresForFloor=()=>[['Vano','Uso','Finitura','Superficie m²','H m'],...f.rooms.map(r=>[r.code,r.use,r.floorMat,Utils.computeRoomNetArea(r,f.walls,f.columns).netArea,r.height||f.height])];
  d.addEventListener('change',ev=>{
   const t=ev.target,k=t.id,v=t.value;
   if(t.type==='number'&&(!v||!t.checkValidity())){report('Valore fuori intervallo');draw();return}
   if(k==='sc19'){scale=+v;ok=false}
   if(k==='paper19'){paper=v;ok=false}
   if(k==='ok19')ok=t.checked;
   if(k==='which19')selected=+v;
   if(k==='kind19'){polys[selected].kind=v;ok=false}
   if(/^[xy]\d+$/.test(k)){polys[selected].p[+k.slice(1)][k[0]==='x'?0:1]=+v;ok=false;return recalc()}
   if(k==='r19')rindex=+v;
   if(k==='use19'||k==='floor19'){
    ProjectStore.snapshot();const r=f.rooms[rindex];
    if(k==='use19')changeUse(r,v);else{r.floorManual=v!=='auto';r.floorMat=r.floorManual?v:mat(r.use)}
    ProjectStore.emit('p')
   }
   if(k.startsWith('ly')){t.checked?active.add(k.slice(2)):active.delete(k.slice(2));profile='Personalizzato';return recalc()}
   if(k==='hatch19')s.hatch=t.checked;
   if(k==='pat19')s.pattern=v;
   if(['spacing','dim','text'].includes(k))s[k]=+v;
   if(/^[cnw]_/.test(k)){s.table[k.slice(2)]['ncw'.indexOf(k[0])]=k[0]==='n'?v.toUpperCase().trim():+v;if(k[0]==='n')t.value=v.toUpperCase().trim();return recalc()}
   if(Object.hasOwn(costs,k))costs[k]=k==='deduct'?t.checked:+v;
   if(k==='ok19'||k==='hatch19'||step===3&&!cat||Object.hasOwn(costs,k))return recalc();
   draw()
  });
  if(qty)root.querySelector('.mini19 span').hidden=true;
  draw()
 }
 return {init,open,floor,changeUse,uses,valid}
})();
