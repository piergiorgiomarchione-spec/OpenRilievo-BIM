// Regressioni pubblicazione 1.0.17. Avvio dalla radice con Playwright.
import assert from "node:assert/strict"
import {chromium} from "playwright"
import {pathToFileURL} from "node:url"
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const p=await b.newPage({viewport:{width:320,height:680},hasTouch:true,isMobile:true})
 p.on('pageerror',e=>errors.push(String(e)))
 p.setDefaultTimeout(7500)
 await p.addInitScript(()=>{localStorage.setItem('orRC2_intro','1');localStorage.setItem('or-guide-116','yes')})
 await p.goto(pathToFileURL('app.html').href)
 await p.waitForSelector('#modeLauncher.open')
 await p.evaluate(()=>{UI.setAppMode('expert',{closeLauncher:true,notify:false,persist:false});UI.switchTab('plan2d');ProjectStore.resetDemo(0)})
 for(const w of [320,375,430,1280]){
  await p.setViewportSize({width:w,height:760})
  for(const [id,cat] of [['slot4','arredi'],['slot5','impianti']]){
   const btn=p.locator('#'+id)
   assert.equal((await btn.textContent()).toLowerCase(),cat)
   const pos=await btn.boundingBox()
   assert(pos.x>=0&&pos.x+pos.width<=w)
   await btn.tap()
   await p.waitForSelector('#modalAddObj.open')
   assert.equal(await p.getAttribute('#catalogGrid','data-cat'),cat)
   assert(await p.locator('#catalogGrid > *').count()>0)
   await p.evaluate(()=>UI.closeModals())
  }
 }
 console.log('OK · Arredi e Impianti a 320, 375, 430 e 1280 px')
 const qa=await p.evaluate(()=>{
  const s=ProjectStore.state
  ControlManage.openControlManageModal()
  const t=document.querySelector('#cmQtyTbl'),before=t.textContent
  document.querySelector('.cm-room-chk').click()
  const changed=t.textContent!==before
  UI.closeModals()
  s.walls[0].dimSource='estimated'
  ControlManage.openSiteChecklist()
  const go=document.querySelector('#scCheckList button')
  go?.click()
  return [changed,!!go&&go.dataset.issueId===ProjectStore.selected?.id]
 })
 assert.deepEqual(qa,[true,true])
 console.log('OK · Esclusione vano e Vai nella checklist')
 const pdf=await p.evaluate(async base64=>{
 setupOfflinePdf()
 const task=openLocalPdf(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)))
 try{
 const doc=await task.promise,page=await doc.getPage(1),viewport=page.getViewport({scale:1})
 const canvas=document.createElement('canvas'),canvasContext=canvas.getContext('2d')
 await page.render({viewport,canvasContext}).promise
 return [...canvasContext.getImageData(32,32,1,1).data]
 }finally{await task.destroy()}
},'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')
 assert.deepEqual(pdf,[220,40,70,255])
 console.log('OK · JPEG2000 nel PDF, campione centrale RGBA',pdf)
 const data=await p.evaluate(()=>{
  const s=ProjectStore.state
  s.site={lat:42.31,lon:13.38,gg:2500,zona:"E",comune:""}
  SurveyFlow.start(true)
  document.querySelector('#sfName').value='Nuovo nome'
  document.querySelector('#sfDone').click()
  return [s.name,s.site.lat,s.site.lon,s.site.gg,s.site.zona]
 })
 assert.deepEqual(data,['Nuovo nome',42.31,13.38,2500,'E'])
 const pa=await p.evaluate(()=>{
  document.querySelector('#btnPaModeToggle').click()
  document.querySelector('#btnInstallApp').click()
  const d=document.querySelector('#installSheet'),links=d.querySelectorAll('a[href]').length
  d.querySelector('.orClose').click()
  const w=ProjectStore.state.walls.find(w=>w.wallType==='external')
  Envelope.open(w.id)
  const el=document.querySelector('#wallDemo')
  const count=el.firstChild.shadowRoot.querySelectorAll('a[href]').length
  el.close()
  return [UI.isPaMode(),links,d.open,count]
 })
 assert.deepEqual(pa,[true,0,false,0])
 console.log('OK · Dati climatici conservati e modalità PA')
 const shapes=await p.evaluate(()=>{
  function analyze(points){
   const pts=points.map(([x,y])=>({x,y}))
   const d=DXFImporter.analyzeDXF({entities:[{type:'LWPOLYLINE',closed:true,pts,layer:'WALL'},{type:'TEXT',layer:'TX',x:5,y:4,text:"Cucina"},{type:'TEXT',layer:'TX',x:1,y:1,text:"Camera"}],blocks:{}},{wallLayers:new Set(["WALL"]),detectObjs:false,doubleLinesOnly:false})
   const {use,poly}=d.rooms[0]
   return [d.rooms.length,use,poly.length,Math.abs(poly.reduce((n,a,i)=>{const b=poly[(i+1)%poly.length];return n+a.x*b.y-a.y*b.x},0)/2)]
  }
  return [analyze([[0,0],[6,0],[6,2],[2,2],[2,5],[0,5]]),analyze([[0,0],[6,0],[6,2],[4,2],[4,5],[2,5],[2,2],[0,2]])]
 })
 assert.deepEqual(shapes,[[1,'Camera',6,18],[1,'Camera',8,18]])
 console.log('OK · DXF a L e T, vertici, area ed etichetta',shapes)
 const face=await p.evaluate(()=>{
  const s=ProjectStore.state
  const w={...s.walls[0],x1:4,y1:0,x2:4,y2:3,wallType:'external',referenceLine:'center',height:2.7,thickness:.4}
  s.walls.splice(0,s.walls.length,w)
  const rooms=[0,4].map((x,i)=>({id:'r'+i,code:'R'+i,use:'Camera',height:2.7,isExternal:false,poly:[{x,y:0},{x:x+4,y:0},{x:x+4,y:3},{x,y:3}]}))
  s.rooms.splice(0,s.rooms.length,...rooms)
  s.openings.splice(0,s.openings.length,{...s.openings[0],kind:'door',doorType:'battente',hostWallId:w.id,distanceFromStart:1,width:.8,height:2.25,zElevation:0})
  const result=[[],['r1'],['r0','r1']].map(excludedRoomIds=>{
   const {wallNet,skirtingNet,openingCount}=ControlManage.computeQuantitySheet({excludedRoomIds}).summary
   return [wallNet,skirtingNet,openingCount]
  })
  const op=s.openings[0],orig=JSON.stringify(op)
  OpeningReview.start()
  OpeningReview.bulkSet('external','window')
  result.push(OpeningReview.view(op).kind)
  for(let i=0;i<4;i++)OpeningReview.cycleOpening(op.id)
  result.push(OpeningReview.view(op)._revState,orig===JSON.stringify(s.openings[0]))
  OpeningReview.cycleOpening(op.id)
  OpeningReview.acceptAll()
  result.push(s.openings[0].height)
  return result
 })
 assert.deepEqual(face,[[72,26.4,1],[36,13.2,1],[0,0,0],'door','none',true,2.25])
 console.log('OK · Parete interna da 40 cm, due vani, uno, nessuno e revisione',face)
 assert.deepEqual(errors,[])
} finally{await b.close()}

