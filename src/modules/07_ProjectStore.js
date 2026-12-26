const VillaTools=(()=>{
 const $=n=>document.getElementById(n),demo=()=>!!(ProjectStore.state.isDemo && /Villetta|Palazzina/i.test(ProjectStore.state.name))
 const rad=(id,hostWallId,distanceFromStart,side,L=.8)=>({id,globalId:Utils.ifcGuid(),ifcClass:'IfcSpaceHeater',predefinedType:'RADIATOR',family:'radiator',variant:'alluminio',kind:'radiator',layer:'IMPIANTI_IDRAULICI',label:'Radiatore',mat:'Alluminio',elements:Math.round(L*10),L:Math.round(L*10)/10,H:.60,hostWallId,distanceFromStart,zElevation:.16,side})
 function heated(r,fl){
  if(Utils.isRoomExternal(r)||r.heatSurvey==="no")return false
  return r.heatSurvey==="yes"||hasHeatTerminal(r,fl)
 }
 async function confirmHeat(r,fl,value){
  return value!=="no" || !hasHeatTerminal(r,fl) || UI.askConfirm("Riscaldamento",(r.code||"Vano")+" contiene un terminale di riscaldamento. Escludere comunque il volume riscaldato e conservare il terminale?")
 }
 function hasHeatTerminal(r,fl){
  if(Utils.isRoomExternal(r))return false
  return (fl.electrical||[]).some(e=>{
   if(!['radiator','fancoil','ac_split'].includes(e.kind)||e.hvacMode==='cool')return false
   let x=e.x,y=e.y
   if(e.hostWallId){
    let w=fl.walls.find(w=>w.id===e.hostWallId)
    if(!w)return false
    const v=Utils.wallVec(w),off=Utils.getWallMountedOffset(w,e.side,.12)
    x=w.x1+v.ux*e.distanceFromStart+v.nx*off;y=w.y1+v.uy*e.distanceFromStart+v.ny*off
   }
   return Utils.pointInPoly(x,y,r.poly)
  })
 }
 function totals(){
  let sum={gross:0,volume:0,heat:0,heatV:0,ext:0,count:0,with:0}
  for(let fl of ProjectStore.getAllFloorsData())for(let rm of fl.rooms||[]){
   let a=Utils.computeRoomNetArea(rm,fl.walls,fl.columns).netArea
   if(Utils.isRoomExternal(rm)){sum.ext+=a;continue}
   let v=a*Utils.getRoomEffectiveHeight(rm,fl.height).hm
   sum.gross+=a;sum.volume+=v;sum.count++
   if(heated(rm,fl)){sum.heat+=a;sum.heatV+=v;sum.with++}
  }
  return sum
 }
 function numbers(d,st){
  let s=totals(),f=ProjectStore.getAllFloorsData().find(f=>f.id===st.activeFloorId)
  const n=x=>x.toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2})
  const card=(k,v)=>'<div class="kpi-card"><div class="k-lbl">'+k+'</div><div class="k-val">'+v+'</div></div>'
  return '<div class="kScope">INTERO EDIFICIO · '+s.with+' / '+s.count+' vani riscaldati rilevati o dichiarati</div>'+card('Interna netta',n(s.gross)+' m²')+card('Esterna',n(s.ext)+' m²')+card('Volume interno',n(s.volume)+' m³')+card('Sup. riscaldata',n(s.heat)+' m²')+card('Vol. riscaldato',n(s.heatV)+' m³')+
   '<div class="kScope activeScope">Piano attivo <select aria-label="Piano degli abachi" id="pickSched">'+$('selFloor2D').innerHTML+'</select> <span>'+(d.rooms.length?n(d.totF)+' m² interni · '+n(d.totV)+' m³ netti · S/V '+n(d.svRatio)+' · RAI '+d.raiOk+' positivi, '+d.raiKoCount+' sotto soglia, '+(d.raiPending?d.raiPending+' da verificare':'nessuna misura pendente'):'Nessun vano disegnato su questo piano. Scegli un piano con vani.')+'</span></div>'
 }
 let pending=null
 function stop(){
  pending=null;$('termTip')?.remove();$('canvas2D').style.cursor=''
 }
 function begin(r){
  stop()
  const st=ProjectStore.state
  if(!r||Utils.isRoomExternal(r)||heated(r,st))return
  pending={room:r.id,floor:st.activeFloorId}
  UI.switchTab('plan2d');Plan2D.setTool('select');ProjectStore.setSelected({type:'room',id:r.id},false)
  const msg=document.createElement('div');msg.id='termTip';msg.innerHTML='<span></span><select id="radSize" aria-label="Larghezza del radiatore"><option value=".8">80 cm</option><option value=".6">60 cm</option><option value="1">100 cm</option></select><button type="button">Annulla</button>'
  msg.querySelector('span').textContent=r.code+' · Tocca una parete del vano per inserire un radiatore.'
  msg.querySelector('button').onclick=()=>{stop();UI.switchTab('schedules')}
  document.body.appendChild(msg);requestAnimationFrame(()=>Plan2D.fitView())
 }
 function place(e){
  if(!pending)return
  e.preventDefault();e.stopImmediatePropagation()
  const st=ProjectStore.state,r=st.rooms.find(x=>x.id===pending.room),box=$('canvas2D').getBoundingClientRect()
  if(!r||pending.floor!==st.activeFloorId){stop();return}
  const a=Plan2D.screenToWorld(e.clientX-box.left,e.clientY-box.top),sz=+$('radSize').value
  let best=null,dist=.43
  for(let w of st.walls){
   if(w.wallType==='parapet'||w.height<.8)continue
   let v=Utils.wallVec(w),d=(a.x-w.x1)*v.ux+(a.y-w.y1)*v.uy
   if(d<sz/2+.04||d>v.len-sz/2-.04)continue
   if(st.openings.some(o=>o.hostWallId===w.id&&d+sz/2>o.distanceFromStart&&d-sz/2<o.distanceFromStart+o.width&&o.zElevation<.80))continue
   for(let side of [-1,1]){
    let off=Utils.getWallMountedOffset(w,side,.12),x=w.x1+v.ux*d+v.nx*off,y=w.y1+v.uy*d+v.ny*off
    if(![-sz/2,0,sz/2].every(q=>Utils.pointInPoly(x+q*v.ux,y+q*v.uy,r.poly)))continue
    let sep=Math.hypot(x-a.x,y-a.y)
    if(sep<dist){best={w,d,side};dist=sep}
   }
  }
  if(!best){$('termTip').querySelector('span').textContent='Scegli un tratto libero del vano '+r.code+', lontano da spigoli e porte.';return}
  let el=rad(Utils.uid('rad'),best.w.id,best.d,best.side,sz)
  ProjectStore.snapshot();st.electrical.push(el);delete r.heatSurvey;stop()
  ProjectStore.emit('p');ProjectStore.setSelected({type:'electrical',id:el.id},false);Utils.toast('Radiatore inserito · '+r.code+' · Abaco aggiornato')
 }
 function stairs(s){
  const u=s.config==='2_rampe_u',l=s.config==='2_rampe_l',h=100*s.H, rw=s.rampW||1,mid=+s.midLandingL||0,end=+s.endLandingL||0
  const flights=u||l||mid>.05
  let n=Math.max(flights?4:2,Math.ceil(h/17-1e-8))
  if(s.riseGoal12>0){
    const q=flights?2:1;
    n=Math.max(n,q*Math.round(h/Math.max(10,s.riseGoal12)/q))
  }
  if(flights&&n%2)n++
  let a=h/n,pp=63-2*a,count=flights?n/2-1:n-1
  let run1=u?s.L-mid:l?s.L-mid:flights?(s.L-mid-end)/2:s.L-end,run2=u?run1-end:l?s.P-rw-end:run1
  const p1=100*run1/count,p2=100*run2/count
  const ok=[p1,p2].every(p=>p>=26-1e-6&&p<=32+1e-6&&p+2*a>=62-1e-6&&p+2*a<=64+1e-6)&&(!u||(mid>=rw&&s.P>=rw*2))&&(!l||mid>=rw)
  return {n,a,count,p1,p2,ok,pp}
 }
 function fit(s){
  const f=stairs(s),p=Math.max(26,Math.min(32,s.tread12||f.pp)),run=f.count*p/100,rw=s.rampW||1
  if(s.config==='2_rampe_u'){
    if(!Number.isFinite(s.gap12))s.gap12=Math.max(0,Math.min(4,(s.P||0)-2*rw))
    s.endLandingL=0;s.midLandingL=Math.max(rw,s.midLandingL||0);s.L=run+s.midLandingL;s.P=2*rw+s.gap12
  }
  else if(s.config==='2_rampe_l'){s.midLandingL=Math.max(rw,s.midLandingL||0);s.L=run+s.midLandingL;s.P=run+rw+(s.endLandingL||0)}
  else {s.P=rw;s.L=run*(s.midLandingL>.05?2:1)+(s.midLandingL||0)+(s.endLandingL||0)}
  return s
 }
 function tag(r,m){
  if(!demo())return {x:m.cx,y:m.cy}
  if(r.code.endsWith('-C'))return {x:10,y:3.37}
  if(/-[AB]7$/.test(r.code))return {x:r.code.includes('-A')?4.7:15.3,y:5.82}
  if(/^[A-Z0-9]+-[AB]4$/.test(r.code)&&r.use==='Disimpegno')return {x:r.code.includes('-A')?2:11.3,y:5.08}
  if(r.use==='Soggiorno e cucina'&&r.code.startsWith('PT-'))return {x:r.code.includes('-A')?3.12:10.18,y:2.27}
  if(r.use==='Soggiorno e cucina')return {x:r.code.includes('-A')?4.08:15.92,y:1.55}
  if(r.use==='Vano scala')return {x:10,y:7.8}
  return {x:m.cx,y:m.cy}
 }
 function tiles(r){
  const pts=r.poly
  if(!pts||pts.length<5||pts.some((v,i)=>{let b=pts[(i+1)%pts.length];return Math.abs(b.x-v.x)>.0001&&Math.abs(b.y-v.y)>.0001}))return [r]
  const xs=[...new Set(pts.map(v=>v.x))].sort((a,b)=>a-b),ys=[...new Set(pts.map(v=>v.y))].sort((a,b)=>a-b),parts=[]
  if(xs.length*ys.length>3000)return [r]
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
    const x=xs[i-1],y=ys[j-1],b=xs[i],t=ys[j]
    if(Utils.pointInPoly((x+b)/2,(y+t)/2,pts))parts.push({...r,poly:[{x,y},{x:b,y},{x:b,y:t},{x,y:t}]})
  }
  return parts.length?parts:[r]
 }
 function visibleSteps(st){
  if(!demo()&&!(st.stairs||[]).some(t=>t.liftGroup)&&!ProjectStore.getAllFloorsData().some(f=>f.stairs?.some(t=>t.rcSteps)))return st.stairs||[]
  let fs=ProjectStore.getAllFloorsData(),i=fs.findIndex(x=>x.id===st.activeFloorId)
  if(i<1||(st.stairs||[]).some(s=>s.kind==='stair'))return st.stairs||[]
  return [...st.stairs||[],...fs[i-1].stairs.filter(s=>s.kind==='stair').map(s=>({...s,lower:true}))]
 }
 function guide(){
  if(typeof SurveyToolbar!=="undefined")SurveyToolbar.firstUse();
 }
 function setup(){
   $('canvas2D').addEventListener('pointerdown',place,true)
   document.addEventListener('keydown',e=>{if(e.key==='Escape')stop()})
   document.addEventListener('change',e=>{
    if(e.target.id==='pickSched'){ProjectStore.switchFloor(e.target.value);Schedules.render()}
    if(e.target.id==='floor3d'){if(e.target.value==='__new20'){e.target.value=ProjectStore.state.activeFloorId;ProjectStore.addFloor(true);Plan2D.fitView();return}const all=ProjectStore.getAllFloorsData(),z=id=>all.find(f=>f.id===id)?.elevation||0;
     const before=z(ProjectStore.state.activeFloorId);
     if(ProjectStore.switchFloor(e.target.value)){
       Plan2D.fitView();
       if(WebGL3D.showAllFloors3D)WebGL3D.followStorey(before-z(e.target.value));
       else WebGL3D.resetCamera();
     }}
    if(e.target.dataset.heat!=null&&e.target.value==='yes'){begin(ProjectStore.state.rooms[Number(e.target.dataset.heat)])}
   })
   document.addEventListener('click',e=>{if(e.target.closest('.tab-btn')&&pending)stop()})
   ProjectStore.subscribe(()=>{if(pending&&pending.floor!==ProjectStore.state.activeFloorId)stop()})

   function first(){
    if(document.querySelector('dialog[open],.modal-backdrop.open,#introVilla')||!$('canvas2D')?.getClientRects().length||$('modeLauncher')?.classList.contains('open')||document.getElementById("inspector")?.classList.contains("open"))return
    guide()
   }
   let timer;
   const trigger=()=>{clearTimeout(timer);timer=setTimeout(first,450)}
   new MutationObserver(trigger).observe($('modeLauncher'),{attributes:true,attributeFilter:['class']})
   new MutationObserver(trigger).observe($('pane-plan2d'),{attributes:true,attributeFilter:['class']})
   document.addEventListener('close',trigger,true)
   document.addEventListener('click',e=>{if(e.target.closest('#openDemo,#btnLaunchExpert,#btnLaunchBasic,#btnLaunchNew,#btnLaunchStart,[data-tab="plan2d"],#btnSwitchMode,.mode-launcher-backdrop'))trigger()})
   trigger()
 }
 if(typeof window!=='undefined'&&typeof window.addEventListener==='function'&&typeof document!=='undefined'&&document.createElementNS)
  window.addEventListener('DOMContentLoaded',setup)
 return {visibleSteps,rad,hasHeatTerminal,confirmHeat,heated,totals,numbers,stairs,fit,tag,tiles,demo}
})();

/* Geometry is in metres, room outlines follow finished internal faces. */
  // Solo per le nuove demo. Si lavora sui fili di riferimento e sulle due facce
  // effettive del muro, senza allungare i tramezzi che arrivano sul filo opposto.
  function divideDemoJunctions(f) {
    const source = f.walls, result = [], eps = .0005;
    const round = x => Math.round(x*1000)/1000;
    for (const w of source) {
      if (w.wallType === "parapet") { result.push(w); continue; }
      const v = Utils.wallVec(w), off = Utils.getWallOffsets(w);
      const offsets = [0,off.dIn,off.dOut], cuts = new Set();
      const mounted = [...f.openings,...f.electrical].filter(o => o.hostWallId===w.id);
      for (const b of source) {
        if (b===w || b.wallType==="parapet") continue;
        const u=Utils.wallVec(b);
        if (Math.abs(u.ux*v.ux+u.uy*v.uy)>.001) continue;
        for (const [x,y] of [[b.x1,b.y1],[b.x2,b.y2]]) {
          const nx=(x-w.x1)*v.nx+(y-w.y1)*v.ny;
          if (!offsets.some(d=>Math.abs(nx-d)<eps)) continue;
          const s=round((x-w.x1)*v.ux+(y-w.y1)*v.uy);
          if (s<=.15 || s>=v.len-.15) continue;
          if (mounted.some(o => o.width && o.distanceFromStart<s-eps && o.distanceFromStart+o.width>s+eps)) continue;
          cuts.add(s);
        }
      }
      if (!cuts.size) {result.push(w);continue;}
      const stops=[0,...[...cuts].sort((a,b)=>a-b),v.len];
      for (let i=0;i<stops.length-1;i++) {
        const a=stops[i], b=stops[i+1];
        const part={...w, id:i?w.id+'_part'+(i+1):w.id, globalId:i?Utils.ifcGuid():w.globalId,
          parentWallCode:w.wallCode, wallCode:w.wallCode+String.fromCharCode(97+i),
          x1:round(w.x1+a*v.ux),y1:round(w.y1+a*v.uy),x2:round(w.x1+b*v.ux),y2:round(w.y1+b*v.uy)};
        result.push(part);
      }
      const start=result.length-stops.length+1;
      for (const item of mounted) {
        const d=item.distanceFromStart, centre=d+(item.width||0)/2;
        let j=0;
        while(j<stops.length-2 && centre>=stops[j+1])j++;
        item.hostWallId=result[start+j].id;
        item.distanceFromStart=round(d-stops[j]);
      }
    }
    f.walls=result;
    return f;
  }


const RCModel=(()=>{
 const q=n=>+n.toFixed(5), guid=()=>Utils.ifcGuid()
 function build(block,empty){
  const W=block?20:13.3,D=block?10:9, floors=[]
  for(let i=0;i<(block?4:2);i++){
   const h=i?2.7:2.8, code=i?'P'+i:'PT', id='fl_'+i, elevation=[0,3.05,6,8.95][i]
   const f={id,code,height:h,elevation,globalId:guid(),name:block?i?'Piano '+i+' · alloggi A e B':'Autorimessa, cantine e atrio':i?'Zona notte e balconi':'Zona giorno e garage',rooms:[],walls:[],stairs:[],columns:[],electrical:[],furniture:[],openings:[]}
   floors.push(f)
   let side='',sg=1,num=0
   function obj(ifcClass){return {ifcClass,id:id+'_'+(++num),globalId:guid()}}
   const X=x=>q(sg>0?x:W-x)
   function wall(c,x1,y1,x2,y2,t=.1,inn=1,type='partition'){
    const w={...obj(type==='parapet'?'IfcRailing':'IfcWall'),wallCode:c,x1:X(x1),y1,x2:X(x2),y2,thickness:t,height:type==='parapet'?1.1:h,innerSide:inn*sg,wallType:type,referenceLine:'inner',thicknessKnown:true,thicknessSource:'assumed',buildUp:type==='partition'&&t<=.12?'brick8':'',railingType:type==='parapet'?'ringhiera':undefined,stratigraphy:type==='parapet'?'Ringhiera':type==='external'?'Tamponamento esterno':t>=.19?'Parete divisoria':'Laterizio forato'}
    f.walls.push(w);return w
   }
   function room(n,use,x,y,end,top,mat='parquet',ext=false){
    const pts=Array.isArray(x)?x:[[x,y],[end,y],[end,top],[x,top]]
    const poly=pts.map(([a,b])=>({x:X(a),y:b}));if(sg<0)poly.reverse()
    let rm={...obj('IfcSpace'),code:code+'-'+side+n,use,floorMat:mat,height:h,isTrueInner:true,isExternal:ext,poly}
    f.rooms.push(rm);return rm
   }
   function open(w,d,width,n,kind='door',z=0,H=2.1,sense='spingere',swing='SX'){
    let slide=kind==='slide',bas=kind==='bas',isDoor=kind==='door'||bas||slide
    let o={...obj(isDoor?'IfcDoor':'IfcWindow'),kind:isDoor?'door':kind,code:n==='ing'?'Pingr':(bas?'BAS':isDoor?'P':kind==='window'?'F':'PF')+side+n,hostWallId:w.id,distanceFromStart:d,width,height:H,zElevation:z,side:1,leaves:!isDoor&&width>1.05?2:1,doorType:bas?'basculante':slide?'scorrevole':'battente',openMode:bas?'basculante':slide?'scorrevole':'battente',swingDir:swing,swingSense:sense,isEntrance:n==='ing'||n===0,origin:'demo',verifiedState:'demo',frameMat:'pvc',glassType:'doppio'}
    f.openings.push(o);return o
   }
   const win=(w,d,L,n,z=.95,H=1.5)=>open(w,d,L,n,'window',z,H)
   function furnish(kind,x,y,L,P,H,rotDeg,label,extras={}){
    const san=({wc:'TOILETPAN',sink:'WASHHANDBASIN',bidet:'BIDET',shower:'SHOWER'})[kind]
    const fu={...obj(san?'IfcSanitaryTerminal':'IfcFurnishingElement'),family:kind,kind,label,variant:kind,predefinedType:san,L,P,H,x:X(x),y,z:0,rotDeg:sg>0?rotDeg:(360-rotDeg)%360,...extras}
    f.furniture.push(fu);return fu
   }
   function mep(w,d,kind,z,face=1,extra={}){
    const [cl,label,layer,L,H]={
     switch:['IfcSwitchingDevice','Comando luce','LUCE',.105,.08],outlet:['IfcOutlet','Presa 503','FM',.12,.08],panel:['IfcDistributionBoard','Quadro 24M','FM',.42,.3],
     ac_split:['IfcUnitaryEquipment','Split 12.000 BTU','IDRAULICI',.82,.28],ceiling_light:['IfcLightFixture','Punto luce','LUCE',.24,.08]
    }[kind]
    const el={...obj(cl),family:kind==='ac_split'?'hvac':kind==='outlet'?'outlets':kind==='panel'?'panel':'elec_base',variant:kind,kind,label,L,H,layer:'IMPIANTI_'+layer,zElevation:z,side:face,hostWallId:w?.id||null,distanceFromStart:d,...extra}
    if(kind==='outlet')Object.assign(el,{predefinedType:'POWEROUTLET',variant:'outlet_503',boxType:'503',frutti:['S','-','B']})
    if(kind==='ac_split')Object.assign(el,{predefinedType:'SPLITSYSTEM',hvacMode:'cool',btu:12000,kwCool:3.5,kw:3.5})
    if(kind==='panel')Object.assign(el,{predefinedType:'DISTRIBUTIONBOARD',modules:24})
    if(kind==='ceiling_light')el.predefinedType='POINTSOURCE'
    f.electrical.push(el)
   }
   const rad=(w,d,L=.8,face=1)=>f.electrical.push(VillaTools.rad(id+'_e'+(++num),w.id,d,face,L))
   const light=(x,y)=>mep(null,0,'ceiling_light',h,1,{x:X(x),y,kw:.015})
   const sw=(w,d,face=1)=>mep(w,d,'switch',1.1,face),plug=(w,d,face=1,z=.3)=>mep(w,d,'outlet',z,face)
   const kitchen=(x,y)=>furnish('kitchen',x,y,3.6,.6,.9,180,'Cucina attrezzata',{variant:'kitchen_poly_60',family:'kitchen_fam',modWidths:[.6,.9,.3,.3,.9,.6],modTypes:['fridge','sink','dishwasher','base60','hob','oven'],activeModIdx:0})
   const table=(x,y)=>furnish('table',x,y,1.35,.8,.76,0,'Pranzo',{variant:'rect_160',hasChairs:true,chairCount:4})
   const bed=(x,y)=>furnish('bed',x,y,1.7,2.1,.55,90,'Matrimoniale',{variant:'double'})
   const closet=(x,y,L,ang=0)=>furnish('wardrobe',x,y,L,.6,2.32,ang,'Armadio',{variant:'4a',doors:4,doorType:'scorrevole'})
   const bath=(x,y)=>{furnish('shower',x+.49,y+.49,.9,.9,2.04,0,'Doccia',{hasCabin:true});furnish('wc',x+1.32,y+.35,.38,.56,.45,180,'WC');furnish('bidet',x+1.96,y+.35,.37,.56,.43,180,'Bidet');furnish('sink',x+.32,y+1.63,.8,.5,.84,90,'Lavabo',{sinkShape:'rect'})}
   function stair(x,y,L,P,rampW,mid,rot){
    f.stairs.push({...obj('IfcStair'),kind:'stair',label:'Scala '+side+' '+code+' → P'+(i+1),config:'2_rampe_u',rcSteps:true,x:X(x),y,L,P,rampW,midLandingL:mid,endLandingL:0,H:i?2.95:3.05,rotDeg:rot,climbDir:sg>0?'SX':'DX',z:0})
   }
   const rail=(c,x,y,b,t)=>wall(c,x,y,b,t,.045,1,'parapet')
   if(block){
    let front=wall('C.1',7.9,0,12.1,0,.3,1,'external'),rear=wall('C.2',7.9,10,12.1,10,.3,-1,'external')
    if(!i)open(front,2.55,1.25,'ing','door',0,2.25,'spingere','DX')
    else win(front,2.5,1.3,'C')
    win(rear,1.35,1.5,'S',1.7,.85)
    if(i<3)stair(10,7.9,4.2,3.8,1.8,1.8,90)
    f.stairs.push({...obj('IfcTransportElement'),kind:'elevator',label:'Ascensore · '+code,config:'elevator',x:9.05,y:1.05,z:0,L:1.90,P:2.1,H:h,rotDeg:180,autoFloors:false,floorsCount:1,liftGroup:'V1',servedFloorIds:['fl_0','fl_1','fl_2','fl_3']})
    room('C',i?'Pianerottolo':'Androne',[[8.1,2.1],[10,2.1],[10,0],[11.9,0],[11.9,5.8],[8.1,5.8]],0,0,0,'marmo')
    if(!i)room('SC','Vano scala',8.1,5.8,11.9,10,'marmo')
    if(i===3)rail('C.3',10,5.8,11.9,5.8)
    light(10,3.65);light(11,1.1)
    if(!i)mep(front,2.22,'panel',1.48)
   }else{
    wall('1.2',6.5,0,6.5,9,.3,1)
   }
   for(const k of [1,2]){
    sg=k===1?1:-1;side=k===1?'A':'B'
    const c=j=>k+'.'+j, ext=(j,a,b,x,y,s)=>wall(c(j),a,b,x,y,.3,s,'external')
    if(block){
     const front=ext(1,0,0,7.9,0,1),back=ext(3,0,D,7.9,D,-1),outside=ext(4,0,0,0,D,-1)
     const core=wall(c(2),7.9,0,7.9,D,.2,1)
     if(!i){
      const cross=wall(c(5),0,5.95,7.9,5.95,.15,-1)
      const split=wall(c(6),3.88,0,3.88,5.95,.14,1)
      room(1,'Garage 1',0,0,3.88,5.95,'gres');room(2,'Garage 2',4.02,0,7.9,5.95,'gres')
      room(3,k===1?'Cantina':'Locale tecnico',0,6.10,7.9,10,'ceramica')
      open(front,.58,2.72,1,'bas',0,2.32);open(front,4.60,2.72,2,'bas',0,2.32)
      open(core,4.1,1,1,'door',0,2.1,'spingere','DX')
      open(cross,1.52,.84,2,'door',0,2.1,'tirare');open(cross,5.54,.84,3,'door',0,2.1,'tirare','DX')
      win(back,1.1,1.5,1,1.5,.9);win(back,5.35,1.5,2,1.5,.9)
      light(1.94,2.9);light(5.96,2.9);light(4,8.1);sw(core,3.87);sw(cross,2.58,-1);sw(split,1.1)
      plug(outside,1.55);plug(core,1.4);plug(back,4);mep(core,7.1,'panel',1.45)
      continue
     }
     const living=wall(c(5),0,3.8,7.9,3.8,.1,-1)
     const rooms=wall(c(6),0,6.4,7.9,6.4,.1,-1)
     const bathW=wall(c(7),2.3,3.9,2.3,6.4,.1,1)
     const wcW=wall(c(8),2.4,5.15,6.4,5.15,.1,-1)
     const divider=wall(c(9),5.1,3.9,5.1,5.15,.1,1)
     const storage=wall(c(10),6.4,3.9,6.4,5.15,.1,1)
     const night=wall(c(11),4.25,6.5,4.25,10,.1,1)
     room(1,'Soggiorno e cucina',0,0,7.9,3.8)
     room(2,'Matrimoniale',0,6.5,4.25,10)
     room(3,'Camera',4.35,6.5,7.9,10)
     room(4,'Bagno',0,3.9,2.3,6.4,'ceramica')
     room(5,'Lavanderia',2.4,3.9,5.1,5.15,'ceramica')
     room(6,'Rip.',5.2,3.9,6.4,5.15,'gres')
     room(7,'Ingresso',[[2.4,5.25],[6.5,5.25],[6.5,3.9],[7.9,3.9],[7.9,6.4],[2.4,6.4]],0,0,0,'gres')
     room(8,'Balcone',0,10.3,7.9,11.75,'cotto',true)
     rail(c(12),0,10.3,0,11.75);rail(c(13),0,11.75,7.9,11.75);rail(c(14),7.9,11.75,7.9,10.3)
     open(core,4.19,.95,0,'door',0,2.1,'spingere','DX')
     open(living,6.68,1,1,'slide')
     open(rooms,2.95,.85,2,'door',0,2.1,'tirare','DX')
     open(rooms,4.77,.85,3,'door',0,2.1,'tirare')
     open(bathW,1.49,.8,4,'door',0,2.1,'spingere','DX')
     open(wcW,.91,.8,5,'slide');open(storage,.24,.75,6,'slide')
     win(front,.85,2.1,1);win(front,4.68,2.1,2);win(outside,4.98,.85,3,1.2,1.2)
     open(back,2.54,1.46,1,'french_door',0,2.24)
     open(back,4.8,1.42,2,'french_door',0,2.24)
     bath(0,3.9)
     furnish('wc',2.78,4.27,.38,.55,.44,180,'WC');furnish('sink',4.68,4.25,.62,.49,.82,180,'Lavabo')
     for(let xy of [[2.3,1.8],[5.62,2.1],[2,8.12],[6.42,8.25],[1.16,5.2],[3.77,4.48],[5.85,4.51],[6.95,5.75],[3.73,5.83]])light(...xy)
     rad(front,1.9,1.2);rad(front,5.73,1.1);rad(outside,8.9,.95);rad(back,6.69,.75)
     rad(rooms,1.10,.7);rad(wcW,2.1,.5);rad(rooms,6.46,.55)
     mep(core,5.83,'panel',1.4);mep(core,2.03,'ac_split',2.16)
     for(let [w,d,s] of [[living,6.28,1],[rooms,2.66,-1],[rooms,5.87,-1],[bathW,2.395,-1],[wcW,1.91,-1],[core,5.36,1]])sw(w,d,s)
     for(let [w,d,s,z] of [[front,3.62],[outside,.88],[core,.95],[living,1.3,1,1.14],[living,2.99,1,1.14],[outside,7.28],[night,2.31,1],[night,1.7,-1],[back,7.35],[bathW,1.05,1,1.14],[wcW,.42,1,1.12]])plug(w,d,s,z)
     if(k===2){
      kitchen(1.99,3.46);table(2.23,1.71)
      furnish('sofa',5.38,3.17,2.02,.92,.84,180,'Divano 3 posti',{variant:'3p'})
      bed(1.22,8.15);closet(1.33,9.63,2.23)
      furnish('bed',6.78,7.2,.96,2.05,.5,90,'Letto singolo',{variant:'single'})
      closet(7.46,8.93,1.74,90);furnish('desk',5.65,8.29,1.25,.6,.78,0,'Scrivania',{hasChair:true})
     }
    }else{
     const front=ext(1,0,0,k===1?6.8:6.5,0,1),back=ext(3,0,9,k===1?6.8:6.5,9,-1)
     const outside=wall(c(k===1?4:2),0,0,0,i?9:5.8,.30,-1,i?'external':'partition')
     const sidewall=i?outside:ext(4+k,0,5.8,0,9,-1)
     const cross=wall(c(7),0,5.8,6.5,5.8,.1,-1),bathwall=wall(c(8),3.9,5.9,3.9,9,.1,1)
     room(2,i?'Camera':'Studio',0,5.9,3.9,9)
     room(3,'Bagno',4,5.9,6.5,9,'ceramica')
     open(cross,2.77,.85,2,'door',0,2.1,'tirare','DX')
     open(cross,4.24,.84,3,'slide')
     if(i)open(back,2.23,1.42,1,'french_door',0,2.26)
     else win(back,1.75,1.8,2)
     win(back,4.18,1.29,3,1.22,1.19)
     furnish('shower',6,8.48,.9,.9,2,0,'Doccia',{hasCabin:true})
     furnish('wc',6.12,7.52,.38,.55,.44,90,'WC');furnish('bidet',6.12,6.77,.38,.55,.44,90,'Bidet')
     furnish('sink',4.34,7.51,.85,.5,.85,90,'Lavabo')
     rad(front,1.28,1.04);rad(sidewall,i?8.23:2.43,.78);rad(back,4.90,.7)
     light(2.4,1.65);light(1.86,7.12);light(5.15,7.31);light(4.23,5.06)
     sw(cross,2.51,-1);sw(cross,5.32);plug(bathwall,1,-1,1.13);plug(back,.72);plug(front,2.3)
     if(!i){
      room(1,'Soggiorno e cucina',0,0,6.50,5.8)
      open(front,2.85,1,0);win(front,.4,1.83,1)
      stair(5.45,1.66,3.32,2.1,1,1,-90)
      const g1=ext(9,-3.50,0,-.3,0,1),g2=ext(10,-3.50,0,-3.5,5.8,-1),g3=ext(11,-3.50,5.8,-.3,5.8,-1)
      room(4,'Garage',-3.5,0,-.30,5.8,'gres')
      open(g1,.30,2.60,1,'bas',0,2.3);open(outside,3.48,.92,4,'door',0,2.1,'tirare','DX')
      win(g3,1.05,1.1,4,1.54,.8)
      const ang=kitchen(1.28,5.46)
      ang.L=2.4;ang.modWidths=[.9,.3,.9,.3];ang.modTypes=['hob','base60','sink','fridge'];ang.label='Angolo cottura'
      table(1.98,3.84)
      furnish('sofa',.55,1.92,1.98,.91,.84,90,'Divano',{variant:'3p'})
      furnish('desk',1.45,6.36,1.53,.61,.77,0,'Scrivania',{hasChair:true})
      mep(outside,2.56,'ac_split',2.14);mep(front,4.14,'panel',1.38);light(-1.9,3.25)
      sw(outside,3.24,-1);sw(front,2.6);plug(g2,3.2);plug(cross,1.3,1,1.18)
     }else{
      const div=wall(c(9),4.3,0,4.3,4.25,.1,1),d2=wall(c(10),0,4.25,4.4,4.25,.1,-1)
      room(1,'Matrimoniale',0,0,4.3,4.25)
      room(4,'Disimpegno',[[0,4.35],[4.4,4.35],[4.4,3.32],[6.5,3.32],[6.5,5.8],[0,5.8]])
      room(5,'Balcone',0,9.3,6.5,10.65,'cotto',true)
      rail(c(11),0,9.3,0,10.65);rail(c(12),0,10.65,6.5,10.65);rail(c(13),6.5,10.65,6.5,9.3)
      rail(c(14),4.4,3.32,5.5,3.32)
      win(front,.62,2.1,1);win(outside,4.66,.85,4)
      open(d2,2.97,.94,1,'door',0,2.1,'spingere','DX')
      bed(1.27,2.16);closet(3.91,1.7,2.76,90)
      furnish('bed',1.40,6.86,1.65,2.04,.53,90,'Letto doppio',{variant:'double'})
      closet(1.14,8.6,1.78)
      sw(d2,2.78);plug(outside,1.04);mep(div,2.32,'ac_split',2.14);rad(cross,1.28,.72)
     }

    }
   }
  }
  floors.forEach(f=>{divideDemoJunctions(f);Utils.autoNumberDuplicateRooms(f.rooms)})
  let st=empty(),first=floors[0]
  st.layers.ABACHI_2D=false
  return {...st,isDemo:true,projectId:block?'proj_demo_block':'proj_demo_villetta',name:block?'Palazzina · sei alloggi':'Villetta bifamiliare',buildingType:'MultiFamily',northConfirmed:true,floors,roomHeight:first.height,activeFloorId:first.id,...Object.fromEntries(['walls','rooms','stairs','electrical','furniture','openings','columns'].map(k=>[k,first[k]]))}
 }
 return {build}
})();

