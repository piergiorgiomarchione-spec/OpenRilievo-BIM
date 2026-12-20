// Run from the repository root with Playwright, optionally CHROME=/path/to/chromium.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function open(mode='',mobile=false){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1180,height:840},isMobile:mobile,hasTouch:mobile})
 page.setDefaultTimeout(18000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,320))})
 page.on('console',m=>{if(m.type()==='error'||/Vista base 3D|INVALID_|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,250))})
 await page.addInitScript(mode=>{
   const hp=HTMLCanvasElement.prototype,ctx=hp.getContext
   hp.getContext=function(t,...opts){
     if(this.id==='canvas3D'&&t==='webgl2'&&mode==='legacy')return null
     return ctx.call(this,t,...opts)
   }
   const proto=WebGL2RenderingContext.prototype
   window.calls3={uploads:0,picks:0,triangles:0,lines:0}
   for(const name of ['getExtension','bufferData','readPixels','drawArrays']){
     const orig=proto[name]
     proto[name]=function(...args){
       if(this.canvas.id==='canvas3D'){
         if(name==='getExtension'&&mode==='noFloat'&&args[0]==='EXT_color_buffer_float')return null
         if(name==='bufferData')calls3.uploads++
         if(name==='readPixels')calls3.picks++
         if(name==='drawArrays'&&args[0]===this.TRIANGLES)calls3.triangles+=args[2]
         if(name==='drawArrays'&&args[0]===this.LINES)calls3.lines=args[2]
       }
       return orig.apply(this,args)
     }
   }
 },mode)
 await page.goto(pathToFileURL('app.html').href)
 await page.click('#orDemo0');await page.click('#openDemo')
 await page.waitForSelector('#prCoach')
 await page.click('#prSkip')
 await page.evaluate(()=>{UI.setAppMode('expert',{persist:false,notify:false});UI.switchTab('view3d')})
 await page.waitForSelector('.wall-red');await page.click('#btn3DWallLabels');await page.waitForSelector('.wall-red',{state:'hidden'});await page.click('#btn3DWallLabels')
 await page.waitForSelector('.wall-red')
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))))
 return page
}
async function shot(p,n){
 if(process.env.OR_GL_SHOTS)await p.screenshot({path:resolve(process.env.OR_GL_SHOTS,n+'.png')})
}
try{
 const p=await open()
 assert.deepEqual(await p.evaluate(()=>{
   WebGL3D.init()
   const gl=canvas3D.getContext('webgl2')
   return [fallback3.hidden,gl.getContextAttributes().preserveDrawingBuffer,gl.getError(),typeof WebGL3D.showAllFloors3D]
 }),[true,true,0,'boolean'])
 await p.locator('.dim3d-pill.wall-red').first().click()
 await p.waitForSelector('#modalCompactDialog.open')
 assert.match(await p.innerText('#cdTitle'),/Parete/)
 await p.click('#btnCdCancel')
 await p.click('#btnToggle3DLabels')
 assert(await p.locator('.op-tag').count())
 await p.click('#btnToggle3DLabels')
 console.log('WebGL2 · preserveDrawingBuffer, wall-red, aperture OK')
 const checks=await p.evaluate(()=>{
   const w=WebGL3D
   w.setWallLabels(false);w.setRoomLabels(false)
   ProjectStore.state.northDeg=37; w.rebuildScene();compassHud.click()
   const before=calls3.uploads
   w.setClipZ(1.45)
   const cut=+cut3.value
   w.setClipZ(Infinity)
   w.setSunHour(15.5);w.setShadows(false);w.setSSAO(false);w.setDarkBackground(true)
   const colors=[]
   for(const i of [0,1,2]){w.setRenderMode(i);colors.push(canvas3D.toDataURL())}
   const diff=new Set(colors).size
   w.setRenderMode(0);w.setSSAO(true);w.setShadows(true);w.setDarkBackground(false)
   return [calls3.uploads-before,cut,diff,deg3.textContent,needle3.style.transform,hourValue3.textContent]
 })
 assert.deepEqual(checks,[0,1.45,3,'N 37°','rotate(0deg)','15:30'])
 await p.evaluate(()=>{ProjectStore.state.northDeg=0;WebGL3D.rebuildScene();WebGL3D.resetCamera();btnFbCapture.click()})
 assert(await p.evaluate(async()=>{
    await fbShotPreview.decode()
    const c=document.createElement('canvas'),x=c.getContext('2d')
    x.drawImage(fbShotPreview,0,0,c.width,c.height)
    return fbShotPreview.src.startsWith('data:image/png')&&new Set(x.getImageData(0,0,300,150).data).size>30
 }))
 console.log('Taglio senza upload, tre stili, luce, Nord e PNG FeedbackHub OK')
 await shot(p,'render')
 await p.evaluate(()=>{ProjectStore.state.northConfirmed=true;btnIfcSpatial3D.click()})
 assert(await p.evaluate(()=>WebGL3D.thermalMode3D&&ifcLegend3D.classList.contains('open')))
 await p.evaluate(()=>btnIfcSpatial3D.click())
 assert(await p.evaluate(()=>{
    const r=ProjectStore.state.rooms[0];r.ceilingType='tile';r.hcs=2.35
    const n=()=>{calls3.triangles=0;WebGL3D.render();return calls3.triangles}
    const a=n();cs12.click();const b=n();cs12.click();return b>a&&n()===a
 }))
 assert(await p.evaluate(()=>{
   ProjectStore.dxfUnderlay={segs:[[1,1,3,2],[3,2,4,1]]}
   WebGL3D.setFloor2DSheet(false);const l=calls3.lines
   WebGL3D.setFloor2DSheet(true);const d=calls3.lines-l
   WebGL3D.setFloor2DSheet(false);ProjectStore.dxfUnderlay=null;return d===4&&calls3.lines===l
 }))
 console.log('IFC spaziale, controsoffitto a lastre e segmenti DXF OK')
 await p.evaluate(()=>{OpeningReview.start();overlay3DLabels.style.visibility='hidden'})
 const points=await p.evaluate(()=>{
   const b=canvas3D.getBoundingClientRect()
   return [...document.querySelectorAll('.rev-pill')].map(e=>[b.x+parseFloat(e.style.left),b.y+parseFloat(e.style.top),e.dataset.review])
 })
 const draft=()=>p.evaluate(()=>ProjectStore.state.openings.map(op=>OpeningReview.view(op).kind).join(','))
 const before=await draft()
 let changed=false
 for(const [x,y] of points){
   if(!await p.evaluate(([x,y])=>document.elementFromPoint(x,y)===canvas3D,[x,y]))continue
   await p.mouse.click(x,y)
   if(before!==await draft()){changed=true;break}
   await p.waitForTimeout(370)
 }
 assert(changed&&await p.evaluate(()=>calls3.picks>0),'GPU picking OpeningReview')
 await p.evaluate(()=>{overlay3DLabels.style.visibility='';OpeningReview.cancel()})
 assert.equal(await draft(),before)
 console.log('Click fisico sul box di revisione attraverso buffer ID e annullamento OK')
 await p.evaluate(()=>{UI.switchTab('plan2d');ProjectStore.resetDemo(2);UI.switchTab('view3d')})
 await p.waitForTimeout(500)
 const levels=await p.evaluate(()=>{
   const w=WebGL3D;w.showAllFloors3D=true;w.resetCamera()
   const initial=+cut3.max,n=ProjectStore.state.floors.length
   w.setFloorExplosion(1.2);w.resetCamera()
   return [initial,n,+cut3.max,canvas3D.getContext('webgl2').getError(),fallback3.hidden]
 })
 assert(levels[1]>1&&Math.abs(levels[0]+(levels[1]-1)*1.2-levels[2])<.011&&levels[3]===0&&levels[4],JSON.stringify(levels))
 console.log('Piani ed esplosione',levels)
 await shot(p,'floors');await p.close()
 for(const mode of ['noFloat','legacy']){
   const q=await open(mode,true)
   const actual=await q.evaluate(mode=>{
     const gl=canvas3D.getContext(mode==='legacy'?'webgl':'webgl2')
     WebGL3D.resetCamera()
     return [gl.getError(),gl.getContextAttributes().preserveDrawingBuffer,fallback3.hidden,ao3.disabled]
   },mode)
   assert.deepEqual(actual,[0,true,mode!=='legacy',mode==='noFloat'])
   if(mode==='noFloat'){await q.tap('#viewOptions3');await q.waitForSelector('#panel3');await shot(q,'mobile')}
   console.log(mode,actual)
   await q.close()
 }
 assert.deepEqual(errors,[])
 console.log('OK · zero pageerror')
}finally{await browser.close()}
