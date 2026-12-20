import {chromium} from 'playwright'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']})
const err=[]
const page=async width=>{
 const p=await browser.newPage({viewport:{width,height:width<600?844:800},hasTouch:width<600,isMobile:width<600})
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>err.push(e.message))
 await p.addInitScript(()=>{window.showSaveFilePicker=undefined;localStorage.setItem('or-guide-120','yes')})
 await p.goto(pathToFileURL('app.html').href)
 await p.click('#orDemo0');await p.click('#openDemo')
 await p.waitForFunction(()=>ProjectStore.state.rooms.length===8)
 return p
}
const close=p=>p.evaluate(()=>UI.closeModals())
try{
 for(const width of [360,1280]){
  const p=await page(width)
  const h=()=>p.locator('.topbar').evaluate(el=>el.offsetHeight)
  const height=await h()
  await p.click('#btnThemeToggle')
  assert(await p.locator('body').evaluate(el=>el.classList.contains('theme-light')))
  await p.click('#btnModeSwitch')
  assert.equal(await h(),height)
  await p.click('#file20');await p.click('#btnImportDxfBar')
  assert.equal(await p.innerText('#dxfImpUnits option:checked'),'Automatico')
  await close(p)
  await p.evaluate(()=>document.getElementById('btnQuickRoom').click())
  assert(!await p.isVisible('#qrUse'))
  await p.selectOption('#qrPreset','Cucina')
  const mat=await p.inputValue('#qrMat')
  await p.selectOption('#qrMat','parquet');await p.selectOption('#qrPreset','Altro')
  assert(await p.isVisible('#qrUse'));await p.fill('#qrUse','Laboratorio')
  await p.selectOption('#qrPreset','Cucina');assert(!await p.isVisible('#qrUse'));assert.equal(await p.inputValue('#qrMat'),'parquet')
  assert.notEqual(mat,'parquet')
  await close(p);await p.click('#btnExportModal')
  assert.equal(await p.locator('#export20 button').count(),8)
  assert.equal(await p.locator('#assetODS,#assetCSV,#dxfAll,#btnAddFloor2D').count(),0)
  await p.click('#ifc20');assert.equal(await p.locator('#ifcSet20 .card-opt:visible').count(),3)
  await p.click('#ifcSet20 .back20');await p.click('#gb20');assert.equal(await p.locator('#gbSet20 .card-opt:visible').count(),2)
  await close(p)
  await p.selectOption('#selFloor2D','__new20')
  assert.equal(await p.evaluate(()=>ProjectStore.getAllFloorsData().length),2)
  await p.evaluate(()=>UI.switchTab('view3d'))
  await p.selectOption('#floor3d','__new20')
  assert.equal(await p.evaluate(()=>ProjectStore.getAllFloorsData().length),3)
  for(const i of [1,2,0]){
   await p.evaluate(i=>ProjectStore.resetDemo(i),i)
   for(const name of ['Room','Wall'])assert.equal(await p.getAttribute('#btn3D'+name+'Labels','aria-pressed'),'true')
  }
  await p.evaluate(()=>UI.switchTab('plan2d'))
  console.log(width,'tema, barra, vano, menu, piani 2D e 3D e demo OK')
  if(width<600){await p.close();continue}
  await p.evaluate(()=>WallPhoto.open(ProjectStore.state.walls[0].id))
  await p.setInputFiles('#inputWallPhotoFile','examples/DemoFinestraFronte.jpg')
  await p.click('#btnWpRectify');await p.click('#btnWpSaveRect')
  await p.waitForFunction(()=>document.getElementById('wpSavedCount').textContent.includes('salvat'))
  await p.evaluate(()=>WallPhoto.close())
  for(const id of ['zip20','full20']){
   await p.click('#btnProjectModal')
   const [file]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)])
   const path=await file.path()
   if(process.env.OUT20)await file.saveAs(process.env.OUT20+'/'+id+'.zip')
   const data=await fs.readFile(path)
   const result=await p.evaluate(async base64=>{
    const ab=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer
    const map=await Exporters.parsePortableZip(ab)
    const m=JSON.parse(new TextDecoder().decode(map.get('manifest.json')))
    Archive20.verify(map,m)
    const blob=await Archive20.protect(new Blob([ab]),'password-test-20')
    const payload=await blob.arrayBuffer()
    let refused=false
    try{await Archive20.unlock(payload,'sbagliata')}catch{refused=true}
    const plain=await Archive20.unlock(payload,'password-test-20')
    map.set('schema.json',map.get('schema.json').slice());map.get('schema.json')[0]^=1
    let bad=false;try{Archive20.verify(map,m)}catch{bad=true}
    return [refused,bad,Security.sha256Hex(new Uint8Array(plain))===Security.sha256Hex(new Uint8Array(ab)),m.photosIncluded,...map.keys()]
   },data.toString('base64'))
   console.log(id,result)
   assert.deepEqual(result.slice(0,4),[true,true,true,1])
   for(const ext of ['.ifc','.dxf','.csv'])assert.equal(result.some(k=>String(k).endsWith(ext)),id==='full20')
   assert(result.includes('anteprima.png'))
   const q=await page(390)
   await q.setInputFiles('#inputImportJSON',{name:'rilievo.zip',mimeType:'application/zip',buffer:data})
   await q.waitForFunction(()=>ProjectStore.getProjectList().some(r=>!r.data.isDemo && r.data.rooms.length===8))
   assert.equal(await q.evaluate(async()=>(await MediaStore.exportProjectMediaBundle(ProjectStore.getActiveProjId())).items.length),1)
   await q.close()
  }
  await p.evaluate(()=>{ProjectStore.resetDemo(1);ProjectStore.setSource20('dxf',new Blob([Exporters.buildDXFString()]));ProjectStore.setSource20('pdf',new Blob(['%PDF-1.4 test']))})
  const [file]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>Archive20.save(true))])
  const data=await fs.readFile(await file.path())
  const out=await p.evaluate(async s=>{
   const buf=Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer
   const map=await Exporters.parsePortableZip(buf)
   await Exporters.importPortableZip(buf)
   const id=ProjectStore.getActiveProjId()
   ProjectStore.resetDemo(0)
   if(Object.keys(ProjectStore.getSources20()).length)throw Error('Contaminazione tra progetti')
   ProjectStore.loadProjectById(id)
   return [[...map.keys()].filter(k=>k.endsWith('.csv')).length,await ProjectStore.getSources20().pdf.text(),ProjectStore.getSources20().dxf.size>1000]
  },data.toString('base64'))
  assert.deepEqual(out,[2,'%PDF-1.4 test',true])
  await p.close()
 }
 assert.deepEqual(err,[]);console.log('ZIP, foto, sorgenti PDF/DXF, multipiano e password OK')
}finally{await browser.close()}
