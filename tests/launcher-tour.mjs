import {readFileSync as versionFile} from "node:fs";
const releaseTag=JSON.parse(versionFile("src/manifest.json","utf8")).version;
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',err=>errors.push(err.message));
 const fresh=async()=>{await p.goto(pathToFileURL('app.html').href);await p.waitForSelector('#modeLauncher.open')};
 await fresh();
 assert.equal(await p.innerText('#mlVersionText'),releaseTag);
 for(const mode of ['Basic','Expert']){
  const card=p.locator('#btnLaunch'+mode);
  assert.match(await card.innerText(),new RegExp('Rilievo '+mode,'i'));
  await card.hover();await p.mouse.down();
  await p.waitForFunction(id=>getComputedStyle(document.getElementById(id)).transform!=='none','btnLaunch'+mode);
  await p.mouse.move(1,1);await p.mouse.up();
  assert(await p.isVisible('#modeLauncher.open'));
 }
 for(const width of [320,360,412,1366]){
  await p.setViewportSize({width,height:820});
  assert.equal(await p.getAttribute('#btnLauncherDemo','aria-expanded'),'true');assert(await p.isVisible('#orDemos'));
  assert(await p.evaluate(()=>document.querySelector('.ml-shell').scrollWidth<=document.querySelector('.ml-shell').clientWidth+1));
  await p.click('#btnLauncherDemo');assert(!await p.isVisible('#orDemos'));
  assert.equal(await p.getAttribute('#btnLauncherDemo','aria-expanded'),'false');
  await p.click('#btnLauncherDemo');assert(await p.isVisible('#orDemo2'));
 }
 for(let i=0;i<3;i++){
  if(i)await fresh();
  await p.click('#orDemo'+i);
  const summary=await p.innerText('.orSheet');assert(summary.includes('m²')&&summary.includes('m³')&&summary.includes('H 2,70 m'));
  await p.click('#openDemo');
  assert(await p.isVisible('#workspaceMark'));assert.equal(await p.innerText('.brand-badge'),releaseTag);
  const data=await p.evaluate(()=>StartScreen.stats(ProjectStore.state));
  assert.equal(data.length,[1,2,4][i]);assert.equal(data.reduce((s,f)=>s+f.rooms,0),[7,16,53][i]);
  console.log(i,data);
  if(i===2)for(let f of ['fl_1','fl_2','fl_3','fl_0']){
   assert(await p.evaluate(id=>ProjectStore.switchFloor(id),f));
   await p.click('[data-tab=view3d]');await p.click('[data-tab=plan2d]');
  }
 }
 for(const mode of ['Basic','Expert']){
  await fresh();await p.click('#btnLaunch'+mode);assert.equal(await p.evaluate(()=>UI.getAppMode()),mode.toLowerCase());assert(!await p.isVisible('#surveyFlow'));
 }
 await p.evaluate(()=>VoiceCmd.run('Crea stanza 6x4'));
 await p.waitForFunction(()=>ProjectStore.getSaveStatus().state==='saved');
 const before=await p.evaluate(()=>JSON.stringify(ProjectStore.state));
 await p.click('#orHelp');await p.click('#orExplain');await p.click('[data-tab=schedules]');
 assert(await p.isVisible('.orSheet .answers'));await p.click('.orClose');await p.click('#orHelp');await p.click('#orTour');
 await p.click('#btnTourNext');await p.click('#orPractice .w2');await p.click('#btnTourNext');assert(await p.isVisible('#orPractice .window'));await p.click('#btnTourNext');await p.click('#btnTourNext');
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#btnTourNext')]);
 assert.match(await p.innerText('#orLesson'),/Usa il microfono/)
 await p.click('#btnTourNext');assert.match(await p.innerText('#orLesson'),/140 × 160 su parete 1.1/)
 await p.click('#orLesson .orGo');assert.equal(await p.evaluate(()=>JSON.stringify(ProjectStore.state)),before);
 const raw=await readFile(await file.path());await p.evaluate(async bytes=>{
   await Exporters.importPortableZip(new Uint8Array(bytes).buffer);
 },Array.from(raw));
 assert.deepEqual(await p.evaluate(()=>[ProjectStore.state.rooms.length,ProjectStore.state.walls.length,ProjectStore.state.openings.length]),[1,4,2]);
 assert.deepEqual(await p.evaluate(()=>ProjectStore.state.openings.map(o=>[o.kind,ProjectStore.state.walls.find(w=>w.id===o.hostWallId).wallCode])),[['window','1.2'],['door','1.1']]);
 assert.deepEqual(errors,[]);console.log('OK launch, demo floors, help, practice ZIP restore, unchanged source');
}finally{await b.close()}
