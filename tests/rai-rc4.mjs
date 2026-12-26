import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
for(const width of [390,1200]){
const p=await b.newPage({viewport:{width,height:844}});p.setDefaultTimeout(5000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(()=>localStorage.setItem("or-guide-120","yes"));
await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunchExpert'); await p.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());await p.waitForTimeout(300);
await p.evaluate(()=>{ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});VoiceCmd.run('Disegna una stanza 4 per 3');UI.insertCatalogVariant('infissi',1,1);ProjectStore.setSelected({type:'opening',id:ProjectStore.state.openings[0].id},true)});
const state=()=>p.evaluate(()=>{Schedules.render();const d=Schedules.computeData();return [ProjectStore.state.openings[0].verifiedState,d.rooms[0].rai.status,Schedules.buildCSVString().includes('Preliminare'),document.querySelector('#schedKPI').textContent.includes('da verificare')]});
assert.deepEqual(await state(),['default','pending',true,true]);
await p.getByRole('button',{name:'✓ Quote controllate',exact:true}).click();
assert.deepEqual(await state(),['measured','ok',false,false]);
await p.evaluate(async()=>{ProjectStore.state.name='TestRAI';ProjectStore.state.isDemo=false;await ProjectStore.saveAsNewProject();await ProjectStore.saveNow(false)});
await p.reload();await p.click('#btnLauncherArchive');await p.locator('#projectsList .layer-row',{hasText:'TestRAI'}).first().locator('button.btn-open-proj').click();await p.waitForTimeout(350);
assert.deepEqual(await state(),['measured','ok',false,false]);
await p.evaluate(()=>ProjectStore.setSelected({type:'opening',id:ProjectStore.state.openings[0].id},true));
await p.click('#inspBody [aria-label="Larghezza 120 cm"]');
assert.deepEqual(await state(),['to_verify','pending',true,true]);assert.deepEqual(errors,[]);console.log(width,'OK');
await p.close();
}
}finally{await b.close()}
