import {chromium} from "playwright"
import assert from "node:assert/strict"
import {pathToFileURL} from "node:url"
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']})
const url=pathToFileURL('app.html').href
const errors=[]
async function open(width,height){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600})
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(9500)
 await page.goto(url)
 return page
}
try{
 for(const [w,h] of [[320,568],[360,640],[375,720]]){
  const p=await open(w,h)
  await p.click('#btnInstallApp')
  assert.equal(await p.getAttribute('#installSheet a','href'),'https://openrilievo.it/app.html')
  await p.keyboard.press('Escape')
  await p.click('#btnLaunchExpert')
  await p.evaluate(()=>SurveyFlow.start(true))
  await p.fill('#sfCity','Sulmona')
  await p.fill('#sfAddr','Via Roma 24')
  await p.fill('#sfOwner','Rossi Mario')
  await p.click('[data-kind="Villa"]')
  assert.ok(await p.evaluate(()=>surveyFlow.scrollWidth<=surveyFlow.clientWidth+1&&surveyFlow.scrollHeight<=surveyFlow.clientHeight+1))
  await p.click('#sfDone')
  assert.deepEqual(await p.evaluate(()=>[ProjectStore.state.site.comune,ProjectStore.state.practice.owner,ProjectStore.state.practice.type]),['Sulmona','Rossi Mario','Villa'])
  await p.close()
  console.log(w,h,'Scheda B OK')
 }
 const p=await open(1440,920)
 await p.click('#orDemo2');await p.click('#openDemo')
 await p.waitForSelector('#prCoach');assert.equal(await p.locator('#prRing:visible').count(),1)
 await p.click('#prSkip')
 await p.evaluate(()=>Plan2D.fitView())
 const scale=()=>p.evaluate(()=>Math.abs(Plan2D.worldToScreen(1,0).x-Plan2D.worldToScreen(0,0).x))
 const s=await scale()
 await p.mouse.dblclick(165,238,{delay:50})
 const s2=await scale()
 assert(s2>s*1.35)
 await p.evaluate(()=>canvas2D.dispatchEvent(new WheelEvent('wheel',{clientX:304,clientY:270,deltaY:-22,ctrlKey:true,cancelable:true})))
 assert(await scale()>s2)
 await p.evaluate(()=>{Plan2D.fitView();ProjectStore.setSelected({type:'opening',id:ProjectStore.state.openings.find(o=>o.doorType==='basculante').id},true)})
 assert(!await p.isVisible('#mmMirror'))
 assert(!/Varco|Specchia|Finestra/.test(await p.innerText('#inspBody')))
 await p.evaluate(()=>{ProjectStore.setSelected(null);UI.switchTab('view3d')})
 await p.selectOption('#floor3d','fl_1')
 assert.deepEqual(await p.evaluate(()=>[ProjectStore.state.activeFloorId,selFloor2D.value,WebGL3D.showAllFloors3D]),['fl_1','fl_1',false])
 await p.selectOption('#floor3d','fl_0')
 await p.click('[data-tab="schedules"]')
 const index=await p.evaluate(()=>ProjectStore.state.rooms.findIndex(r=>r.code==='PT-A1'))
 await p.selectOption('select[data-heat="'+index+'"]','yes')
 await p.waitForSelector('#termTip');await p.waitForTimeout(380)
 const pos=await p.evaluate(()=>{const v=Plan2D.worldToScreen(0,3.8),r=canvas2D.getBoundingClientRect();return [v.x+r.left,v.y+r.top]})
 await p.mouse.click(...pos)
 assert(await p.evaluate(i=>VillaTools.heated(ProjectStore.state.rooms[i],ProjectStore.state),index))
 await p.evaluate(()=>{const w=ProjectStore.state.walls.find(w=>w.wallType==='external');ProjectStore.setSelected({type:'wall',id:w.id},true)})
 await p.locator('#heatOpen').click({force:true})
 for(const k of ['expand','T','p','year','off','edit3'])await p.click('main [data-action="'+k+'"]')
 await p.locator('#wallDemo form input').nth(3).fill('63')
 await p.click('#wallDemo form .primary')
 p.once('dialog',d=>d.accept())
 await p.click('#wallDemo [data-action=apply]')
 await p.click('#confirmLayers24 [data-choice=yes]');
 await p.waitForSelector('#wallDemo',{state:'hidden'});
 assert(await p.evaluate(()=>{
  const st=Security.validateAndSanitizeProjectJSON(JSON.stringify(ProjectStore.state))
  const w=st.walls.find(w=>w.layers?.[3]?.mu===63)
  return w?.thermalClimate?.length===12&&w.layers[3].density===35&&w.thickness===.3&&Exporters.buildGbXMLString('7.03').includes('WPerMeterK')
 }))
 // RC2.1: verify real segment lengths, not merely the text of the labels.
 const lengths=await p.evaluate(()=>{
  function lengthsOf(f,parent){
   return f.walls.filter(w=>w.parentWallCode===parent).map(w=>[w.wallCode, Math.round(100*Utils.wallVec(w).len)])
  }
  return [lengthsOf(ProjectStore.previewDemo(0),'1.3'),...ProjectStore.previewDemo(1).floors.map(f=>lengthsOf(f,'1.7'))]
 })
 assert.deepEqual(lengths,[[['1.3a',100],['1.3b',420],['1.3c',440]],[['1.7a',390],['1.7b',260]],[['1.7a',390],['1.7b',260]]])
 await p.evaluate(()=>{UI.switchTab('plan2d');ProjectStore.resetDemo(2);UI.setAppMode('basic',{persist:false,notify:false})})
 assert(await p.isVisible('#selFloor2D'))
 assert(!await p.isVisible('#btnDelFloor2D'))
 await p.selectOption('#selFloor2D','fl_1')
 assert.equal(await p.evaluate(()=>ProjectStore.state.activeFloorId),'fl_1')
 await p.evaluate(()=>{WebGL3D.showAllFloors3D=false;UI.switchTab('view3d')})
 await p.click('#btnAllFloors3D')
 for(const val of ['fl_3','fl_0']){
  await p.selectOption('#floor3d',val)
  assert.deepEqual(await p.evaluate(()=>[WebGL3D.showAllFloors3D,selFloor2D.value,btnAllFloors3D.getAttribute('aria-pressed')]),[true,val,'true'])
 }
 await p.click('#btnAllFloors3D')
 await p.selectOption('#floor3d','fl_1')
 assert.equal(await p.evaluate(()=>WebGL3D.showAllFloors3D),false)
 await p.evaluate(()=>{WebGL3D.setWallLabels(true);WebGL3D.setRoomLabels(true)})
 await p.waitForSelector('.wallMeasure')
 assert(await p.evaluate(()=>{
  const rects=[...document.querySelectorAll('.wallMeasure')].map(n=>n.getBoundingClientRect())
  return rects.length>1&&!rects.some((a,i)=>rects.some((b,k)=>k>i && a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top))
 }))
 await p.evaluate(()=>{UI.setAppMode('expert',{persist:false,notify:false});UI.switchTab('plan2d');ProjectStore.state.layers.ABACHI_2D=true})
 await p.click('#btnExportModal')
 const [download]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>Exporters.downloadFloorsDXF())])
 const bytes=await (await import('node:fs/promises')).readFile(await download.path())
 assert(await p.evaluate(async b=>{
  if(ProjectStore.state.activeFloorId!=='fl_1')return false
  const files=await Exporters.parsePortableZip(Uint8Array.from(b).buffer)
  if(files.size!==4)return false
  let i=0
  for(const [name,data] of files){
   ProjectStore.switchFloor('fl_'+i)
   if(!name.endsWith('.dxf') || new TextDecoder().decode(data)!==Exporters.buildDXFString())return false
   i++
  }
  return true
 },Array.from(bytes)))
 console.log('1.0.20 OK · nodi, BASIC, vista 3D, quote, 4 DXF singoli identici ai DXF dello ZIP')

 assert.deepEqual(errors,[])
 console.log('1.0.20 OK · guida, zoom, basculante, piani 3D, tabella e radiatore, parete e salvataggio')
}finally{await browser.close()}
