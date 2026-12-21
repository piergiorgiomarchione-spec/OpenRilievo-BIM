// Archivi portabili. Le tavole derivate non sostituiscono il modello modificabile.
const Archive20=(()=>{
 const $=id=>document.getElementById(id);
 const paths={pdf:'allegati/planimetria.pdf',image:'allegati/sfondo.jpg',dxf:'allegati/riferimento.dxf'};
 const schema={$schema:'https://json-schema.org/draft/2020-12/schema',title:'OpenRilievo BIM · struttura minima',type:'object',required:['rooms','walls','openings'],properties:{
  projectId:{type:'string'},name:{type:'string'},rooms:{type:'array'},walls:{type:'array'},openings:{type:'array'},floors:{type:'array',items:{type:'object'}}}};
 function csv(f){
  const cell=v=>typeof v==='number'?v.toFixed(2).replace('.',','):Security.csvSafeCell(String(v??''));
  const keys=['code','use','mat','net','ceil','gross','cuts','face','base','open'];
  return '\uFEFFVano;Uso;Finitura;Pavimento m²;Soffitto m²;Pareti lorde m²;Fori m²;Pareti nette m²;Battiscopa m;Aperture\r\n'+Cad19.takeoff(f).map(r=>keys.map(k=>cell(r[k])).join(';')).join('\r\n')
 }
 async function extend(entries,m,opt,st){
  if(m.isPartial)throw Error('Foto escluse dal backup. Riduci il peso delle immagini e riprova.');
  m.profile=opt.complete?'completo':'progetto';m.extras=[];
  const add=(name,value)=>{
   const bytes=typeof value==='string'?new TextEncoder().encode(value):value;
   entries.push({name,bytes});m.extras.push({path:name,bytes:bytes.length,sha256:Security.sha256Hex(bytes)})
  };
  add('LEGGIMI.txt','Apri lo ZIP senza estrarlo da Progetti → Apri progetto in OpenRilievo BIM.\r\nprogetto.json contiene il rilievo modificabile. schema.json descrive la struttura minima. Geometrie in metri.\r\nmanifest.json elenca foto, allegati e impronte SHA-256. Gli allegati sono copie dei file sorgente. Per visualizzarli come sfondo occorre ricaricarli e verificarne la scala.\r\nGli eventuali elaborati sono copie di consultazione, non dati da reimportare. I CSV sono in UTF-8. DXF in metri, annotazioni 1:100. Verifica le quantità prima dell’uso.\r\n');
  add('schema.json',JSON.stringify(schema,null,2));
  if(opt.complete){
   add('elaborati/modello.ifc',Exporters.buildIFC4X3String());
   ProjectStore.getAllFloorsData().forEach((f,i)=>{
    if(!['walls','rooms','furniture','electrical','stairs','columns'].some(key=>f[key]?.length))return;
    const stem='elaborati/'+String(i+1).padStart(2,'0')+'_'+Security.safeId(f.code,'piano').replace(/[^a-zA-Z0-9_-]/g,'_');
    add(stem+'.dxf',Cad19.write(Cad19.model(f,Cad19.standard(),100)));
    add(stem+'.csv',csv(f))
   })
  }
  if(st.rooms.length&&typeof Plan2D.captureFloor==='function'){
   const data=Plan2D.captureFloor();
   if(data.startsWith('data:image/png;base64,'))add('anteprima.png',decodeBytes(data.split(',')[1]));
  }
  for(const [k,v] of Object.entries(ProjectStore.getSources20())){
   if(!paths[k]||!(v instanceof Blob))throw Error('Allegato non disponibile. Ricarica il file sorgente.');
   add(paths[k],new Uint8Array(await v.arrayBuffer()))
  }
  if(ProjectStore.state!==st||m.projectId!==ProjectStore.getActiveProjId())throw Error('Il progetto è cambiato durante il salvataggio')
 }
 function verify(files,m){
  if(!Array.isArray(m.extras)||m.extras.length>120)throw Error('Elenco allegati non valido');
  const src={},seen=new Set();
  for(const e of m.extras){
   const b=files.get(e.path);
   if(seen.has(e.path)||!b||b.length!==e.bytes||Security.sha256Hex(b)!==e.sha256)throw Error('Allegato mancante o danneggiato in archivio');
   seen.add(e.path);
   for(const [k,path] of Object.entries(paths))if(e.path===path)src[k]=new Blob([b],{type:{pdf:'application/pdf',image:b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71?'image/png':
     b[0]===82&&b[1]===73&&b[2]===70&&b[3]===70&&b[8]===87&&b[9]===69&&b[10]===66&&b[11]===80?'image/webp':'image/jpeg',dxf:'application/dxf'}[k]})
  }
  return src
 }
 function decodeBytes(str){
  const n=str.length*3/4-(str.endsWith('==')?2:str.endsWith('=')?1:0);
  const bytes=new Uint8Array(n);
  for(let i=0,j=0;i<str.length;i+=4096){
   const part=atob(str.slice(i,i+4096));
   for(let k=0;k<part.length;k++)bytes[j++]=part.charCodeAt(k);
  }
  return bytes
 }
 async function protect(blob,pwd){
  if(blob.size>36*1024*1024)throw Error('Per la protezione con password riduci la copia sotto 36 MiB.');
  const bytes=new Uint8Array(await blob.arrayBuffer());let txt='';
  for(let i=0;i<bytes.length;i+=3072)txt+=btoa(String.fromCharCode(...bytes.subarray(i,i+3072)));
  const content=await Security.encryptProjectPayload(txt,pwd);
  return Exporters.buildPortableZipBlob([{name:'contenuto.orsec.json',content}])
 }
 async function unlock(ab,pwd){
  const files=await Exporters.parsePortableZip(ab),enc=files.get('contenuto.orsec.json');
  if(!enc)return ab;
  if(files.size!==1)throw Error('Archivio protetto non valido');
  pwd=pwd??await UI.askInput('Apri progetto protetto','Password del progetto','','password');
  if(!pwd)return null;
  const raw=await Security.decryptProjectPayload(new TextDecoder().decode(enc),pwd);
  return decodeBytes(raw).buffer
 }
 let busy=false;
 async function save(complete){
  if(busy)return;busy=true;
  const msg=$('zipInfo20');
  try{
   let password='';
   if($('lock20').checked){
    password=await UI.askInput('Proteggi il progetto','Password di almeno 8 caratteri. Non è recuperabile.','','password');
    if(!password)return;
    if(password.length<8)throw Error('Inserisci almeno 8 caratteri');
    if(password!==await UI.askInput('Conferma password','Ripeti la password','','password'))throw Error('Le password non coincidono')
   }
   msg.textContent='Preparazione del progetto…';
   return await Exporters.downloadPortableZipWithPhotos({portable20:true,complete,password})
  }catch(e){Utils.toast(e.message,5500)}finally{busy=false;msg.textContent=''}
 }
 function init(){
  const show=(id='',focus=true)=>{
   $('export20').hidden=!!id;
   if(id==='ifc')Exporters.configure10();
   for(const f of ['ifc','gb']){
    $(f+'Set20').hidden=f!==id;$(f+'20').setAttribute('aria-expanded',String(f===id))
   }
   if(focus)(id?$(id+'Set20').querySelector('button'):$('cad19')).focus()
  };
  for(const f of ['ifc','gb'])$(f+'20').onclick=()=>show(f);
  document.querySelectorAll('.back20').forEach(b=>b.onclick=()=>show());
  $('btnExportModal').addEventListener('click',()=>show('',false));
  const box=$('fileChoices20'),file=$('file20');
  function position(open){
   file.setAttribute('aria-expanded',String(open));if(!open)return;
   const r=file.getBoundingClientRect();
   box.style.left=Math.max(4,Math.min(innerWidth-175,r.left))+'px';box.style.top=Math.min(innerHeight-105,r.bottom+5)+'px'
  }
  if(box.showPopover){
   box.onbeforetoggle=e=>position(e.newState==='open');
   box.onclick=()=>box.hidePopover()
  }else{
   document.body.append(box);box.hidden=true;
   file.onclick=()=>{box.hidden=!box.hidden;position(!box.hidden)};
   document.addEventListener('click',e=>{if(e.target!==file){box.hidden=true;position(false)}});
   document.addEventListener('keydown',e=>{if(e.key==='Escape'){box.hidden=true;position(false)}})
  }
  const bar=document.querySelector('.top-actions'),next=$('scrollTools20');
  const update=()=>{next.hidden=bar.scrollWidth<=bar.clientWidth+(next.hidden?0:28)+1;
   const end=bar.scrollLeft+bar.clientWidth>=bar.scrollWidth-3;
   next.textContent=end?'‹':'›';next.setAttribute('aria-label',end?'Torna ai primi comandi':'Scorri i comandi a destra')};
  next.onclick=()=>bar.scrollBy({left:next.textContent==='‹'?-bar.scrollWidth:bar.clientWidth*.8,behavior:'smooth'});
  bar.addEventListener('scroll',update);new ResizeObserver(update).observe(bar);
  new MutationObserver(update).observe(bar,{childList:true,attributes:true,subtree:true});update()
 }
 return {init,save,extend,verify,protect,unlock}
})();
