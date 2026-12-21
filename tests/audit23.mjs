import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
const errors=[];
try{
 const p=await b.newPage();
 p.setDefaultTimeout(15000);
 await p.context().setOffline(true);
 p.on('pageerror',err=>errors.push(err.message));
 await p.goto(pathToFileURL('app.html').href);
 await p.click('#orDemo1');await p.click('#openDemo');await p.click('#prSkip');
 const audit=await p.evaluate(async()=>{
  const results=[];
  function check(condition,description){
    if(!condition)throw Error(description);
    results.push(description);
  }
  const sq=[{x:0,y:0},{x:4,y:0},{x:4,y:4},{x:0,y:4}];
  const rot=sq.map(p=>({x:(p.x-p.y)/Math.SQRT2,y:(p.x+p.y)/Math.SQRT2}));
  for(const a of [rot,rot.slice().reverse()]){
    const f=Viewer360.normalizeCorners(a,true);
    const cross=f.reduce((v,p,i)=>v+p.x*f[(i+1)%4].y-p.y*f[(i+1)%4].x,0);
    check(Math.abs(cross-32)<1e-5,'Manhattan 45°, 16 m² e verso coerente');
  }
  const boundary=poly=>poly.map((a,i)=>{const b=poly[(i+1)%poly.length];return {x1:a.x,y1:a.y,x2:b.x,y2:b.y,id:'seg'+i,innerSide:1,thickness:.3}});
  const L=[[0,0],[5,0],[5,1],[1,1],[1,5],[0,5]].map(([x,y])=>({x,y}));
  const U=[[0,0],[5,0],[5,5],[4,5],[4,1],[1,1],[1,5],[0,5]].map(([x,y])=>({x,y}));
  for(const contour of [L,U,L.slice().reverse(),U.slice().reverse()]){
    const walls=boundary(contour),ring=Utils.detectRoomPolygonAt(.5,4,walls);
    check(ring?.length===contour.length&&Utils.polygonMetrics(ring).area===(ring.length===6?9:13)&&!Utils.detectRoomPolygonAt(2,2,walls),'Rientranza L/U e punto esterno');
    const {edge,triangles}=Utils.thermalFootprint(contour);
    const area=triangles.reduce((v,t)=>v+Utils.polygonMetrics(t).area,0);
    check(area>0&&Math.abs(area-Utils.polygonMetrics(edge).area)<1e-6&&edge.every(q=>Utils.pointInPoly(q.x,q.y,contour))&&triangles.every(t=>{
      const m=Utils.polygonMetrics(t);return Utils.pointInPoly(m.cx,m.cy,contour);
    }),'Volume termico concavo, superfici e vertici');
  }
  const segments=boundary(sq);
  const gapE=()=>Utils.computeObjectWallDistances({x:2,y:2,L:1,P:1},segments).find(a=>a.key==='E').dist;
  const before=gapE();segments[1].x1=segments[1].x2=4.5;
  check(before===1.5&&gapE()===2,'Aggiornamento delle distanze dopo movimento parete');
  const levels=[0,5,10.5].map((z,i)=>({f:{id:'fl'+i},z}));
  const stop=(sr,host)=>Utils.liftStops(sr,levels,host,3,3,2).join();
  check(stop({},'fl0')==='0,5,10.5'&&stop({servedFloorIds:['fl0','fl2']},'fl2')==='-10.5,0'&&stop({liftGroup:'V1'},'fl2')==='0','Ascensore, distacco piani, fermate e gruppo per piano');
  const dark=ProjectStore.shadowsOn;
  ProjectStore.shadowsOn=true;check(ProjectStore.shadowsOn,'Ombre planimetria attivabili');ProjectStore.shadowsOn=dark;
  const orig=ProjectStore.getAllFloorsData;
  const rm={id:'esempio',code:'1.2a',use:'Studio',heatSurvey:'yes',height:2.7,poly:sq};
  for(const [ref,d] of [['inner',0],['center',.15],['outer',.30]]){
    const w={id:'wall',wallType:'external',referenceLine:ref,innerSide:1,x1:0,y1:-d,x2:4,y2:-d,thickness:.3,height:2.7};
    const edge=Utils.getWallFaces(w);
    check(Math.abs(edge.in1.y)<1e-6&&Math.abs(edge.ext2.y+.3)<1e-6,'Fili '+ref);
    const fl={id:'other23',code:'P1',rooms:[rm],height:2.7,columns:[],electrical:[],walls:[w],openings:['door','window'].map((kind,i)=>({kind,width:.8,height:1.2,zElevation:i*.8,hostWallId:'wall',distanceFromStart:.3+i*1.7}))};
    try{
      ProjectStore.getAllFloorsData=()=>[fl];
      const row=Schedules.assetRows()[1];
      check(row[9]===1&&row[10]===1,'Patrimonio, porta e finestra '+ref);
    }finally{ProjectStore.getAllFloorsData=orig}
  }
  const floors=[0,1,2].map(n=>({id:'f'+n,height:2.7,elevation:3*n,rooms:[rm],walls:[],columns:[],openings:[],electrical:[]}));
  const geo=Schedules.computeData({...floors[1],floors,activeFloorId:'f1',roomHeight:2.7});
  check(geo.sDisp===0&&Math.abs(geo.heatedV-43.2)<.0001,'Solai sovrapposti, piano intermedio con due adiacenze riscaldate, '+geo.sDisp);
  check(Utils.estimateWallUValue({wallType:'boundary',uDeclared:.28}).u===.28,'Confine con U dichiarata');
  const diag=SnapEngine.findSnap({x:1.02,y:1},{x:0,y:0},[{id:'test',x1:1.04,x2:1.04,y1:4,y2:6,innerSide:1,thickness:.3}],.08);
  check(Math.abs(diag.x-diag.y)<.001,'Guida a 45 gradi');
  check(!SnapEngine.findSnap({x:.01,y:.01},{x:0,y:0},[],.1).type,'Nessun aggancio su se stesso');
  let taps=0,zoom=0,aborted=0;
  const c=document.createElement('canvas'),ctrl=new PointerController(c,{onTap(){taps++},onPinch(z){zoom=z},onCancel(){aborted++}});
  const evt=(pointerId,clientX,button=0)=>({clientX,clientY:100,pointerId,button});
  ctrl.onDown(evt(1,10,2));ctrl.onUp(evt(1,10,2));
  ctrl.onDown(evt(1,0));ctrl.onDown(evt(2,50));ctrl.onDown(evt(3,120));
  ctrl.onUp(evt(2,50));ctrl.onMove(evt(3,120));
  c.dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:1}));
  ctrl.onUp(evt(1,0));
  check(!taps&&!ctrl.pointers.size&&aborted===1&&zoom===1,'Tasto destro, tre dita, cattura persa');
  const svg='data:image/svg+xml;base64,PHN2Zy8+';
  check(!(await MediaStore.savePhoto("invalid",svg)).ok&&!(await MediaStore.saveWallPhoto({wallId:'a',cleanDataUrl:svg})).ok,'Formati foto limitati');
  const bad=new Uint8Array(24);
  bad.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);
  const v=new DataView(bad.buffer);v.setUint32(16,10000);v.setUint32(20,8000);
  check(!(await Security.validateMagicBytes(new Blob([bad],{type:'image/png'}))).ok,'Limite dimensioni PNG prima della decodifica');
  check(Security.csvSafeCell("   =1+1").startsWith("'"),'Formula CSV preceduta da spazi');
  const photo=c.toDataURL(),item={kind:'wall_photo',wallId:'w',label:'Lato cortile',dataUrl:photo,originalDataUrl:photo};
  check(MediaStore.prepareAttachments({items:[item]},'p')[0].label===item.label,'Etichetta allegato');
  check(!(await MediaStore.importProjectMediaBundle({items:[{...item,originalSha256:'alterato'}]},'p')).ok,'Originale con impronta alterata');
  Schedules.render();
  const selectors=[...document.querySelectorAll('select[data-schedule]')];
  check(selectors.length===3&&selectors.every(el=>!el.hasAttribute('onchange')&&el.hasAttribute('aria-label')),'Selettori accessibili degli abachi');
  for(const [k,val] of [['rai','12'],['glass','0.85']]){
    const el=document.querySelector('[data-schedule="'+k+'"]');
    el.value=val;el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  check(Schedules.getRaiRatio()===12&&Schedules.getGlassFactor()===.85,'Modifica soglie RAI e vetro');
  const csv=Schedules.buildCSVString();
  check(csv.split('Piano;').length===3&&csv.includes('S_Apribile_mq')&&csv.includes('S_Illuminante_mq')&&/\d+,\d\d/.test(csv),'CSV multipiano con virgola decimale e due superfici');
  return results;
 });
 console.log(audit.join('\n'));
 const dl=p.waitForEvent('download');await p.evaluate(()=>Schedules.exportAssets('ODS'));
 const ods=await readFile(await (await dl).path());
 assert.equal(ods.readUInt16LE(8),0);
 assert.equal(ods.subarray(30,38).toString(),'mimetype');
 assert(ods.includes(Buffer.from('application/vnd.oasis.opendocument.spreadsheet')));
 assert.equal(ods.toString().split('<?xml version="1.0" encoding="UTF-8"?>').length,3);
 console.log('ODS · mimetype STORE, prologhi dei due XML');
 await p.setInputFiles('#inputBgPlanFile','examples/DemoFinestraFronte.jpg');
 await p.waitForFunction(()=>!!Plan2D.bgPlan.img);
 await p.evaluate(()=>Plan2D.clearBgPlan());
 await p.setInputFiles('#inputBgPlanFile','icons/icon-192.png');
 await p.waitForFunction(()=>!!Plan2D.bgPlan.img);
 console.log('Importazione JPG e PNG');
 const revisions=await p.evaluate(async()=>{
   await ProjectStore.saveAsNewProject();
   const id=ProjectStore.getActiveProjId();
   const keys=()=>new Promise((resolve,reject)=>{
     const req=ProjectStore.getDB().transaction('project_revisions').objectStore('project_revisions').getAllKeys();
     req.onsuccess=()=>resolve(req.result.filter(x=>x.startsWith(id+'__r')).map(x=>Number(x.slice(id.length+3))).sort((a,b)=>a-b));req.onerror=()=>reject(req.error);
   });
   for(let i=0;i<10;i++){ProjectStore.state.name='Test '+i;await ProjectStore.saveNow(false)}
   const before=await keys();
   const result=await ProjectStore.deleteProjectById(id,{skipConfirm:true});
   const after=await keys(),ls=JSON.parse(localStorage.getItem('openrilievo_revisions_v1_55')||'{}');
   return [before,after,!!ls[id],result.ok];
 });
 console.log('Cronologia prima e dopo eliminazione della sola demo',revisions);
 assert.equal(revisions[0].length,6);assert(revisions[0][0]>1);assert.deepEqual(revisions.slice(1),[[],false,true]);
 assert.deepEqual(errors,[]);
}finally{await b.close()}
