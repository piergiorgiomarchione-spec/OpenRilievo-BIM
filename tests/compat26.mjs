// Cross-version test on an actual prior standalone HTML and newly built app; no private data.
// Local invocation: git show 1183c21:app.html > /tmp/or-v1.0.24.html ; node tests/compat26.mjs /tmp/or-v1.0.24.html
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const previous=process.argv[2];
assert(previous,'Provide the previous release HTML file');
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const errors=[];
async function open(file,lang='it'){
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await p.context().setOffline(true);p.setDefaultTimeout(20000);
 p.on('pageerror',err=>errors.push(err.message));
 await p.addInitScript(()=>{window.showSaveFilePicker=undefined;});
 await p.goto(pathToFileURL(file).href+'?lang='+lang);await p.waitForSelector('#modeLauncher.open');
 return p;
}
const signature=p=>p.evaluate(async()=>{
 const s=ProjectStore.state,b=await MediaStore.exportProjectMediaBundle(ProjectStore.getActiveProjId());
 return {walls:s.walls.map(w=>[w.id,w.wallCode,w.x1,w.y1,w.x2,w.y2,w.thickness]),rooms:s.rooms.map(r=>[r.id,r.code,r.poly.map(p=>[p.x,p.y,p.bind??null]),r.height]),openings:s.openings.map(o=>[o.id,o.hostWallId,o.kind,o.width,o.height]),photos:b.items.map(x=>[x.kind,x.sha256,x.wallId||x.roomId]).sort(),partial:b.isPartial};
});
try{
 const old=await open(previous);
 assert.equal(await old.locator('#mlVersionText').textContent(),'v1.0.24');
 await old.click('#orDemo0');await old.click('#openDemo');
 await old.waitForFunction(()=>ProjectStore.state.rooms.length===8);
 await old.evaluate(()=>ProjectStore.saveAsNewProject());
 const jpg=(await readFile('examples/DemoFinestraFronte.jpg')).toString('base64');
 await old.evaluate(async data=>{
  const r=await MediaStore.savePhoto(ProjectStore.state.rooms[0].id,'data:image/jpeg;base64,'+data);
  if(!r.ok)throw Error(r.error);},jpg);
 const expected=await signature(old);assert.equal(expected.partial,false);assert.equal(expected.photos.length,1);
 await old.click('#btnProjectModal');await old.locator('#modalProject.open').waitFor({state:'visible'});
 const [backup]=await Promise.all([old.waitForEvent('download'),old.locator('#modalProject.open #zip20').click()]);
 const bytes=await readFile(await backup.path());await old.close();
 const next=await open('app.html','en');
 assert.equal(await next.locator('#mlVersionText').textContent(),'v1.0.27');
 assert.match(await next.locator('#modeLauncher .or-author-signature').innerText(),/Ing\. P\.\s*Marchione/);
 assert.equal(await next.locator('#modeLauncher .or-author-signature').evaluate(el=>getComputedStyle(el).fontStyle),'italic');
 await next.click('#btnLaunchExpert');await next.evaluate(()=>document.querySelector('#surveyFlow[open]')?.close());
 await next.setInputFiles('#inputImportJSON',{name:backup.suggestedFilename(),buffer:bytes,mimeType:'application/zip'});
 await next.waitForFunction(()=>ProjectStore.state.rooms.length===8);
 assert.deepEqual(await signature(next),expected);
 await next.reload();await next.locator('#mlRecentRows .ml-v3-row').first().click();await next.waitForFunction(()=>ProjectStore.state.rooms.length===8);
 assert.deepEqual(await signature(next),expected);
 await next.close();assert.deepEqual(errors,[]);
 console.log('v1.0.24 -> v1.0.27: rooms, walls, openings, coordinates, IDs, photo checksum, saved reload, italic author credit; mobile offline OK');
}finally{await browser.close()}