const CheckRC={
 scan(){
  const out=[]
  for(const f of ProjectStore.getAllFloorsData()){
   const say=(o,msg)=>out.push(f.code+' · '+(o.code||o.label||'Elemento')+' · '+msg)
   for(const [i,o] of (f.openings||[]).entries()){
    const w=f.walls.find(w=>w.id===o.hostWallId)
    if(!w){say(o,'parete assente');continue}
    const x=o.distanceFromStart,z=o.zElevation||0
    if(x<-.001||x+o.width>Utils.wallVec(w).len+.001||z<-.001||z+o.height>w.height+.001)say(o,'oltre la parete')
    const hit=Utils.hasOpeningTWallClash(o,w,f.walls)
    if(hit)say(o,'incontro con '+hit.wall.wallCode)
    for(const b of f.openings.slice(0,i)){
     const y=b.distanceFromStart,h=b.zElevation||0
     if(b.hostWallId===w.id&&x<y+b.width-.001&&x+o.width>y+.001&&z<h+b.height-.001&&z+o.height>h+.001)say(o,'sovrapposta a '+b.code)
    }
   }
   for(const t of f.stairs||[])if(t.kind==='stair'&&!VillaTools.stairs(t).ok)say(t,'verifica alzata, pedata e pianerottolo')
  }
  return out
 }
};
const ProjectStore = (() => {
  const DB_NAME = "OpenRilievo_BIM_DB_v1_26", STORE_NAME = "projects";
  let db = null, dbError = null, storageMode = "memory", angleSnapStep = 90, lastVoidMsg = "", inspectorOpen = false, renderStyle = "render", wallMagnet = true, showFireRadius = false;
  let shadowsOn = false, shadowDirIdx = 0; // Shadows disabled by default
  const SHADOW_DIRS = [
    { dx: 1, dy: 1, lbl: "↘ 45°", name: "Sud-Est (NW→SE)" },
    { dx: -1, dy: 1, lbl: "↙ 135°", name: "Sud-Ovest (NE→SW)" },
    { dx: -1, dy: -1, lbl: "↖ 225°", name: "Nord-Ovest (SE→NW)" },
    { dx: 1, dy: -1, lbl: "↗ 315°", name: "Nord-Est (SW→NE)" }
  ];

  function createDemoState() { return divideDemoJunctions(createApartmentTemplate()); }
  function createApartmentTemplate() {
    const layers = {}, layerWeights = {};
    for (const l of LAYERS_DEF) {
      layers[l.id] = l.defaultOn!==false;
      layerWeights[l.id] = l.lineWidthMm;
    }
    return {
      schemaVersion: "1.8.0",
      isDemo: true,
      projectGuid: Utils.ifcGuid(), siteGuid: Utils.ifcGuid(), buildingGuid: Utils.ifcGuid(),
      revision: 1, updatedAt: 1764892800000,
      name: "DEMO Appartamento Completo", modelAuthor: "", modelOrg: "", reviewer: "", buildingType: "SingleFamily", unit: "m", roomHeight: 2.70,
      northDeg: 0, northConfirmed: false, northPos: null,
      site: { comune: "Milano", prov: "MI", cap: "20121", lat: 45.464, lon: 9.190, alt: 122, zona: "E", gg: 2404, tEst: -5 },
      station360: { x: 2.20, y: 1.70, z: 1.50 },
      layers, layerWeights,
      walls: [
        // Perimetro Esterno (30 cm, percorso antiorario CCW -> innerSide: 1 estrude verso l'esterno)
        { id: "w_s1", wallCode: "1.1", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 0, y1: 0, x2: 4.40, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_s2", wallCode: "2.1", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 4.40, y1: 0, x2: 8.60, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_s3", wallCode: "6.1", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 8.60, y1: 0, x2: 12.80, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_e_cam", wallCode: "6.2", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 12.80, y1: 0, x2: 12.80, y2: 3.40, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_e_stu", wallCode: "7.2", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 12.80, y1: 3.40, x2: 12.80, y2: 6.50, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_n_stu", wallCode: "7.3", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 12.80, y1: 6.50, x2: 8.60, y2: 6.50, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_w_stu", wallCode: "7.4", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 8.60, y1: 6.50, x2: 8.60, y2: 4.50, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_n_bal", wallCode: "8.2", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 8.60, y1: 4.50, x2: 5.20, y2: 4.50, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_e_bag", wallCode: "4.2", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 5.20, y1: 4.50, x2: 5.20, y2: 6.50, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_n1", wallCode: "4.3", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 5.20, y1: 6.50, x2: 2.40, y2: 6.50, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_n2", wallCode: "3.3", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 2.40, y1: 6.50, x2: 0, y2: 6.50, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_w1", wallCode: "3.4", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 0, y1: 6.50, x2: 0, y2: 4.50, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, stratigraphy: "Muratura esterna 30 cm", innerSide: 1 },
        { id: "w_w2", wallCode: "1.4", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 0, y1: 4.50, x2: 0, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", thicknessKnown: true, thicknessSource: "assumed", stratigraphy: "Muratura esterna 30 cm (demo)", innerSide: 1 },
        // Tramezzi Interni (10 cm) — Corridoio centrale (x: 0..9.60, y: 3.40..4.50) distribuisce tutti i vani
        { id: "w_int_sc", wallCode: "1.2", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 4.40, y1: 0, x2: 4.40, y2: 3.40, thickness: 0.10, height: 2.70, wallType: "partition", thicknessKnown: true, stratigraphy: "Tramezzo 10 cm (8 forato + 1 + 1)", innerSide: 1 },
        { id: "w_e1", wallCode: "2.2", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 8.60, y1: 0, x2: 8.60, y2: 3.40, thickness: 0.10, height: 2.70, wallType: "partition", thicknessKnown: true, stratigraphy: "Tramezzo 10 cm (8 forato + 1 + 1)", innerSide: 1 },
        { id: "w_int_sd", wallCode: "1.3", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 9.60, y1: 3.40, x2: 0, y2: 3.40, thickness: 0.10, height: 2.70, wallType: "partition", thicknessKnown: true, stratigraphy: "Tramezzo 10 cm (8 forato + 1 + 1)", innerSide: 1 },
        { id: "w_div_cs", wallCode: "6.4", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 12.80, y1: 3.40, x2: 9.60, y2: 3.40, thickness: 0.10, height: 2.70, wallType: "partition", thicknessKnown: true, stratigraphy: "Tramezzo 10 cm (8 forato + 1 + 1)", innerSide: 1 },
        { id: "w_int_cor_n", wallCode: "8.3", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 5.20, y1: 4.50, x2: 0, y2: 4.50, thickness: 0.10, height: 2.70, wallType: "partition", thicknessKnown: true, stratigraphy: "Tramezzo 10 cm (8 forato + 1 + 1)", innerSide: 1 },
        { id: "w_int_cor_e", wallCode: "8.4", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 9.60, y1: 4.50, x2: 8.60, y2: 4.50, thickness: 0.10, height: 2.70, wallType: "partition", thicknessKnown: true, stratigraphy: "Tramezzo 10 cm (8 forato + 1 + 1)", innerSide: 1 },
        { id: "w_w_cs", wallCode: "7.5", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 9.60, y1: 3.40, x2: 9.60, y2: 4.50, thickness: 0.10, height: 2.70, wallType: "partition", thicknessKnown: true, stratigraphy: "Tramezzo 10 cm (8 forato + 1 + 1)", innerSide: 1 },
        { id: "w_int_db", wallCode: "3.2", globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 2.40, y1: 4.50, x2: 2.40, y2: 6.50, thickness: 0.10, height: 2.70, wallType: "partition", thicknessKnown: true, stratigraphy: "Tramezzo 10 cm (8 forato + 1 + 1)", innerSide: 1 },
        // Parapetto Balcone Esterno (loggia incassata tra Bagno e Studio, aperto sul lato Nord y=6.50)
        { id: "w_par_n", wallCode: "5.3", globalId: Utils.ifcGuid(), ifcClass: "IfcRailing", x1: 8.60, y1: 6.50, x2: 5.20, y2: 6.50, thickness: 0.05, height: 1.00, wallType: "parapet", railingType: "ringhiera", thicknessKnown: true, stratigraphy: "Parapetto H=1,00 m", innerSide: 1 }
      ],
      columns: [
        { id: "col_1", globalId: Utils.ifcGuid(), ifcClass: "IfcColumn", kind: "pillar", label: "Pilastro P1", x: 0.15, y: 0.15, z: 0, L: 0.30, P: 0.30, H: 2.70, rotDeg: 0 }
      ],
      stairs: [],
      rooms: [
        { id: "rm_1", globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: "VANO 01", use: "Soggiorno", floorMat: "parquet", height: 2.70, isTrueInner: true, poly: [{ x: 0, y: 0 }, { x: 4.40, y: 0 }, { x: 4.40, y: 3.40 }, { x: 0, y: 3.40 }] },
        { id: "rm_2", globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: "VANO 02", use: "Cucina", floorMat: "ceramica", height: 2.70, isTrueInner: true, poly: [{ x: 4.50, y: 0 }, { x: 8.60, y: 0 }, { x: 8.60, y: 3.40 }, { x: 4.50, y: 3.40 }] },
        { id: "rm_8", globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: "VANO 08", use: "Corridoio", floorMat: "marmo", height: 2.70, isTrueInner: true, poly: [{ x: 0, y: 3.50 }, { x: 9.60, y: 3.50 }, { x: 9.60, y: 4.50 }, { x: 0, y: 4.50 }] },
        { id: "rm_3", globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: "VANO 03", use: "Disimpegno", floorMat: "marmo", height: 2.70, isTrueInner: true, poly: [{ x: 0, y: 4.60 }, { x: 2.40, y: 4.60 }, { x: 2.40, y: 6.50 }, { x: 0, y: 6.50 }] },
        { id: "rm_4", globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: "VANO 04", use: "Bagno", floorMat: "ceramica", height: 2.70, isTrueInner: true, poly: [{ x: 2.50, y: 4.60 }, { x: 5.20, y: 4.60 }, { x: 5.20, y: 6.50 }, { x: 2.50, y: 6.50 }] },
        { id: "rm_5", globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: "VANO 05", use: "Balcone Esterno", isExternal: true, floorMat: "cotto", height: 2.70, isTrueInner: true, poly: [{ x: 5.50, y: 4.80 }, { x: 8.30, y: 4.80 }, { x: 8.30, y: 6.50 }, { x: 5.50, y: 6.50 }] },
        { id: "rm_6", globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: "VANO 06", use: "Camera", floorMat: "parquet", height: 2.70, isTrueInner: true, poly: [{ x: 8.70, y: 0 }, { x: 12.80, y: 0 }, { x: 12.80, y: 3.40 }, { x: 8.70, y: 3.40 }] },
        { id: "rm_7", globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: "VANO 07", use: "Studio", floorMat: "parquet", height: 2.70, isTrueInner: true, poly: [{ x: 9.70, y: 3.50 }, { x: 12.80, y: 3.50 }, { x: 12.80, y: 6.50 }, { x: 8.60, y: 6.50 }, { x: 8.60, y: 4.60 }, { x: 9.70, y: 4.60 }] }
      ],
      openings: [
        { id: "op_ing", globalId: Utils.ifcGuid(), ifcClass: "IfcDoor", kind: "door", code: "P0", isEntrance: true, hostWallId: "w_n2", distanceFromStart: 0.75, width: 0.90, height: 2.10, zElevation: 0.0, side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere" },
        { id: "op_p1", globalId: Utils.ifcGuid(), ifcClass: "IfcDoor", kind: "door", code: "P1", isEntrance: false, hostWallId: "w_int_cor_n", distanceFromStart: 3.60, width: 0.80, height: 2.10, zElevation: 0.0, side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere" },
        { id: "op_p2", globalId: Utils.ifcGuid(), ifcClass: "IfcDoor", kind: "door", code: "P2", isEntrance: false, hostWallId: "w_int_sd", distanceFromStart: 7.00, width: 0.80, height: 2.10, zElevation: 0.0, side: 1, doorType: "battente", swingDir: "DX", swingSense: "spingere" },
        { id: "op_p3", globalId: Utils.ifcGuid(), ifcClass: "IfcDoor", kind: "door", code: "P3", isEntrance: false, hostWallId: "w_int_db", distanceFromStart: 0.30, width: 0.80, height: 2.10, zElevation: 0.0, side: 1, doorType: "battente", swingDir: "SX", swingSense: "tirare" },
        { id: "op_p4", globalId: Utils.ifcGuid(), ifcClass: "IfcDoor", kind: "door", code: "P4", isEntrance: false, hostWallId: "w_int_sd", distanceFromStart: 2.90, width: 0.80, height: 2.10, zElevation: 0.0, side: 1, doorType: "battente", swingDir: "DX", swingSense: "spingere" },
        { id: "op_p5", globalId: Utils.ifcGuid(), ifcClass: "IfcDoor", kind: "door", code: "P5", isEntrance: false, hostWallId: "w_int_sd", distanceFromStart: 0.10, width: 0.80, height: 2.10, zElevation: 0.0, side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere" },
        { id: "op_p6", globalId: Utils.ifcGuid(), ifcClass: "IfcDoor", kind: "door", code: "P6", isEntrance: false, hostWallId: "w_w_cs", distanceFromStart: 0.15, width: 0.80, height: 2.10, zElevation: 0.0, side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere" },
        { id: "op_f1", globalId: Utils.ifcGuid(), ifcClass: "IfcWindow", kind: "window", code: "F1", hostWallId: "w_s1", distanceFromStart: 1.40, width: 1.60, height: 1.40, zElevation: 1.00, side: 1, leaves: 2, openMode: "battente", hasShutterBox: true, swingDir: "DX" },
        { id: "op_f2", globalId: Utils.ifcGuid(), ifcClass: "IfcWindow", kind: "window", code: "F2", hostWallId: "w_s2", distanceFromStart: 1.35, width: 1.50, height: 1.40, zElevation: 1.00, side: 1, leaves: 2, swingDir: "DX" },
        { id: "op_f3", globalId: Utils.ifcGuid(), ifcClass: "IfcWindow", kind: "window", code: "F3", hostWallId: "w_e_bag", distanceFromStart: 0.65, width: 0.75, height: 1.20, zElevation: 1.20, side: 1, leaves: 1, swingDir: "SX" },
        { id: "op_pf1", globalId: Utils.ifcGuid(), ifcClass: "IfcWindow", kind: "french_door", code: "PF1", hostWallId: "w_n_bal", distanceFromStart: 1.10, width: 1.20, height: 2.20, zElevation: 0.0, side: 1, leaves: 2, swingDir: "SX" },
        { id: "op_f4", globalId: Utils.ifcGuid(), ifcClass: "IfcWindow", kind: "window", code: "F4", hostWallId: "w_s3", distanceFromStart: 1.35, width: 1.50, height: 1.40, zElevation: 1.00, side: 1, leaves: 2, openMode: "battente", swingDir: "DX" },
        { id: "op_f5", globalId: Utils.ifcGuid(), ifcClass: "IfcWindow", kind: "window", code: "F5", hostWallId: "w_e_stu", distanceFromStart: 0.85, width: 1.40, height: 1.40, zElevation: 1.00, side: 1, leaves: 2, openMode: "battente", swingDir: "DX" }
      ],
      electrical: [
        { id: "el_1", globalId: Utils.ifcGuid(), ifcClass: "IfcSwitchingDevice", family: "elec_base", variant: "switch", kind: "switch", layer: "IMPIANTI_LUCE", label: "Placca Luce", hostWallId: "w_int_cor_n", distanceFromStart: 3.30, zElevation: 1.10, side: 1 },
        { id:"el_fm12",globalId:Utils.ifcGuid(),ifcClass:"IfcOutlet",predefinedType:"POWEROUTLET",family:"outlets",variant:"outlet_503",kind:"outlet",layer:"IMPIANTI_FM",label:"Presa 503",boxType:"503",frutti:["S","-","B"],L:.12,H:.08,hostWallId:"w_int_cor_n",distanceFromStart:3.60,zElevation:.30,side:1 },
        { id: "el_2", globalId: Utils.ifcGuid(), ifcClass: "IfcDistributionBoard", predefinedType: "DISTRIBUTIONBOARD", family: "panel", variant: "q_mod", kind: "panel", layer: "IMPIANTI_FM", label: "Quadro ingresso 12M", modules: 12, L: 0.34, H: 0.24, hostWallId: "w_w1", distanceFromStart: 0.90, zElevation: 1.50, side: 1 },
        { id: "el_3", globalId: Utils.ifcGuid(), ifcClass: "IfcSpaceHeater", predefinedType: "RADIATOR", family: "radiator", variant: "alluminio", kind: "radiator", layer: "IMPIANTI_IDRAULICI", label: "term.allum.", mat: "Alluminio", elements: 10, L: 1.00, H: 0.60, hostWallId: "w_s1", distanceFromStart: 2.20, zElevation: 0.50, side: 1 },
        { id: "el_rad2", globalId: Utils.ifcGuid(), ifcClass: "IfcSpaceHeater", predefinedType: "RADIATOR", family: "radiator", variant: "alluminio", kind: "radiator", layer: "IMPIANTI_IDRAULICI", label: "term.allum.", mat: "Alluminio", elements: 8, L: 0.80, H: 0.60, hostWallId: "w_s2", distanceFromStart: 2.10, zElevation: 0.50, side: 1 },
        { id: "el_rad3", globalId: Utils.ifcGuid(), ifcClass: "IfcSpaceHeater", predefinedType: "RADIATOR", family: "radiator", variant: "termoarredo", kind: "radiator", layer: "IMPIANTI_IDRAULICI", label: "termoarr.", mat: "Termoarredo", elements: 12, L: 0.50, H: 1.10, hostWallId: "w_n1", distanceFromStart: 2.05, zElevation: 1.45, side: 1 },
        { id: "el_boil", globalId: Utils.ifcGuid(), ifcClass: "IfcBoiler", predefinedType: "WATER", family: "boiler", variant: "caldaia_est", kind: "caldaia_est", layer: "IMPIANTI_GAS", label: "Caldaia", install: "Esterno", kw: "24", flueCeiling: false, L: 0.44, H: 0.74, hostWallId: "w_n_bal", distanceFromStart: 2.95, zElevation: 1.65, side: -1 },
        { id: "el_ext_bal", globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: "wall_sconce_ext", kind: "wall_sconce_ext", layer: "IMPIANTI_LUCE", label: "Luce Esterna Balcone IP65", ipRating: "IP65", kw: "0.015", L: 0.14, H: 0.22, hostWallId: "w_n_bal", distanceFromStart: 0.55, zElevation: 2.15, side: -1 },
        { id: "el_4", globalId: Utils.ifcGuid(), ifcClass: "IfcUnitaryEquipment", predefinedType: "SPLITSYSTEM", family: "hvac", variant: "ac_split", kind: "ac_split", layer: "IMPIANTI_IDRAULICI", label: "Clima Split", L: 0.85, H: 0.28, hostWallId: "w_w2", distanceFromStart: 2.40, zElevation: 2.30, side: 1 },
        { id: "el_5", globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: "ceiling_light", kind: "ceiling_light", layer: "IMPIANTI_LUCE", label: "Luce Soffitto Soggiorno", kw: "0.02", hostWallId: null, x: 2.20, y: 1.70, zElevation: 2.70 },
        { id: "el_6", globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: "ceiling_light", kind: "ceiling_light", layer: "IMPIANTI_LUCE", label: "Luce Soffitto Cucina", kw: "0.02", hostWallId: null, x: 6.50, y: 1.70, zElevation: 2.70 },
        { id: "el_f_ext", globalId: Utils.ifcGuid(), ifcClass: "IfcFireSuppressionTerminal", predefinedType: "USERDEFINED", family: "fire_ext", variant: "ext_polv", kind: "ext_polv", extType: "Polvere", kg: 6, layer: "SICUREZZA_ANTINCENDIO", label: "Estintore Polvere 6 kg", radius: 15, L: 0.22, H: 0.58, hostWallId: "w_n2", distanceFromStart: 2.05, zElevation: 0.90, side: 1 },
        { id: "el_f_smk", globalId: Utils.ifcGuid(), ifcClass: "IfcSensor", predefinedType: "SMOKESENSOR", family: "fire_sensor", variant: "ril_fumo", kind: "ril_fumo", layer: "SICUREZZA_ANTINCENDIO", label: "Rilevatore Fumo", L: 0.14, H: 0.06, hostWallId: null, x: 1.20, y: 5.50, zElevation: 2.70 },
        { id: "rad12_studio",globalId:Utils.ifcGuid(),ifcClass:"IfcSpaceHeater",predefinedType:"RADIATOR",family:"radiator",kind:"radiator",variant:"alluminio",layer:"IMPIANTI_IDRAULICI",label:"Radiatore",elements:6,mat:"Alluminio",L:.60,H:.60,hostWallId:"w_n_stu",distanceFromStart:1.8,zElevation:.50,side:1 },
{ id: "rad12_ing",globalId:Utils.ifcGuid(),ifcClass:"IfcSpaceHeater",predefinedType:"RADIATOR",family:"radiator",kind:"radiator",variant:"alluminio",layer:"IMPIANTI_IDRAULICI",label:"Radiatore",elements:6,mat:"Alluminio",L:.60,H:.60,hostWallId:"w_n2",distanceFromStart:0.47,zElevation:.50,side:1 },
{ id: "rad12_corr",globalId:Utils.ifcGuid(),ifcClass:"IfcSpaceHeater",predefinedType:"RADIATOR",family:"radiator",kind:"radiator",variant:"alluminio",layer:"IMPIANTI_IDRAULICI",label:"Radiatore",elements:6,mat:"Alluminio",L:.60,H:.60,hostWallId:"w_w2",distanceFromStart:0.52,zElevation:.50,side:1 },
        { id: "el_rad4", globalId: Utils.ifcGuid(), ifcClass: "IfcSpaceHeater", predefinedType: "RADIATOR", family: "radiator", variant: "alluminio", kind: "radiator", layer: "IMPIANTI_IDRAULICI", label: "term.allum.", mat: "Alluminio", elements: 8, L: 0.80, H: 0.60, hostWallId: "w_s3", distanceFromStart: 2.10, zElevation: 0.50, side: 1 },
        { id: "el_7", globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: "ceiling_light", kind: "ceiling_light", layer: "IMPIANTI_LUCE", label: "Luce Soffitto Camera", kw: "0.02", hostWallId: null, x: 10.70, y: 1.70, zElevation: 2.70 },
        { id: "el_8", globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: "ceiling_light", kind: "ceiling_light", layer: "IMPIANTI_LUCE", label: "Luce Soffitto Studio", kw: "0.02", hostWallId: null, x: 10.90, y: 5.10, zElevation: 2.70 }
      ],
      furniture: [
        { id: "fu_rug", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "rug", kind: "rug", label: "Tappeto", x: 1.65, y: 1.65, z: 0, L: 2.00, P: 1.30, H: 0.02, rotDeg: 90 },
        { id: "fu_1", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "sofa", variant: "3p", kind: "sofa", label: "Divano 3P", x: 0.52, y: 1.65, z: 0, L: 2.15, P: 0.92, H: 0.82, rotDeg: 90 },
        { id: "fu_2", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "tv_unit", variant: "tv_160", kind: "tv_unit", label: "Mobile TV 160", x: 4.12, y: 1.45, z: 0, L: 1.60, P: 0.45, H: 1.25, rotDeg: 270 },
        { id: "fu_3", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "table", variant: "round_110", kind: "table", label: "Tavolo Circ.", hasChairs: true, chairCount: 3, x: 2.85, y: 2.28, z: 0, L: 1.10, P: 1.10, H: 0.75, rotDeg: 0 },
        { id: "fu_5", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "plant", kind: "plant", label: "Pianta", x: 3.95, y: 0.42, z: 0, L: 0.48, P: 0.48, H: 1.38, rotDeg: 0 },
        { id: "fu_kitchen", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "kitchen_fam", variant: "kitchen_poly_60", kind: "kitchen", label: "Cucina 2,40 m · 4 moduli", modWidths:[.3,.9,.9,.3], modTypes: ["base60", "sink", "hob", "base60"], activeModIdx: 1, x: 4.82, y: 1.65, z: 0, L: 2.40, P: 0.60, H: 0.90, rotDeg: 90 },
        { id: "fu_kit_tbl", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "table", variant: "rect_160", kind: "table", label: "Tavolo Cucina", hasChairs: true, chairCount: 4, x: 7.15, y: 1.65, z: 0, L: 1.40, P: 0.85, H: 0.75, rotDeg: 0 },
        { id: "fu_bed", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "bed", variant: "double", kind: "bed", label: "Letto Matrimoniale", x: 11.65, y: 1.65, z: 0, L: 1.70, P: 2.10, H: 0.55, rotDeg: 270 },
        { id: "fu_ward", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "wardrobe", variant: "4a", kind: "wardrobe", label: "Armadio 4 Ante", doors: 4, doorType: "battente", x: 9.02, y: 1.45, z: 0, L: 2.20, P: 0.60, H: 2.40, rotDeg: 90 },
        { id: "fu_desk", globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "desk", variant: "desk_140", kind: "desk", label: "Scrivania 140×70", hasChair: true, hasNotebook: true, x: 12.35, y: 5.05, z: 0, L: 1.40, P: 0.70, H: 0.75, rotDeg: 270 },
        { id: "fu_shw", globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "SHOWER", family: "shower", variant: "shower_box", kind: "shower", label: "Doccia Cabina Box", hasCabin: true, x: 4.72, y: 5.95, z: 0, L: 0.90, P: 0.90, H: 2.05, rotDeg: 0 },
        { id: "fu_sink", globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "WASHHANDBASIN", family: "sink", variant: "sink_rect", kind: "sink", label: "Lavabo Rettang.", sinkShape: "rect", sinkPedestal: "semicolonna", x: 3.78, y: 4.86, z: 0, L: 0.65, P: 0.48, H: 0.85, rotDeg: 180 },
        { id: "fu_bidet", globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "BIDET", family: "bidet", variant: "bidet_filo", kind: "bidet", label: "Bidet Filo muro", bidetType: "filo_muro", x: 3.05, y: 6.18, z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0 },
        { id: "fu_wc", globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "TOILETPAN", family: "wc", variant: "wc_filo", kind: "wc", label: "W.C. Filo muro", wcType: "filo_muro", x: 3.72, y: 6.18, z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0 }
      ]
    };
  }

  function createDemoVillettaState(){return RCModel.build(false,createEmptyState)}
  function loadDemoVilletta() {
    ephemeralMode = false;
    sources20={}; state = createDemoVillettaState();
    state.layers.ABACHI_2D=false;document.getElementById("btnAbaco2D")?.classList.remove("active");
    activeProjId = "proj_demo_villetta";
    selected = null; selectedWallIds.clear(); inspectorOpen = false;
    switchHistoryBucket(activeProjId);
    emit("reset");
    if (typeof Plan2D !== "undefined") Plan2D.fitView();
    if (typeof WebGL3D !== "undefined") WebGL3D.resetCamera();
    Utils.toast("🏡 Caricata DEMO Villetta Bifamiliare (2 piani PT+P1)!");
  }
  function createEmptyState() {
    const layers = {}, layerWeights = {};
    for (const l of LAYERS_DEF) {
      layers[l.id] = l.defaultOn!==false;
      layerWeights[l.id] = l.lineWidthMm;
    }
    return {
      schemaVersion: "1.8.0",
      isDemo: false,
      projectGuid: Utils.ifcGuid(), siteGuid: Utils.ifcGuid(), buildingGuid: Utils.ifcGuid(),
      revision: 1, updatedAt: Date.now(),
      name: "Nuovo Rilievo", modelAuthor: "", modelOrg: "", reviewer: "", buildingType: "SingleFamily", unit: "m", roomHeight: 2.70,
      northDeg: 0, northConfirmed: false, northPos: null,
      site: { comune:"", prov:"", cap:"", zona:"", gg:null, tEst:null, lat:null, lon:null, alt:null },
      station360: { x: 2.00, y: 2.00, z: 1.50 },
      layers, layerWeights, walls: [], columns: [], stairs: [], rooms: [], openings: [], electrical: [], furniture: []
    };
  }

  let sources20 = {};
  let state = createDemoState(), selected = null, wallPreview = null, dxfUnderlay = null, lastOpWarn = "", microGapDiag = null, uncoveredRegions = [];
  let furnitureMode=false, lockBeforeFurniture=false;
  let wallsLocked = false, multiWallMode = false, joinPickMode = false, selectedWallIds = new Set(), showGhostLowerFloor = true;
  const listeners = new Set(), historyByProject = new Map();
  let undoStack = [], redoStack = [];
  let mediaProject=null;
  function switchHistoryBucket(projId) {
    const key = projId || "proj_default";
    if(mediaProject&&mediaProject!==key&&db?.objectStoreNames.contains("media360"))MediaStore.clearMemoryCache();
    mediaProject=key;
    if (!historyByProject.has(key)) historyByProject.set(key, { undo: [], redo: [] });
    const b = historyByProject.get(key);
    undoStack = b.undo; redoStack = b.redo;
    updateUndoButtons();
  }
  function clearHistoryBucket(projId) {
    const key = projId || activeProjId || "proj_default";
    historyByProject.set(key, { undo: [], redo: [] });
    switchHistoryBucket(key);
  }
  const isLayerOn = (id) => id==="ABACHI_2D"?state.layers?.[id]===true:!state.layers || state.layers[id] !== false;
  function getLayerWeightMm(id) {
    if (state.layerWeights && typeof state.layerWeights[id] === "number") return state.layerWeights[id];
    const def = LAYERS_DEF.find(l => l.id === id);
    return def ? def.lineWidthMm : 0.18;
  }
  function getLayerPx(id, scaleMul = 6.5) { return Math.max(0.65, +(getLayerWeightMm(id) * scaleMul).toFixed(2)); }
  const subscribe = (fn) => listeners.add(fn);
  let saveStatus = { state: "idle", rev: 0, lastSavedAt: null, lastError: null, storageMode: "none" };
  let dirtyRev = 0, committedRev = 0, saveChain = Promise.resolve();
  let lastMicroGapReport = null, lastUncoveredScanInfo = null;
  function updateSaveIndicator() {
    if (typeof document === "undefined") return;
    const btn = document.getElementById("btnProjectModal");
    if (!btn) return;
    if (saveStatus.state === "error") {
      btn.textContent = "⚠️💾";
      btn.style.borderColor = "#ef4444"; btn.style.color = "#fecaca";
      btn.title = `ERRORE SALVATAGGIO: ${saveStatus.lastError || "scrittura fallita"} — Apri per Export JSON di emergenza`;
    } else if (saveStatus.state === "saving") {
      btn.textContent = "⏳💾";
      btn.style.borderColor = "#f59e0b"; btn.style.color = "#fde68a";
      btn.title = `Salvataggio rev.${dirtyRev} in corso...`;
    } else if (saveStatus.state === "dirty") {
      btn.textContent = "●💾";
      btn.style.borderColor = "#f59e0b"; btn.style.color = "#fde68a";
      btn.title = `Modifiche pendenti (rev.${dirtyRev}) non ancora salvate`;
    } else if (saveStatus.state === "saved" || saveStatus.state === "degraded") {
      const hm = saveStatus.lastSavedAt ? new Date(saveStatus.lastSavedAt).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
      btn.textContent = saveStatus.state === "degraded" ? "⚠️💾" : "✓ Salvato";
      btn.style.borderColor = saveStatus.state === "degraded" ? "#f59e0b" : "#22c55e";
      btn.style.color = saveStatus.state === "degraded" ? "#fde68a" : "#bbf7d0";
      btn.title = saveStatus.state === "degraded"
        ? `Salvato in modalità degradata (rev.${saveStatus.rev} alle ${hm}) — Consigliato export JSON`
        : `Salvato e verificato su IndexedDB (rev.${saveStatus.rev} alle ${hm})`;
    } else {
      btn.textContent = "💾";
      btn.style.borderColor = ""; btn.style.color = "";
      btn.title = "Progetti Locali & Salvataggio";
    }
  }
  // Explicit numeric edits are evidence supplied by the surveyor, not equivalent to
  // picking a nominal catalog size. Keep partial edits until both dimensions are entered.
  function markOpeningDimensions(o,keys=["width","height"],nominal=false){
    const confirmed=new Set(o.verifiedState==="measured"?["width","height"]:o.measuredDimensions||[]);
    for(const k of keys)if(k==="width"||k==="height"){if(nominal)confirmed.delete(k);else confirmed.add(k);}
    o.measuredDimensions=[...confirmed];
    o.verifiedState=confirmed.has("width")&&confirmed.has("height")?"measured":"to_verify";
    delete o.checkedOpening;
  }
  function emit(reason = "update") {
    enforceConstraints();
    for(const o of state.openings||[]){
      if(!o.verifiedState)o.verifiedState="to_verify";
      if(o.verifiedState==="measured"){
        const key=JSON.stringify([o.kind,o.hostWallId,o.width,o.height,o.zElevation||0,o.leaves||1,o.openMode,o.doorType,o.isFixed||false,o.openableRatio??null,o.glassFactor??null]);
        if(o.checkedOpening && o.checkedOpening!==key){o.verifiedState="to_verify";delete o.measuredDimensions;}
        if(o.verifiedState==="measured")o.checkedOpening=key;
      }
      if(o.verifiedState!=="measured")delete o.checkedOpening;
    }
    if (!["init", "load_proj", "reset", "select", "style", "insp", "fire", "shadow", "lock", "multiwall", "wall_preview", "microgap", "uncovered", "diag_clear"].includes(reason)) {
      dirtyRev++;
      state.revision = (Number(state.revision) || 1) + 1;
      state.updatedAt = Date.now();
      saveStatus = { ...saveStatus, state: "dirty" };
      updateSaveIndicator();
      scheduleAutoSave();
    } else if (reason === "init" || reason === "load_proj" || reason === "reset") {
      updateSaveIndicator();
    }
    listeners.forEach(fn => fn(state, selected, reason));
  }
  const MAX_UNDO = 30;
  function updateUndoButtons() {
    const bu = document.getElementById("btnUndo"), br = document.getElementById("btnRedo"), bc = document.getElementById("btnCmdUndo");
    const fu = document.getElementById("btnFloatUndo"), fr = document.getElementById("btnFloatRedo");
    for (const el of [bu, fu]) { if (el) { el.textContent = "↶"; el.style.opacity = undoStack.length ? "1" : "0.42"; } }
    for (const el of [br, fr]) { if (el) { el.style.opacity = redoStack.length ? "1" : "0.45"; } }
    if (bc) { bc.style.opacity = undoStack.length ? "1" : "0.45"; }
  }
  function snapshot() {
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    redoStack.length = 0;
    updateUndoButtons();
  }
  function preservesLockedStructure(candidate){
    if(!furnitureMode)return true;
    try{
      const snap=JSON.parse(candidate);
      const structural=s=>JSON.stringify([s.activeFloorId,s.walls,s.openings,(s.rooms||[]).map(r=>[r.id,r.poly]),(s.floors||[]).map(f=>[f.id,f.walls,f.openings,(f.rooms||[]).map(r=>[r.id,r.poly])])]);
      return structural(snap)===structural(state);
    }catch{return false}
  }
  function undo() {
    if (!undoStack.length) return Utils.toast("Nulla da annullare (0/30)");
    if(!preservesLockedStructure(undoStack.at(-1)))return Utils.toast("🔒 Esci da Arredi per annullare una modifica al rilievo.");
    redoStack.push(JSON.stringify(state));
    if (redoStack.length > MAX_UNDO) redoStack.shift();
    const prevSnap = JSON.parse(undoStack.pop());
    if (prevSnap && prevSnap.projectId && activeProjId && prevSnap.projectId !== activeProjId) {
      undoStack.length = 0; redoStack.length = 0; updateUndoButtons();
      return Utils.toast("⚠️ Cronologia isolata per progetto: impossibile ripristinare un altro rilievo.");
    }
    state = prevSnap;
    selected = null; selectedWallIds.clear(); inspectorOpen = false;
    updateUndoButtons();
    emit("undo");
    Utils.toast(`↶ Annullato (cronologia: ${undoStack.length}/${MAX_UNDO})`);
  }
  function redo() {
    if (!redoStack.length) return Utils.toast("Nulla da ripetere");
    if(!preservesLockedStructure(redoStack.at(-1)))return Utils.toast("🔒 Esci da Arredi per ripetere una modifica al rilievo.");
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    state = JSON.parse(redoStack.pop());
    selected = null; selectedWallIds.clear(); inspectorOpen = false;
    updateUndoButtons();
    emit("redo");
    Utils.toast(`↷ Ripetuto (cronologia: ${undoStack.length}/${MAX_UNDO})`);
  }
  const getWallById = (id) => state.walls.find(w => w.id === id);
  function getActiveFloorMat() { return (state.rooms && state.rooms[0] && state.rooms[0].floorMat) || "parquet"; }

  function getSelectedObj() {
    if (!selected) return null;
    const { type, id } = selected;
    if (type === "wall" || type === "wall_endpoint") return state.walls.find(x => x.id === id);
    if (type === "opening") return state.openings.find(x => x.id === id);
    if (type === "electrical") return state.electrical.find(x => x.id === id);
    if (type === "furniture") return state.furniture.find(x => x.id === id);
    if (type === "column") return (state.columns || []).find(x => x.id === id);
    if (type === "stair") return (state.stairs || []).find(x => x.id === id);
    if (type === "north") return { id: "north", northDeg: state.northDeg || 0 };
    if (type === "bgplan") return (typeof Plan2D !== "undefined" && Plan2D.bgPlan && Plan2D.bgPlan.img) ? { id: "bgplan", fileName: Plan2D.bgPlan.fileName } : null;
    if (type === "room" || type === "room_vertex") return (state.rooms || []).find(x => x.id === id);
    return null;
  }

  // STRICT PHYSICAL & SEMANTIC CONSTRAINTS
  function enforceConstraints() {
    if (!state.rooms) state.rooms = [];
    if (!state.columns) state.columns = [];
    ensureFloors();
    if (!state.stairs) state.stairs = [];
    for (const rm of state.rooms) { if (rm.photo360DataUrl) { rm.hasPhoto360 = true; delete rm.photo360DataUrl; } }
    if (!state.layers) { state.layers = {}; for (const l of LAYERS_DEF) state.layers[l.id] = l.defaultOn!==false; }
    if (!state.layerWeights) { state.layerWeights = {}; }
    for (const l of LAYERS_DEF) { if (typeof state.layerWeights[l.id] !== "number") state.layerWeights[l.id] = l.lineWidthMm; }

    if (typeof state.northDeg !== "number" || !Number.isFinite(state.northDeg)) state.northDeg = 0;
    if (!state.site || typeof state.site !== "object") state.site = { comune:"", prov:"", cap:"", zona:"", gg:null, tEst:null, lat:null, lon:null, alt:null };
    Utils.autoNumberDuplicateRooms(state.rooms);
    // 0. Ensure every wall has a readable sequential wallCode starting from 1.1 (never 0.1!)
    const defaultPrefix = Math.max(1, (state.rooms && state.rooms.length) ? state.rooms.length : 1);
    for (const w of state.walls) {
      if (!w.wallCode) {
        let autoIdx = 1;
        while (wallCodeTaken(`${defaultPrefix}.${autoIdx}`)) autoIdx++;
        w.wallCode = `${defaultPrefix}.${autoIdx}`;
      }
    }

    // 1. Furniture & Columns ALWAYS grounded on floor (z = 0)!
    for (const f of state.furniture) { f.z = 0; delete f._kSwapAcc; }
    for (const c of state.columns) c.z = 0;
    for (const s of state.stairs) s.z = 0;

    // 2. Openings clamped inside host wall + live rule validation
    for (const op of state.openings) {
      const w = getWallById(op.hostWallId);
      if (w) {
        op.distanceFromStart = Utils.clamp(op.distanceFromStart, 0.05, Math.max(0.05, Utils.wallVec(w).len - op.width - 0.05));
        const rChk = Utils.validateOpeningRule(op, state.walls, state.rooms);
        op._ruleWarn = rChk.ok ? "" : rChk.msg;
      }
    }

    // 3. MEP Devices + VOID CLASH DETECTION (detects if an outlet/switch/device falls into a door/window void!)
    const voidWarnings = [];
    for (const el of state.electrical) {
      el.inVoid = false;
      el.voidOpeningCode = null;
      if (el.kind === "ceiling_light" || el.kind === "ril_fumo" || el.kind === "sprinkler") {
        el.hostWallId = null;
        el.zElevation = state.roomHeight;
      } else {
        if (!el.hostWallId || !getWallById(el.hostWallId)) {
          if (state.walls[0]) el.hostWallId = state.walls[0].id;
        }
        const w = getWallById(el.hostWallId);
        if (w) {
          if (el.kind === "radiator" && el.mat !== "Termoarredo") {
            el.elements = Utils.clamp(Math.round(el.elements || 8), 2, 30);
            el.L = +(el.elements * 0.10).toFixed(2);
          }
          const half = (el.L || 0.14) / 2;
          el.distanceFromStart = Utils.clamp(el.distanceFromStart, half + 0.04, Math.max(half + 0.04, Utils.wallVec(w).len - half - 0.04));
          el.zElevation = Utils.clamp(el.zElevation, 0.15, w.height - 0.12);
          if (el.kind === "caldaia" || el.kind === "caldaia_int" || el.kind === "caldaia_est") {
            const wv = Utils.wallVec(w);
            const off = Utils.getWallMountedOffset(w, el.side, 0.22);
            const bx = w.x1 + wv.ux * el.distanceFromStart + wv.nx * off;
            const by = w.y1 + wv.uy * el.distanceFromStart + wv.ny * off;
            const insideInternal = (state.rooms || []).some(rm => !Utils.isRoomExternal(rm) && rm.poly && Utils.pointInPoly(bx, by, rm.poly));
            el.install = insideInternal ? "Interna" : "Esterna";
            el.label = insideInternal ? "Caldaia Int." : "Caldaia Est.";
          }
          // Check overlap with any opening on the same hostWallId
          const elStart = el.distanceFromStart - half, elEnd = el.distanceFromStart + half;
          const elZ0 = el.zElevation - (el.H || 0.10) / 2, elZ1 = el.zElevation + (el.H || 0.10) / 2;
          for (const op of state.openings) {
            if (op.hostWallId !== w.id) continue;
            const opStart = op.distanceFromStart, opEnd = op.distanceFromStart + op.width;
            const opZ0 = op.zElevation, opZ1 = op.zElevation + op.height;
            const horizOverlap = elEnd > opStart + 0.02 && elStart < opEnd - 0.02;
            const vertOverlap = elZ1 > opZ0 + 0.02 && elZ0 < opZ1 - 0.02;
            if (horizOverlap && vertOverlap) {
              el.inVoid = true;
              el.voidOpeningCode = op.code;
              voidWarnings.push(`Elementi coincidenti: ${el.label} · ${op.code}`);
            }
          }
        }
      }
    }
    const curVoidSig = voidWarnings.join("|");
    if (voidWarnings.length && lastVoidMsg !== curVoidSig) {
      lastVoidMsg = curVoidSig;
      Utils.toast("⚠️ ATTENZIONE: " + voidWarnings[0], 3000);
    } else if (!voidWarnings.length) {
      lastVoidMsg = "";
    }
  }

  // MODULAR KITCHEN ENGINE:
  // Single object (kind === "kitchen") with individual modules (base60, base45, sink, hob)
  // Central modules keep 60 or 45 cm; end-caps (SX & DX) adapt automatically to total L!
  function kitchenLayout11(length){
    let u=Math.min(144,Math.max(2,Math.floor((length+.00001)/.15)));
    let widths=[];
    while(u){
      const size=[6,4,3,2].find(x=>x<=u&&u-x!==1);
      widths.push(+(size*.15).toFixed(2));u-=size;
    }
    const types=widths.map(()=> "base60");
    const large=widths.map((w,i)=>w===.9?i:-1).filter(i=>i>=0);
    if(large.length)types[large[0]]="sink";
    if(large.length>=2)types[large[large.length-1]]="hob";
    return {modTypes:types,modWidths:widths,L:+widths.reduce((a,b)=>a+b,0).toFixed(2)};
  }
  function getKitchenModules(f){
    const src=Array.isArray(f.modTypes)&&f.modTypes.length?f:kitchenLayout11(Number(f.L)||2.4);
    const n=Math.min(24,src.modTypes.length);
    let widths=src.modTypes.slice(0,n).map((t,i)=>Number(src.modWidths?.[i])||(t==="base45"?.45:Number(src.modStep)||.60));
    // Vecchie composizioni senza larghezze esplicite restano leggibili nel loro ingombro.
    if(src===f&&!src.modWidths){
      const total=widths.reduce((a,b)=>a+b,0);
      if(f.L&&Math.abs(total-f.L)>.001)widths=widths.map(w=>w*f.L/total);
    }
    let x=-widths.reduce((a,b)=>a+b,0)/2;
    return widths.map((width,i)=>{
      const type=src.modTypes[i],m={index:i,type,width,xStart:+x.toFixed(5),xCenter:+(x+width/2).toFixed(5),isEnd:i===0||i===n-1,height:['fridge','oven'].includes(type)?2.10:Number(f.H)||.9};
      x+=width;return m
    });
  }
  function refreshKitchenLabel(f){
    f.label="Cucina · "+getKitchenModules(f).length+" moduli · "+Number(f.L).toFixed(2).replace(".",",")+" m"+(f.kitchenFiller>0?" · fascia "+Math.round(f.kitchenFiller*100)+" cm":"");
  }
  function moveModule11(f,mods,a,b){
    const pens=mods.map((_,i)=>!!f.wallCabinets?.[i]);
    [mods[a],mods[b]]=[mods[b],mods[a]];[pens[a],pens[b]]=[pens[b],pens[a]];
    f.modTypes=mods.map(m=>m.type);f.modWidths=mods.map(m=>m.width);f.wallCabinets=pens;f.activeModIdx=b;
    refreshKitchenLabel(f);
  }
  function setKitchenModuleType(fuId,modIdx,newType){
    const f=state.furniture.find(x=>x.id===fuId&&x.kind==="kitchen");
    if(!f||!["hob","sink","base45","base60","oven","dishwasher","fridge"].includes(newType))return false;
    const mods=getKitchenModules(f),m=mods[modIdx];if(!m)return false;
    if(["hob","sink"].includes(newType)&&m.width!==.90){Utils.toast("Per fuochi o lavello scegli prima 90 cm");return false}
    if(m.type===newType)return false;
    if(["hob","sink"].includes(newType)&&mods.some(other=>other.type===newType)){
      Utils.toast(newType==="hob"?"Fuochi già presenti":"Lavello già presente");return false
    }
    snapshot();m.type=newType;
    if(["hob","oven","fridge"].includes(newType)&&f.wallCabinets)f.wallCabinets[modIdx]=false;
    f.modTypes=mods.map(m=>m.type);f.modWidths=mods.map(m=>m.width);f.activeModIdx=modIdx;
    refreshKitchenLabel(f);emit("kitchen_mod_type");return true
  }
  function swapKitchenModules(fuId,a,b){
    const f=state.furniture.find(x=>x.id===fuId&&x.kind==="kitchen");
    if(!f)return false;const mods=getKitchenModules(f);
    if(!mods[a]||!mods[b]||a===b)return false;
    snapshot();moveModule11(f,mods,a,b);emit("kitchen_swap");return true
  }
  function snapDishwasherNextToSink(id){
    const f=state.furniture.find(x=>x.id===id&&x.kind==="kitchen");
    if(!f)return false;const mods=getKitchenModules(f),sink=mods.findIndex(m=>m.type==="sink"),dw=mods.findIndex(m=>m.type==="dishwasher");
    if(sink<0){Utils.toast("Inserisci prima il lavello");return false}
    if(dw>=0&&Math.abs(dw-sink)===1)return true;
    const near=[sink+1,sink-1].find(i=>mods[i]?.type.startsWith("base")&&(dw>=0||[.45,.60].includes(mods[i].width)));
    if(near==null){Utils.toast("Serve una base da 45 o 60 cm accanto al lavello");return false}
    return dw<0?setKitchenModuleType(id,near,"dishwasher"):swapKitchenModules(id,dw,near);
  }
  // Fill the uninterrupted wall span with actual catalogue widths. Keep the
  // existing appliances and pensili; never stretch a sink/hob or duplicate it.
  function fitKitchenToNearestWall(fuId) {
    const f = state.furniture.find(x=>x.id===fuId&&x.kind==="kitchen");
    if(!f||!state.walls.length)return false;
    const matches=state.walls.filter(w=>!["parapet","boundary"].includes(w.wallType)).map(w=>{
      const v=Utils.wallVec(w),off=Utils.getWallOffsets(w);
      const n=(f.x-w.x1)*v.nx+(f.y-w.y1)*v.ny;
      const side=n>=off.dMid?1:-1,face=side===off.sIn?off.dIn:off.dOut;
      const pr=Utils.projectPointOnSegment(f.x,f.y,w.x1+v.nx*face,w.y1+v.ny*face,w.x2+v.nx*face,w.y2+v.ny*face);
      return {w,v,side,face,pr};
    }).sort((a,b)=>a.pr.dist-b.pr.dist);
    if(!matches.length)return false;
    const {w,v,side,face,pr}=matches[0],cs=Utils.getWallClearSpan(w,state.walls);
    const depth=Number(f.P)||.60,margin=.01;
    const segments=[[cs.startTrim+margin,v.len-cs.endTrim-margin]];
    const block=(a,b)=>{
      if(b<=a)return;
      for(let i=segments.length-1;i>=0;i--){
        const [l,r]=segments[i];if(b<=l||a>=r)continue;
        segments.splice(i,1,...[[l,Math.min(a,r)],[Math.max(b,l),r]].filter(([x,y])=>y-x>=.30-.0001))
      }
    };
    for(const o of state.openings)if(o.hostWallId===w.id)
      block(o.distanceFromStart-.015,o.distanceFromStart+o.width+.015);
    // Project the footprint of another piece of furniture (including tall
    // columns and structural piers) onto this wall, only on the chosen side.
    for(const o of [...state.furniture,...(state.columns||[])]){
      if(o===f||o.kind==="rug")continue;
      const yaw=(Number(o.rotDeg)||0)*Math.PI/180;
      const a={x:Math.cos(yaw),y:Math.sin(yaw)},b={x:-a.y,y:a.x};
      const proj=(x,y)=>(Number(o.L)||.30)/2*Math.abs(a.x*x+a.y*y)+(Number(o.P)||.30)/2*Math.abs(b.x*x+b.y*y);
      const vx=o.x-w.x1,vy=o.y-w.y1,along=vx*v.ux+vy*v.uy,n=(vx*v.nx+vy*v.ny-face)*side;
      const hn=proj(v.nx,v.ny),ht=proj(v.ux,v.uy);
      if(n+hn>.01&&n-hn<depth+margin)block(along-ht-margin,along+ht+margin);
    }
    // A transverse wall can meet the interior of a long wall (T-junction).
    // Only obstructions that extend onto the cabinet side limit the run.
    for(const q of state.walls){
      if(q.id===w.id)continue;
      const qv=Utils.wallVec(q),qo=Utils.getWallOffsets(q);
      if(Math.abs(qv.ux*v.ux+qv.uy*v.uy)>.35)continue;
      const corners=[1,2].flatMap(k=>[qo.dIn,qo.dOut].map(d=>{
        const x=q["x"+k]+qv.nx*d-w.x1,y=q["y"+k]+qv.ny*d-w.y1;
        return {t:x*v.ux+y*v.uy,n:(x*v.nx+y*v.ny-face)*side}
      }));
      if(Math.min(...corners.map(p=>p.n))<depth+margin&&Math.max(...corners.map(p=>p.n))>.01)
        block(Math.min(...corners.map(p=>p.t))-margin,Math.max(...corners.map(p=>p.t))+margin);
    }
    const at=pr.t*v.len;
    const old=getKitchenModules(f),types=new Set();
    const modules=old.map((m,i)=>{
      let type=m.type;
      if(["hob","sink"].includes(type)){if(types.has(type))type="base60";else types.add(type)}
      const widths=[30,45,60,90];
      const width=["sink","hob"].includes(type)?90:widths.reduce((a,b)=>Math.abs(a-m.width*100)<Math.abs(b-m.width*100)?a:b);
      return {type,width,pen:!!f.wallCabinets?.[i]}
    });
    const isBase=m=>["base45","base60"].includes(m.type);
    const total=ms=>ms.reduce((n,m)=>n+m.width,0);
    const required=total(modules.filter(m=>!isBase(m)));
    const candidates=segments.map(([a,b])=>({a,b,len:b-a,dist:at<a?a-at:at>b?at-b:0})).filter(q=>q.len*100>=Math.max(30,required)-.001);
    candidates.sort((a,b)=>a.dist-b.dist||b.len-a.len);
    const seg=candidates[0];
    if(!seg){Utils.toast("Tratto utile insufficiente per moduli e apparecchi esistenti.");return false}
    const available=Math.min(1200,Math.floor((seg.len+.00001)*100));
    const target=Math.floor(available/15)*15;
    // Reduce/remove only bases until the existing appliances fit; normal
    // widths remain discrete, and the same appliance/pensile follows its module.
    while(total(modules)>target){
      const idx=modules.findLastIndex(isBase);
      if(idx<0){Utils.toast("La cucina non entra senza eliminare un apparecchio.");return false}
      const m=modules[idx],smaller=[60,45,30].find(w=>w<m.width);
      if(smaller)m.width=smaller;else modules.splice(idx,1);
    }
    while(total(modules)+30<=target&&modules.length<24){
      const left=target-total(modules);
      const width=[90,60,45,30].find(w=>w<=left&&left-w!==15)||30;
      modules.push({type:"base60",width,pen:false});
    }
    if(!modules.length)return false;
    if(target-total(modules)===15){
      const base=modules.find(m=>isBase(m)&&[30,45].includes(m.width));
      if(base)base.width+=15;
    }
    const filler=available-total(modules);
    // 0..29 cm non-functional end fillers, split equally at both ends.
    if(filler<0||filler>29){Utils.toast("Tratto oltre la capacità dei moduli. Riduci la lunghezza.");return false}
    const m=(seg.a+seg.b)/2,d=face+side*(depth/2+margin);
    snapshot();f.P=depth;f.L=available/100;f.kitchenFiller=filler/100;
    f.modTypes=modules.map(m=>m.type);f.modWidths=modules.map(m=>m.width/100);
    f.wallCabinets=modules.map(m=>m.pen&&!["hob","fridge","oven"].includes(m.type));
    f.activeModIdx=Math.min(modules.length-1,Number(f.activeModIdx)||0);
    f.x=+(w.x1+v.ux*m+v.nx*d).toFixed(3);
    f.y=+(w.y1+v.uy*m+v.ny*d).toFixed(3);
    // Local positive Y is the back of the kitchen in the 3D catalogue.
    f.rotDeg=+((Math.atan2(-v.ny*side,-v.nx*side)*180/Math.PI-90+720)%360).toFixed(3);
    refreshKitchenLabel(f);emit("kitchen_fit_wall");
    Utils.toast(`↔ Adattata alla parete ${w.wallCode||""} · ${f.L.toFixed(2)} m${filler?" · compensazione "+filler+" cm":""}`);
    return true;
  }

  function setKitchenModuleWidth(fuId, modIdx, newWidthM) {
    const f = (state.furniture || []).find(x => x.id === fuId && x.kind === "kitchen");
    if (!f) return false;
    const wVal=Number(newWidthM);if(![.3,.45,.6,.9].includes(wVal))return false;
    const mods = getKitchenModules(f);
    if (modIdx < 0 || modIdx >= mods.length) return false;
    if(wVal!==.9&&["sink","hob"].includes(mods[modIdx].type)){Utils.toast("Scegli Base prima di ridurre il modulo da 90 cm");return false}
    snapshot();
    f.modTypes = mods.map(m => m.type);
    const curW = mods.map(m => m.width);
    curW[modIdx] = wVal;
    f.modWidths = curW;
    f.L = +(curW.reduce((s, x) => s + x, 0)+(Number(f.kitchenFiller)||0)).toFixed(3);
    f.activeModIdx = modIdx;
    refreshKitchenLabel(f);
    emit("kitchen_mod_width");
    Utils.toast(`📐 Modulo M${modIdx + 1} impostato a ${Math.round(wVal * 100)} cm (Totale ${f.L.toFixed(2)} m)`);
    return true;
  }

  function toggleKitchenWallCabinet(fuId, modIdx) {
    const f = (state.furniture || []).find(x => x.id === fuId && x.kind === "kitchen");
    if (!f) return false;
    const mods = getKitchenModules(f);
    if (modIdx < 0 || modIdx >= mods.length) return false;
    if(mods[modIdx].type==="hob"){Utils.toast("Cappa integrata");return false}
    if (mods[modIdx].type === "fridge" || mods[modIdx].type === "oven") {
      Utils.toast("ℹ️ Le colonne alte (Frigo/Forno 210 cm) non prevedono pensile.");
      return false;
    }
    snapshot();
    if (!Array.isArray(f.wallCabinets)) f.wallCabinets = mods.map(() => false);
    while (f.wallCabinets.length < mods.length) f.wallCabinets.push(false);
    f.wallCabinets[modIdx] = !f.wallCabinets[modIdx];
    f.activeModIdx=modIdx;emit("kitchen_cabinet");
    Utils.toast(f.wallCabinets[modIdx] ? `🗄️ Pensile aggiunto sopra modulo M${modIdx + 1}` : `🗄️ Pensile rimosso da modulo M${modIdx + 1}`);
    return true;
  }

  function getWardrobeDoors(f) {
    if (!f) return [];
    let ws;
    if (Array.isArray(f.doorWidths) && f.doorWidths.length) {
      ws = f.doorWidths.map(v => Utils.clamp(+Number(v).toFixed(2), 0.30, 1.20));
    } else {
      const n = Math.max(1, Math.round((f.L || 1.20) / 0.60));
      const each = +((f.L || 1.20) / n).toFixed(3);
      ws = Array.from({ length: n }, () => each);
    }
    const tot = ws.reduce((s, x) => s + x, 0) || (f.L || 1.20);
    let cur = -tot / 2;
    return ws.map((w, i) => {
      const item = { index: i, width: w, xStart: +cur.toFixed(3), xCenter: +(cur + w / 2).toFixed(3) };
      cur += w;
      return item;
    });
  }

  function addWardrobeDoor(fuId, side = "dx", doorW = 0.60) {
    const f = (state.furniture || []).find(x => x.id === fuId && x.kind === "wardrobe");
    if (!f) return false;
    const cur = getWardrobeDoors(f).map(d => d.width);
    if (cur.length >= 16) return false;
    snapshot();
    const wAdd = Utils.clamp(+Number(doorW).toFixed(2), 0.45, 0.90);
    if (side === "sx") cur.unshift(wAdd);
    else cur.push(wAdd);
    const yaw = (f.rotDeg || 0) * Math.PI / 180;
    const dir = side === "sx" ? -1 : 1;
    f.x = +(f.x + Math.cos(yaw) * dir * (wAdd / 2)).toFixed(3);
    f.y = +(f.y + Math.sin(yaw) * dir * (wAdd / 2)).toFixed(3);
    f.doorWidths = cur;
    f.doors = cur.length;
    f.L = +cur.reduce((s, x) => s + x, 0).toFixed(3);
    f.activeDoorIdx = side === "sx" ? 0 : (cur.length - 1);
    f.label = `Armadio ${cur.length} Ante (${f.L.toFixed(2)}m)`;
    emit("wardrobe_add_door");
    Utils.toast(`➕ Anta ${Math.round(wAdd * 100)} cm aggiunta (${cur.length} ante • ${f.L.toFixed(2)} m)`);
    return true;
  }

  function setWardrobeDoorWidth(fuId, doorIdx, widthM) {
    const f = (state.furniture || []).find(x => x.id === fuId && x.kind === "wardrobe");
    if (!f) return false;
    const cur = getWardrobeDoors(f).map(d => d.width);
    if (doorIdx < 0 || doorIdx >= cur.length) return false;
    const wVal = Utils.clamp(+Number(widthM).toFixed(2), 0.45, 0.90);
    snapshot();
    cur[doorIdx] = wVal;
    f.doorWidths = cur;
    f.doors = cur.length;
    f.L = +cur.reduce((s, x) => s + x, 0).toFixed(3);
    f.activeDoorIdx = doorIdx;
    f.label = `Armadio ${cur.length} Ante (${f.L.toFixed(2)}m)`;
    emit("wardrobe_door_width");
    Utils.toast(`📐 Anta ${doorIdx + 1} impostata a ${Math.round(wVal * 100)} cm (Tot. ${f.L.toFixed(2)} m)`);
    return true;
  }

  function removeWardrobeDoor(fuId, doorIdx) {
    const f = (state.furniture || []).find(x => x.id === fuId && x.kind === "wardrobe");
    if (!f) return false;
    const cur = getWardrobeDoors(f).map(d => d.width);
    if (cur.length <= 1 || doorIdx < 0 || doorIdx >= cur.length) return false;
    snapshot();
    cur.splice(doorIdx, 1);
    f.doorWidths = cur;
    f.doors = cur.length;
    f.L = +cur.reduce((s, x) => s + x, 0).toFixed(3);
    f.activeDoorIdx = Math.min(doorIdx, cur.length - 1);
    f.label = `Armadio ${cur.length} Ante (${f.L.toFixed(2)}m)`;
    emit("wardrobe_rem_door");
    Utils.toast(`➖ Anta rimossa (${cur.length} ante • ${f.L.toFixed(2)} m)`);
    return true;
  }

  function getHostedWorld(item, floorWalls=null) {
    if (!item.hostWallId) return { x: item.x || 0, y: item.y || 0, z: item.zElevation || 0, angle: 0, nx: 0, ny: 1, ux: 1, uy: 0, wall: null };
    const w = floorWalls ? floorWalls.find(w=>w.id===item.hostWallId) : getWallById(item.hostWallId); if (!w) return { x: 0, y: 0, z: item.zElevation || 0, angle: 0, nx: 0, ny: 1, ux: 1, uy: 0, wall: null };
    const v = Utils.wallVec(w), along = item.width ? (item.distanceFromStart + item.width / 2) : item.distanceFromStart;
    return { x: w.x1 + v.ux * along, y: w.y1 + v.uy * along, z: item.zElevation || 0, angle: v.angle, ux: v.ux, uy: v.uy, nx: v.nx, ny: v.ny, wall: w };
  }

  // INDEPENDENT SINGLE-WALL RESIZE (v2.0):
  // Modifies ONLY the selected wall's endpoint (x2, y2), keeps adjacent corner connected,
  // NEVER alters the opposite parallel wall, and syncs the room floor polygon vertex 1:1!
  function bindRoomVerticesToWalls(forceRebind = false) {
    if (!state.rooms || !state.walls || !state.walls.length) return;
    const miterMap = new Map();
    for (const w of state.walls) miterMap.set(w.id, Utils.computeWallMiter(w, state.walls));
    for (const rm of state.rooms) {
      if (!rm.poly || rm.poly.length < 3) continue;
      const n = rm.poly.length;
      const bm = Utils.polygonMetrics(rm.poly);
      if (!Array.isArray(rm.edgeBinds) || rm.edgeBinds.length !== n || forceRebind) {
        rm.edgeBinds = new Array(n).fill(null);
      }
      for (let i = 0; i < n; i++) {
        const curB = rm.edgeBinds[i];
        if (curB && !forceRebind && getWallById(curB.wallId)) continue;
        const a = rm.poly[i], b = rm.poly[(i + 1) % n];
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const eLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (eLen < 0.06) { rm.edgeBinds[i] = null; continue; }
        const eux = (b.x - a.x) / eLen, euy = (b.y - a.y) / eLen;
        let bestW = null, bestD = 0.36;
        for (const w of state.walls) {
          const wv = Utils.wallVec(w);
          if (Math.abs(eux * wv.ux + euy * wv.uy) < 0.88) continue;
          const m = miterMap.get(w.id);
          const pmIn = Utils.projectPointOnSegment(mx, my, m.in1.x, m.in1.y, m.in2.x, m.in2.y);
          const pmExt = Utils.projectPointOnSegment(mx, my, m.ext1.x, m.ext1.y, m.ext2.x, m.ext2.y);
          const dMin = Math.min(pmIn.dist, pmExt.dist);
          if (dMin < bestD) { bestD = dMin; bestW = w; }
        }
        if (bestW) {
          const m = miterMap.get(bestW.id);
          const dIn = Utils.projectPointOnSegment(bm.cx, bm.cy, m.in1.x, m.in1.y, m.in2.x, m.in2.y).dist;
          const dExt = Utils.projectPointOnSegment(bm.cx, bm.cy, m.ext1.x, m.ext1.y, m.ext2.x, m.ext2.y).dist;
          rm.edgeBinds[i] = { wallId: bestW.id, face: (dExt < dIn - 0.005) ? "outer" : "inner" };
        } else {
          rm.edgeBinds[i] = null;
        }
      }
    }
  }
  function syncRoomsFromWalls() {
    if (!state.rooms || !state.walls || !state.walls.length) return;
    bindRoomVerticesToWalls(false);
    const miterMap = new Map();
    for (const w of state.walls) miterMap.set(w.id, Utils.computeWallMiter(w, state.walls));
    for (const rm of state.rooms) {
      if (!rm.poly || rm.poly.length < 3) continue;
      const n = rm.poly.length;
      const edgeLines = [];
      let anyInset = false;
      for (let i = 0; i < n; i++) {
        const eb = rm.edgeBinds && rm.edgeBinds[i];
        const w = eb && getWallById(eb.wallId);
        if (w) {
          const m = miterMap.get(w.id);
          if (eb.face === "outer") {
            edgeLines.push({ x1: m.ext1.x, y1: m.ext1.y, x2: m.ext2.x, y2: m.ext2.y });
            anyInset = true;
          } else {
            edgeLines.push({ x1: m.in1.x, y1: m.in1.y, x2: m.in2.x, y2: m.in2.y });
          }
        } else {
          const a = rm.poly[i], b = rm.poly[(i + 1) % n];
          edgeLines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        }
      }
      rm.isTrueInner = anyInset;
      const newPts = [];
      for (let i = 0; i < n; i++) {
        const Lprev = edgeLines[(i - 1 + n) % n], Lcurr = edgeLines[i];
        const hit = Utils.lineIntersect(Lprev.x1, Lprev.y1, Lprev.x2, Lprev.y2, Lcurr.x1, Lcurr.y1, Lcurr.x2, Lcurr.y2);
        const cur = rm.poly[i];
        if (hit && Math.hypot(hit.x - cur.x, hit.y - cur.y) < 15.0) {
          newPts.push({ x: +hit.x.toFixed(3), y: +hit.y.toFixed(3) });
        } else {
          newPts.push({ x: +cur.x.toFixed(3), y: +cur.y.toFixed(3) });
        }
      }
      for (let i = 0; i < n; i++) {
        rm.poly[i].x = newPts[i].x;
        rm.poly[i].y = newPts[i].y;
      }
    }
  }
  // Split segments reserve their original numeric designation; a new
  // wall must not take "1.1" while "1.1a"/"1.1b" still exist.
  function wallCodeTaken(code) {
    const key=String(code).toLowerCase();
    const stem=c=>String(c||"").toLowerCase().replace(/(?:[a-z]+|-\d+)$/i,"");
    return state.walls.some(w=>String(w.wallCode||"").toLowerCase()===key||
      String(w.parentWallCode||"").toLowerCase()===key||stem(w.wallCode)===key);
  }
  function splitWallAtPoint(rm, edgeIdx, mx, my) {
    const a = rm.poly[edgeIdx], b = rm.poly[(edgeIdx + 1) % rm.poly.length];
    let hitW = null, hitPr = null;
    for (const w of state.walls) {
      const pa = Utils.projectPointOnSegment(a.x, a.y, w.x1, w.y1, w.x2, w.y2);
      const pb = Utils.projectPointOnSegment(b.x, b.y, w.x1, w.y1, w.x2, w.y2);
      if (pa.dist < 0.09 && pb.dist < 0.09) {
        const pm = Utils.projectPointOnSegment(mx, my, w.x1, w.y1, w.x2, w.y2);
        if (pm.t > 0.08 && pm.t < 0.92) { hitW = w; hitPr = pm; break; }
      }
    }
    if (!hitW) return null;
    const v=Utils.wallVec(hitW);
    const w2=splitWallByDistance(hitW,hitPr.t*v.len);
    return w2?{w1:hitW,w2,sx:w2.x1,sy:w2.y1}:null;
  }
  function splitWallByDistance(w, distFromStart) {
    const v = Utils.wallVec(w);
    if (distFromStart <= 0.08 || distFromStart >= v.len - 0.08) return null;
    const sx = +(w.x1 + v.ux * distFromStart).toFixed(3);
    const sy = +(w.y1 + v.uy * distFromStart).toFixed(3);
    const parent=w.parentWallCode||w.wallCode||"1.1";
    let k=0;
    function segmentName(){
      let name;
      do{name=parent+(k<26?String.fromCharCode(97+k):"-"+(k+1));k++}while(state.walls.some(e=>e.wallCode===name));
      return name
    }
    if(!w.parentWallCode)w.wallCode=segmentName();
    w.parentWallCode=parent;
    const w2 = {
      ...JSON.parse(JSON.stringify(w)),
      id: Utils.uid("w"), globalId: Utils.ifcGuid(),
      wallCode: segmentName(),
      x1: sx, y1: sy, x2: w.x2, y2: w.y2
    };
    w.x2 = sx; w.y2 = sy;
    state.walls.push(w2);
    for (const op of state.openings) {
      if (op.hostWallId === w.id && op.distanceFromStart + op.width / 2 > distFromStart) {
        op.hostWallId = w2.id;
        op.distanceFromStart = +Math.max(0.05, op.distanceFromStart - distFromStart).toFixed(3);
      }
    }
    for (const el of state.electrical) {
      if (el.hostWallId === w.id && el.distanceFromStart > distFromStart) {
        el.hostWallId = w2.id;
        el.distanceFromStart = +Math.max(0.05, el.distanceFromStart - distFromStart).toFixed(3);
      }
    }
    return w2;
  }

  function finishLocalJunctions(id){
    const moved=getWallById(id);
    if(!moved||moved.wallType==="parapet"||moved.arcGroupId)return 0;
    // Only a landing on the actual axis or face counts as a T junction.
    // Avoid the previous project-wide 36 cm trim on drag release.
    const cuts=new Map();
    function check(a,b){
      // A return on the other face of a divider can be inset by its thickness.
      // It mitres against the host rather than cutting a spurious 10 cm stub.
      if(a.facadeReturn && (a.returnHost===b.id||b.wallType==='external'&&
          [1,2].some(i=>[1,2].some(j=>Math.hypot(a["x"+i]-b["x"+j],a["y"+i]-b["y"+j])<.155))))return;
      const u=Utils.wallVec(a),v=Utils.wallVec(b),o=Utils.getWallOffsets(b);
      if(Math.abs(u.ux*v.ux+u.uy*v.uy)>.02)return;
      for(const k of [1,2]){
        const x=a["x"+k]-b.x1,y=a["y"+k]-b.y1;
        const t=x*v.ux+y*v.uy,n=x*v.nx+y*v.ny;
        if(t<=.08||t>=v.len-.08||Math.min(Math.abs(n),Math.abs(n-o.dIn),Math.abs(n-o.dOut))>.002)continue;
        if(state.openings.some(op=>op.hostWallId===b.id&&t>op.distanceFromStart-.05&&t<op.distanceFromStart+op.width+.05))continue;
        if(!cuts.has(b))cuts.set(b,new Set());
        cuts.get(b).add(+t.toFixed(3));
      }
    }
    for(const a of state.walls){
      if(a===moved||a.wallType==='parapet'||a.arcGroupId)continue;
      check(a,moved);check(moved,a)
    }
    let count=0;
    for(const [w,stops] of cuts)for(const d of [...stops].sort((a,b)=>b-a))if(splitWallByDistance(w,d))count++;
    if(count){bindRoomVerticesToWalls(true);syncRoomsFromWalls();emit("local_split")}
    return count;
  }
  // UNIFIED SHARED-WALL ROOM BUILDER (CCW winding, shared 10cm partition auto-merge, zero double walls, clean polylines!)
  function nextRoomNumber() {
    const used = new Set();
    let maxN = 0;
    for (const rm of (state.rooms || [])) {
      const m1 = String(rm.code || "").match(/(\d+)/);
      if (m1) { const v = parseInt(m1[1], 10); if (v > 0) { used.add(v); if (v > maxN) maxN = v; } }
      const m2 = String(rm.use || "").match(/stanza\s+(\d+)/i);
      if (m2) { const v = parseInt(m2[1], 10); if (v > 0) { used.add(v); if (v > maxN) maxN = v; } }
    }
    let n = Math.max(1, maxN + 1);
    while (used.has(n)) n++;
    return n;
  }
  // One measured room-placement kernel for voice, command bar and the keyboard form.
  // The host is the same geometric wall (never a parallel copy). The preview
  // represents the net floor polygon; the builder receives the reference-line
  // polygon so that it can reuse/split the existing wall without offset drift.
  function planAdjacentRoom(hostId, options = {}) {
    const reject = (reason,message) => ({ok:false,reason,message});
    const w = getWallById(hostId);
    if(wallsLocked)return reject("walls_locked","Sblocca prima i muri.");
    if(!w || w.wallType==="parapet" || w.arcGroupId)
      return reject("shared","Scegli una parete rettilinea, non un parapetto.");
    const v=Utils.wallVec(w);
    const depth=Number(options.depth), offset=Number(options.offset??0);
    const span=options.span==null?+v.len.toFixed(3):Number(options.span);
    const sideSign=options.sideSign===-1?-1:1;
    if(![depth,span,offset].every(Number.isFinite)||depth<.30||depth>200||span<.30||offset<0||span+offset>v.len+.001)
      return reject("span","Verifica il tratto disponibile e la profondità netta.");
    const a=offset,b=Math.min(v.len,offset+span);
    const cuts=[a,b].filter(x=>x>.001&&x<v.len-.001);
    if(cuts.some(x=>x<.09||v.len-x<.09))
      return reject("gap","Lascia almeno 9 cm di parete residua.");
    for(const o of (state.openings||[]).filter(o=>o.hostWallId===w.id)){
      // Preserve the actual position and dimensions of any hosted opening.
      // Split clamping needs 5 cm at the new wall end, not just no intersection.
      if(cuts.some(x=>x>o.distanceFromStart-.051&&x<o.distanceFromStart+o.width+.051))
        return reject("opening","Il limite del nuovo vano interseca o è troppo vicino a un'apertura.");
    }
    for(const el of (state.electrical||[]).filter(o=>o.hostWallId===w.id)){
      const radius=(el.L||.14)/2+.041;
      if(cuts.some(x=>Math.abs(x-el.distanceFromStart)<radius))
        return reject("device","Sposta il limite del vano: è troppo vicino a un elemento impiantistico.");
    }
    const ext = typeof options.isExternal==="boolean" ? options.isExternal :
      /balcon|terraz|loggi|patio|estern|portic|giardin|cortil/i.test((options.use||"")+" "+(options.code||""));
    const ref=Utils.getWallOffsets(w).ref;
    // Do not move an already surveyed face just because it becomes an internal
    // wall. Only an unmeasured inner-reference convention can reduce to 10 cm.
    const preserveHostThickness=ref!=="inner"||sideSign===-1||w.wallType==="partition";
    const th=(!ext&&!w.thicknessKnown&&!preserveHostThickness)?.10:Utils.getWallOffsets(w).th;
    const offsets=Utils.getWallOffsets({...w,thickness:th});
    const sign=-offsets.sIn*sideSign,nx=v.nx*sign,ny=v.ny*sign;
    const face=Math.abs(sideSign===1?offsets.dOut:offsets.dIn);
    const far=depth+face;
    const pt=(along,d)=>({x:w.x1+v.ux*along+nx*d,y:w.y1+v.uy*along+ny*d});
    const poly=[pt(a,0),pt(b,0),pt(b,far),pt(a,far)];
    const netPoly=[pt(a,face),pt(b,face),pt(b,far),pt(a,far)];
    const axes=[[v.ux,v.uy,a,b],[nx,ny,face,far]];
    const inside=(p)=>axes.every(([dx,dy,min,max])=>{
      const t=(p.x-w.x1)*dx+(p.y-w.y1)*dy;
      return t>min+.002&&t<max-.002;
    });
    function crosses(p,q, bounds=axes){
      let lo=0,hi=1;
      for(const [dx,dy,min,max] of bounds){
        const u=(p.x-w.x1)*dx+(p.y-w.y1)*dy,d=(q.x-p.x)*dx+(q.y-p.y)*dy;
        if(Math.abs(d)<1e-8){if(u<=min+.002||u>=max-.002)return false;continue}
        const r=(min+.002-u)/d,t=(max-.002-u)/d;
        lo=Math.max(lo,Math.min(r,t));hi=Math.min(hi,Math.max(r,t));
      }
      return hi>lo+1e-9;
    }
    const mid=pt((a+b)/2,face+depth/2);
    // Also detect a room fully contained in the candidate or partially
    // intersecting it; a center-only point-in-polygon test misses such cases.
    for(const r of state.rooms||[]){
      const p=r.poly||[];
      if(p.length<3)continue;
      if(Utils.pointInPoly(mid.x,mid.y,p)||p.some(inside)||p.some((q,i)=>crosses(q,p[(i+1)%p.length])))
        return reject("occupied","Spazio occupato. Tocca una parete libera o riduci il vano.");
    }
    const fullBounds=[[v.ux,v.uy,a,b],[nx,ny,0,far]];
    for(const other of state.walls){
      if(other.id===w.id)continue;
      if(crosses({x:other.x1,y:other.y1},{x:other.x2,y:other.y2},fullBounds))
        return reject("occupied","La nuova stanza attraversa una parete esistente.");
      const ov=Utils.wallVec(other);
      for(let i=0;i<4;i++){
        const p=poly[i],q=poly[(i+1)%4],len=Math.hypot(q.x-p.x,q.y-p.y);
        const ux=(q.x-p.x)/len,uy=(q.y-p.y)/len;
        if(Math.abs(ux*ov.ux+uy*ov.uy)<.99995)continue;
        const t1=(other.x1-p.x)*ux+(other.y1-p.y)*uy,t2=(other.x2-p.x)*ux+(other.y2-p.y)*uy;
        const overlap=Math.min(len,Math.max(t1,t2))-Math.max(0,Math.min(t1,t2));
        if(overlap<.15)continue;
        const d1=(other.x1-p.x)*(-uy)+(other.y1-p.y)*ux;
        const d2=(other.x2-p.x)*(-uy)+(other.y2-p.y)*ux;
        if(i===0&&Math.max(Math.abs(d1),Math.abs(d2))<=.002)
          return reject("shared","La parete selezionata ha un segmento sovrapposto: controlla il rilievo.");
        if(Math.max(Math.abs(d1),Math.abs(d2))<=.002)continue; // actual shared line
        // A room must not lay a duplicate wall over the material face of
        // another wall. Existing exact axes can be shared by the room builder.
        const othOff=Utils.getWallOffsets(other);
        const nDot=ov.nx*(-uy)+ov.ny*ux;
        const lo=Math.min(d1,d2)+Math.min(othOff.dIn*nDot,othOff.dOut*nDot);
        const hi=Math.max(d1,d2)+Math.max(othOff.dIn*nDot,othOff.dOut*nDot);
        if(lo<=.005&&hi>=-.005)
          return reject("near_wall","Un'altra parete è parallela e a contatto: scegli un allineamento senza doppioni.");
      }
    }
    return {ok:true,hostId,span:+(b-a).toFixed(3),depth,offset:a,sideSign,poly,netPoly,preserveHostThickness,isExternal:ext};
  }
  function addAdjacentRoom(hostId, options = {}) {
    const plan=planAdjacentRoom(hostId,options);
    if(!plan.ok)return plan;
    snapshot();
    const res=addRoomWithSharedWalls(plan.poly,{...options,hostId,preserveHostThickness:plan.preserveHostThickness,isExternal:plan.isExternal});
    return {...plan,...res};
  }

  function addRoomWithSharedWalls(rawPoly, opts = {}) {
    if (!Array.isArray(rawPoly) || rawPoly.length < 3) return null;
    let poly = rawPoly.map(p => ({ x: +Number(p.x).toFixed(3), y: +Number(p.y).toFixed(3) }));
    // 1. Guarantee Counter-Clockwise (CCW) winding so left normal points INWARD (innerSide: 1 extrudes OUTWARD)
    let area2 = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      area2 += a.x * b.y - b.x * a.y;
    }
    if (area2 < 0) poly.reverse();

    // 2. Snap any near-collinear edge of the new polygon cleanly onto an overlapping existing wall's reference line
    //    (prevents 2cm-32cm slivers when drawing adjacent to an existing wall's inner OR outer face!)
    if (!opts.hostId && state.walls.length) {
      const miterSnap = new Map();
      for (const w of state.walls) miterSnap.set(w.id, Utils.computeWallMiter(w, state.walls));
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const eLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (eLen < 0.15) continue;
        const eux = (b.x - a.x) / eLen, euy = (b.y - a.y) / eLen;
        let bestSnap = null;
        for (const w of state.walls) {
          const wv = Utils.wallVec(w);
          if (Math.abs(eux * wv.ux + euy * wv.uy) < 0.985) continue;
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const dRef = Math.abs((mx - w.x1) * wv.nx + (my - w.y1) * wv.ny);
          const m = miterSnap.get(w.id);
          const dExt = m ? Math.abs((mx - m.ext1.x) * wv.nx + (my - m.ext1.y) * wv.ny) : 99;
          const t1 = (w.x1 - a.x) * eux + (w.y1 - a.y) * euy;
          const t2 = (w.x2 - a.x) * eux + (w.y2 - a.y) * euy;
          const ov = Math.min(eLen, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2));
          if (ov < 0.25) continue;
          if (dRef < 0.22 || (w.wallType === "external" && dExt < 0.18)) {
            const score = Math.min(dRef, dExt);
            if (!bestSnap || score < bestSnap.score) bestSnap = { w, wv, score };
          }
        }
        if (bestSnap) {
          const { w, wv } = bestSnap;
          for (const pt of [a, b]) {
            const sOff = (pt.x - w.x1) * wv.nx + (pt.y - w.y1) * wv.ny;
            pt.x = +(pt.x - wv.nx * sOff).toFixed(3);
            pt.y = +(pt.y - wv.ny * sOff).toFixed(3);
          }
        }
      }
    }

    const rNum = opts.rNum || ((state.rooms || []).length + 1);
    const H = opts.H || state.roomHeight;
    const isExtRoom = typeof opts.isExternal === "boolean"
      ? opts.isExternal
      : /balcon|terraz|loggi|patio|estern|portic|giardin|cortil/i.test((opts.use || "") + " " + (opts.code || ""));
    let sharedCount = 0;
    const explicitEdgeBinds=[];

    // 3. Process each edge of the new CCW room: detect collinear overlaps with existing walls,
    //    split & convert ONLY the overlapping segment into a single shared 10 cm partition wall,
    //    and create new external walls ONLY along uncovered gaps!
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const dx = b.x - a.x, dy = b.y - a.y, eLen = Math.hypot(dx, dy);
      if (eLen < 0.10) continue;
      const ux = dx / eLen, uy = dy / eLen;
      const inNx = -uy, inNy = ux; // CCW inward normal into new room

      const covered = [];
      const edgeChoices=[];
      const candidates = [...state.walls];
      for (const w of candidates) {
        const wv = Utils.wallVec(w);
        if (Math.abs(ux * wv.ux + uy * wv.uy) < (opts.hostId ? .99995 : .985)) continue;
        const dPerp = Math.abs((w.x1 - a.x) * (-uy) + (w.y1 - a.y) * ux);
        if (dPerp > (opts.hostId ? .002 : 0.14) || (opts.hostId && Math.abs((w.x2-a.x)*(-uy)+(w.y2-a.y)*ux)>.002)) continue;
        const t1 = (w.x1 - a.x) * ux + (w.y1 - a.y) * uy;
        const t2 = (w.x2 - a.x) * ux + (w.y2 - a.y) * uy;
        const tMin = Math.min(t1, t2), tMax = Math.max(t1, t2);
        const ovA = Math.max(0, tMin), ovB = Math.min(eLen, tMax);
        if (ovB - ovA < 0.15) continue;

        const pA = { x: a.x + ux * ovA, y: a.y + uy * ovA };
        const pB = { x: a.x + ux * ovB, y: a.y + uy * ovB };
        const s1 = (pA.x - w.x1) * wv.ux + (pA.y - w.y1) * wv.uy;
        const s2 = (pB.x - w.x1) * wv.ux + (pB.y - w.y1) * wv.uy;
        const sA = Utils.clamp(Math.min(s1, s2), 0, wv.len);
        const sB = Utils.clamp(Math.max(s1, s2), 0, wv.len);
        if (sB - sA < 0.15) continue;

        const wHadOverhang = (sA > 0.08) || (sB < wv.len - 0.08);
        const edgeHasOverhang = (ovA > 0.08) || (ovB < eLen - 0.08);

        if (sB < wv.len - 0.08) splitWallByDistance(w, sB);
        let sharedW = w;
        if (sA > 0.08) {
          const midW = splitWallByDistance(w, sA);
          if (midW) sharedW = midW;
        }
        if (!isExtRoom && sharedW.wallType !== "parapet") {
          sharedW.wallType = "partition";
          const preserveThickness=opts.hostId===w.id && opts.preserveHostThickness;
          if(!sharedW.thicknessKnown&&!preserveThickness) sharedW.thickness = 0.10;
          sharedW.ifcClass = "IfcWall";
          if(!sharedW.thicknessKnown&&!preserveThickness) sharedW.stratigraphy = "Tramezzo condiviso 10 cm";
          if (edgeHasOverhang && !wHadOverhang && opts.hostId!==w.id) {
            const sv = Utils.wallVec(sharedW);
            const dotN = sv.nx * inNx + sv.ny * inNy;
            sharedW.innerSide = dotN >= 0 ? 1 : -1;
          }
        }
        sharedCount++;
        covered.push([ovA, ovB]);
        const sv=Utils.wallVec(sharedW);
        edgeChoices.push({wallId:sharedW.id,face:(sv.nx*inNx+sv.ny*inNy)*(sharedW.innerSide||1)>=0?"inner":"outer",len:ovB-ovA,host:opts.hostId===w.id});
      }

      covered.sort((u, v) => u[0] - v[0]);
      const merged = [];
      for (const iv of covered) {
        if (!merged.length || iv[0] > merged[merged.length - 1][1] + 0.02) merged.push([...iv]);
        else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], iv[1]);
      }
      const gaps = [];
      let cur = 0;
      for (const [c0, c1] of merged) {
        if (c0 - cur >= 0.08) gaps.push([cur, c0]);
        cur = Math.max(cur, c1);
      }
      if (eLen - cur >= 0.08) gaps.push([cur, eLen]);

      let baseIndex=i+1;
      while(wallCodeTaken(`${rNum}.${baseIndex}`))baseIndex++;
      const baseCode=`${rNum}.${baseIndex}`;
      gaps.forEach(([g0, g1], gi) => {
        const wc = gaps.length > 1 ? `${baseCode}${String.fromCharCode(97 + gi)}` : baseCode;
        const id=Utils.uid("w");
        edgeChoices.push({wallId:id,face:"inner",len:g1-g0,host:false});
        state.walls.push({
          id, wallCode: wc, globalId: Utils.ifcGuid(),
          ifcClass: isExtRoom ? "IfcRailing" : "IfcWall",
          x1: +(a.x + ux * g0).toFixed(3), y1: +(a.y + uy * g0).toFixed(3),
          x2: +(a.x + ux * g1).toFixed(3), y2: +(a.y + uy * g1).toFixed(3),
          thickness: isExtRoom ? 0.12 : 0.30,
          height: isExtRoom ? 1.00 : H,
          wallType: isExtRoom ? "parapet" : "external",
          railingType: isExtRoom ? "muratura" : undefined,
          thicknessKnown: false,
          thicknessSource: "assumed",
          dimSource: "observed",
          stratigraphy: isExtRoom ? "Parapetto H=1,00 m" : "Muratura esterna 30 cm (spessore convenzionale)",
          innerSide: 1
        });
      });
      const binding=edgeChoices.sort((a,b)=>Number(b.host)-Number(a.host)||b.len-a.len)[0];
      explicitEdgeBinds[i]=binding?{wallId:binding.wallId,face:binding.face}:null;
    }

    const newRm = {
      id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
      code: (() => {
        const req = String(opts.code || "").trim();
        const dup = req && (state.rooms || []).some(r => String(r.code || "").toLowerCase() === req.toLowerCase());
        const n = dup ? nextRoomNumber() : (rNum || nextRoomNumber());
        return (req && !dup) ? req : `VANO ${String(n).padStart(2, "0")}`;
      })(),
      use: opts.use || "Locale",
      isExternal: isExtRoom,
      floorMat: opts.mat || (isExtRoom ? "cotto" : /cucin|bagno|w\.?c/i.test(opts.use||"")?"ceramica":/disimp|corrido|scala/i.test(opts.use||"")?"marmo":"parquet"),
      height: H,
      poly
    };
    if(opts.hostId)newRm.edgeBinds=explicitEdgeBinds;
    state.rooms.push(newRm);
    // Existing room bindings on unchanged reference lines remain valid after
    // a collinear split; do not rebind unrelated rooms to nearby new walls.
    bindRoomVerticesToWalls(!opts.hostId);
    syncRoomsFromWalls();
    return { room: newRm, sharedCount };
  }

  function setWallReferenceLine(wallId, newRef, keepPosition = true) {
    const w = getWallById(wallId);
    if (!w || !["inner", "center", "outer"].includes(newRef)) return false;
    const oldRef = w.referenceLine || "inner";
    if (oldRef === newRef) return true;
    const v = Utils.wallVec(w);
    const oldOff = Utils.getWallOffsets(w);
    w.referenceLine = newRef;
    const newOff = Utils.getWallOffsets(w);
    if (keepPosition) {
      const shift = oldOff.dMid - newOff.dMid;
      w.x1 = +(w.x1 + v.nx * shift).toFixed(3);
      w.y1 = +(w.y1 + v.ny * shift).toFixed(3);
      w.x2 = +(w.x2 + v.nx * shift).toFixed(3);
      w.y2 = +(w.y2 + v.ny * shift).toFixed(3);
    }
    syncRoomsFromWalls();
    return true;
  }

  function cycleSelectedWallReferenceLine() {
    const obj = getSelectedObj();
    if (!selected || (selected.type !== "wall" && selected.type !== "wall_endpoint") || !obj) return;
    const order = ["inner", "center", "outer"];
    const cur = obj.referenceLine || "inner";
    const nxt = order[(order.indexOf(cur) + 1) % order.length];
    snapshot();
    setWallReferenceLine(obj.id, nxt, true);
    emit("wall_refline");
    const lbls = { inner: "Filo Interno", center: "Asse Centrale", outer: "Filo Esterno" };
    Utils.toast(`📏 Filo Fisso parete ${obj.wallCode || ""}: ${lbls[nxt]}`);
  }

  function addArcWall(p1, p2, pMid, opts = {}) {
    if (!p1 || !p2 || !pMid) return [];
    const chord = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (chord < 0.25) return [];
    const ax = p1.x, ay = p1.y, bx = pMid.x, by = pMid.y, cx = p2.x, cy = p2.y;
    const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    const pts = [];
    if (Math.abs(D) < 1e-4) {
      pts.push({ x: +ax.toFixed(3), y: +ay.toFixed(3) }, { x: +cx.toFixed(3), y: +cy.toFixed(3) });
    } else {
      const ux = ((ax*ax + ay*ay)*(by - cy) + (bx*bx + by*by)*(cy - ay) + (cx*cx + cy*cy)*(ay - by)) / D;
      const uy = ((ax*ax + ay*ay)*(cx - bx) + (bx*bx + by*by)*(ax - cx) + (cx*cx + cy*cy)*(bx - ax)) / D;
      const R = Math.hypot(ax - ux, ay - uy);
      if (!Number.isFinite(R) || R > 80 || R < 0.15) {
        pts.push({ x: +ax.toFixed(3), y: +ay.toFixed(3) }, { x: +cx.toFixed(3), y: +cy.toFixed(3) });
      } else {
        let a1 = Math.atan2(ay - uy, ax - ux);
        let aM = Math.atan2(by - uy, bx - ux);
        let a2 = Math.atan2(cy - uy, cx - ux);
        const norm = (a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const d12ccw = norm(a2 - a1), d1Mccw = norm(aM - a1);
        const ccw = d1Mccw <= d12ccw;
        const sweep = ccw ? d12ccw : -(Math.PI * 2 - d12ccw);
        const arcLen = Math.abs(sweep) * R;
        const nSegs = Utils.clamp(Math.round(Math.max(4, Math.min(12, Math.abs(sweep) / (Math.PI / 10), arcLen / 0.30))), 2, 12);
        for (let i = 0; i <= nSegs; i++) {
          const ang = a1 + sweep * (i / nSegs);
          pts.push({ x: +(ux + Math.cos(ang) * R).toFixed(3), y: +(uy + Math.sin(ang) * R).toFixed(3) });
        }
      }
    }
    const wallType = opts.wallType || "external";
    const thickness = opts.thickness || (wallType === "partition" ? 0.10 : (wallType === "boundary" ? 0.15 : 0.30));
    const refLine = ["inner", "center", "outer"].includes(opts.referenceLine) ? opts.referenceLine : "inner";
    const innerSide = opts.innerSide === -1 ? -1 : 1;
    const height = opts.height || state.roomHeight;
    const arcGroupId = Utils.uid("arc");
    const pref = Math.max(1, (state.rooms && state.rooms.length) ? state.rooms.length : 1);
    let idx = 1;
    while (wallCodeTaken(`${pref}.${idx}`)) idx++;
    const baseCode = `${pref}.${idx}`;
    const created = [];
    snapshot();
    state.isDemo = false;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 0.08) continue;
      const nw = {
        id: Utils.uid("w"),
        wallCode: pts.length > 2 ? `${baseCode}${(i<26?String.fromCharCode(97+i):"-"+(i+1))}` : baseCode,
        parentWallCode: baseCode,
        arcGroupId,
        globalId: Utils.ifcGuid(),
        ifcClass: "IfcWall",
        x1: a.x, y1: a.y, x2: b.x, y2: b.y,
        thickness, height, wallType,
        thermalBoundary: wallType === "boundary" ? "unknown" : (wallType === "partition" ? "heated_adjacent" : "exterior"),
        thicknessKnown: wallType !== "boundary",
        thicknessSource: wallType === "boundary" ? "assumed" : "observed",
        dimSource: "observed",
        stratigraphy: wallType === "partition" ? "Tramezzo curvo 10 cm" : (wallType === "boundary" ? "Muro confine curvo" : `Muratura curva ${Math.round(thickness*100)} cm`),
        innerSide, referenceLine: refLine
      };
      state.walls.push(nw);
      created.push(nw);
    }
    bindRoomVerticesToWalls(false);
    syncRoomsFromWalls();
    emit("wall_arc_add");
    return created;
  }

  // Only discount a physical partition where an end of this run meets its far face.
  // Never infer a deduction from an arbitrary shorter edge in an unrelated room.
  function clearWallLength(w) {
    const raw=Utils.wallVec(w).len;
    for(const rm of state.rooms){
      const edges=rm.edgeBinds||[],i=edges.findIndex(e=>e?.wallId===w.id);
      if(i<0||edges.length!==rm.poly.length)continue;
      const a=rm.poly[i],b=rm.poly[(i+1)%edges.length],clear=Utils.dist2D(a,b);
      const ends=[edges[(i+edges.length-1)%edges.length],edges[(i+1)%edges.length]];
      let inset=0;
      for(const end of ends){
        const host=end&&getWallById(end.wallId);
        if(host?.wallType==="partition"&&end.face==="outer")inset+=host.thickness;
      }
      if(inset>0&&Math.abs(raw-clear-inset)<.002)return +clear.toFixed(3);
    }
    return Utils.getWallClearSpan(w,state.walls).clearLen;
  }
  function setWallLengthTopology(wallId, newLen) {
    if(wallsLocked)return false;
    const w = getWallById(wallId);
    if (!w || !Number.isFinite(newLen) || newLen < 0.25) return false;
    const v = Utils.wallVec(w);
    if (v.len < 0.001) return false;
    newLen+=v.len-clearWallLength(w);
    // Follow every collinear piece of the return wall, including T junctions.
    // Evaluate both anchors from the same immutable geometry. Prefer the side
    // that changes fewer neighbouring walls. Preserve start on equal cost.
    function proposal(end) {
      const dx = (end===2?1:-1)*(newLen-v.len)*v.ux;
      const dy = (end===2?1:-1)*(newLen-v.len)*v.uy;
      const nodes = [{x:w['x'+end],y:w['y'+end]}];
      const touches = (o,k) => nodes.some(p=>Math.hypot(o['x'+k]-p.x,o['y'+k]-p.y)<0.002);
      let grew;
      do {
        grew=false;
        for (const o of state.walls) {
          if (o===w) continue;
          const u=Utils.wallVec(o);
          if (Math.abs(u.ux*v.ux+u.uy*v.uy)>Math.min(.005,.0001+.002/Math.min(v.len,u.len))) continue;
          const a=touches(o,1),b=touches(o,2);
          if (a===b) continue;
          nodes.push(a?{x:o.x2,y:o.y2}:{x:o.x1,y:o.y1});
          grew=true;
        }
      } while(grew);
      if(touches(w,3-end)) return null;
      const changes=[];
      for(const o of state.walls){
        const a=touches(o,1),b=touches(o,2);
        if(!a&&!b) continue;
        const next={};
        for(const k of [1,2]){
          const move=k===1?a:b;
          next['x'+k]=+(o['x'+k]+(move?dx:0)).toFixed(3);
          next['y'+k]=+(o['y'+k]+(move?dy:0)).toFixed(3);
        }
        const u=Utils.wallVec(o), nv=Utils.wallVec(next);
        if(nv.len<Math.min(0.05,u.len)-0.001 || nv.ux*u.ux+nv.uy*u.uy<=0) return null;
        // Project the original jamb onto the new wall. Pure translation keeps its offset.
        const offsets=[];
        for(const op of state.openings.filter(x=>x.hostWallId===o.id)){
          const d=a&&!b ? (o.x1+u.ux*op.distanceFromStart-next.x1)*nv.ux+
                           (o.y1+u.uy*op.distanceFromStart-next.y1)*nv.uy : op.distanceFromStart;
          if(!Number.isFinite(d)||d<.05-1e-6||d+op.width>nv.len-.05+1e-6)return null;
          offsets.push({op,d});
        }
        changes.push({o,next,offsets});
      }
      return changes;
    }
    const a=proposal(2), b=proposal(1);
    const chosen=(!a || (b && b.length<a.length))?b:a;
    if(!chosen){Utils.toast("Misura incompatibile con pareti o infissi. Controlla la pianta.");return false;}
    snapshot();
    bindRoomVerticesToWalls(false);
    for(const {o,next,offsets} of chosen){
      Object.assign(o,next);
      for(const {op,d} of offsets)op.distanceFromStart=d;
    }
    syncRoomsFromWalls();
    return true;
  }

  let wallDragCluster = null;
  function beginWallDrag(wallId) {
    const w = getWallById(wallId); if (!w) { wallDragCluster = null; return; }
    bindRoomVerticesToWalls(false);
    const ox1 = w.x1, oy1 = w.y1, ox2 = w.x2, oy2 = w.y2, v = Utils.wallVec(w);
    const attachedEnds = [], attachedRoomPts = [];
    const eps = 0.14;
    for (const o of state.walls) {
      if (o.id === w.id) continue;
      const pr1 = Utils.projectPointOnSegment(o.x1, o.y1, ox1, oy1, ox2, oy2);
      const pr2 = Utils.projectPointOnSegment(o.x2, o.y2, ox1, oy1, ox2, oy2);
      const ov = Utils.wallVec(o);
      const parallel = Math.abs(v.ux * ov.ux + v.uy * ov.uy) > 0.95;
      if (!parallel) {
        if (pr1.dist < eps) attachedEnds.push({ w: o, endIdx: 1 });
        if (pr2.dist < eps) attachedEnds.push({ w: o, endIdx: 2 });
      }
    }
    // Room polylines are synced via edgeBinds in syncRoomsFromWalls() so moving a wall pulls both vertices of its own room(s) without distorting adjacent rooms.
    wallDragCluster = { w, nx: v.nx, ny: v.ny, attachedEnds, attachedRoomPts, geometry:facadeDrag(w,attachedEnds) };
  }
  // A return appears only where two aligned façades end on the same divider.
  // Cache the starting geometry once. All subsequent frames are absolute,
  // so repeated reversals of the gesture do not introduce new wall segments.
  function facadeDrag(w,ends) {
    const ref={...w}, dir=Utils.wallVec(ref);
    const clone=items=>items.map(o=>({item:o,base:{...o}}));
    const base=clone([...new Set(ends.map(a=>a.w))].filter(o=>o!==w));
    const links=[];
    if(w.wallType==="external"&&!w.arcGroupId) for(const end of [1,2]){
      const x=w['x'+end],y=w['y'+end];
      const at=(a,k)=>Math.hypot(a['x'+k]-x,a['y'+k]-y)<.003;
      const back=state.walls.find(a=>{
        if(a===w||a.wallType!=='external'||a.arcGroupId)return false;
        const u=Utils.wallVec(a);
        return Math.abs(u.ux*dir.ux+u.uy*dir.uy)>.99999 &&
          [1,2].some(k=>at(a,k)&&(a['x'+(3-k)]-x)* (w['x'+(3-end)]-x)+(a['y'+(3-k)]-y)*(w['y'+(3-end)]-y)<0);
      });
      if(!back)continue;
      for(const {item:part,base:old} of base){
        if(part.wallType!=='partition'||part.arcGroupId)continue;
        const v=Utils.wallVec(part),k=at(part,1)?1:at(part,2)?2:0;
        if(!k||Math.abs(dir.ux*v.ux+dir.uy*v.uy)>.002)continue;
        const name=old.parentWallCode||old.wallCode||'1.1';
        let j=0;
        const next=()=>{let code;do{code=name+(j<26?String.fromCharCode(97+j):'-'+(j+1));j++}
          while(state.walls.some(p=>p.wallCode===code)||links.some(t=>t.newWall.wallCode===code));return code};
        const code=old.parentWallCode?old.wallCode:next();
        const newWall={id:Utils.uid('w'),globalId:Utils.ifcGuid(),parentWallCode:name,wallCode:next(),
          ifcClass:'IfcWall',wallType:'external',height:w.height,thermalBoundary:'exterior',
          thickness:.30,thicknessKnown:true,thicknessSource:'assumed',dimSource:'calculated',
          referenceLine:'inner',verifiedState:'to_verify',stratigraphy:'Muratura esterna 30 cm (spessore convenzionale)',
          facadeReturn:true,returnHost:w.id,returnDivider:part.id,returnEnd:k,returnCode:old.wallCode};
        links.push({part,old,k,end,x,y,v,code,newWall});break;
      }
    }
    // Re-grabbing a stepped façade must not create another divider. A
    // pristine return can be closed again. Never remove a measured return,
    // a user-assigned construction, or a wall hosting another element.
    if(w.wallType==='external')for(const {item:newWall} of base.slice()){
      if(!newWall.facadeReturn || newWall.returnHost!==w.id ||
          newWall.thickness!==.30 || newWall.thicknessSource!=='assumed' ||
          newWall.stratigraphy!=='Muratura esterna 30 cm (spessore convenzionale)' ||
          newWall.layers?.length || newWall.uDeclared ||
          state.openings.concat(state.electrical).some(a=>a.hostWallId===newWall.id))continue;
      const part=getWallById(newWall.returnDivider),k=newWall.returnEnd;
      if(!part || ![1,2].includes(k)||part.wallType!=='partition'||!part.parentWallCode||
          part.parentWallCode!==newWall.parentWallCode || links.some(t=>t.part===part))continue;
      const v=Utils.wallVec(part),d=Utils.wallVec(newWall);
      if(Math.abs(dir.ux*v.ux+dir.uy*v.uy)>.002||Math.abs(d.ux*v.ux+d.uy*v.uy)<.99999)continue;
      const end=[1,2].find(i=>[1,2].some(j=>Math.hypot(w['x'+i]-newWall['x'+j],w['y'+i]-newWall['y'+j])<.155));
      if(!end)continue;
      const far=[1,2].sort((a,b)=>Math.hypot(newWall['x'+b]-w['x'+end],newWall['y'+b]-w['y'+end])-Math.hypot(newWall['x'+a]-w['x'+end],newWall['y'+a]-w['y'+end]))[0];
      const bias=(w['x'+end]-newWall['x'+far])*dir.nx+(w['y'+end]-newWall['y'+far])*dir.ny;
      const x=+(w['x'+end]-bias*dir.nx).toFixed(3),y=+(w['y'+end]-bias*dir.ny).toFixed(3);
      if(!state.walls.some(a=>a!==w&&a!==newWall&&a.wallType==='external'&&
          [1,2].some(i=>Math.hypot(a['x'+i]-x,a['y'+i]-y)<.003)))continue;
      if(Math.min(Math.hypot(part['x'+k]-x,part['y'+k]-y),
          Math.hypot(part['x'+k]-w['x'+end],part['y'+k]-w['y'+end]))>.003)continue;
      const idx=base.findIndex(q=>q.item===newWall);
      base.splice(idx,1);
      if(!base.some(q=>q.item===part))base.push({item:part,base:{...part}});
      links.push({part,k,end,x,y,v,code:part.wallCode,newWall,bias,existing:true});
    }
    const hosted=clone([...state.openings,...state.electrical].filter(o=>base.some(b=>b.item.id===o.hostWallId)));

    return {ref,dir,base,hosted,links,offset:0};
  }
  function updateReturns(cl,delta){
    const {w,attachedEnds,geometry:g}=cl;
    const {ref,base,hosted,links}=g;
    const round=n=>+n.toFixed(3);
    const dist=g.offset+delta, dx=round(cl.nx*dist),dy=round(cl.ny*dist);
    const proposals=new Map(base.map(b=>[b.item,{...b.base}]));
    for(const {w:a,endIdx:k} of attachedEnds){
      const o=proposals.get(a);if(!o)continue;
      const original=base.find(b=>b.item===a).base;
      o['x'+k]=round(original['x'+k]+dx);
      o['y'+k]=round(original['y'+k]+dy);
    }
    const nextLinks=[];
    for(const link of links){
      const {part,k,end,v,x,y,newWall,code}=link;
      const p=proposals.get(part);
      const along=dist+(link.bias||0);
      const rx=round(cl.nx*along),ry=round(cl.ny*along);
      const shift=(rx*v.ux+ry*v.uy)*(k===1?1:-1);
      const movedLonger=shift<0;
      p['x'+k]=movedLonger?x:round(x+rx);p['y'+k]=movedLonger?y:round(y+ry);
      if(Math.abs(shift)<=.002){
        p.wallCode=newWall.returnCode||newWall.parentWallCode;
        if(p.wallCode===newWall.parentWallCode)delete p.parentWallCode;
      }
      const visible=Math.abs(shift)>.002;
      if(visible){
        p.wallCode=code;p.parentWallCode=newWall.parentWallCode;
        const inside=Math.sign((ref['x'+(3-end)]-x)*v.nx+(ref['y'+(3-end)]-y)*v.ny)*(movedLonger?1:-1);
        // Follow the finished face on the side of the deeper room, including
        // when the second room is on the other side of a 10 cm partition.
        const off=Utils.getWallOffsets(part),n=inside===off.sIn?off.dIn:off.dOut;
        const a={x:round(x+v.nx*n),y:round(y+v.ny*n)},b={x:round(a.x+rx),y:round(a.y+ry)};
        const [u,t]=(k===1)===movedLonger?[b,a]:[a,b];
        nextLinks.push({newWall,x1:u.x,y1:u.y,x2:t.x,y2:t.y,innerSide:inside});
      }
    }
    const offsets=[];
    for(const {item,base:old} of base){
      const n=proposals.get(item),v=Utils.wallVec(n),ov=Utils.wallVec(old);
      if(v.len<Math.min(.10,ov.len)-.0001||v.ux*ov.ux+v.uy*ov.uy<=0)return false;
      const along=(old.x1-n.x1)*v.ux+(old.y1-n.y1)*v.uy;
      for(const h of hosted.filter(h=>h.base.hostWallId===item.id)){
        const d=round((h.base.distanceFromStart||0)+along);
        const guard=h.base.width ? .05 : 0;
        if(d<guard-.0005||d+(h.base.width||0)>v.len-guard+.0005)return false;
        offsets.push([h.item,d]);
      }
    }
    for(const k of [1,2]){w['x'+k]=round(ref['x'+k]+dx);w['y'+k]=round(ref['y'+k]+dy)}
    for(const [a,n] of proposals){Object.assign(a,n);if(!n.parentWallCode)delete a.parentWallCode}
    for(const [o,d] of offsets)o.distanceFromStart=d;
    for(const {newWall} of links){
      const i=state.walls.indexOf(newWall),n=nextLinks.find(t=>t.newWall===newWall);
      if(n){
        const {x1,y1,x2,y2,innerSide}=n;
        Object.assign(newWall,{x1,y1,x2,y2,innerSide});
        if(i<0)state.walls.push(newWall)
      }else if(i>=0)state.walls.splice(i,1)
    }
    g.offset=dist;return true;
  }
  function endWallDrag() {
    const cl=wallDragCluster;wallDragCluster=null;multiWallCluster=null;
    if(!cl||!state.walls.includes(cl.w))return;
    const g=cl.geometry;
    if(!g)return;
    const built=g.links.filter(t=>state.walls.includes(t.newWall));
    if(built.some(t=>Utils.wallVec(t.newWall).len<.0999)){
      updateReturns(cl,-g.offset);syncRoomsFromWalls();emit("move");
      Utils.toast("Rientranza inferiore a 10 cm. Movimento annullato.");return;
    }
    if(g.links.length){
      syncRoomsFromWalls();emit("facade_step");
      if(!built.length){if(g.links.some(t=>t.existing))Utils.toast("Facciate riallineate");return}
      if(built.every(t=>t.existing))return;
      Utils.toast(built.map(({newWall:w})=>w.wallCode+' · esterno 30 cm').join(' / ')+' · spessore da verificare',2300)
    }
  }

  let multiWallCluster = null;
  function beginMultiWallDrag(wallIds) {
    const ids = new Set(wallIds);
    const selWalls = state.walls.filter(w => ids.has(w.id));
    if (!selWalls.length) { multiWallCluster = null; return; }
    bindRoomVerticesToWalls(false);
    const attachedEnds = [];
    const eps = 0.14;
    for (const o of state.walls) {
      if (ids.has(o.id)) continue;
      let t1 = false, t2 = false;
      for (const sw of selWalls) {
        const sv = Utils.wallVec(sw), ov = Utils.wallVec(o);
        const parallel = Math.abs(sv.ux * ov.ux + sv.uy * ov.uy) > 0.95;
        if (parallel) continue;
        if (!t1 && Utils.projectPointOnSegment(o.x1, o.y1, sw.x1, sw.y1, sw.x2, sw.y2).dist < eps) { attachedEnds.push({ w: o, endIdx: 1 }); t1 = true; }
        if (!t2 && Utils.projectPointOnSegment(o.x2, o.y2, sw.x1, sw.y1, sw.x2, sw.y2).dist < eps) { attachedEnds.push({ w: o, endIdx: 2 }); t2 = true; }
      }
    }
    multiWallCluster = { selWalls, attachedEnds, axisLock: null, accX: 0, accY: 0 };
  }
  function stretchMultiWalls(dwx, dwy) {
    if (!multiWallCluster) beginMultiWallDrag(selectedWallIds);
    const cl = multiWallCluster;
    if (!cl || !cl.selWalls.length) return;
    cl.accX += dwx; cl.accY += dwy;
    if (!cl.axisLock && Math.hypot(cl.accX, cl.accY) > 0.025) {
      cl.axisLock = Math.abs(cl.accX) >= Math.abs(cl.accY) ? "x" : "y";
    }
    const dx = cl.axisLock === "y" ? 0 : +dwx.toFixed(4);
    const dy = cl.axisLock === "x" ? 0 : +dwy.toFixed(4);
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
    for (const w of cl.selWalls) {
      w.x1 = +(w.x1 + dx).toFixed(3); w.y1 = +(w.y1 + dy).toFixed(3);
      w.x2 = +(w.x2 + dx).toFixed(3); w.y2 = +(w.y2 + dy).toFixed(3);
    }
    for (const item of cl.attachedEnds) {
      if (item.endIdx === 1) { item.w.x1 = +(item.w.x1 + dx).toFixed(3); item.w.y1 = +(item.w.y1 + dy).toFixed(3); }
      else { item.w.x2 = +(item.w.x2 + dx).toFixed(3); item.w.y2 = +(item.w.y2 + dy).toFixed(3); }
    }
    syncRoomsFromWalls();
  }
  function straightenWall90(wallId) {
    const w = getWallById(wallId); if (!w) return;
    if (wallsLocked) return Utils.toast("🔒 Muri bloccati! Sblocca i muri prima di raddrizzare.");
    const v = Utils.wallVec(w), rawDeg = ((v.angle * 180 / Math.PI) % 360 + 360) % 360;
    const targetDeg = Math.round(rawDeg / 90) * 90;
    const rad = targetDeg * Math.PI / 180;
    snapshot();
    bindRoomVerticesToWalls(false);
    const oldX2 = w.x2, oldY2 = w.y2;
    const nx2 = +(w.x1 + Math.cos(rad) * v.len).toFixed(3);
    const ny2 = +(w.y1 + Math.sin(rad) * v.len).toFixed(3);
    const eps = 0.12;
    for (const o of state.walls) {
      if (o.id === w.id) continue;
      if (Math.hypot(o.x1 - oldX2, o.y1 - oldY2) < eps) { o.x1 = nx2; o.y1 = ny2; }
      if (Math.hypot(o.x2 - oldX2, o.y2 - oldY2) < eps) { o.x2 = nx2; o.y2 = ny2; }
    }
    w.x2 = nx2; w.y2 = ny2;
    syncRoomsFromWalls();
    emit("straighten_90");
    Utils.toast(`📐 Parete ${w.wallCode || ""} raddrizzata a ${((targetDeg%360)+360)%360}°!`);
  }
  function setApartmentHeight(newH, onlyRoomId = null) {
    const H = Utils.clamp(+Number(newH).toFixed(2), 1.80, 6.00);
    snapshot();
    if (onlyRoomId) {
      const rm = (state.rooms || []).find(r => r.id === onlyRoomId);
      if (rm) rm.height = H;
      emit("room_height");
      Utils.toast(`↕ Altezza ${rm ? rm.code : "vano"} aggiornata a ${H.toFixed(2)} m`);
      return;
    }
    state.roomHeight = H;
    for (const w of state.walls) { if (w.wallType !== "parapet") w.height = H; }
    for (const rm of (state.rooms || [])) { rm.height = H; }
    for (const el of (state.electrical || [])) {
      if (el.kind === "ceiling_light" || el.kind === "ril_fumo" || el.kind === "sprinkler") el.zElevation = H;
    }
    emit("apt_height");
    Utils.toast(`↕ Altezza appartamento aggiornata a ${H.toFixed(2)} m!`);
  }
  function startJoinPickMode() {
    if (selectedWallIds.size === 2) return joinSelectedWalls();
    if (selected && (selected.type === "wall" || selected.type === "wall_endpoint")) {
      selectedWallIds.clear();
      selectedWallIds.add(selected.id);
    }
    if (selectedWallIds.size !== 1) return Utils.toast("Seleziona prima il 1° muro da collegare");
    joinPickMode = true;
    multiWallMode = true;
    listeners.forEach(fn => fn(state, selected, "multiwall"));
    Utils.toast("🔗 Tocca ora il 2° muro per collegarli all'intersezione!", 2800);
    return true;
  }
  function cancelJoinPickMode() {
    joinPickMode = false;
    toggleMultiWallMode(false);
  }
  function toggleMultiWallMode(forceVal = null) {
    multiWallMode = forceVal !== null ? !!forceVal : !multiWallMode;
    if (!multiWallMode) joinPickMode = false;
    if (multiWallMode && selected && (selected.type === "wall" || selected.type === "wall_endpoint")) {
      selectedWallIds.add(selected.id);
    } else if (!multiWallMode) {
      selectedWallIds.clear();
      if (selected && (selected.type === "wall" || selected.type === "wall_endpoint")) selectedWallIds.add(selected.id);
    }
    listeners.forEach(fn => fn(state, selected, "multiwall"));
    if (multiWallMode && !joinPickMode) Utils.toast("🧱 Multi-muro ATTIVO: tocca altri muri adiacenti e trascina per stretch lineare!");
    return multiWallMode;
  }
  function toggleWallInMulti(wallId) {
    if(furnitureMode)return;
    if(!getWallById(wallId))return;
    inspectorOpen=false;
    for(const id of selectedWallIds)if(!getWallById(id))selectedWallIds.delete(id);
    if (selectedWallIds.has(wallId)) {
      if (selectedWallIds.size > 1) {
        selectedWallIds.delete(wallId);
        const remId = [...selectedWallIds][selectedWallIds.size - 1];
        selected = remId ? { type: "wall", id: remId } : null;
      } else {
        selectedWallIds.delete(wallId);
        selected = null;
      }
    } else {
      selectedWallIds.add(wallId);
      selected = { type: "wall", id: wallId };
    }
    if(!selectedWallIds.size){joinPickMode=false;multiWallMode=false}
    else if(!joinPickMode)multiWallMode=selectedWallIds.size>1;
    if (joinPickMode && selectedWallIds.size === 2) {
      joinPickMode = false;
      joinSelectedWalls();
      return;
    }
    listeners.forEach(fn => fn(state, selected, "multiwall"));
  }
  function joinSelectedWalls() {
    const ids = [...selectedWallIds].filter(id => !!getWallById(id));
    if (ids.length !== 2) {
      Utils.toast("⚠️ Seleziona esattamente 2 muri per unire i vertici (attuali: " + ids.length + ")");
      return false;
    }
    if(wallsLocked){Utils.toast("Sblocca prima i muri");return false}
    const originals=ids.map(getWallById),[wA,wB]=originals.map(w=>({...w}));
    function commit10(){
      const updates=[];
      for(const [idx,draft] of [wA,wB].entries()){
        const src=originals[idx],vec=Utils.wallVec(draft),old=Utils.wallVec(src);
        if(vec.len<.08||vec.ux*old.ux+vec.uy*old.uy<.99){Utils.toast("Il raccordo invertirebbe o inclinerebbe il muro");return false}
        for(const e of [1,2]){
          const x=src["x"+e],y=src["y"+e];
          if(Math.hypot(x-draft["x"+e],y-draft["y"+e])>.003&&state.walls.some(w=>!ids.includes(w.id)&&[1,2].some(j=>Math.hypot(w["x"+j]-x,w["y"+j]-y)<.003))){
            Utils.toast("Estremo già vincolato a un altro muro");return false
          }
        }
        const offset=(src.x1-draft.x1)*vec.ux+(src.y1-draft.y1)*vec.uy;
        for(const a of [...state.openings,...(state.electrical||[])]){
          if(a.hostWallId!==src.id)continue;
          const p=Number(a.distanceFromStart)+offset,span=state.openings.includes(a)?a.width:0;
          if(!Number.isFinite(p)||p<-.001||p+span>vec.len+.001){Utils.toast("Raccordo annullato. Interferenza con un infisso o impianto.");return false}
          updates.push([a,+Math.max(0,p).toFixed(4)]);
        }
      }
      snapshot();bindRoomVerticesToWalls(false);
      [wA,wB].forEach((w,i)=>Object.assign(originals[i],w));
      for(const [a,d] of updates)a.distanceFromStart=d;
      syncRoomsFromWalls ();return true
    }
    const vA = Utils.wallVec(wA), vB = Utils.wallVec(wB);
    const cross = vA.ux * vB.uy - vA.uy * vB.ux;


    if (Math.abs(cross) > 0.08) {
      // Non-parallel walls: exact mathematical intersection I
      const I = Utils.lineIntersect(wA.x1, wA.y1, wA.x2, wA.y2, wB.x1, wB.y1, wB.x2, wB.y2);
      if (!I) { Utils.toast("⚠️ Impossibile calcolare l'intersezione tra i due muri."); return false; }
      const dA1 = Math.hypot(wA.x1 - I.x, wA.y1 - I.y), dA2 = Math.hypot(wA.x2 - I.x, wA.y2 - I.y);
      const dB1 = Math.hypot(wB.x1 - I.x, wB.y1 - I.y), dB2 = Math.hypot(wB.x2 - I.x, wB.y2 - I.y);
      const minA = Math.min(dA1, dA2), minB = Math.min(dB1, dB2);
      if (Math.max(minA, minB) > 8.0) {
        Utils.toast("⚠️ Intersezione troppo lontana (> 8 m): avvicina prima i muri.");
        return false;
      }
      const prIA = Utils.projectPointOnSegment(I.x, I.y, wA.x1, wA.y1, wA.x2, wA.y2);
      const prIB = Utils.projectPointOnSegment(I.x, I.y, wB.x1, wB.y1, wB.x2, wB.y2);
      const iInsideA = prIA.dist < 0.04 && minA > 0.35;
      const iInsideB = prIB.dist < 0.04 && minB > 0.35;
      const ix = +I.x.toFixed(3), iy = +I.y.toFixed(3);
      let modeTxt = "Angolo a L";
      if (iInsideB && !iInsideA) {
        // T-junction: extend A's nearest endpoint flush onto B without cutting B!
        if (dA1 <= dA2) { wA.x1 = ix; wA.y1 = iy; } else { wA.x2 = ix; wA.y2 = iy; }
        modeTxt = "Giunzione a T";
      } else if (iInsideA && !iInsideB) {
        // T-junction: extend B's nearest endpoint flush onto A without cutting A!
        if (dB1 <= dB2) { wB.x1 = ix; wB.y1 = iy; } else { wB.x2 = ix; wB.y2 = iy; }
        modeTxt = "Giunzione a T";
      } else {
        // L-corner: join BOTH nearest vertices onto exact corner I!
        if (dA1 <= dA2) { wA.x1 = ix; wA.y1 = iy; } else { wA.x2 = ix; wA.y2 = iy; }
        if (dB1 <= dB2) { wB.x1 = ix; wB.y1 = iy; } else { wB.x2 = ix; wB.y2 = iy; }
      }
      if(!commit10())return false;
      multiWallMode = false; joinPickMode = false;
      selectedWallIds.clear(); selectedWallIds.add(wA.id);
      selected = { type: "wall", id: wA.id };
      emit("join_walls");
      Utils.toast(`🔗 Vertici uniti (${modeTxt}) tra ${wA.wallCode} e ${wB.wallCode}!`, 2600);
      return true;
    } else {
      // Parallel walls: check collinearity (perpendicular distance <= 0.35 m)
      const perpD = Math.abs((wB.x1 - wA.x1) * vA.nx + (wB.y1 - wA.y1) * vA.ny);
      if (perpD > 0.35) {
        Utils.toast("⚠️ I due muri sono paralleli e distanti (" + perpD.toFixed(2) + " m): usa +Muro per collegarli.");
        return false;
      }
      // Find closest pair of endpoints and meet at aligned midpoint on line A
      const pairs = [
        { a: 1, b: 1, d: Math.hypot(wA.x1 - wB.x1, wA.y1 - wB.y1) },
        { a: 1, b: 2, d: Math.hypot(wA.x1 - wB.x2, wA.y1 - wB.y2) },
        { a: 2, b: 1, d: Math.hypot(wA.x2 - wB.x1, wA.y2 - wB.y1) },
        { a: 2, b: 2, d: Math.hypot(wA.x2 - wB.x2, wA.y2 - wB.y2) }
      ].sort((u, v) => u.d - v.d);
      const best = pairs[0];
      if(best.d>8||perpD>.015||Math.abs(cross)>.005){Utils.toast("Allinea prima i due muri paralleli");return false}
      const span10=[1,2].map(n=>(wB["x"+n]-wA.x1)*vA.ux+(wB["y"+n]-wA.y1)*vA.uy);
      if(Math.min(...span10)<vA.len-.001&&Math.max(...span10)>.001){Utils.toast("I due muri si sovrappongono");return false}
      const ax = best.a === 1 ? wA.x1 : wA.x2, ay = best.a === 1 ? wA.y1 : wA.y2;
      const bx = best.b === 1 ? wB.x1 : wB.x2, by = best.b === 1 ? wB.y1 : wB.y2;
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      // Project midpoint onto line A so both stay crisp and aligned
      const sOff = (mx - wA.x1) * vA.nx + (my - wA.y1) * vA.ny;
      const jx = +(mx - vA.nx * sOff).toFixed(3), jy = +(my - vA.ny * sOff).toFixed(3);
      if (best.a === 1) { wA.x1 = jx; wA.y1 = jy; } else { wA.x2 = jx; wA.y2 = jy; }
      if (best.b === 1) { wB.x1 = jx; wB.y1 = jy; } else { wB.x2 = jx; wB.y2 = jy; }
      if(!commit10())return false;
      multiWallMode = false; joinPickMode = false;
      selectedWallIds.clear(); selectedWallIds.add(wA.id);
      selected = { type: "wall", id: wA.id };
      emit("join_walls");
      Utils.toast(`🔗 Vertici collineari uniti tra ${wA.wallCode} e ${wB.wallCode}!`, 2600);
      return true;
    }
  }
  function stretchWallOrtho(wallId, deltaNormal) {
    const w = getWallById(wallId); if (!w || Math.abs(deltaNormal) < 1e-6) return;
    if (!wallDragCluster || wallDragCluster.w.id !== wallId) beginWallDrag(wallId);
    const cl = wallDragCluster;
    if(!updateReturns(cl,deltaNormal)){
      if(!cl.blocked)Utils.toast("Spostamento limitato. Controlla gli infissi e le pareti adiacenti.");
      cl.blocked=true;return;
    }
    cl.blocked=false;
    syncRoomsFromWalls();
  }
  function snapColumnToWalls(c, dwx, dwy) {
    if (!wallMagnet || Math.hypot(dwx, dwy) > 0.045) return;
    const hx = c.L / 2, hy = c.P / 2;
    let bestC = null;
    for (const w of state.walls) {
      for (const ep of [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]) {
        for (const [sx, sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
          const cx = c.x + sx * hx, cy = c.y + sy * hy;
          const d = Math.hypot(cx - ep.x, cy - ep.y);
          if (d < 0.14 && (!bestC || d < bestC.d)) bestC = { d, nx: ep.x - sx * hx, ny: ep.y - sy * hy };
        }
      }
    }
    if (bestC) { c.x = +bestC.nx.toFixed(3); c.y = +bestC.ny.toFixed(3); return; }
    for (const w of state.walls) {
      const pr = Utils.projectPointOnSegment(c.x, c.y, w.x1, w.y1, w.x2, w.y2);
      const targetD = hy + 0.005;
      if (pr.t > 0.02 && pr.t < 0.98 && Math.abs(pr.dist - targetD) < 0.06) {
        const v = Utils.wallVec(w), signed = (c.x - pr.x) * v.nx + (c.y - pr.y) * v.ny, side = signed >= 0 ? 1 : -1;
        c.x = +(pr.x + v.nx * side * targetD).toFixed(3);
        c.y = +(pr.y + v.ny * side * targetD).toFixed(3);
        return;
      }
    }
  }

  function getRotatableSelected() {
    const obj = getSelectedObj(); if (!obj || !selected) return null;
    // Semantic check: Walls cannot be arbitrarily rotated in place! Only furniture & columns rotate.
    if (selected.type === "north") return { getDeg: () => state.northDeg || 0, setDeg: (d) => { state.northDeg = ((Math.round(d)%360)+360)%360; state.northConfirmed = true; } };
    if (selected.type === "furniture" || selected.type === "column" || selected.type === "stair") return { getDeg: () => obj.rotDeg || 0, setDeg: (d) => { obj.rotDeg = d; } };
    return null;
  }
  function rotateSelectedBy(deltaDeg) {
    if(furnitureMode&&isStructureSelection(selected))return false;
    const obj = getSelectedObj();
    if (selected && selected.type === "opening" && obj && obj.kind === "door") {
      snapshot(); obj.swingSense = obj.swingSense === "spingere" ? "tirare" : "spingere";
      emit("door_sense"); Utils.toast("Apertura: " + (obj.swingSense === "spingere" ? "A spingere" : "A tirare")); return true;
    }
    const rot = getRotatableSelected(); if (!rot) return false;
    snapshot(); const res = Utils.applyMagneticAngle(rot.getDeg() + deltaDeg, angleSnapStep);
    rot.setDeg(res.deg); Utils.showRotBadge(res.deg, res.snapped); emit("rotate"); return true;
  }
  function mirrorSelected() {
    if(furnitureMode&&isStructureSelection(selected))return;
    const obj = getSelectedObj(); if (!obj || !selected) return;
    snapshot();
    if (selected.type === "opening") { if(obj.doorType==="basculante")return;obj.swingDir = obj.swingDir === "SX" ? "DX" : "SX"; Utils.toast("Cerniera: " + obj.swingDir); }
    else if (selected.type === "furniture" && obj.kind === "sofa" && obj.variant === "isola") { obj.mirrorX = !obj.mirrorX; Utils.toast("Penisola spostata lato opposto ⇄"); }
    else if (selected.type === "furniture" && obj.kind === "kitchen") {
      const mods = getKitchenModules(obj);
      obj.modTypes = mods.map(m => m.type).reverse();
      obj.modWidths = mods.map(m => m.width).reverse();
      if (Array.isArray(obj.wallCabinets)) {
        const wc = obj.wallCabinets.slice(0, mods.length);
        while (wc.length < mods.length) wc.push(false);
        obj.wallCabinets = wc.reverse();
      }
      if (typeof obj.activeModIdx === "number") obj.activeModIdx = (mods.length - 1) - obj.activeModIdx;
      refreshKitchenLabel(obj);
      Utils.toast("🍳 Moduli cucina specchiati SX ↔ DX!");
    }
    else if (selected.type === "stair") { if(obj.config==="1_rampa"){obj.rotDeg=((obj.rotDeg||0)+180)%360;Utils.toast("Partenza e arrivo invertiti")}else{obj.climbDir=obj.climbDir==="DX"?"SX":"DX";Utils.toast("Svolta in salita: "+obj.climbDir)} }
    else if (selected.type === "furniture") { obj.rotDeg = ((obj.rotDeg || 0) + 180) % 360; Utils.toast("Specchiato 180°"); }
    else if (selected.type === "wall") { obj.innerSide = -obj.innerSide; syncRoomsFromWalls(); Utils.toast("Lato spessore invertito (polilinea aggiornata)"); }
    emit("mirror");
  }
  // Only three ordinary geometric wall types are selectable. Construction
  // profiles remain readable/importable and callable by legacy tools.
  const wallPresets=[["external","PARETE ESTERNA"],["partition","PARETE INTERNA"],["boundary","PARETE DI CONFINE"]];
  const legacyWallProfiles=["brick5","brick8","brick10","brick12","dry"];
  function wallPreset(obj){return wallPresets.some(([k])=>k===obj?.wallType)?obj.wallType:"";}

  function wallProfileText(obj){
    const p=Utils.wallConstruction(obj),cm=n=>+(n*100).toFixed(2);
    if(p.dry)return "Cartongesso 12,5 mm + montante "+Math.round(obj.thickness*1000-25)+" mm + lastra 12,5 mm";
    if(p.brick)return `Intonaco ${cm(p.plaster)} + forato ${p.brick} + intonaco ${cm(p.plaster)} cm (convenzionale)`;
    return (obj.wallType==="partition"?"Muro interno":"Muratura esterna")+` ${cm(p.total)} cm · intonaco ${cm(p.plaster)} cm per lato · nucleo non specificato`;
  }
  function editWallThickness(obj,val,withSnapshot=true){
    if(wallsLocked||!obj||!Number.isFinite(val))return false;
    if(withSnapshot)snapshot();
    obj.thickness=Utils.clamp(+Number(val).toFixed(3),.05,1.5);
    obj.thicknessKnown=true;obj.thicknessSource="observed";
    if(obj.wallType!=="parapet"&&obj.wallType!=="boundary"){
      if(obj.buildUp!=="dry") {obj.plasterThickness=Utils.wallConstruction(obj).plaster;obj.buildUp="";obj.buildUp=Utils.wallConstruction(obj).key;}
      if(!obj.layers?.length)obj.stratigraphy=wallProfileText(obj);
    }
    syncRoomsFromWalls();return true;
  }
  function setWallPlaster(obj,v){
    const plaster=Number(v),p=Utils.wallConstruction(obj);
    if(wallsLocked||!obj||![.01,.015].includes(plaster)||p.dry||p.explicitLayers||!["partition","external"].includes(obj.wallType))return false;
    obj.plasterThickness=plaster;
    if(p.brick){obj.buildUp="brick"+p.brick;obj.thickness=+(p.brick/100+2*plaster).toFixed(3);obj.thicknessKnown=true;obj.thicknessSource="assumed";}
    obj.stratigraphy=wallProfileText(obj);syncRoomsFromWalls();return true;
  }
  function applyWallPreset(obj,k,batch10=false){
    if(!obj||(!wallPresets.some(([key])=>key===k)&&!legacyWallProfiles.includes(k)))return;
    const type=["external","boundary"].includes(k)?k:"partition";
    if(k==="partition"){
      // A new internal type starts at 8 cm core + 1 cm plaster per side.
      // Re-selecting the same type does not discard an edited measurement.
      if(obj.wallType===type)return;
      k="brick8";
    }else if(k===type&&obj.wallType===type)return;
    if(obj.wallType!==type){delete obj.thermalBoundary;delete obj.plasterThickness;}
    obj.wallType=type;obj.ifcClass="IfcWall";obj.buildUp=type==="partition"?k:"";
    // Preserve independently documented thermal layers; the geometrical preset is conventional.
    if(/^brick(?:5|8|10|12)$/.test(k)){
      const p=[.01,.015].includes(obj.plasterThickness)?obj.plasterThickness:k==="brick12"?.015:.01;
      obj.plasterThickness=p;obj.thickness=+(Number(k.slice(5))/100+2*p).toFixed(3);
    }else{
      delete obj.plasterThickness;obj.thickness=({external:.3,boundary:.15,dry:Math.max(.05,obj.thickness||.1)})[k];
    }
    obj.thicknessKnown=k!=="boundary";obj.thicknessSource="assumed";
    obj.stratigraphy=k==="boundary"?"Muro di confine (spessore ignoto)":wallProfileText(obj);
    if(!batch10)syncRoomsFromWalls();
  }
  function chooseWallPreset(k){
    const obj=getSelectedObj();
    if(!obj||!["wall","wall_endpoint"].includes(selected?.type)||!k||obj.wallType==="parapet")return;
    const group=Array.from(selectedWallIds).map(getWallById).filter(Boolean);
    if(wallsLocked||group.some(w=>w.wallType==="parapet")||!wallPresets.some(([key])=>key===k))return;
    snapshot();
    const t=obj.thickness;
    for(const w of group.length?group:[obj]){if(k==="dry")w.thickness=t;applyWallPreset(w,k,true)}
    syncRoomsFromWalls();emit("wall_type");
  }
  function copyWallType10(){
    const group=Array.from(selectedWallIds).map(getWallById),first=group[0];
    if(wallsLocked||group.length<2||group.some(w=>!w||w.wallType==="parapet"))return false;
    snapshot();
    for(const w of group.slice(1)){
      if(w.wallType!==first.wallType)delete w.thermalBoundary;
      for(const key of ["wallType","buildUp","plasterThickness","stratigraphy","thickness","thicknessKnown","thicknessSource","ifcClass"]){
        if(first[key]===undefined)delete w[key];else w[key]=first[key];
      }
    }
    syncRoomsFromWalls();emit("wall_type");return true;
  }

  let contact=null;
  function snapFurnitureToWall(f, dwx, dwy) {
    contact=null;
    if(wallMagnet&&['stair','sofa','kitchen','wardrobe'].includes(f.kind)){
      let best;
      for(const w of state.walls){
        const v=Utils.wallVec(w),o=Utils.getWallOffsets(w);
        for(const [off,k] of [[o.dIn,o.sIn],[o.dOut,-o.sIn]]){
          const u=(f.x-w.x1)*v.ux+(f.y-w.y1)*v.uy,dist=k*((f.x-w.x1)*v.nx+(f.y-w.y1)*v.ny-off);
          if(dist<=0||k*(dwx*v.nx+dwy*v.ny)>.006)continue;
          for(const [side,extent,span] of (f.kind==='stair'?[[0,f.P,f.L],[90,f.L,f.P],[180,f.P,f.L],[270,f.L,f.P]]:[[0,f.P,f.L]])){
            let rot=(v.angle*180/Math.PI+(k>0?180:0)+side+360)%360;
            const change=Math.abs(((rot-(f.rotDeg||0)+540)%360)-180);
            const gap=dist-extent/2,lo=Math.max(0,u-span/2),hi=Math.min(v.len,u+span/2);
            if(Math.abs(gap)>.17||hi-lo<Math.min(span*.3,.32)||change>(f.kind==='stair'?20:52))continue;
            const score=Math.abs(gap)+change*.002;
            if(best&&score>=best.score)continue;
            const pt=t=>({x:w.x1+v.ux*t+v.nx*off,y:w.y1+v.uy*t+v.ny*off});
            best={score,rot,x:f.x-k*v.nx*gap,y:f.y-k*v.ny*gap,a:pt(lo),b:pt(hi)}
          }
        }
      }
      if(best){f.x=best.x;f.y=best.y;f.rotDeg=best.rot;contact={id:f.id,a:best.a,b:best.b}}
      return
    }
    if (!wallMagnet || f.kind === "rug" || f.kind === "plant") return;
    const isOrthoPref = (f.kind === "kitchen" || f.kind === "wardrobe");
    const maxSpeed = isOrthoPref ? 0.055 : 0.032;
    if (Math.hypot(dwx, dwy) > maxSpeed) return;
    const targetDist = f.P / 2 + 0.015;
    let best = null;
    for (const w of state.walls) {
      const v = Utils.wallVec(w), off = Utils.getWallOffsets(w);
      const fIn = Utils.projectPointOnSegment(f.x, f.y, w.x1 + v.nx * off.dIn, w.y1 + v.ny * off.dIn, w.x2 + v.nx * off.dIn, w.y2 + v.ny * off.dIn);
      const fEx = Utils.projectPointOnSegment(f.x, f.y, w.x1 + v.nx * off.dOut, w.y1 + v.ny * off.dOut, w.x2 + v.nx * off.dOut, w.y2 + v.ny * off.dOut);
      const pr = fIn.dist <= fEx.dist ? fIn : fEx;
      const band = isOrthoPref ? 0.08 : 0.038;
      if (pr.t > 0.02 && pr.t < 0.98 && Math.abs(pr.dist - targetDist) < band) {
        if (!best || pr.dist < best.dist) best = { w, v, pr };
      }
    }
    if (best) {
      const { v, pr } = best;
      const signed = (f.x - pr.x) * v.nx + (f.y - pr.y) * v.ny;
      const side = signed >= 0 ? 1 : -1;
      const movingAway = (dwx * v.nx * side + dwy * v.ny * side) > 0.004;
      if (movingAway) return;
      f.x = +(pr.x + v.nx * side * targetDist).toFixed(3);
      f.y = +(pr.y + v.ny * side * targetDist).toFixed(3);
      let deg = ((Math.atan2(-v.ny * side, -v.nx * side) * 180 / Math.PI) - 90 + 360) % 360;
      if (isOrthoPref) {
        const nearest90 = Math.round(deg / 90) * 90;
        if (Math.abs(deg - nearest90) <= 8) deg = nearest90 % 360;
      }
      f.rotDeg = Math.round(deg);
    }
  }

  // TOPOLOGICAL CORNER CLUSTER DRAG (v2.5):
  // Locks ALL wall endpoints (start or end) and ALL room floor vertices meeting at (origX, origY)
  // so stretching any start/end vertex moves every connected wall and floor polygon 1:1 without splitting!
  let cornerCluster = null;
  function beginCornerDrag(origX, origY) {
    bindRoomVerticesToWalls(false);
    const walls = [], rooms = [], exclIds = new Set();
    let anchorX = origX, anchorY = origY, outerOffset = { dx: 0, dy: 0 };
    for (const rm of (state.rooms || [])) {
      for (const pt of (rm.poly || [])) {
        if (Math.hypot(pt.x - origX, pt.y - origY) < 0.06 && pt.bind && pt.bind.face === "outer") {
          const bw = getWallById(pt.bind.wallId);
          if (bw) {
            anchorX = pt.bind.endIdx === 1 ? bw.x1 : bw.x2;
            anchorY = pt.bind.endIdx === 1 ? bw.y1 : bw.y2;
            outerOffset = { dx: origX - anchorX, dy: origY - anchorY };
          }
        }
      }
    }
    for (const w of state.walls) {
      if (Math.hypot(w.x1 - anchorX, w.y1 - anchorY) < 0.06) { walls.push({ w, endIdx: 1 }); exclIds.add(w.id); }
      if (Math.hypot(w.x2 - anchorX, w.y2 - anchorY) < 0.06) { walls.push({ w, endIdx: 2 }); exclIds.add(w.id); }
    }
    for (const rm of (state.rooms || [])) {
      for (let i = 0; i < (rm.poly || []).length; i++) {
        if (Math.hypot(rm.poly[i].x - origX, rm.poly[i].y - origY) < 0.06) {
          rooms.push({ rm, vIdx: i });
        }
      }
    }
    cornerCluster = { origX, origY, anchorX, anchorY, outerOffset, walls, rooms, exclIds };
  }
  function moveCornerTo(targetX, targetY) {
    if(furnitureMode)return;
    if (!cornerCluster) return;
    let nx = +targetX.toFixed(3), ny = +targetY.toFixed(3);
    if (SnapEngine.enabled) {
      let best = null;
      for (const w of state.walls) {
        if (cornerCluster.exclIds.has(w.id)) continue;
        for (const ep of [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]) {
          const d = Math.hypot(ep.x - nx, ep.y - ny);
          if (d < 0.16 && (!best || d < best.d)) best = { x: ep.x, y: ep.y, d };
        }
      }
      if (best) { nx = +best.x.toFixed(3); ny = +best.y.toFixed(3); }
    }
    const wx = +(nx - cornerCluster.outerOffset.dx).toFixed(3);
    const wy = +(ny - cornerCluster.outerOffset.dy).toFixed(3);
    for (const item of cornerCluster.walls) {
      if (item.endIdx === 1) { item.w.x1 = wx; item.w.y1 = wy; }
      else { item.w.x2 = wx; item.w.y2 = wy; }
    }
    if (cornerCluster.walls.length) {
      syncRoomsFromWalls();
    } else {
      for (const item of cornerCluster.rooms) {
        if (item.rm.poly && item.rm.poly[item.vIdx]) {
          item.rm.poly[item.vIdx].x = nx;
          item.rm.poly[item.vIdx].y = ny;
        }
      }
    }
    emit("move");
  }
  function endCornerDrag() { cornerCluster = null; }

  // Move selected item (works identically when dragging object directly in 2D OR in 3D!)
  function moveSelectedDelta(dwx, dwy) {
    if(furnitureMode&&isStructureSelection(selected))return;
    const obj = getSelectedObj(); if (!obj || !selected) return;
    if (selected.type === "furniture") {
      if (obj.kind === "kitchen" && typeof obj.activeModIdx === "number") {
        const yaw = (obj.rotDeg || 0) * Math.PI / 180;
        const ux = Math.cos(yaw), uy = -Math.sin(yaw);
        obj._kSwapAcc = (obj._kSwapAcc || 0) + (dwx * ux + dwy * uy);
        const mods = getKitchenModules(obj);
        const curM = mods[obj.activeModIdx];
        if (curM && Math.abs(obj._kSwapAcc) > 0.22) {
          const targetLocalX = curM.xCenter + obj._kSwapAcc;
          for (let i = 0; i < mods.length; i++) {
            if (i === obj.activeModIdx) continue;
            if (targetLocalX >= mods[i].xStart && targetLocalX <= mods[i].xStart + mods[i].width) {
              moveModule11(obj,mods,obj.activeModIdx,i);
              obj._kSwapAcc = 0;
              refreshKitchenLabel(obj);
              break;
            }
          }
        }
      }
      obj.x = +(obj.x + dwx).toFixed(3); obj.y = +(obj.y + dwy).toFixed(3);
      snapFurnitureToWall(obj, dwx, dwy);
    } else if (selected.type === "column") {
      obj.x = +(obj.x + dwx).toFixed(3); obj.y = +(obj.y + dwy).toFixed(3);
      snapColumnToWalls(obj, dwx, dwy);
    } else if (selected.type === "stair") {
      obj.x = +(obj.x + dwx).toFixed(3); obj.y = +(obj.y + dwy).toFixed(3);
      if(obj.kind==="stair")snapFurnitureToWall(obj,dwx,dwy);
    } else if (selected.type === "room" || selected.type === "room_vertex") {
      return;
    } else if (selected.type === "wall_endpoint") {
      if (wallsLocked) return;
      const isStart = selected.endIdx === 1;
      const ox = isStart ? obj.x1 : obj.x2, oy = isStart ? obj.y1 : obj.y2;
      if (!cornerCluster) beginCornerDrag(ox, oy);
      moveCornerTo(ox + dwx, oy + dwy);
      return;
    } else if (selected.type === "wall") {
      if (wallsLocked) return;
      if (selectedWallIds.size > 1 && selectedWallIds.has(obj.id)) {
        stretchMultiWalls(dwx, dwy);
      } else {
        const v = Utils.wallVec(obj); stretchWallOrtho(obj.id, dwx * v.nx + dwy * v.ny);
      }
    } else if (selected.type === "opening") {
      const curW = getWallById(obj.hostWallId);
      if (curW) {
        const hw = getHostedWorld(obj);
        const tx = hw.x + dwx, ty = hw.y + dwy;
        // Free Wall-to-Wall Magnetic Re-Hosting: drag any door/window smoothly onto ANY wall!
        let bestW = curW, bestPr = Utils.projectPointOnSegment(tx, ty, curW.x1, curW.y1, curW.x2, curW.y2);
        for (const w of state.walls) {
          if (w.id === curW.id) continue;
          const pr = Utils.projectPointOnSegment(tx, ty, w.x1, w.y1, w.x2, w.y2);
          if (pr.dist < 0.45 && pr.dist < bestPr.dist - 0.06 && Utils.wallVec(w).len >= obj.width + 0.10) {
            bestW = w; bestPr = pr;
          }
        }
        const prevWallId = obj.hostWallId, prevDist = obj.distanceFromStart;
        obj.hostWallId = bestW.id;
        const v = Utils.wallVec(bestW);
        let d = bestW.id === curW.id ? (obj.distanceFromStart + dwx * v.ux + dwy * v.uy) : (bestPr.t * v.len - obj.width / 2);
        if (wallMagnet) {
          const midD = (v.len - obj.width) / 2;
          const rightMazz = v.len - obj.width - 0.15;
          if (Math.abs(d - midD) < 0.08) d = midD;
          else if (Math.abs(d - 0.15) < 0.05) d = 0.15;
          else if (Math.abs(d - 0.10) < 0.04) d = 0.10;
          else if (Math.abs(d - rightMazz) < 0.05) d = rightMazz;
          else d = Math.round(d * 20) / 20;
        }
        d = Utils.clamp(+d.toFixed(3), 0.05, Math.max(0.05, v.len - obj.width - 0.05));
        obj.distanceFromStart = d;
        // Block T-junction clash with perpendicular partition/wall
        const tClash = Utils.hasOpeningTWallClash(obj, bestW, state.walls);
        if (tClash) {
          obj.hostWallId = prevWallId;
          obj.distanceFromStart = prevDist;
          if (lastOpWarn !== "tclash_" + obj.id + "_" + tClash.wall.id) {
            lastOpWarn = "tclash_" + obj.id + "_" + tClash.wall.id;
            Utils.toast(`🚫 Blocco nodo a T: ${obj.code} interferisce con parete ${tClash.wall.wallCode || ""}`, 2400);
          }
        } else {
          const ruleRes = Utils.validateOpeningRule(obj, state.walls, state.rooms);
          obj._ruleWarn = ruleRes.ok ? "" : ruleRes.msg;
          if (!ruleRes.ok && lastOpWarn !== ruleRes.msg) {
            lastOpWarn = ruleRes.msg;
            Utils.toast(ruleRes.msg, 2800);
          } else if (ruleRes.ok) {
            lastOpWarn = "";
          }
        }
      }
    } else if (selected.type === "electrical") {
      if (obj.kind === "ceiling_light" || obj.kind === "ril_fumo" || obj.kind === "sprinkler") {
        obj.x = +(obj.x + dwx).toFixed(3); obj.y = +(obj.y + dwy).toFixed(3);
      } else {
        // FORCED ON WALLS: slides along host wall, or re-hosts to closest wall if dragged near another wall!
        const curW = getWallById(obj.hostWallId);
        if (curW) {
          const hw = getHostedWorld(obj);
          const targetX = hw.x + dwx, targetY = hw.y + dwy;
          let bestW = curW, bestPr = Utils.projectPointOnSegment(targetX, targetY, curW.x1, curW.y1, curW.x2, curW.y2);
          for (const w of state.walls) {
            const pr = Utils.projectPointOnSegment(targetX, targetY, w.x1, w.y1, w.x2, w.y2);
            if (pr.dist < 1.80 && pr.dist < bestPr.dist - 0.03) { bestW = w; bestPr = pr; }
          }
          obj.hostWallId = bestW.id;
          const bv = Utils.wallVec(bestW);
          const signed = (targetX - bestPr.x) * bv.nx + (targetY - bestPr.y) * bv.ny;
          if (Math.abs(signed) > 0.14) obj.side = signed >= 0 ? 1 : -1;
          obj.distanceFromStart = +(bestPr.t * bv.len).toFixed(3);
        }
      }
    }
    emit("move");
  }

  const isStructureSelection=sel=>["wall","wall_endpoint","opening","room","room_vertex"].includes(sel?.type);
  function setFurnitureMode(value) {
    const on=!!value;if(on===furnitureMode)return;
    furnitureMode=on;
    if(on){lockBeforeFurniture=wallsLocked;wallsLocked=true;
      if(isStructureSelection(selected))selected=null;
      inspectorOpen=false;multiWallMode=false;joinPickMode=false;selectedWallIds.clear();
    }else wallsLocked=lockBeforeFurniture;
    listeners.forEach(fn=>fn(state,selected,"lock"));
  }
  function setSelected(sel, openFull = false) {
    if(furnitureMode&&isStructureSelection(sel))sel=null;
    selected = sel;
    if (!sel) { inspectorOpen = false; multiWallMode = false; joinPickMode = false; selectedWallIds.clear(); }
    else {
      if (sel.type === "wall" || sel.type === "wall_endpoint") {
        if (!multiWallMode) { selectedWallIds.clear(); selectedWallIds.add(sel.id); }
      } else {
        multiWallMode = false; joinPickMode=false; selectedWallIds.clear();
      }
      if (openFull) inspectorOpen = true;
    }
    listeners.forEach(fn => fn(state, selected, "select"));
  }
  function deleteSelected() {
    if(furnitureMode&&isStructureSelection(selected))return;
    if (!selected) return;
    if ((selected.type === "wall" || selected.type === "wall_endpoint") && wallsLocked) {
      return Utils.toast("🔒 Muri bloccati! Sblocca i muri in alto per eliminarli.");
    }
    const { type, id } = selected;
    if(!["room","room_vertex"].includes(type)||typeof UI==="undefined"||!UI.askConfirm)snapshot();
    if (type === "wall" || type === "wall_endpoint") {
      const delIds = selectedWallIds.size > 1 ? selectedWallIds : new Set([id]);
      state.walls = state.walls.filter(w => !delIds.has(w.id));
      state.openings = state.openings.filter(o => !delIds.has(o.hostWallId));
      state.electrical = state.electrical.filter(e => !delIds.has(e.hostWallId));
      selectedWallIds.clear(); multiWallMode = false;
      const healed = mergeCollinearWallsAfterDelete();
      if (healed.length) {
        bindRoomVerticesToWalls(true);
        syncRoomsFromWalls();
        Utils.toast(`🔗 Parete riunificata: ${healed.join(", ")}`, 2600);
      }
    }
    else if (type === "opening") state.openings = state.openings.filter(o=>o.id!==id);
    else if (type === "electrical") state.electrical = state.electrical.filter(e=>e.id!==id);
    else if (type === "furniture") state.furniture = state.furniture.filter(f=>f.id!==id);
    else if (type === "column") state.columns = state.columns.filter(c=>c.id!==id);
    else if (type === "stair") state.stairs = (state.stairs || []).filter(s=>s.id!==id);
    else if (type === "room" || type === "room_vertex") {
      if (typeof UI !== "undefined" && UI.askConfirm) {
        const rmObj = (state.rooms || []).find(r => r.id === id);
        const rmName = rmObj ? `${rmObj.code} (${rmObj.use || "Locale"})` : "questo vano";
        UI.askConfirm("🗑 Elimina Vano", `Vuoi rimuovere il pavimento e l'etichetta di ${rmName}? (I muri restano intatti)`, "Elimina Vano", true).then(ok => {
          if (!ok) return;
          snapshot();
          state.rooms = state.rooms.filter(r => r.id !== id);
          selected = null; selectedWallIds.clear(); inspectorOpen = false; emit("delete");
          Utils.toast("🗑 Vano rimosso (tocca dentro i muri chiusi per ripristinarlo)");
        });
        return;
      }
      state.rooms = state.rooms.filter(r => r.id !== id);
    }
    selected = null; selectedWallIds.clear(); inspectorOpen = false; emit("delete");
  }
  // AUTO-MERGE COLLINEAR SPLIT WALLS ON DELETE (e.g. 1.3a + 1.3b -> 1.3!)
  function mergeCollinearWallsAfterDelete() {
    const mergedLabels = [];
    const epsNode = 0.05, epsTouch = 0.09;
    const flipWallDir = (w) => {
      const len = Utils.wallVec(w).len;
      const tx = w.x1, ty = w.y1;
      w.x1 = w.x2; w.y1 = w.y2; w.x2 = tx; w.y2 = ty;
      w.innerSide = -(w.innerSide || 1);
      for (const op of (state.openings || [])) {
        if (op.hostWallId === w.id) {
          op.distanceFromStart = Utils.clamp(+(len - op.distanceFromStart - op.width).toFixed(3), 0.05, Math.max(0.05, len - op.width - 0.05));
          op.swingDir = op.swingDir === "SX" ? "DX" : "SX";
        }
      }
      for (const el of (state.electrical || [])) {
        if (el.hostWallId === w.id) {
          el.distanceFromStart = Utils.clamp(+(len - (el.distanceFromStart || 0)).toFixed(3), 0.05, Math.max(0.05, len - 0.05));
        }
      }
    };
    const isDegree2Junction = (px, py, idA, idB) => {
      for (const o of state.walls) {
        if (o.id === idA || o.id === idB) continue;
        if (Utils.projectPointOnSegment(px, py, o.x1, o.y1, o.x2, o.y2).dist < epsTouch) return false;
      }
      return true;
    };
    let changed = true, guard = 0;
    while (changed && guard++ < 24) {
      changed = false;
      for (let i = 0; i < state.walls.length; i++) {
        const wA = state.walls[i];
        if (!wA || wA.arcGroupId) continue;
        for (let j = i + 1; j < state.walls.length; j++) {
          const wB = state.walls[j];
          if (!wB || wB.arcGroupId) continue;
          if (wA.wallType !== wB.wallType) continue;
          if (Math.abs((wA.thickness || 0.3) - (wB.thickness || 0.3)) > 0.005) continue;
          if (Math.abs((wA.height || 2.7) - (wB.height || 2.7)) > 0.01) continue;
          if ((wA.referenceLine || "inner") !== (wB.referenceLine || "inner")) continue;
          const vA = Utils.wallVec(wA), vB = Utils.wallVec(wB);
          const dot = vA.ux * vB.ux + vA.uy * vB.uy;
          if (Math.abs(dot) < 0.996) continue;
          const sameSide = dot > 0 ? ((wA.innerSide || 1) === (wB.innerSide || 1)) : ((wA.innerSide || 1) === -(wB.innerSide || 1));
          if (!sameSide) continue;
          let join = null;
          if (Math.hypot(wA.x2 - wB.x1, wA.y2 - wB.y1) < epsNode) join = { aEnd: 2, bEnd: 1, px: wA.x2, py: wA.y2 };
          else if (Math.hypot(wA.x2 - wB.x2, wA.y2 - wB.y2) < epsNode) join = { aEnd: 2, bEnd: 2, px: wA.x2, py: wA.y2 };
          else if (Math.hypot(wA.x1 - wB.x1, wA.y1 - wB.y1) < epsNode) join = { aEnd: 1, bEnd: 1, px: wA.x1, py: wA.y1 };
          else if (Math.hypot(wA.x1 - wB.x2, wA.y1 - wB.y2) < epsNode) join = { aEnd: 1, bEnd: 2, px: wA.x1, py: wA.y1 };
          if (!join) continue;
          if (!isDegree2Junction(join.px, join.py, wA.id, wB.id)) continue;
          const baseA = (wA.parentWallCode || String(wA.wallCode || "")).replace(/[a-z]+$/i, "");
          const baseB = (wB.parentWallCode || String(wB.wallCode || "")).replace(/[a-z]+$/i, "");
          const wasSplit = (baseA && baseA === baseB) && (/[a-z]$/i.test(wA.wallCode || "") || /[a-z]$/i.test(wB.wallCode || "") || wA.parentWallCode || wB.parentWallCode);
          if (!wasSplit) continue;
          if (join.aEnd === 1) flipWallDir(wA);
          if (join.bEnd === 2) flipWallDir(wB);
          const lenA = Utils.wallVec(wA).len;
          wA.x2 = wB.x2; wA.y2 = wB.y2;
          for (const op of (state.openings || [])) {
            if (op.hostWallId === wB.id) {
              op.hostWallId = wA.id;
              op.distanceFromStart = +(lenA + op.distanceFromStart).toFixed(3);
            }
          }
          for (const el of (state.electrical || [])) {
            if (el.hostWallId === wB.id) {
              el.hostWallId = wA.id;
              el.distanceFromStart = +(lenA + (el.distanceFromStart || 0)).toFixed(3);
            }
          }
          state.walls.splice(j, 1);
          const stillHasSiblings = state.walls.some(x => x.id !== wA.id && ((x.parentWallCode === baseA) || String(x.wallCode || "").replace(/[a-z]+$/i, "") === baseA));
          if (!stillHasSiblings) {
            wA.wallCode = baseA;
            delete wA.parentWallCode;
          }
          if (!mergedLabels.includes(wA.wallCode)) mergedLabels.push(wA.wallCode);
          changed = true;
          break;
        }
        if (changed) break;
      }
    }
    return mergedLabels;
  }

  let activeProjId = "proj_default", projectList = [], ephemeralMode = false;
  function ensureProjId() {
    if (!state.projectId) state.projectId = activeProjId || Utils.uid("proj");
    activeProjId = state.projectId;
  }
  const LS_PROJS_KEY = "openrilievo_projects_v1_26";
  const LS_REVS_KEY = "openrilievo_revisions_v1_55";
  const LS_ACTIVE_KEY = "openrilievo_active_proj_v1_26";
  const LS_META_KEY = "openrilievo_meta_v1_47";
  const MAX_SAVED_REVS = 6;
  function trimSavedRevisions(store,id,keep){
    const prefix=id+"__r";
    const range=typeof IDBKeyRange!=="undefined"?IDBKeyRange.bound(prefix,prefix+"\uffff"):undefined;
    const req=store.getAllKeys(range);
    req.onsuccess=()=>{
      const keys=req.result.filter(k=>typeof k==="string"&&k.startsWith(prefix)&&/^\d+$/.test(k.slice(prefix.length)));
      keys.sort((a,b)=>Number(b.slice(prefix.length))-Number(a.slice(prefix.length)));
      for(const k of keys.slice(keep))store.delete(k);
    };
  }
  let lastReconciliationInfo = null;

  function readLocalStorageProjectsMap() {
    if (typeof localStorage === "undefined") return {};
    try {
      const parsed = JSON.parse(localStorage.getItem(LS_PROJS_KEY) || "{}");
      return (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : {};
    } catch (_) { return {}; }
  }
  function saveRevisionSnapshotLS(projId, rev, data) {
    if (typeof localStorage === "undefined") return;
    try {
      const all = JSON.parse(localStorage.getItem(LS_REVS_KEY) || "{}");
      const list = Array.isArray(all[projId]) ? all[projId] : [];
      if (!list.some(x => x && x.rev === rev)) {
        list.unshift({ rev, updatedAt: Date.now(), sha256: Security.sha256Hex(JSON.stringify(data)), data });
        all[projId] = list.slice(0, MAX_SAVED_REVS);
        localStorage.setItem(LS_REVS_KEY, JSON.stringify(all));
      }
    } catch (_) {}
  }
  function getRevisionHistory(projId = null) {
    const pid = projId || activeProjId;
    return new Promise((res) => {
      const merged = new Map();
      if (typeof localStorage !== "undefined") {
        try {
          const all = JSON.parse(localStorage.getItem(LS_REVS_KEY) || "{}");
          for (const item of (Array.isArray(all[pid]) ? all[pid] : [])) {
            if (item && item.data) merged.set(Number(item.rev) || 0, item);
          }
        } catch (_) {}
      }
      if (!db || !db.objectStoreNames.contains("project_revisions")) {
        return res([...merged.values()].sort((a, b) => (b.rev || 0) - (a.rev || 0)));
      }
      try {
        const req = db.transaction("project_revisions", "readonly").objectStore("project_revisions").getAll();
        req.onsuccess = () => {
          for (const item of (req.result || [])) {
            if (item && item.projectId === pid && item.data) merged.set(Number(item.rev) || 0, item);
          }
          res([...merged.values()].sort((a, b) => (b.rev || 0) - (a.rev || 0)));
        };
        req.onerror = () => res([...merged.values()].sort((a, b) => (b.rev || 0) - (a.rev || 0)));
      } catch (_) {
        res([...merged.values()].sort((a, b) => (b.rev || 0) - (a.rev || 0)));
      }
    });
  }
  async function restoreRevision(projId, rev) {
    const hist = await getRevisionHistory(projId || activeProjId);
    const hit = hist.find(h => Number(h.rev) === Number(rev));
    if (!hit || !hit.data) return { ok: false, error: "Revisione non trovata" };
    clearTimeout(saveT);
    const validated = Security.validateAndSanitizeProjectJSON(JSON.stringify(hit.data));
    if (typeof CV360 !== "undefined" && CV360.resetForContext) CV360.resetForContext();
    state = validated; sources20 = hit.sources20 || projectList.find(p=>p.id===(projId||activeProjId))?.sources20 || {}; dxfUnderlay=null;
    activeProjId = projId || state.projectId || activeProjId;
    state.projectId = activeProjId;
    switchHistoryBucket(activeProjId);
    clearHistoryBucket(activeProjId);
    committedRev = Math.max(committedRev, Number(hit.rev) || 1);
    dirtyRev = committedRev;
    selected = null; selectedWallIds.clear(); inspectorOpen = false;
    emit("restore_rev");
    Utils.toast(`⏪ Ripristinata revisione ${rev} di "${state.name}"`);
    return { ok: true, rev };
  }

  function refreshProjectList() {
    return new Promise((res) => {
      const lsMap = readLocalStorageProjectsMap();
      const mergeSources = (idbRows) => {
        const byId = new Map();
        const reconciledFromLS = [];
        for (const r of (idbRows || [])) {
          if (r && r.id && r.data) byId.set(r.id, { ...r, _source: "indexeddb" });
        }
        for (const r of Object.values(lsMap)) {
          if (!r || !r.id || !r.data) continue;
          const prev = byId.get(r.id);
          const lsRev = Number(r.rev || (r.data && r.data.revision) || 0);
          const idbRev = prev ? Number(prev.rev || (prev.data && prev.data.revision) || 0) : -1;
          const lsTs = Number(r.updatedAt || 0), idbTs = prev ? Number(prev.updatedAt || 0) : -1;
          if (!prev || lsRev > idbRev || (lsRev === idbRev && lsTs > idbTs)) {
            byId.set(r.id, { ...r, _source: "localStorage", _reconciledNewerThanIdb: !!prev });
            reconciledFromLS.push({ id: r.id, lsRev, idbRev });
          }
        }
        lastReconciliationInfo = { reconciledFromLS, totalProjects: byId.size };
        projectList = [...byId.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        return projectList;
      };
      if (!db) return res(mergeSources([]));
      try {
        const tx = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
        tx.onsuccess = () => res(mergeSources(tx.result || []));
        tx.onerror = () => res(mergeSources([]));
      } catch (_) { res(mergeSources([])); }
    });
  }

  function ensureIdentityGuids(stObj) {
    if (!stObj) return;
    if (!Security.isValidIfcGuid(stObj.projectGuid)) stObj.projectGuid = Utils.ifcGuid();
    if (!Security.isValidIfcGuid(stObj.siteGuid)) stObj.siteGuid = Utils.ifcGuid();
    if (!Security.isValidIfcGuid(stObj.buildingGuid)) stObj.buildingGuid = Utils.ifcGuid();
    if (!Number.isFinite(Number(stObj.revision))) stObj.revision = 1;
    if (!Number.isFinite(Number(stObj.updatedAt))) stObj.updatedAt = Date.now();
  }

  function initDB() {
    return new Promise((res) => {
      clearTimeout(saveT);
      state = createEmptyState(2.70);
      state.name = "Nuovo rilievo";
      state.isDemo = false;
      activeProjId = state.projectId || Utils.uid("proj");
      state.projectId = activeProjId;
      switchHistoryBucket(activeProjId);
      ensureIdentityGuids(state);
      if (typeof window === "undefined" || !window.indexedDB) {
        refreshProjectList().then(() => { emit("init"); res(); });
        return;
      }
      const req = indexedDB.open(DB_NAME, 3);
      req.onupgradeneeded = e => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains(STORE_NAME)) d.createObjectStore(STORE_NAME, { keyPath: "id" });
        if (!d.objectStoreNames.contains("media360")) d.createObjectStore("media360", { keyPath: "key" });
        if (!d.objectStoreNames.contains("project_revisions")) d.createObjectStore("project_revisions", { keyPath: "key" });
      };
      req.onsuccess = async e => {
        db = e.target.result; storageMode = "indexeddb"; dbError = null;
        await refreshProjectList();
        emit("init"); res();
      };
      req.onerror = () => {
        saveStatus = { ...saveStatus, state: "degraded", lastError: "IndexedDB non disponibile", storageMode: "degraded" };
        refreshProjectList().then(() => { emit("init"); res(); });
      };
    });
  }

  let saveT = null;
  function scheduleAutoSave() {
    clearTimeout(saveT);
    if (ephemeralMode) return;
    if (activeProjId === "proj_demo" && state.isDemo) return;
    const scheduledProjId = activeProjId;
    saveT = setTimeout(() => {
      if (activeProjId !== scheduledProjId) return;
      saveNow(false).catch(() => {});
    }, 600);
  }

  function idbPutAndVerify(rec, expectedBaseRev, attachments = []) {
    return new Promise((resolve, reject) => {
      if (!db) return reject(new Error("Database IndexedDB non inizializzato"));
      const stores = db.objectStoreNames.contains("project_revisions") ? [STORE_NAME, "project_revisions"] : [STORE_NAME];
      if (attachments.length) stores.push("media360");
      let tx;
      try { tx = db.transaction(stores, "readwrite"); } catch (err) { return reject(err); }
      let conflictInfo = null;
      let writtenId = rec.id;
      const expectedHash = rec.contentSha256 || Security.sha256Hex(JSON.stringify(rec.data));
      rec.contentSha256 = expectedHash;

      tx.onabort = () => reject(tx.error || new Error("Transazione IndexedDB annullata"));
      tx.onerror = () => reject(tx.error || new Error("Errore scrittura IndexedDB"));
      tx.oncomplete = () => {
        try {
          const rtx = db.transaction(STORE_NAME, "readonly");
          const getReq = rtx.objectStore(STORE_NAME).get(writtenId);
          getReq.onsuccess = () => {
            const stored = getReq.result;
            if (!stored || !stored.data || stored.data.projectId !== writtenId) {
              return reject(new Error("Verifica rilettura IndexedDB fallita"));
            }
            const actualHash = Security.sha256Hex(JSON.stringify(stored.data));
            const expectCheckHash = conflictInfo ? Security.sha256Hex(JSON.stringify(conflictInfo.conflictData)) : expectedHash;
            if (actualHash !== expectCheckHash) {
              return reject(new Error("Verifica integrità contenuto IndexedDB fallita"));
            }
            if (conflictInfo) return resolve({ stored, conflict: true, ...conflictInfo });
            if (stored.rev !== rec.rev) return reject(new Error("Revisione riletta non coerente"));
            resolve({ stored, conflict: false });
          };
          getReq.onerror = () => reject(getReq.error || new Error("Errore rilettura IndexedDB"));
        } catch (rerr) { reject(rerr); }
      };

      try {
        const st = tx.objectStore(STORE_NAME);
        const curReq = st.get(rec.id);
        curReq.onsuccess = () => {
          const existing = curReq.result;
          const existingRev = existing ? Number(existing.rev || (existing.data && existing.data.revision) || 0) : 0;
          if (existing && Number.isFinite(expectedBaseRev) && existingRev > expectedBaseRev) {
            const conflictId = `${rec.id}__conflict_r${rec.rev}_${Date.now()}`;
            const conflictData = JSON.parse(JSON.stringify(rec.data));
            conflictData.projectId = conflictId;
            conflictData.name = `${conflictData.name || "Rilievo"} (Conflitto rev.${rec.rev} vs ${existingRev})`;
            writtenId = conflictId;
            conflictInfo = { conflictId, remoteRev: existingRev, localRev: rec.rev, conflictData };
            st.put({
              id: conflictId, rev: rec.rev, updatedAt: rec.updatedAt,
              isConflict: true, conflictOf: rec.id, baseRev: expectedBaseRev, remoteRev: existingRev,
              contentSha256: Security.sha256Hex(JSON.stringify(conflictData)),
              data: conflictData
            });
          } else {
            if (existing && existing.data && stores.includes("project_revisions")) {
              try {
                tx.objectStore("project_revisions").put({
                  key: `${rec.id}__r${existingRev}`,
                  projectId: rec.id, rev: existingRev, updatedAt: existing.updatedAt || Date.now(),
                  sha256: existing.contentSha256 || Security.sha256Hex(JSON.stringify(existing.data)),
                  data: existing.data
                });
                trimSavedRevisions(tx.objectStore("project_revisions"),rec.id,MAX_SAVED_REVS);
              } catch (_) {tx.abort();return}
            }
            if (attachments.length) {
              const media = tx.objectStore("media360");
              for (const row of attachments) media.put(row);
            }
            st.put(rec);
          }
        };
        curReq.onerror = () => { try { tx.abort(); } catch (_) {} };
      } catch (perr) { reject(perr); }
    });
  }

  function saveNow(notify = false, attachments = []) {
    if (ephemeralMode) {
      if (notify) {
        Utils.toast("ℹ️ Stanza guidata temporanea: usa «➕ Salva come Nuovo» in 💾 Progetti per salvarla in archivio.", 3800);
      }
      return Promise.resolve({ skipped: true, reason: "ephemeral" });
    }
    ensureProjId();
    ensureIdentityGuids(state);
    syncActiveFloor();
    try { Security.checkRoomLimits(state); }
    catch(error){ Utils.toast(error.message,6000);return Promise.resolve({ok:false,error:error.message}); }
    if (notify && activeProjId === "proj_demo" && state.isDemo) {
      activeProjId = Utils.uid("proj");
      state.projectId = activeProjId;
      state.isDemo = false;
      switchHistoryBucket(activeProjId);
      if (state.name === "DEMO Appartamento Completo") state.name = "Copia DEMO " + new Date().toLocaleDateString("it-IT");
      committedRev = 0; dirtyRev = 0;
    }
    const targetProjId = activeProjId;
    const baseRev = committedRev;
    const targetRev = Math.max(baseRev + 1, dirtyRev + 1, (Number(state.revision) || 1));
    dirtyRev = targetRev;
    state.revision = targetRev;
    state.updatedAt = Date.now();
    const serialized=JSON.stringify(state);
    const snapData=JSON.parse(serialized);
    const contentSha256=Security.sha256Hex(serialized);
    const rec = {
      id: targetProjId, rev: targetRev, updatedAt: state.updatedAt,
      contentSha256, sources20: {...sources20}, data: snapData
    };
    saveStatus = { ...saveStatus, state: "saving", lastError: null };
    updateSaveIndicator();

    const run = async () => {
      let idbOk = false, idbErr = null, idbConflict = null, lsOk = false, lsErr = null;
      if (db) {
        try {
          const putRes = await idbPutAndVerify(rec, baseRev, attachments);
          if (putRes && putRes.conflict) idbConflict = putRes;
          else idbOk = true;
        } catch (err) { idbErr = err; }
      } else { idbErr = new Error("IndexedDB non disponibile"); }

      if ((attachments.length || Object.keys(rec.sources20||{}).length) && !idbOk) {
        Utils.toast("Impossibile salvare tutti gli allegati nel browser. Conserva lo ZIP su disco.",5500);
        return {ok:false, error: idbConflict ? "Conflitto tra versioni. Importa una copia separata." :
          (idbErr?.message || "Archivio non disponibile per le foto")};
      }
      if (attachments.length) MediaStore.invalidateAttachments(attachments);
      if (idbConflict) {
        if (targetProjId === activeProjId) {
          saveStatus = {
            state: "error", rev: committedRev, lastSavedAt: saveStatus.lastSavedAt,
            lastError: `Conflitto di salvataggio: un'altra scheda ha già salvato rev.${idbConflict.remoteRev}. Salvata copia "${idbConflict.conflictId}".`,
            storageMode: "indexeddb"
          };
          updateSaveIndicator();
        }
        await refreshProjectList();
        if (typeof UI !== "undefined" && UI.renderProjectsList) UI.renderProjectsList();
        Utils.toast(`⚠️ CONFLITTO SCHEDE: rev.${idbConflict.remoteRev} già presente! Salvata copia separata senza sovrascrivere.`, 5200);
        return { ok: false, conflict: true, conflictId: idbConflict.conflictId, remoteRev: idbConflict.remoteRev, localRev: targetRev, projectId: targetProjId };
      }

      if (typeof localStorage !== "undefined") {
        try {
          if (targetProjId === activeProjId) {
            localStorage.setItem(LS_ACTIVE_KEY, targetProjId);
            localStorage.setItem(LS_META_KEY, JSON.stringify({ id: targetProjId, rev: targetRev, updatedAt: rec.updatedAt, name: snapData.name, contentSha256 }));
          }
          const all = readLocalStorageProjectsMap();
          const prevLs = all[targetProjId];
          const prevLsRev = prevLs ? Number(prevLs.rev || (prevLs.data && prevLs.data.revision) || 0) : 0;
          if (!db && prevLs && prevLsRev > baseRev) {
            const cId = `${targetProjId}__conflict_r${targetRev}_${Date.now()}`;
            const cData = JSON.parse(JSON.stringify(snapData));
            cData.projectId = cId;
            cData.name = `${cData.name || "Rilievo"} (Conflitto rev.${targetRev} vs ${prevLsRev})`;
            all[cId] = { id: cId, rev: targetRev, updatedAt: rec.updatedAt, isConflict: true, conflictOf: targetProjId, contentSha256: Security.sha256Hex(JSON.stringify(cData)), data: cData };
            localStorage.setItem(LS_PROJS_KEY, JSON.stringify(all));
            await refreshProjectList();
            return { ok: false, conflict: true, conflictId: cId, remoteRev: prevLsRev, localRev: targetRev, projectId: targetProjId };
          }
          if (!idbOk) {
            if (prevLs && prevLs.data) saveRevisionSnapshotLS(targetProjId, prevLsRev, prevLs.data);
            all[targetProjId] = { id: targetProjId, rev: targetRev, updatedAt: rec.updatedAt, contentSha256, data: snapData };
            localStorage.setItem(LS_PROJS_KEY, JSON.stringify(all));
            const verifyMap = readLocalStorageProjectsMap();
            const storedLs = verifyMap[targetProjId];
            if (!storedLs || storedLs.rev !== targetRev || Security.sha256Hex(JSON.stringify(storedLs.data)) !== contentSha256) {
              throw new Error("Verifica rilettura localStorage fallita");
            }
          } else {
            if (all[targetProjId]) {
              all[targetProjId] = { id: targetProjId, rev: targetRev, updatedAt: rec.updatedAt, contentSha256, data: snapData };
              localStorage.setItem(LS_PROJS_KEY, JSON.stringify(all));
            }
            saveRevisionSnapshotLS(targetProjId, targetRev, snapData);
          }
          lsOk = true;
        } catch (err) { lsErr = err; }
      } else { lsErr = new Error("localStorage non disponibile"); }

      if (idbOk) {
        if (targetProjId === activeProjId && targetRev >= committedRev) {
          committedRev = targetRev;
          saveStatus = { state: "saved", rev: targetRev, lastSavedAt: rec.updatedAt, lastError: null, storageMode: "indexeddb" };
        }
        await refreshProjectList();
        if (typeof UI !== "undefined" && UI.renderProjectsList) UI.renderProjectsList();
        updateSaveIndicator();
        if (notify) Utils.toast(`💾 "${snapData.name}" salvato e verificato (rev.${targetRev})!`);
        return { ok: true, mode: "indexeddb", rev: targetRev, projectId: targetProjId, contentSha256 };
      }
      if (lsOk) {
        if (targetProjId === activeProjId && targetRev >= committedRev) {
          committedRev = targetRev;
          saveStatus = { state: "degraded", rev: targetRev, lastSavedAt: rec.updatedAt, lastError: idbErr ? String(idbErr.message || idbErr) : "IndexedDB non attivo", storageMode: "degraded" };
        }
        await refreshProjectList();
        if (typeof UI !== "undefined" && UI.renderProjectsList) UI.renderProjectsList();
        updateSaveIndicator();
        if (notify) Utils.toast(`⚠️ "${snapData.name}" salvato in modalità degradata (localStorage, rev.${targetRev}). Consigliato export JSON.`, 3600);
        return { ok: true, mode: "degraded", rev: targetRev, projectId: targetProjId, contentSha256, warning: saveStatus.lastError };
      }
      const errMsg = [idbErr && (idbErr.message || String(idbErr)), lsErr && (lsErr.message || String(lsErr))].filter(Boolean).join(" | ") || "Archivio non scrivibile";
      if (targetProjId === activeProjId) {
        saveStatus = { state: "error", rev: committedRev, lastSavedAt: saveStatus.lastSavedAt, lastError: errMsg, storageMode: "none" };
        updateSaveIndicator();
      }
      Utils.toast(`❌ ERRORE SALVATAGGIO (${errMsg}) — Dati mantenuti in memoria: usa Esporta JSON!`, 5000);
      return { ok: false, error: errMsg, rev: targetRev, projectId: targetProjId };
    };
    saveChain = saveChain.then(run, run);
    return saveChain;
  }

  function loadProjectById(id) {
    ephemeralMode = false;
    const rec = projectList.find(p => p.id === id);
    if (!rec || !rec.data) return { ok: false, error: "Progetto non trovato" };
    let validated;
    try {
      validated = Security.validateAndSanitizeProjectJSON(JSON.stringify(rec.data));
    } catch (err) {
      const msg = String(err && err.message || err);
      Utils.toast(`❌ Progetto non valido (${msg}) — stato attuale preservato`, 4200);
      return { ok: false, error: msg };
    }
    clearTimeout(saveT);
    if (typeof CV360 !== "undefined" && CV360.resetForContext) CV360.resetForContext();
    state = validated; sources20 = rec.sources20 || {}; dxfUnderlay=null;
    activeProjId = rec.id; state.projectId = rec.id;
    switchHistoryBucket(activeProjId);
    committedRev = Number(rec.rev || state.revision || 1);
    dirtyRev = committedRev;
    saveStatus = { state: rec._source === "localStorage" && db ? "degraded" : "saved", rev: committedRev, lastSavedAt: rec.updatedAt || Date.now(), lastError: null, storageMode: rec._source === "localStorage" ? "degraded" : (db ? "indexeddb" : "degraded") };
    try { if (typeof localStorage !== "undefined") localStorage.setItem(LS_ACTIVE_KEY, activeProjId); } catch (_) {}
    selected = null; selectedWallIds.clear(); inspectorOpen = false;
    emit("load_proj");
    const firstRm = (state.rooms || [])[0];
    if (firstRm && typeof MediaStore !== "undefined" && MediaStore.loadPhoto && typeof CV360 !== "undefined") {
      const tok = CV360.getLoadToken ? CV360.getLoadToken() : 0;
      const pidSnap = activeProjId, fidSnap = state.activeFloorId || "fl_0";
      MediaStore.loadPhoto(firstRm.id, { projectId: pidSnap, floorId: fidSnap }).then(dUrl => {
        if (dUrl && activeProjId === pidSnap && (!CV360.getLoadToken || CV360.getLoadToken() === tok)) {
          CV360.loadImageFromDataUrl(dUrl, false, tok);
        }
      }).catch(() => {});
    }
    if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView();
    if (typeof UI !== "undefined" && UI.closeModals) UI.closeModals();
    const rep = state.lastImportReport;
    if (rep && (rep.warningsCount > 0 || rep.guidMigrationsCount > 0 || rep.geometryWarningsCount > 0)) {
      Utils.toast(`📂 Caricato "${state.name}" (${rep.warningsCount + (rep.geometryWarningsCount || 0)} avvisi, ${rep.guidMigrationsCount} GUID migrati)`, 3600);
    } else {
      Utils.toast(`📂 Caricato: "${state.name}"`);
    }
    return { ok: true, report: rep };
  }

  async function importProjectJSON(rawText, opts = {}) {
    const prevSnapshot = {
      sources20, dxfUnderlay, state: JSON.parse(JSON.stringify(state)),
      activeProjId,
      ephemeralMode,
      committedRev,
      dirtyRev,
      selected,
      inspectorOpen
    };
    try {
      let plainText = String(rawText || "");
      try {
        const probe = JSON.parse(plainText);
        if (probe && probe.format === "openrilievo-aes256-gcm-v1") {
          const pwd = opts.passphrase || (typeof UI !== "undefined" && UI.askInput ? await UI.askInput("🔐 Archivio Cifrato AES-256-GCM", "Inserisci la passphrase di decifratura", "", "password") : null);
          if (!pwd) throw new Error("Decifratura annullata");
          plainText = await Security.decryptProjectPayload(plainText, pwd);
        }
      } catch (e) {
        if (e && /Passphrase|Decifratura|cifrato|SHA-256/i.test(String(e.message))) throw e;
      }
      let mediaBundle = null;
      try {
        const rawObj = JSON.parse(plainText);
        if (rawObj && rawObj.mediaBundle && Array.isArray(rawObj.mediaBundle.items)) mediaBundle = rawObj.mediaBundle;
      } catch (_) {}
      const clean = Security.validateAndSanitizeProjectJSON(plainText, { allowPortableMedia: !!mediaBundle });
      const origId = clean.projectId;
      const mode = opts.mode === "replace" ? "replace" : "copy";
      const existsConflict = projectList.some(p => p && p.id === origId);
      clearTimeout(saveT);
      if (typeof CV360 !== "undefined" && CV360.resetForContext) CV360.resetForContext();

      let targetId = origId;
      if (mode !== "replace") {
        targetId = Utils.uid("proj");
        clean.projectId = targetId;
        if (existsConflict && !/\(Copia\)/i.test(clean.name || "")) clean.name = `${clean.name || "Rilievo Importato"} (Copia)`;
        clean.revision = 1;
      }

      const attachments = mediaBundle ? MediaStore.prepareAttachments(mediaBundle, targetId) : [];
      if (mode === "replace" && mediaBundle && (mediaBundle.isPartial || mediaBundle.omitted))
        throw new Error("Backup parziale. Importalo come copia separata.");
      const mediaReport = { restored: attachments.length, failed:0 };
      ephemeralMode = false;
      state = clean; sources20 = opts.sources20 || {}; dxfUnderlay=null;
      activeProjId = targetId;
      state.projectId = targetId;
      state.isDemo = false;
      switchHistoryBucket(activeProjId);
      clearHistoryBucket(activeProjId);
      committedRev = mode === "replace" ? Number(clean.revision || 1) : 0;
      dirtyRev = committedRev;
      selected = null; selectedWallIds.clear(); inspectorOpen = false;
      emit("load_proj");
      const saveRes = await saveNow(false, attachments);
      if (saveRes && saveRes.ok === false) {
        throw new Error(saveRes.error || "Salvataggio nell'archivio locale fallito durante il ripristino");
      }
      return {
        ok: true, projectId: activeProjId, mode, existsConflict,
        report: clean.lastImportReport || null,
        mediaRestored: mediaReport.restored,
        mediaFailed: mediaReport.failed,
        mediaExpected: mediaBundle ? (mediaBundle.expectedCount || mediaBundle.items.length) : 0,
        mediaPartial: !!(mediaBundle && (mediaBundle.isPartial || mediaBundle.omitted > 0)),
        saveRes
      };
    } catch (err) {
      state = prevSnapshot.state; sources20=prevSnapshot.sources20; dxfUnderlay=prevSnapshot.dxfUnderlay;
      activeProjId = prevSnapshot.activeProjId;
      ephemeralMode = prevSnapshot.ephemeralMode;
      committedRev = prevSnapshot.committedRev;
      dirtyRev = prevSnapshot.dirtyRev;
      selected = prevSnapshot.selected;
      inspectorOpen = prevSnapshot.inspectorOpen;
      switchHistoryBucket(activeProjId);
      emit("load_proj");
      throw err;
    }
  }
  async function saveAsNewProject() {
    const wasEphemeral = ephemeralMode;
    const prevId = activeProjId;
    const newId = Utils.uid("proj");
    clearTimeout(saveT);
    ephemeralMode = false;
    activeProjId = newId; state.projectId = newId; state.isDemo = false;
    state.projectGuid = Utils.ifcGuid();
    switchHistoryBucket(newId);
    clearHistoryBucket(newId);
    committedRev = 0; dirtyRev = 0;
    if (!state.name || state.name === "DEMO Appartamento Completo" || state.name === "Anteprima Appartamento Completo") state.name = "Rilievo " + new Date().toLocaleDateString("it-IT");
    if (!wasEphemeral && prevId && prevId !== newId && prevId !== "proj_guided_ephemeral" && typeof MediaStore !== "undefined" && MediaStore.duplicateProjectMedia) {
      try { await MediaStore.duplicateProjectMedia(prevId, newId); }
      catch (err) {
        Utils.toast("Copia foto incompleta. Conserva il progetto di origine. " + err.message, 6000);
        return saveNow(false);
      }
    }
    return saveNow(true);
  }

  async function deleteProjectById(id, opts = {}) {
    if (!opts.skipConfirm && typeof UI !== "undefined" && UI.askConfirm) {
      if (!(await UI.askConfirm("🗑 Elimina Progetto", "Eliminare definitivamente questo rilievo salvato e i relativi allegati?", "Elimina", true))) return { ok: false, cancelled: true };
    }
    if (id === activeProjId) clearTimeout(saveT);
    let idbDelOk = true, lsDelOk = true, mediaRes = { ok: true, removed: 0, remaining: 0 };
    if (db) {
      idbDelOk = await new Promise(r => {
        try {
          const withHistory=db.objectStoreNames.contains("project_revisions");
          const tx=db.transaction(withHistory?[STORE_NAME,"project_revisions"]:[STORE_NAME],"readwrite");
          tx.objectStore(STORE_NAME).delete(id);
          if(withHistory)trimSavedRevisions(tx.objectStore("project_revisions"),id,0);
          tx.oncomplete = () => {
            try {
              const rtx = db.transaction(STORE_NAME, "readonly");
              const chk = rtx.objectStore(STORE_NAME).get(id);
              chk.onsuccess = () => r(!chk.result);
              chk.onerror = () => r(false);
            } catch (_) { r(false); }
          };
          tx.onerror = () => r(false);
          tx.onabort = () => r(false);
        } catch (_) { r(false); }
      });
    }
    if (typeof MediaStore !== "undefined" && MediaStore.deleteProjectMedia) {
      mediaRes = await MediaStore.deleteProjectMedia(id);
    }
    if (typeof localStorage !== "undefined") {
      try {
        const all = readLocalStorageProjectsMap();
        delete all[id];
        localStorage.setItem(LS_PROJS_KEY, JSON.stringify(all));
        const verifyMap = readLocalStorageProjectsMap();
        const revs=JSON.parse(localStorage.getItem(LS_REVS_KEY)||"{}");
        delete revs[id];
        localStorage.setItem(LS_REVS_KEY,JSON.stringify(revs));
        if(localStorage.getItem(LS_ACTIVE_KEY)===id)localStorage.removeItem(LS_ACTIVE_KEY);
        lsDelOk = !verifyMap[id]&&!JSON.parse(localStorage.getItem(LS_REVS_KEY)||"{}")[id];
      } catch (_) { lsDelOk = false; }
    }
    historyByProject.delete(id);
    await refreshProjectList();
    if (typeof UI !== "undefined" && UI.renderProjectsList) UI.renderProjectsList();
    const verified = !!(idbDelOk && lsDelOk && (!mediaRes || mediaRes.ok !== false));
    if (verified) {
      Utils.toast("🗑️ Progetto ed allegati eliminati e verificati");
      return { ok: true, verified: true, id };
    }
    Utils.toast("⚠️ Eliminazione incompleta: alcuni dati risultano ancora presenti in archivio", 4200);
    return { ok: false, verified: false, id, idbDelOk, lsDelOk, mediaRes };
  }

  function createBlockDemo(){return RCModel.build(true,createEmptyState)}
  function previewDemo(index){
    return [createDemoState,createDemoVillettaState,createBlockDemo][index]();
  }
  function resetDemo(index=0) {
    multiWallMode=false; joinPickMode=false; endWallDrag(); endCornerDrag();
    clearTimeout(saveT);
    ephemeralMode = false;
    if (typeof CV360 !== "undefined" && CV360.resetForContext) CV360.resetForContext();
    dxfUnderlay = null;
    sources20={}; state = previewDemo(index);
    activeProjId = "proj_demo"; state.projectId = activeProjId;
    switchHistoryBucket(activeProjId);
    clearHistoryBucket(activeProjId);
    committedRev = 1; dirtyRev = 1;
    selected = null; selectedWallIds.clear(); inspectorOpen = false;
    if (typeof Plan2D !== "undefined" && Plan2D.clearBgPlan) Plan2D.clearBgPlan(true);
    emit("reset");
    if (typeof UI !== "undefined" && UI.closeModals) UI.closeModals();
    Utils.toast("Demo ripristinata in spazio isolato (progetti utente preservati)");
  }

  function setWallPreview(prev) {
    wallPreview = prev;
    const hud = document.getElementById("closeWallHud");
    if (hud) {
      if (prev) {
        const len = Math.hypot(prev.x2 - prev.x1, prev.y2 - prev.y1);
        document.getElementById("cwLbl").textContent = `🔗 Anteprima (${Utils.fmtDim(len, state.unit)} ${state.unit})`;
        document.getElementById("cwTypeSel").value = prev.wallType || "external";
        hud.classList.add("open");
      } else {
        hud.classList.remove("open");
      }
    }
    listeners.forEach(fn => fn(state, selected, "wall_preview"));
  }
  function findMissingRoomWall() {
    const eps = 0.12;
    // Priority 1: Check every existing room polygon edge to see if a wall is missing along it!
    for (const rm of (state.rooms || [])) {
      if (!rm.poly || rm.poly.length < 3) continue;
      const m = Utils.polygonMetrics(rm.poly);
      for (let i = 0; i < rm.poly.length; i++) {
        const a = rm.poly[i], b = rm.poly[(i + 1) % rm.poly.length];
        const eLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (eLen < 0.25) continue;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const hasWall = state.walls.some(w => {
          const pm = Utils.projectPointOnSegment(mx, my, w.x1, w.y1, w.x2, w.y2);
          const pa = Utils.projectPointOnSegment(a.x, a.y, w.x1, w.y1, w.x2, w.y2);
          const pb = Utils.projectPointOnSegment(b.x, b.y, w.x1, w.y1, w.x2, w.y2);
          return pm.dist < eps && (pa.dist < eps || pb.dist < eps);
        });
        if (!hasWall) {
          // Determine innerSide so thickness extrudes AWAY from room center (m.cx, m.cy)
          const dx = b.x - a.x, dy = b.y - a.y, nx = -dy / eLen, ny = dx / eLen;
          const toCenter = (m.cx - mx) * nx + (m.cy - my) * ny;
          const innerSide = toCenter >= 0 ? 1 : -1;
          return { x1: +a.x.toFixed(3), y1: +a.y.toFixed(3), x2: +b.x.toFixed(3), y2: +b.y.toFixed(3), innerSide, isExternal: Utils.isRoomExternal(rm) };
        }
      }
    }
    // Priority 2: Find open wall endpoints (degree-1 vertices not connected to any other wall!)
    const openEnds = [];
    for (const w of state.walls) {
      for (const ep of [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]) {
        let touches = 0;
        for (const o of state.walls) {
          if (o.id === w.id) continue;
          const pr = Utils.projectPointOnSegment(ep.x, ep.y, o.x1, o.y1, o.x2, o.y2);
          if (pr.dist < eps) touches++;
        }
        if (touches === 0 && !openEnds.some(p => Math.hypot(p.x - ep.x, p.y - ep.y) < eps)) openEnds.push(ep);
      }
    }
    if (openEnds.length >= 2) {
      const a = openEnds[0], b = openEnds[1];
      let cx = 0, cy = 0;
      for (const w of state.walls) { cx += (w.x1 + w.x2) / 2; cy += (w.y1 + w.y2) / 2; }
      cx /= Math.max(1, state.walls.length); cy /= Math.max(1, state.walls.length);
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      const toCenter = (cx - (a.x + b.x) / 2) * nx + (cy - (a.y + b.y) / 2) * ny;
      return { x1: +a.x.toFixed(3), y1: +a.y.toFixed(3), x2: +b.x.toFixed(3), y2: +b.y.toFixed(3), innerSide: toCenter >= 0 ? 1 : -1, isExternal: false };
    }
    return null;
  }
  function previewCloseRoom() {
    const gap = findMissingRoomWall();
    if (!gap) {
      Utils.toast("ℹ️ Nessun lato aperto trovato! Per creare un muro libero in 3D usa 🧱 +Muro.");
      return false;
    }
    const wType = gap.isExternal ? "parapet" : "external";
    setWallPreview({
      x1: gap.x1, y1: gap.y1, x2: gap.x2, y2: gap.y2,
      wallType: wType,
      thickness: wType === "parapet" ? 0.12 : 0.30,
      height: wType === "parapet" ? 1.00 : state.roomHeight,
      innerSide: gap.innerSide
    });
    Utils.toast("🔗 Anteprima chiusura vano attiva! Controlla il lato (⇄) e premi ✓ Crea.", 3000);
    return true;
  }

  // AUTO-BIND & AUTO-SPLIT WHEN DRAGGING OR DRAWING A WALL INTO ANOTHER WALL
  function autoConnectWall(wallId = null, notify = true) {
    if (!state.walls || state.walls.length < 2) return 0;
    const dedup = Utils.deduplicateParallelWalls(state.walls, state.openings, state.electrical, 0.35);
    Utils.trimWallIntersectionsFlush(state.walls, 0.36);
    Utils.splitIntersectingWalls(state.walls, state.openings, state.electrical, 0.14);
    const trimmed = Utils.trimWallIntersectionsFlush(state.walls, 0.36);
    const splits = Utils.splitIntersectingWalls(state.walls, state.openings, state.electrical, 0.14);
    const total = dedup + trimmed + splits;
    if (total > 0) {
      bindRoomVerticesToWalls(true);
      syncRoomsFromWalls();
      emit("auto_connect_wall");
      if (notify) Utils.toast(`🔗 Muri collegati e divisi all'intersezione (${splits ? splits + " divisioni" : "giunto a filo"})`);
    }
    return total;
  }

  function commitWallPreview() {
    if (!wallPreview) return;
    const p = wallPreview;
    const len = Math.hypot(p.x2 - p.x1, p.y2 - p.y1);
    if (len < 0.08) { setWallPreview(null); return; }
    snapshot();
    state.isDemo = false;
    const isPar = p.wallType === "parapet", isInt = p.wallType === "partition", isBnd = p.wallType === "boundary";
    const pref = Math.max(1, (state.rooms && state.rooms.length) ? state.rooms.length : 1);
    let idx = 1;
    while (wallCodeTaken(`${pref}.${idx}`)) idx++;
    const nw = {
      id: Utils.uid("w"), wallCode: `${pref}.${idx}`, globalId: Utils.ifcGuid(),
      ifcClass: isPar ? "IfcRailing" : "IfcWall",
      x1: +p.x1.toFixed(3), y1: +p.y1.toFixed(3), x2: +p.x2.toFixed(3), y2: +p.y2.toFixed(3),
      thickness: isPar ? Utils.getParapetSpec(p.railingType || "ringhiera").thickness : (isBnd ? 0.15 : (isInt ? 0.10 : 0.30)),
      height: isPar ? Utils.getParapetSpec(p.railingType || "ringhiera").height : state.roomHeight,
      wallType: p.wallType || "external",
      thermalBoundary: isBnd ? "unknown" : (isInt ? "heated_adjacent" : "exterior"),
      railingType: isPar ? Utils.getParapetSpec(p.railingType || "ringhiera").railingType : undefined,
      thicknessKnown: isPar ? true : false,
      thicknessSource: isPar ? "observed" : "assumed",
      dimSource: "observed",
      stratigraphy: isPar ? Utils.getParapetSpec(p.railingType || "ringhiera").stratigraphy : (isBnd ? "Muro di confine (altra proprietà — spessore ignoto)" : (isInt ? "Tramezzo 10 cm (convenzionale)" : "Muratura esterna 30 cm (convenzionale)")),
      innerSide: p.innerSide || 1
    };
    state.walls.push(nw);
    Utils.deduplicateParallelWalls(state.walls, state.openings, state.electrical, 0.35);
    // Auto-detect room if none exists yet inside the newly closed perimeter
    const nv = Utils.wallVec(nw);
    const testPt = { x: (nw.x1 + nw.x2)/2 + nv.nx * nw.innerSide * 0.35, y: (nw.y1 + nw.y2)/2 + nv.ny * nw.innerSide * 0.35 };
    if (!(state.rooms || []).some(rm => rm.poly && Utils.pointInPoly(testPt.x, testPt.y, rm.poly))) {
      const poly = Utils.detectRoomPolygonAt(testPt.x, testPt.y, state.walls);
      if (poly) {
        const rNum = (state.rooms || []).length + 1;
        state.rooms.push({
          id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
          code: `VANO ${String(rNum).padStart(2, "0")}`, use: isPar ? "Balcone" : `Stanza ${rNum}`,
          isExternal: isPar, floorMat: isPar ? "cotto" : "parquet", height: state.roomHeight, poly
        });
      }
    }
    bindRoomVerticesToWalls(false);
    setWallPreview(null);
    setSelected({ type: "wall", id: nw.id }, false);
    emit("wall_close_commit");
    Utils.toast(`✅ Parete ${nw.wallCode} (${Utils.fmtDim(len, state.unit)} ${state.unit}) creata!`);
  }
  async function clearAllForNewSurvey() {
    if (!(await UI.askConfirm("🆕 Nuovo Rilievo", "Iniziare un rilievo vuoto? (I progetti salvati restano in Memoria 💾)", "Inizia Nuovo", true))) return;
    clearTimeout(saveT);
    if (activeProjId !== "proj_demo" || !state.isDemo) await saveNow(false);
    if (typeof CV360 !== "undefined" && CV360.resetForContext) CV360.resetForContext();
    ephemeralMode = false;
    const newId = Utils.uid("proj");
    sources20={}; state = createEmptyState(); dxfUnderlay = null;
    state.projectId = newId; activeProjId = newId;
    switchHistoryBucket(newId); clearHistoryBucket(newId);
    committedRev = 0; dirtyRev = 0;
    selected = null; selectedWallIds.clear(); inspectorOpen = false; setWallPreview(null);
    emit("new_survey"); saveNow(false);
    if (typeof Plan2D !== "undefined" && Plan2D.clearBgPlan) Plan2D.clearBgPlan(true);
    if (typeof Plan2D !== "undefined") Plan2D.fitView();
    Utils.toast("🆕 Nuovo rilievo avviato dall'origine 0,0,0! Imposta Comune e Zona Climatica.");
    if (typeof UI !== "undefined" && UI.openSiteClimateModal) setTimeout(() => UI.openSiteClimateModal(), 120);
  }



  // PRIORITÀ 4: MULTI-PIANO (IfcBuildingStorey) — Zero-regression active-floor architecture!
  function ensureFloors() {
    if (!Array.isArray(state.floors) || !state.floors.length) {
      state.floors = [{
        id: "fl_0", globalId: Utils.ifcGuid(), code: "PT", name: "Piano Terra",
        elevation: 0.00, height: state.roomHeight || 2.70,
        walls: state.walls, columns: state.columns || [], stairs: state.stairs || [],
        rooms: state.rooms || [], openings: state.openings || [],
        electrical: state.electrical || [], furniture: state.furniture || []
      }];
      state.activeFloorId = "fl_0";
    }
    if (!state.activeFloorId || !state.floors.some(fl => fl.id === state.activeFloorId)) {
      state.activeFloorId = state.floors[0].id;
    }
    syncActiveFloor();
  }

  function syncActiveFloor() {
    if (!Array.isArray(state.floors) || !state.floors.length) return;
    const fl = state.floors.find(x => x.id === state.activeFloorId) || state.floors[0];
    if (!fl) return;
    fl.height = state.roomHeight || fl.height || 2.70;
    fl.walls = state.walls;
    fl.columns = state.columns || [];
    fl.stairs = state.stairs || [];
    fl.rooms = state.rooms || [];
    fl.openings = state.openings || [];
    fl.electrical = state.electrical || [];
    fl.furniture = state.furniture || [];
  }

  function getAllFloorsData() {
    ensureFloors();
    return state.floors;
  }

  function getLowerFloorWalls() {
    ensureFloors();
    const idx = state.floors.findIndex(f => f.id === state.activeFloorId);
    if (idx <= 0) return [];
    const lower = state.floors[idx - 1];
    return (lower && Array.isArray(lower.walls)) ? lower.walls.filter(w => w.wallType === "external" || w.wallType === "boundary") : [];
  }

  function switchFloor(floorId) {
    ensureFloors();
    if (floorId === state.activeFloorId) return true;
    const target = state.floors.find(fl => fl.id === floorId);
    if (!target) return false;
    syncActiveFloor();
    state.activeFloorId = target.id;
    state.roomHeight = target.height || 2.70;
    state.walls = Array.isArray(target.walls) ? target.walls : [];
    state.columns = Array.isArray(target.columns) ? target.columns : [];
    state.stairs = Array.isArray(target.stairs) ? target.stairs : [];
    state.rooms = Array.isArray(target.rooms) ? target.rooms : [];
    state.openings = Array.isArray(target.openings) ? target.openings : [];
    state.electrical = Array.isArray(target.electrical) ? target.electrical : [];
    state.furniture = Array.isArray(target.furniture) ? target.furniture : [];
    if (typeof CV360 !== "undefined" && CV360.resetForContext) CV360.resetForContext();
    selected = null; selectedWallIds.clear(); inspectorOpen = false;
    bindRoomVerticesToWalls(false);
    emit("floor_switch");
    Utils.toast(`🏢 Piano attivo: ${target.name} (Quota ${target.elevation >= 0 ? "+" : ""}${target.elevation.toFixed(2)} m)`);
    return true;
  }

  function addFloor(copyPerimeter = true) {
    ensureFloors();
    if (state.floors.length >= 10) { Utils.toast("⚠️ Limite massimo di 10 piani raggiunto"); return null; }
    snapshot();
    syncActiveFloor();
    const prevFl = state.floors[state.floors.length - 1];
    const nextIdx = state.floors.length;
    const newElev = +((prevFl.elevation || 0) + (prevFl.height || state.roomHeight || 2.70) + 0.30).toFixed(2); // +30 cm solaio interpiano
    const newH = state.roomHeight || 2.70;
    const newId = Utils.uid("fl");
    let clonedWalls = [], clonedCols = [], clonedStairs = [], clonedRooms = [];
    if (copyPerimeter) {
      clonedWalls = (prevFl.walls || []).filter(w => w.wallType === "external").map(w => {
        const cw = { ...JSON.parse(JSON.stringify(w)), id: Utils.uid("w"), globalId: Utils.ifcGuid(), height: newH };
        const oldOff = Utils.getWallOffsets(cw);
        if (oldOff.ref !== "outer") {
          const cv = Utils.wallVec(cw);
          cw.referenceLine = "outer";
          const newOff = Utils.getWallOffsets(cw);
          const sh = oldOff.dMid - newOff.dMid;
          cw.x1 = +(cw.x1 + cv.nx * sh).toFixed(3); cw.y1 = +(cw.y1 + cv.ny * sh).toFixed(3);
          cw.x2 = +(cw.x2 + cv.nx * sh).toFixed(3); cw.y2 = +(cw.y2 + cv.ny * sh).toFixed(3);
        }
        return cw;
      });
      clonedCols = (prevFl.columns || []).map(c => ({
        ...JSON.parse(JSON.stringify(c)), id: Utils.uid("col"), globalId: Utils.ifcGuid(), H: newH
      }));
      clonedStairs = (prevFl.stairs || []).map(s => ({
        ...JSON.parse(JSON.stringify(s)), id: Utils.uid("st"), globalId: Utils.ifcGuid(), H: newH
      }));
    }
    const newFl = {
      id: newId, globalId: Utils.ifcGuid(),
      code: `P${nextIdx}`, name: `Piano ${nextIdx}`,
      elevation: newElev, height: newH,
      walls: clonedWalls, columns: clonedCols, stairs: clonedStairs,
      rooms: clonedRooms, openings: [], electrical: [], furniture: []
    };
    state.floors.push(newFl);
    state.activeFloorId = newId;
    state.roomHeight = newH;
    state.walls = newFl.walls; state.columns = newFl.columns; state.stairs = newFl.stairs;
    state.rooms = newFl.rooms; state.openings = newFl.openings; state.electrical = newFl.electrical; state.furniture = newFl.furniture;
    if (typeof CV360 !== "undefined" && CV360.resetForContext) CV360.resetForContext();
    syncElevatorsAfterFloorChange();
    selected = null; selectedWallIds.clear(); inspectorOpen = false;
    emit("floor_add");
    Utils.toast(`🏢 Creato ${newFl.name} (Quota +${newElev.toFixed(2)} m${copyPerimeter ? " • perimetro copiato" : ""})!`, 2800);
    return newFl;
  }

  async function deleteCurrentFloor() {
    ensureFloors();
    if (state.floors.length <= 1) { Utils.toast("ℹ️ Impossibile eliminare l'unico piano presente"); return false; }
    const cur = state.floors.find(fl => fl.id === state.activeFloorId);
    if (!cur) return false;
    const ok = await UI.askConfirm("🗑 Elimina Piano", `Eliminare definitivamente ${cur.name} (${cur.code})?`, "Elimina Piano", true);
    if (!ok) return false;
    snapshot();
    const idx = state.floors.findIndex(fl => fl.id === cur.id);
    state.floors.splice(idx, 1);
    const fallback = state.floors[Math.max(0, idx - 1)];
    state.activeFloorId = fallback.id;
    state.roomHeight = fallback.height || 2.70;
    state.walls = fallback.walls; state.columns = fallback.columns; state.stairs = fallback.stairs;
    state.rooms = fallback.rooms; state.openings = fallback.openings; state.electrical = fallback.electrical; state.furniture = fallback.furniture;
    if (typeof CV360 !== "undefined" && CV360.resetForContext) CV360.resetForContext();
    syncElevatorsAfterFloorChange();
    selected = null; selectedWallIds.clear(); inspectorOpen = false;
    emit("floor_delete");
    Utils.toast(`🗑️ Eliminato ${cur.name} — tornato a ${fallback.name}`);
    return true;
  }

  function syncElevatorsAfterFloorChange() {
    ensureFloors();
    const validIds = new Set(state.floors.map(f => f.id));
    for (const fl of state.floors) {
      for (const sr of (fl.stairs || [])) {
        if (sr.kind !== "elevator") continue;
        if (Array.isArray(sr.servedFloorIds)) {
          sr.servedFloorIds = sr.servedFloorIds.filter(fid => validIds.has(fid));
          if (!sr.servedFloorIds.length) sr.servedFloorIds = [fl.id];
          sr.floorsCount = sr.servedFloorIds.length;
        } else if (sr.autoFloors !== false) {
          sr.floorsCount = state.floors.length;
        }
      }
    }
  }

  function reorderFloor(fromIdx, toIdx) {
    ensureFloors();
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= state.floors.length || toIdx >= state.floors.length || fromIdx === toIdx) return false;
    snapshot();
    syncActiveFloor();
    const [moved] = state.floors.splice(fromIdx, 1);
    state.floors.splice(toIdx, 0, moved);
    let curElev = 0;
    state.floors.forEach((fl, idx) => {
      fl.elevation = +curElev.toFixed(2);
      fl.code = idx === 0 ? "PT" : `P${idx}`;
      curElev += (Number(fl.height) || 2.70) + 0.30;
    });
    syncElevatorsAfterFloorChange();
    emit("floor_reorder");
    return true;
  }

  // POINT 1: MICRO-GAP (< 25 cm) & OPEN NODES DETECTOR + AUTO-CLOSE
  function detectWallMicroGaps(maxGap = 0.25, notify = true) {
    const epsTouch = 0.025, gaps = [], openNodes = [];
    const walls = state.walls || [];
    for (const w of walls) {
      for (const endIdx of [1, 2]) {
        const ex = endIdx === 1 ? w.x1 : w.x2, ey = endIdx === 1 ? w.y1 : w.y2;
        let touches = false, nearest = null;
        for (const o of walls) {
          if (o.id === w.id) continue;
          const pr = Utils.projectPointOnSegment(ex, ey, o.x1, o.y1, o.x2, o.y2);
          if (pr.dist <= epsTouch) { touches = true; break; }
          if (pr.dist <= maxGap && (!nearest || pr.dist < nearest.dist)) {
            nearest = { targetWallId: o.id, tx: pr.x, ty: pr.y, dist: pr.dist };
          }
        }
        if (!touches) {
          if (nearest) {
            gaps.push({ wallId: w.id, endIdx, x: ex, y: ey, tx: nearest.tx, ty: nearest.ty, dist: +nearest.dist.toFixed(3), targetWallId: nearest.targetWallId });
          } else {
            openNodes.push({ wallId: w.id, endIdx, x: ex, y: ey, code: w.wallCode || "" });
          }
        }
      }
    }
    microGapDiag = { gaps, openNodes, maxGap, ts: Date.now() };
    listeners.forEach(fn => fn(state, selected, "microgap"));
    if (notify) {
      if (!gaps.length && !openNodes.length) Utils.toast("✅ Involucro muri integro: 0 micro-gap (<25 cm) e 0 nodi aperti!");
      else Utils.toast(`🔍 Rilevati ${gaps.length} micro-gap (<25 cm) e ${openNodes.length} nodi aperti (evidenziati in 2D)`, 3400);
    }
    return microGapDiag;
  }

  function closeMicroGaps(maxGap = 0.25) {
    const diag = detectWallMicroGaps(maxGap, false);
    if (!diag.gaps.length) {
      lastMicroGapReport = { closed: 0, movements: [], skipped: [] };
      Utils.toast("✅ Nessun micro-gap (<25 cm) da chiudere");
      return 0;
    }
    snapshot();
    const handled = new Set();
    const movements = [], skipped = [];
    let fixed = 0;
    const keyOf = (wid, eIdx) => `${wid}:${eIdx}`;
    const setEnd = (w, eIdx, nx, ny) => {
      const ox = eIdx === 1 ? w.x1 : w.x2, oy = eIdx === 1 ? w.y1 : w.y2;
      const otherX = eIdx === 1 ? w.x2 : w.x1, otherY = eIdx === 1 ? w.y2 : w.y1;
      if (Math.hypot(nx - otherX, ny - otherY) < 0.05) {
        skipped.push({ wallId: w.id, endIdx: eIdx, reason: "zero_length_guard" });
        return false;
      }
      if (eIdx === 1) { w.x1 = +nx.toFixed(3); w.y1 = +ny.toFixed(3); }
      else { w.x2 = +nx.toFixed(3); w.y2 = +ny.toFixed(3); }
      movements.push({ wallId: w.id, endIdx: eIdx, from: [ox, oy], to: [+nx.toFixed(3), +ny.toFixed(3)], delta: +Math.hypot(nx - ox, ny - oy).toFixed(3) });
      return true;
    };
    for (const g of diag.gaps) {
      const k1 = keyOf(g.wallId, g.endIdx);
      if (handled.has(k1)) continue;
      const wA = getWallById(g.wallId), wB = getWallById(g.targetWallId);
      if (!wA || !wB) continue;
      const recip = diag.gaps.find(o => o.wallId === g.targetWallId && o.targetWallId === g.wallId && !handled.has(keyOf(o.wallId, o.endIdx)) && Math.hypot(o.x - g.x, o.y - g.y) <= maxGap + 0.01);
      if (recip) {
        const k2 = keyOf(recip.wallId, recip.endIdx);
        const vA = Utils.wallVec(wA), vB = Utils.wallVec(wB);
        const cross = Math.abs(vA.ux * vB.uy - vA.uy * vB.ux);
        let node = null;
        if (cross > 0.08) {
          const hit = Utils.lineIntersect(wA.x1, wA.y1, wA.x2, wA.y2, wB.x1, wB.y1, wB.x2, wB.y2);
          if (hit && Math.hypot(hit.x - g.x, hit.y - g.y) <= maxGap * 2.5 && Math.hypot(hit.x - recip.x, hit.y - recip.y) <= maxGap * 2.5) node = hit;
        }
        if (!node) node = { x: (g.x + recip.x) / 2, y: (g.y + recip.y) / 2 };
        const okA = setEnd(wA, g.endIdx, node.x, node.y);
        const okB = setEnd(wB, recip.endIdx, node.x, node.y);
        handled.add(k1); handled.add(k2);
        if (okA || okB) fixed++;
      } else {
        if (setEnd(wA, g.endIdx, g.tx, g.ty)) fixed++;
        handled.add(k1);
      }
    }
    syncRoomsFromWalls();
    detectWallMicroGaps(maxGap, false);
    lastMicroGapReport = { closed: fixed, movements, skipped };
    emit("close_microgaps");
    Utils.toast(`🔧 Chiusi ${fixed} giunti (nodo comune senza sovrapposizioni, ${movements.length} estremi aggiornati)!`);
    return fixed;
  }

  function clearDiagnostics() {
    microGapDiag = null;
    uncoveredRegions = [];
    listeners.forEach(fn => fn(state, selected, "diag_clear"));
  }

  // POINT 1: 1-TAP CHIUDI BALCONE (generates missing IfcRailing parapets on open external edges)
  function closeBalconyParapets(roomId = null) {
    const targetRooms = roomId
      ? (state.rooms || []).filter(r => r.id === roomId)
      : (state.rooms || []).filter(r => Utils.isRoomExternal(r));
    if (!targetRooms.length) {
      Utils.toast("⚠️ Nessun vano esterno/balcone trovato da chiudere con parapetti");
      return 0;
    }
    const eps = 0.16;
    const toAdd = [];
    for (const rm of targetRooms) {
      if (!rm.poly || rm.poly.length < 3) continue;
      const m = Utils.polygonMetrics(rm.poly);
      for (let i = 0; i < rm.poly.length; i++) {
        const a = rm.poly[i], b = rm.poly[(i + 1) % rm.poly.length];
        const eLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (eLen < 0.25) continue;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const hasWall = state.walls.some(w => {
          const pm = Utils.projectPointOnSegment(mx, my, w.x1, w.y1, w.x2, w.y2);
          const wv = Utils.wallVec(w);
          const dx = (b.x - a.x) / eLen, dy = (b.y - a.y) / eLen;
          return pm.dist < eps + (w.thickness || 0.12) && Math.abs(dx * wv.ux + dy * wv.uy) > 0.85;
        });
        if (!hasWall) {
          const dx = b.x - a.x, dy = b.y - a.y, nx = -dy / eLen, ny = dx / eLen;
          const toCenter = (m.cx - mx) * nx + (m.cy - my) * ny;
          toAdd.push({
            x1: +a.x.toFixed(3), y1: +a.y.toFixed(3),
            x2: +b.x.toFixed(3), y2: +b.y.toFixed(3),
            innerSide: toCenter >= 0 ? 1 : -1
          });
        }
      }
    }
    if (!toAdd.length) {
      Utils.toast("✅ Tutti i lati esterni del balcone hanno già un parapetto/muro!");
      return 0;
    }
    snapshot();
    const pref = Math.max(1, (state.rooms || []).length);
    for (const p of toAdd) {
      let idx = 1;
      while (wallCodeTaken(`${pref}.${idx}`)) idx++;
      state.walls.push({
        id: Utils.uid("w"), wallCode: `${pref}.${idx}`, globalId: Utils.ifcGuid(),
        ifcClass: "IfcRailing",
        x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2,
        thickness: 0.05, height: 1.00, wallType: "parapet", railingType: "ringhiera",
        thicknessKnown: true, stratigraphy: "Parapetto Ringhiera 5 cm H=1,00 m", innerSide: p.innerSide
      });
    }
    emit("close_balcony");
    Utils.toast(`⊞ Generati ${toAdd.length} parapetti (H=1,00 m) sui lati aperti del balcone!`);
    return toAdd.length;
  }

  // POINT 3: VERIFICA COPERTURA VANI (finds closed wall-bounded regions without IfcSpace -> exact clear face inset!)
  function insetPolygonToWallClearFaces(rawPoly, walls) {
    if (!rawPoly || rawPoly.length < 3 || !walls || !walls.length) return { poly: rawPoly, isTrueInner: false };
    const bm = Utils.polygonMetrics(rawPoly);
    const miterMap = new Map();
    for (const w of walls) miterMap.set(w.id, Utils.computeWallMiter(w, walls));
    const n = rawPoly.length;
    const edgeLines = [];
    let anyOuter = false;
    for (let i = 0; i < n; i++) {
      const a = rawPoly[i], b = rawPoly[(i + 1) % n];
      const eLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (eLen < 0.05) { edgeLines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }); continue; }
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const eux = (b.x - a.x) / eLen, euy = (b.y - a.y) / eLen;
      let bestW = null, bestD = 0.22;
      for (const w of walls) {
        const wv = Utils.wallVec(w);
        if (Math.abs(eux * wv.ux + euy * wv.uy) < 0.90) continue;
        const m = miterMap.get(w.id);
        const dIn = Utils.projectPointOnSegment(mx, my, m.in1.x, m.in1.y, m.in2.x, m.in2.y).dist;
        const dExt = Utils.projectPointOnSegment(mx, my, m.ext1.x, m.ext1.y, m.ext2.x, m.ext2.y).dist;
        const dMin = Math.min(dIn, dExt);
        if (dMin < bestD) { bestD = dMin; bestW = w; }
      }
      if (bestW) {
        const m = miterMap.get(bestW.id);
        const dInC = Utils.projectPointOnSegment(bm.cx, bm.cy, m.in1.x, m.in1.y, m.in2.x, m.in2.y).dist;
        const dExtC = Utils.projectPointOnSegment(bm.cx, bm.cy, m.ext1.x, m.ext1.y, m.ext2.x, m.ext2.y).dist;
        if (dExtC < dInC - 0.005) {
          edgeLines.push({ x1: m.ext1.x, y1: m.ext1.y, x2: m.ext2.x, y2: m.ext2.y });
          anyOuter = true;
        } else {
          edgeLines.push({ x1: m.in1.x, y1: m.in1.y, x2: m.in2.x, y2: m.in2.y });
        }
      } else {
        edgeLines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
    }
    const out = [];
    for (let i = 0; i < n; i++) {
      const Lprev = edgeLines[(i - 1 + n) % n], Lcurr = edgeLines[i];
      const hit = Utils.lineIntersect(Lprev.x1, Lprev.y1, Lprev.x2, Lprev.y2, Lcurr.x1, Lcurr.y1, Lcurr.x2, Lcurr.y2);
      const cur = rawPoly[i];
      if (hit && Math.hypot(hit.x - cur.x, hit.y - cur.y) < 1.5) out.push({ x: +hit.x.toFixed(3), y: +hit.y.toFixed(3) });
      else out.push({ x: +cur.x.toFixed(3), y: +cur.y.toFixed(3) });
    }
    return { poly: out, isTrueInner: anyOuter };
  }
  function scanUncoveredRoomRegions(notify = true) {
    uncoveredRegions = [];
    const MIN_AREA = 0.80, MAX_AREA = 300, MAX_REGIONS = 20;
    let truncated = false;
    if (!state.walls || state.walls.length < 3) {
      lastUncoveredScanInfo = { found: 0, minArea: MIN_AREA, maxArea: MAX_AREA, maxRegions: MAX_REGIONS, truncated: false };
      if (notify) Utils.toast("⚠️ Servono almeno 3 muri chiusi per verificare la copertura vani");
      listeners.forEach(fn => fn(state, selected, "uncovered"));
      return uncoveredRegions;
    }
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const w of state.walls) {
      minX = Math.min(minX, w.x1, w.x2); maxX = Math.max(maxX, w.x1, w.x2);
      minY = Math.min(minY, w.y1, w.y2); maxY = Math.max(maxY, w.y1, w.y2);
    }
    const spanX = maxX - minX, spanY = maxY - minY;
    if (spanX < 0.5 || spanY < 0.5) {
      lastUncoveredScanInfo = { found: 0, minArea: MIN_AREA, maxArea: MAX_AREA, maxRegions: MAX_REGIONS, truncated: false };
      return uncoveredRegions;
    }
    const step = Utils.clamp(Math.min(spanX, spanY) / 14, 0.35, 0.75);
    const isCovered = (px, py) => {
      if ((state.rooms || []).some(rm => rm.poly && Utils.pointInPoly(px, py, rm.poly))) return true;
      if (uncoveredRegions.some(u => Utils.pointInPoly(px, py, u.poly))) return true;
      return false;
    };
    const isNearWall = (px, py) => state.walls.some(w => Utils.projectPointOnSegment(px, py, w.x1, w.y1, w.x2, w.y2).dist < Math.max(0.18, (w.thickness || 0.1) * 0.75));
    for (let gx = minX + step * 0.5; gx < maxX; gx += step) {
      for (let gy = minY + step * 0.5; gy < maxY; gy += step) {
        if (isCovered(gx, gy) || isNearWall(gx, gy)) continue;
        const rawPoly = Utils.detectRoomPolygonAt(gx, gy, state.walls);
        if (!rawPoly || rawPoly.length < 3) continue;
        const insetRes = insetPolygonToWallClearFaces(rawPoly, state.walls);
        const poly = insetRes.poly;
        const m = Utils.polygonMetrics(poly);
        if (m.area < MIN_AREA || m.area > MAX_AREA) continue;
        if (isCovered(m.cx, m.cy)) continue;
        if ((state.rooms || []).some(rm => { const rmM = Utils.polygonMetrics(rm.poly); return Utils.pointInPoly(rmM.cx, rmM.cy, poly); })) continue;
        if (uncoveredRegions.length >= MAX_REGIONS) { truncated = true; break; }
        uncoveredRegions.push({ id: Utils.uid("unc"), poly, isTrueInner: insetRes.isTrueInner, area: +m.area.toFixed(2), cx: m.cx, cy: m.cy });
      }
      if (truncated) break;
    }
    lastUncoveredScanInfo = { found: uncoveredRegions.length, minArea: MIN_AREA, maxArea: MAX_AREA, maxRegions: MAX_REGIONS, truncated };
    listeners.forEach(fn => fn(state, selected, "uncovered"));
    if (notify) {
      if (!uncoveredRegions.length) Utils.toast("✅ Copertura vani 100%: nessuna regione chiusa priva di IfcSpace!");
      else Utils.toast(`🧩 Trovate ${uncoveredRegions.length} regioni${truncated ? " (scansione parziale, limite 20)" : ""} — toccale in 2D per crearle!`, 3600);
    }
    return uncoveredRegions;
  }
  function createRoomFromUncovered(idx) {
    const u = uncoveredRegions[idx];
    if (!u || !u.poly) return null;
    snapshot();
    const usedCodes = new Set((state.rooms || []).map(r => String(r.code || "").toUpperCase()));
    let rNum = 1;
    while (usedCodes.has(`VANO ${String(rNum).padStart(2, "0")}`)) rNum++;
    let parLen = 0, totLen = 0;
    for (let i = 0; i < u.poly.length; i++) {
      const a = u.poly[i], b = u.poly[(i + 1) % u.poly.length];
      const eLen = Math.hypot(b.x - a.x, b.y - a.y);
      totLen += eLen;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (state.walls.some(w => w.wallType === "parapet" && Utils.projectPointOnSegment(mx, my, w.x1, w.y1, w.x2, w.y2).dist < 0.25)) parLen += eLen;
    }
    const isExt = parLen > totLen * 0.20;
    const rm = {
      id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
      code: `VANO ${String(rNum).padStart(2, "0")}`,
      use: isExt ? "Balcone" : `Locale ${rNum}`,
      isExternal: isExt, floorMat: isExt ? "cotto" : "parquet",
      height: state.roomHeight, isTrueInner: !!u.isTrueInner,
      poly: u.poly.map(p => ({ x: p.x, y: p.y }))
    };
    state.rooms.push(rm);
    uncoveredRegions.splice(idx, 1);
    bindRoomVerticesToWalls(true);
    syncRoomsFromWalls();
    const netM = Utils.computeRoomNetArea(rm, state.walls, state.columns);
    setSelected({ type: "room", id: rm.id }, true);
    emit("create_uncovered_room");
    Utils.toast(`✅ Creato ${rm.code} (${netM.netArea.toFixed(2)} m² netti)`);
    return rm;
  }


  function enterEphemeralSandbox(sandboxName = "Stanza Guidata 4x3 (Temporanea)") {
    clearTimeout(saveT);
    ephemeralMode = true;
    if (typeof CV360 !== "undefined" && CV360.resetForContext) CV360.resetForContext();
    dxfUnderlay = null;
    sources20={}; state = createEmptyState();
    state.isDemo = false;
    state.name = sandboxName;
    activeProjId = "proj_guided_ephemeral";
    state.projectId = activeProjId;
    switchHistoryBucket(activeProjId);
    clearHistoryBucket(activeProjId);
    committedRev = 0; dirtyRev = 0;
    selected = null; selectedWallIds.clear(); inspectorOpen = false; setWallPreview(null);
    saveStatus = { state: "idle", rev: 0, lastSavedAt: null, lastError: null, storageMode: "ephemeral" };
    updateSaveIndicator();
    return state;
  }

  function resetEmptyImmediate(opts = {}) {
    clearTimeout(saveT);
    ephemeralMode = !!opts.ephemeral;
    dxfUnderlay = null;
    sources20={}; state = createEmptyState();
    if (opts.roomHeight !== undefined) state.roomHeight = Number(opts.roomHeight);
    if (opts.northDeg !== undefined) state.northDeg = Number(opts.northDeg);
    activeProjId = opts.projectId || (ephemeralMode ? "proj_guided_ephemeral" : Utils.uid("proj"));
    state.projectId = activeProjId;
    switchHistoryBucket(activeProjId);
    clearHistoryBucket(activeProjId);
    committedRev = 0; dirtyRev = 0;
    selected = null; selectedWallIds.clear(); inspectorOpen = false; setWallPreview(null);
    emit("reset");
    return state;
  }

  return {
    get state() { return state; }, set state(s) { state = s; }, get selected() { return selected; },
    get angleSnapStep() { return angleSnapStep; }, set angleSnapStep(v) { angleSnapStep = v; },
    get inspectorOpen() { return inspectorOpen; }, set inspectorOpen(v) { inspectorOpen = v; listeners.forEach(fn => fn(state, selected, "insp")); },
    get renderStyle() { return renderStyle; }, set renderStyle(v) { renderStyle = v; listeners.forEach(fn => fn(state, selected, "style")); },
    get contact(){return contact?.id===selected?.id&&wallMagnet?contact:null}, releaseContact(){contact=null}, get wallMagnet() { return wallMagnet; }, set wallMagnet(v) { wallMagnet = v; },
    get showFireRadius() { return showFireRadius; }, set showFireRadius(v) { showFireRadius = v; listeners.forEach(fn => fn(state, selected, "fire")); },
    get shadowsOn() { return shadowsOn; }, set shadowsOn(v) { shadowsOn = !!v; listeners.forEach(fn => fn(state, selected, "shadow")); },
    get shadowDirIdx() { return shadowDirIdx; }, set shadowDirIdx(v) { shadowDirIdx = ((v % 4) + 4) % 4; listeners.forEach(fn => fn(state, selected, "shadow")); },
    getShadowDir: () => SHADOW_DIRS[shadowDirIdx],
    isLayerOn, getLayerWeightMm, getLayerPx, subscribe, emit, snapshot, undo, redo, updateUndoButtons, getWallById, getActiveFloorMat, getSelectedObj, getHostedWorld,
    get furnitureMode(){return furnitureMode},setFurnitureMode,isStructureSelection,
    get wallsLocked() { return wallsLocked; }, set wallsLocked(v) { if(furnitureMode){lockBeforeFurniture=!!v;return} wallsLocked = !!v; listeners.forEach(fn => fn(state, selected, "lock")); },
    get multiWallMode() { return multiWallMode; }, get joinPickMode() { return joinPickMode; }, get selectedWallIds() { return selectedWallIds; },
    copyWallType10, startJoinPickMode, cancelJoinPickMode, autoConnectWall, toggleMultiWallMode, toggleWallInMulti, joinSelectedWalls, beginMultiWallDrag, stretchMultiWalls, straightenWall90, setApartmentHeight,
    bindRoomVerticesToWalls, syncRoomsFromWalls, splitWallAtPoint, finishLocalJunctions, nextRoomNumber, addRoomWithSharedWalls, planAdjacentRoom, addAdjacentRoom, getDB: () => db, clearWallLength, setWallReferenceLine, cycleSelectedWallReferenceLine, addArcWall, mergeCollinearWallsAfterDelete, getLowerFloorWalls, get showGhostLowerFloor() { return showGhostLowerFloor; }, set showGhostLowerFloor(v) { showGhostLowerFloor = !!v; listeners.forEach(fn => fn(state, selected, "ghost")); }, setWallLengthTopology, stretchWallOrtho, beginWallDrag, endWallDrag, beginCornerDrag, moveCornerTo, endCornerDrag, getRotatableSelected, rotateSelectedBy, mirrorSelected, wallPresets,wallPreset,applyWallPreset,editWallThickness,setWallPlaster,markOpeningDimensions,chooseWallPreset, moveSelectedDelta, kitchenLayout11, getKitchenModules, refreshKitchenLabel, setKitchenModuleType, setKitchenModuleWidth, toggleKitchenWallCabinet, swapKitchenModules, snapDishwasherNextToSink, fitKitchenToNearestWall, getWardrobeDoors, addWardrobeDoor, setWardrobeDoorWidth, removeWardrobeDoor, get microGapDiag() { return microGapDiag; }, get uncoveredRegions() { return uncoveredRegions; }, detectWallMicroGaps, closeMicroGaps, clearDiagnostics, closeBalconyParapets, scanUncoveredRoomRegions, createRoomFromUncovered, ensureFloors, syncActiveFloor, getAllFloorsData, switchFloor, addFloor, deleteCurrentFloor,
    get wallPreview() { return wallPreview; }, setWallPreview,
    getSources20:()=>({...sources20}), setSource20(kind,file){
      if(!['pdf','dxf','image'].includes(kind))return;
      if(file instanceof Blob)sources20[kind]=file;else delete sources20[kind];
      if(kind==='pdf')delete sources20.image;
      if(kind==='image')delete sources20.pdf;
      scheduleAutoSave();
    }, get dxfUnderlay() { return dxfUnderlay; }, set dxfUnderlay(u) { dxfUnderlay = u; listeners.forEach(fn => fn(state, selected, "underlay")); }, previewCloseRoom, commitWallPreview, setSelected, deleteSelected, initDB, saveNow, saveAsNewProject, loadProjectById, importProjectJSON, deleteProjectById, refreshProjectList, getRevisionHistory, restoreRevision, getLastReconciliationInfo: () => lastReconciliationInfo, reorderFloor, syncElevatorsAfterFloorChange, getProjectList: () => projectList, getActiveProjId: () => activeProjId, isEphemeralMode: () => ephemeralMode, enterEphemeralSandbox, resetEmptyImmediate, createEmptyState, previewDemo, resetDemo, loadDemoVilletta, clearAllForNewSurvey, getSaveStatus: () => ({ ...saveStatus }), getLastMicroGapReport: () => lastMicroGapReport, getLastUncoveredScanInfo: () => lastUncoveredScanInfo
  };
})();

/* ============================================================================
   MODULE 5: CV360, SNAP ENGINE & POINTER CONTROLLER
   ============================================================================ */
