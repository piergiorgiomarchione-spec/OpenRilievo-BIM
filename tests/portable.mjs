import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const url = pathToFileURL('app.html').href;
const browser = await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true});
const errors=[];
async function tab() {
  const page=await browser.newPage();
  page.setDefaultTimeout(18000);
  page.on('pageerror', e=>errors.push(e.message));
  await page.addInitScript(()=>{ window.showSaveFilePicker=undefined; });
  await page.goto(url);
  await page.waitForSelector('#modeLauncher.open');
  return page;
}
const signature = page=>page.evaluate(async()=>{
  const bundle=await MediaStore.exportProjectMediaBundle(ProjectStore.getActiveProjId());
  return {rooms:ProjectStore.state.rooms.length,walls:ProjectStore.state.walls.length,
    media:bundle.items.map(x=>[x.kind,x.sha256,x.originalSha256||'',x.wallId||x.roomId]).sort()};
});
async function roundtrip(p, kind, expected) {
  const dl=p.waitForEvent('download');
  await p.click('#btnProjectModal');
  if(kind.includes('Zip'))await p.click('#zip20');
  else {if(!await p.isVisible('.other20 button:first-of-type'))await p.click('.other20 summary');await p.locator('#modalProject button[onclick*="'+kind+'"]').click()}
  const file=await dl;
  const bytes=await fs.readFile(await file.path());
  const q=await tab();
  await q.click('#btnLaunchExpert'); await q.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
  await q.setInputFiles('#inputImportJSON',{name:file.suggestedFilename(),mimeType:kind.includes("Zip")?'application/zip':'application/json',buffer:bytes});
  await q.waitForFunction(()=>ProjectStore.getProjectList().some(r=>!r.data.isDemo && r.data.rooms.length===8));
  assert.deepEqual(await signature(q),expected);
  await q.reload();
  await q.locator('#mlRecentRows .ml-v3-row').first().click();
  await q.waitForFunction(()=>ProjectStore.state.rooms.length===8);
  assert.deepEqual(await signature(q),expected);
  if(kind.includes('Zip')){
    bytes[70]^=1;
    await q.setInputFiles('#inputImportJSON',{name:'bad.zip',mimeType:'application/zip',buffer:bytes});
    await q.waitForFunction(()=>document.body.innerText.includes('rifiutato'));
    assert.deepEqual(await signature(q),expected);
  }
  await q.close();
  console.log('Verified',kind,expected.media.length,'attachments, reload,',bytes.length,'bytes');
}
try{
 const p=await tab();
 await p.click('#orDemo0'); await p.click('#openDemo');
 await p.waitForFunction(()=>ProjectStore.state.rooms.length===8);
 await p.evaluate(()=>ProjectStore.saveAsNewProject());
 await roundtrip(p,'downloadPortableZipWithPhotos',await signature(p));
 await p.evaluate(()=>WallPhoto.open(ProjectStore.state.walls[0].id));
 await p.setInputFiles('#inputWallPhotoFile','examples/DemoFinestraFronte.jpg');
 await p.click('#btnWpRectify');
 await p.check('#chkWpKeepOrig');
 await p.click('#btnWpSaveRect');
 await p.waitForFunction(()=>document.getElementById("wpSavedCount").textContent.includes("salvat"));
 const jpg=p.waitForEvent('download');
 await p.click('#btnWpExportJpg');
 assert.ok((await jpg).suggestedFilename().endsWith('.jpg'));
 await p.evaluate(()=>WallPhoto.close());
 const jpg64=(await fs.readFile('examples/DemoCucina360.jpg')).toString('base64');
 for (const n of [1,7]){
   await p.evaluate(async ({jpg64,n})=>{
     for (const room of ProjectStore.state.rooms.slice(0,n)) {
       const r=await MediaStore.savePhoto(room.id,'data:image/jpeg;base64,'+jpg64);
       if(!r.ok) throw Error(r.error);
     }
   },{jpg64,n});
   const expected=await signature(p);
   assert.equal(expected.media.length,n+1);
   assert.ok(expected.media.some(x=>x[0]==='wall_photo'&&x[2]));
   for (const kind of ['downloadPortableZipWithPhotos','downloadPortableBackupWithPhotos']) await roundtrip(p,kind,expected);
 }
 const before=await signature(p);
 await p.evaluate(()=>ProjectStore.saveAsNewProject());
 assert.deepEqual(await signature(p),before);
 assert.equal(await p.evaluate(async()=>{
    window.showSaveFilePicker=async()=>{throw new DOMException('Cancel','AbortError')};
    return (await Exporters.downloadPortableZipWithPhotos()).status;
 }),'cancelled');
 assert.deepEqual(errors,[]);
 console.log('Portable copies and wall photos OK');
}finally{await browser.close()}
