import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true});
try{
for(const width of [390,1200]){
 const p=await browser.newPage({viewport:{width,height:844}});p.setDefaultTimeout(5000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunchExpert'); await p.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());await p.waitForTimeout(350);
 const checks=await p.evaluate(()=>{
   const one=(kind,width,height,leaves=1)=>OpeningSizes.propose({kind,width,height,leaves,z:0,dist:.51},4,2.7);
   const cases=[one('door',.81,2.13),one('door',.75,2.1),one('window',.83,1.38),one('window',1.36,1.44,2),one('french_door',.91,2.18),one('french_door',1.53,2.27,2),one('window_vas',.82,.69),one('door_entrance',.94,2.12)];
   ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});
   VoiceCmd.run('Disegna una stanza 4 per 4');
   UI.insertCatalogVariant('infissi',0,0);
   const op=ProjectStore.state.openings[0];
   ProjectStore.setSelected({type:'opening',id:op.id},true);
   return [cases.map(o=>[o.width,o.height]),cases[1].ties.width,op.width,op.height];
 });
 assert.deepEqual(checks,[[[.80,2.1],[.7,2.1],[.8,1.4],[1.4,1.4],[.9,2.2],[1.5,2.3],[.8,.7],[.9,2.1]],[70,80],.8,2.1]);
 await p.click('#inspBody [aria-label="Larghezza 90 cm"]');
 assert.equal(await p.evaluate(()=>ProjectStore.state.openings[0].width),.9);
 const field=p.locator('#inspBody').getByLabel('Larghezza (m)',{exact:true});
 await field.fill('0.75');await field.blur();
 assert.equal(await p.evaluate(()=>ProjectStore.state.openings[0].width),.75);
 await p.evaluate(async()=>{ProjectStore.state.isDemo=false;ProjectStore.state.name='Misure75';await ProjectStore.saveAsNewProject();await ProjectStore.saveNow(false)});
 await p.reload();await p.click('#btnLauncherArchive');
 await p.locator('#projectsList .layer-row',{hasText:'Misure75'}).first().locator('button.btn-open-proj').click();
 await p.waitForTimeout(350);
 assert.equal(await p.evaluate(()=>ProjectStore.state.openings[0].width),.75);
 assert.deepEqual(errors,[]);console.log(width,'OK standard, proprietà, 75 cm dopo riapertura');
 await p.close();
}
}finally{await browser.close()}
