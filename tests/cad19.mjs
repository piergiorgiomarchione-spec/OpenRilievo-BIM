import {tmpdir} from "node:os";
import {join as tempJoin} from "node:path";
// Regressioni su copie locali della demo, eseguite da root con Playwright.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']})
try{
for(const width of [390,1280]){
 const page=await b.newPage({viewport:{width,height:844},hasTouch:width<600,isMobile:width<600}),errors=[]
 page.setDefaultTimeout(11000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(String(e).slice(0,200))})
 const click=s=>page.click(s),cmd=t=>click('[data-cmd="'+t+'"]')
 const go=async mode=>{await page.evaluate(m=>Workshop.open(m),mode);await page.waitForSelector('dialog.or19')}
 const get=async t=>{
  const [dl]=await Promise.all([page.waitForEvent('download'),cmd(t)])
  return fs.readFile(await dl.path())
 }
 await page.goto(pathToFileURL('app.html').href)
 await click('#orDemo0');await click('#openDemo');await click('#prSkip')
 const check=async()=>assert(await page.evaluate(()=>document.querySelector('.or19').scrollWidth<=document.querySelector('.or19').clientWidth+1&&document.querySelector('.or19 footer').getBoundingClientRect().bottom<=innerHeight+1))
 await page.evaluate(()=>document.getElementById('btnExportModal').click())
 await click('#cad19');await check()
 assert.equal(await page.innerText('.or19 h2'),'Configura il DXF')
 assert(await page.isVisible('#canvas19 svg'))
 const out=await get('export')
 assert.match(out.toString(),/AcDbAlignedDimension/);assert(!/davanzale/i.test(out.toString()))
 await fs.writeFile(tempJoin(tmpdir(),'OR19_CAD_')+width+'.dxf',out)
 await cmd('step3');await page.fill('#n_MURI','STUDIO_PARETI');await page.press('#n_MURI','Tab');await cmd('save')
 await click('.out19');await page.waitForSelector('dialog.or19',{state:'detached'});await go('cad');await cmd('step3');assert.equal(await page.inputValue('#n_MURI'),'STUDIO_PARETI')
 const data=(await get('export')).toString()
 assert(data.includes('STUDIO_PARETI')&&!data.includes('OR_MURI'))
 await cmd('step2');await page.selectOption('#use19','Cucina')
 assert.equal(await page.evaluate(()=>ProjectStore.state.rooms[0].floorMat),'ceramica')
 await page.selectOption('#floor19','cotto');await page.selectOption('#use19','Camera singola')
 assert.equal(await page.evaluate(()=>ProjectStore.state.rooms[0].floorMat),'cotto')
 await click('.out19');await page.waitForSelector('dialog.or19',{state:'detached'});await go('qty');await check()
 const qty=await get('export')
 assert(qty.toString().includes('Totale piano'))
 await fs.writeFile(tempJoin(tmpdir(),'OR19_Quantita_')+width+'.csv',qty)
 await cmd('step1');await page.fill('#coats','3');await page.press('#coats','Tab')
 assert((await get('export')).toString().includes('Pittura'))
 await click('.out19');await page.waitForSelector('dialog.or19',{state:'detached'});await go('doc');await check()
 assert.match(await page.innerText('#summary19'),/89,54.*4,76/)
 await cmd('step2');await click('#ok19')
 const doc=await get('export');assert(doc.toString().includes('Docfa_Poligoni'))
 await fs.writeFile(tempJoin(tmpdir(),'OR19_DOCFA_')+width+'.dxf',doc)
 await click('.out19')
 const result=await page.evaluate(()=>{
  const st=ProjectStore.state;
  const x={kind:'sofa',id:'sof',x:2,y:.57,L:1.9,P:1,rotDeg:180};
  st.furniture.push(x);ProjectStore.wallMagnet=true;ProjectStore.setSelected({type:'furniture',id:x.id},false);
  ProjectStore.moveSelectedDelta(0,-.01);const edge=ProjectStore.contact;
  return [x.y,edge?.a.y,edge?.b.y]
 })
 assert.deepEqual(result,[.5,0,0])
 await page.evaluate(()=>ProjectStore.resetDemo(2));await go('cad')
 const zz=await get('all');assert.equal(zz.readUInt16LE(0),0x4b50)
 await fs.writeFile(tempJoin(tmpdir(),'OR19_Piani_')+width+'.zip',zz)
 assert.deepEqual(errors,[]);await page.close();console.log(width,'px · DXF, profili, materiali, quantità, poligoni, aggancio e ZIP OK')
}
}finally{await b.close()}
