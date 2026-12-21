// Release checks with a fresh, isolated Chromium profile.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:375,height:750},hasTouch:true,isMobile:true});
 const errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('dialog',d=>d.accept());
 await p.addInitScript(()=>{localStorage.setItem('or-guide-120','yes');localStorage.setItem('orRC2_intro','1')});
 await p.goto(pathToFileURL('app.html').href);
 await p.waitForTimeout(500);
 assert.equal(await p.evaluate(()=>typeof globalThis.openLocalPdf),"undefined","PDF.js must be initialized only when requested");
 const result=await p.evaluate(async()=>{
  UI.setAppMode('expert',{closeLauncher:true,notify:false,persist:false});UI.switchTab('plan2d');ProjectStore.resetDemo(0);
  const state=JSON.parse(JSON.stringify(ProjectStore.state));
  const results=[];
  for(const n of [64,65,76,256,257]){
   const r=state.rooms[0];
   r.poly=Array.from({length:n},(_,i)=>({x:10*Math.cos(2*Math.PI*i/n),y:10*Math.sin(2*Math.PI*i/n)}));
   r.edgeBinds=r.poly.map(()=>({wallId:state.walls[0].id,face:'inner'}));
   state.floors[0].rooms=state.rooms;
   const source=JSON.stringify(state);
   if(n===257){
    const old=ProjectStore.state.projectId;
    try{await ProjectStore.importProjectJSON(source,{mode:'copy'})}
    catch(e){if(e.message.includes('256')&&old===ProjectStore.state.projectId)results.push('blocked');}
   }else{
    const v=Security.validateAndSanitizeProjectJSON(source).rooms[0];
    results.push(v.poly.length===n&&v.edgeBinds.length===n&&v.poly.every((pt,j)=>pt.x===r.poly[j].x&&pt.y===r.poly[j].y&&v.edgeBinds[j].wallId===r.edgeBinds[j].wallId));
   }
  }
  let pts=[[0,0],[30,0],[30,5]];
  for(let i=0;i<18;i++){let x=29-i*1.5;pts.push([x,5],[x,6],[x-.75,6],[x-.75,5])}
  pts.push([0,5]);
  const d=DXFImporter.analyzeDXF({entities:[{type:'LWPOLYLINE',closed:true,pts:pts.map(([x,y])=>({x,y})),layer:'WALL'}],blocks:{}},{wallLayers:new Set(['WALL']),detectObjs:false,doubleLinesOnly:false});
  state.rooms=state.floors[0].rooms=d.rooms;
  const imp=await ProjectStore.importProjectJSON(JSON.stringify(state),{mode:'copy'});
  const poly=ProjectStore.state.rooms[0].poly;
  return {results,ok:imp.ok,n:poly.length,area:Math.abs(poly.reduce((s,a,i)=>{const b=poly[(i+1)%poly.length];return s+a.x*b.y-a.y*b.x},0)/2)};
 });
 assert.deepEqual(result,{results:[true,true,true,true,'blocked'],ok:true,n:76,area:163.5});
 console.log('A01',result);
 const demos=await p.evaluate(()=>{
  return [0,1,2].map(i=>{
   ProjectStore.resetDemo(i);
   const s=ProjectStore.state,levels=ProjectStore.getAllFloorsData();
   const old=JSON.parse(JSON.stringify(s));
   for(const f of [old,...old.floors])for(const o of f.openings||[])if(o.glassType==='doppio')o.glassType='double';
   const clean=Security.validateAndSanitizeProjectJSON(JSON.stringify(Security.validateAndSanitizeProjectJSON(JSON.stringify(old))));
   const ok=levels.every((f,k)=>f.walls.every(w=>clean.floors[k].walls.find(t=>t.id===w.id)?.thickness===w.thickness)&&f.openings.every(o=>!o.glassType||clean.floors[k].openings.find(t=>t.id===o.id)?.glassType===o.glassType));
   const th=Exporters.buildIFC4ThermalString();
   const ids=[...th.matchAll(/=IFCBUILDINGSTOREY\('([^']+)'/g)].map(m=>m[1]);
   return [ok,ids.length,new Set(ids).size,(th.match(/=IFCSPACE\(/g)||[]).length];
  });
 });
 assert.deepEqual(demos,[[true,1,1,8],[true,2,2,18],[true,4,4,59]]);
 console.log('A03 A04',demos);
 await p.evaluate(()=>{ProjectStore.resetDemo(0);Envelope.open(ProjectStore.state.walls.find(w=>w.wallCode==='1.1').id)});
 await p.locator('#wallDemo [data-action=apply]').click({timeout:5000});
 await p.click('#confirmLayers24 [data-choice=yes]');
 await p.waitForSelector('#wallDemo',{state:'hidden'});
 const more=await p.evaluate(()=>{
  const s=ProjectStore.state,w=s.walls.find(w=>w.wallCode==='1.1');
  const hasPIR=[Exporters.buildIFC4X3String(),Exporters.buildIFC4X3String(true),Exporters.buildIFC4ThermalString(),Exporters.buildGbXMLString("7.03")].every(x=>x.includes('Isolante PIR Class SK'));
  const r=s.rooms.find(q=>VillaTools.heated(q,s));r.heatSurvey='no';
  const excluded=!VillaTools.heated(r,s)&&VillaTools.hasHeatTerminal(r,s);
  const geo=SiteClimate.getAllComuni(),c=geo.find(x=>x[9]==null);
  const nullT=Security.validateAndSanitizeProjectJSON(JSON.stringify({...s,site:{comune:c[0],gg:c[8],tEst:null}})).site.tEst;
  s.rooms=[{...r,use:'Studio',isExternal:false,poly:[[0,0],[4,0],[4,3],[0,3]].map(([x,y])=>({x,y})),height:2.7}];
  s.walls=[];s.openings=[];
  const estimate=ControlManage.computeQuantitySheet(),observed=ControlManage.computeQuantitySheet({onlyObserved:true});
  return [w.layers.length,hasPIR,Utils.estimateWallUValue(w).thicknessMismatch,excluded,estimate.unsupported.length,estimate.summary.wallGross,observed.summary.wallGross,nullT];
 });
 assert.deepEqual(more,[5,true,true,true,4,37.8,0,null]);
 console.log('A02 A05 A06 A08',more);
 for(const path of ['docs/manuale.html','candidatura.html']){
  await p.goto(pathToFileURL(path).href);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),path);
 }
 assert.deepEqual(errors,[]);
 console.log('A07 mobile OK');
} finally {await browser.close()}

