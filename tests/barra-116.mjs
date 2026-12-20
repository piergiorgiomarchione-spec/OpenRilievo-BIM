// Run from the repository root with Playwright and local Chromium.
import {chromium} from "playwright"
import assert from "node:assert/strict"
import {pathToFileURL} from "node:url"
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function open(w,h){
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<600})
 p.on('pageerror',e=>errors.push(String(e)))
 p.setDefaultTimeout(12500)
 await p.goto(pathToFileURL('app.html').href)
 await p.click('#orDemo0');await p.click('#openDemo')
 await p.waitForSelector('#prCoach')
 return p
}
async function point(p,selector){
 const r=await p.locator(selector).boundingBox()
 return [r.x+r.width/2,r.y+r.height/2]
}
try{
 const m=await open(375,780)
 for(let i=1;i<=14;i++){
  assert((await m.innerText('#prCoach b')).includes(i+' / 14'))
  if(i===13)assert.equal(await m.getAttribute('#btnThemeToggle','aria-describedby'),'prStep');
  if(i===14)await m.check('#noGuide20');
  if(i>=11&&i<=12){
   assert.equal(await m.getAttribute('#btnFloatMic','aria-describedby'),'prStep')
   assert((await m.innerText('#prStep .prSay')).includes(i===11?'4 × 3':'140 × 160 su parete 1.1'))
   const [x,y]=await point(m,'#btnFloatMic'),ring=await m.locator('#prRing').boundingBox()
   assert(Math.abs(x-ring.x-ring.width/2)<2&&Math.abs(y-ring.y-ring.height/2)<2)
  }
  await m.tap('#prNext')
 }
 assert(!await m.isVisible('#prCoach'))
 assert.equal(await m.evaluate(()=>localStorage.getItem('or-guide-120')),'yes')
 const client=await m.context().newCDPSession(m)
 const touch=(type,[x,y])=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
 await touch('touchStart',await point(m,'#slot2'));await m.waitForTimeout(425)
 assert(await m.isVisible('#prMenu'))
 const target=await point(m,'#prMenu [data-option="partition"]')
 await touch('touchMove',target);await touch('touchEnd',target)
 assert.equal(await m.getAttribute('#slot2','data-tool'),'partition')
 assert(!await m.isVisible('#prMenu'))
 await m.tap('#slot0')
 await m.tap('#prToggle');assert(!await m.isVisible('#slot2'))
 await m.tap('#prToggle');assert.equal(await m.getAttribute('#slot2','data-tool'),'partition')
 await m.tap('#slot2')
 assert.equal(await m.evaluate(()=>Plan2D.activeTool),'wall-single')
 assert(!await m.isVisible('#prMenu'))
 await m.tap('#slot0')
 await m.tap('#prExtra')
 await m.tap('#prMenu [data-option=pdf]')
 assert((await m.innerText('#bgPlanTitle')).includes('Carica PDF catastale'))
 assert(!(await m.innerText('body')).toUpperCase().includes("DOCFA"))
 await m.close()
 console.log('Guida 14/14, pressione touch, trascinamento, memoria, scomparsa e PDF OK')
 const p=await open(1300,1024)
 await p.click('#prSkip')
 await p.click('#slot3',{button:'right'})
 assert.equal(await p.getAttribute('#slot3','aria-expanded'),'true')
 await p.click('[data-option=window]')
 assert.equal(await p.getAttribute('#slot3','data-tool'),'window')
 await p.keyboard.press('Escape')
 await p.focus('#slot2')
 await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter')
 assert.equal(await p.getAttribute('#slot2','data-tool'),'partition')
 await p.click('#slot0')
 await p.click('#slot2',{button:'right'});await p.keyboard.press('Escape')
 assert(!await p.isVisible('#prMenu'))
 await p.click('#slot2',{button:'right'});await p.mouse.click(100,300)
 assert(!await p.isVisible('#prMenu'))
 console.log('Tastiera, menu contestuale, clic fuori, Invio ed Esc OK')
 await p.evaluate(()=>{UI.setAppMode('expert',{closeLauncher:true,notify:false,persist:false});Plan2D.resize();Plan2D.fitView();Plan2D.zoomBy(.78)})
 await p.waitForTimeout(500)
 const coord=(x,y)=>p.evaluate(([x,y])=>{const z=Plan2D.worldToScreen(x,y),r=canvas2D.getBoundingClientRect();return [z.x+r.x,z.y+r.y]},[x,y])
 const a=await coord(.9,-.15),c=await coord(.9,-2.23)
 await p.mouse.click(...a)
 assert.equal(await p.evaluate(()=>ProjectStore.getSelectedObj()?.wallCode),'1.1')
 await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...c,{steps:7});await p.mouse.up()
 const collect=()=>p.evaluate(()=>{
  const s=ProjectStore.state
  const wall=code=>s.walls.find(w=>w.wallCode===code)
  const detail=w=>[+Utils.wallVec(w).len.toFixed(3),w.thickness,w.wallType]
  const clean=Security.validateAndSanitizeProjectJSON(JSON.stringify(s))
  const back=clean.walls.find(x=>x.wallCode==='1.2b')
  const ext=w=>Utils.computeWallMiter(wall(w),s.walls)
  return [detail(wall('1.2a')),detail(wall('1.2b')),s.walls.filter(w=>w.facadeReturn).length,
     Utils.dist2D(ext('1.4a').ext2,ext('1.4b').ext1),
     Utils.dist2D(ext('1.1').ext2,ext('1.2b').ext1),
     Utils.dist2D(ext('2.1').ext1,ext('1.2b').ext2),
     back?.facadeReturn,back?.thickness,back?.thicknessSource,clean.lastImportReport.geometryWarnings]
 })
 const r=await collect()
 console.log(JSON.stringify(r))
 assert.deepEqual(r[0],[3.4,.1,'partition'])
 assert(Math.abs(r[1][0]-2.08)<=.025)
 assert.deepEqual(r[1].slice(1),[.3,'external'])
 assert(r[2]===1 && r.slice(3,6).every(d=>d<.001))
 assert.deepEqual(r.slice(6,9),[true,.30,'assumed'])
 await p.evaluate(()=>ProjectStore.undo())
 assert(await p.evaluate(()=>ProjectStore.state.walls.some(w=>w.wallCode==='1.2')&&!ProjectStore.state.walls.some(w=>w.facadeReturn)))
 await p.evaluate(()=>ProjectStore.redo())
 assert.deepEqual(await collect(),r)
 console.log('Trascinamento vero, giunzioni, lettura JSON, annulla e ripeti OK')
 await p.evaluate(()=>{UI.switchTab('view3d');WebGL3D.setRoomLabels(false);WebGL3D.setWallLabels(true);WebGL3D.resetCamera()})
 await p.waitForSelector('[data-inner-wall]')
 const checks=await p.evaluate(()=>[...document.querySelectorAll('[data-inner-wall]')].map(e=>{
  const w=ProjectStore.getWallById(e.dataset.innerWall)
  return Math.abs(w.height-.20-Number(e.dataset.elevation))<.001 && Number(e.dataset.offset)===Utils.getWallOffsets(w).dIn
 }))
 assert(checks.length>=10&&checks.every(Boolean))
 assert.equal(await p.getAttribute("#btnStudio3D","aria-pressed"),"true")
 for(const yes of [false,true]){
  assert.equal(await p.isVisible('#btnStudio3D'),false);await p.evaluate(()=>document.getElementById('btnStudio3D').click())
  assert.equal(await p.getAttribute('#btnStudio3D','aria-pressed'),String(yes))
  assert.equal(await p.evaluate(()=>(canvas3D.getContext('webgl2')||canvas3D.getContext('webgl')).getError()),0)
 }
 console.log('Filo interno e quota -20 cm su '+checks.length+' pareti, Luce studio e vista veloce OK')
 await p.evaluate(()=>{UI.switchTab('plan2d');ProjectStore.resetDemo(0);UI.switchTab('view3d');WebGL3D.setRoomLabels(false);WebGL3D.setWallLabels(true);WebGL3D.resetCamera()})
 await p.waitForSelector('[data-inner-wall="w_s1"] line',{state:'attached'})
 await p.waitForTimeout(500)
 const [x,y]=await p.evaluate(()=>{
  const l=document.querySelector('[data-inner-wall="w_s1"] line'),r=canvas3D.getBoundingClientRect()
  return [r.x+l.x1.baseVal.value*.79+l.x2.baseVal.value*.21,r.y+l.y1.baseVal.value*.79+l.y2.baseVal.value*.21+19]
 })
 await p.mouse.click(x,y)
 assert.equal(await p.evaluate(()=>ProjectStore.getSelectedObj()?.wallCode),'1.1')
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-28,y+75,{steps:5});await p.mouse.up()
 const v3=await collect()
 assert(v3[1][0]>.4&&v3[1][1]===.3&&v3[2]===1&&v3.slice(3,6).every(d=>d<.001))
 console.log('Trascinamento sulla faccia del muro in 3D OK')
 const out=await p.evaluate(async()=>{
  UI.switchTab('plan2d')
  const move=(name,delta)=>{
   const w=ProjectStore.state.walls.find(o=>o.wallCode===name)
   ProjectStore.setSelected({type:'wall',id:w.id},false)
   ProjectStore.beginWallDrag(w.id);ProjectStore.stretchWallOrtho(w.id,delta)
   ProjectStore.endWallDrag();ProjectStore.finishLocalJunctions(w.id)
  }
  ProjectStore.resetDemo(0);move('1.1',-2.08)
  const saved=await ProjectStore.importProjectJSON(JSON.stringify(ProjectStore.state),{mode:'copy'})
  const read=ProjectStore.loadProjectById(saved.projectId)
  const val=()=>ProjectStore.state.walls.filter(w=>w.facadeReturn)
  const span=+Utils.wallVec(val()[0]).len.toFixed(3)
  ProjectStore.resetDemo(0);move('1.1',-1.20);move('1.1',1.20)
  const aligned=val().length===0&&ProjectStore.state.walls.some(w=>w.wallCode==='1.2')
  ProjectStore.resetDemo(0);move('2.1',-1.20)
  const two=val().length===2 && ProjectStore.state.walls.some(w=>w.wallCode==='2.1')
  return [saved.ok,read.ok,span,aligned,two]
 })
 assert.deepEqual(out,[true,true,2.08,true,true])
 console.log('Copia in archivio, lettura, riallineamento e doppio ritorno OK')

 assert.deepEqual(errors,[])
}finally{await b.close()}
