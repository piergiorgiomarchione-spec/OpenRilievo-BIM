import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
for(const width of [390,1200]){
const p=await b.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
await p.context().setOffline(true);await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunchExpert');await p.evaluate(()=>document.querySelector('#surveyFlow[open]')?.close());
await p.evaluate(()=>{ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});VoiceCmd.run('Disegna stanza 4x3');ProjectStore.setSelected({type:'wall',id:ProjectStore.state.walls[0].id},true)});
const wall=()=>p.evaluate(()=>{const w=ProjectStore.getSelectedObj();return [w.wallType,w.thickness,Utils.wallConstruction(w).brick,Utils.wallConstruction(w).plaster,Utils.wallConstruction(w).core]});
assert.deepEqual(await wall(),['external',.3,null,.015,.27]);
assert.deepEqual(await p.locator('#mmWallType option').evaluateAll(os=>os.map(o=>o.value)),['external','partition','boundary']);assert.deepEqual(await p.getByLabel('Tipologia',{exact:true}).locator('option').evaluateAll(os=>os.map(o=>o.value)),['external','partition','boundary']);
await p.getByLabel('Tipologia',{exact:true}).selectOption('partition');assert.deepEqual(await wall(),['partition',.1,8,.01,.08]);
for(const cm of [5,8,10,12]){
 await p.evaluate(cm=>{ProjectStore.applyWallPreset(ProjectStore.getSelectedObj(),'brick'+cm);ProjectStore.emit('p')},cm);
 await p.getByLabel('Intonaco per lato',{exact:true}).selectOption('0.01');
 assert.deepEqual(await wall(),['partition',+(cm/100+.02).toFixed(3),cm,.01,cm/100]);
 await p.getByLabel('Intonaco per lato',{exact:true}).selectOption('0.015');
 assert.deepEqual(await wall(),['partition',+(cm/100+.03).toFixed(3),cm,.015,cm/100]);
}
const W=p.getByLabel('Spessore totale (m)',{exact:true});await W.fill('0.17');await W.press('Tab');assert.deepEqual(await wall(),['partition',.17,null,.015,.14]);
await p.getByLabel('Tipologia',{exact:true}).selectOption('external');assert.deepEqual(await wall(),['external',.3,null,.015,.27]);
await p.evaluate(()=>{Plan2D.render();UI.insertCatalogVariant('infissi',1,1);ProjectStore.setSelected({type:'opening',id:ProjectStore.state.openings[0].id},true)});
const state=()=>p.evaluate(()=>{const o=ProjectStore.state.openings[0];return [o.width,o.height,o.verifiedState,o.measuredDimensions||[]]});
assert.equal((await state())[2],'default');assert.equal(await p.getByLabel('Stato misure',{exact:true}).count(),0);
const L=p.getByLabel('Larghezza (m)',{exact:true});await L.fill('1.19');await L.press('Tab');assert.deepEqual((await state()).slice(2),['to_verify',['width']]);
const H=p.getByLabel('Altezza (m)',{exact:true});await H.fill('1.37');await H.press('Tab');assert.deepEqual(await state(),[1.19,1.37,'measured',['width','height']]);
assert.equal(await p.getByRole('button',{name:'✓ Quote controllate',exact:true}).count(),0);
await p.click('#inspBody [aria-label="Larghezza 120 cm"]');assert.equal((await state())[2],'to_verify');
await p.getByRole('button',{name:'✓ Quote controllate',exact:true}).click();assert.equal((await state())[2],'measured');
const warns=await p.evaluate(()=>{const st=ProjectStore.state,op=st.openings[0];st.electrical.push({id:'el-test',label:'Presa prova',kind:'outlet',hostWallId:op.hostWallId,side:1,L:.12,H:.08,zElevation:op.zElevation+op.height/2,distanceFromStart:op.distanceFromStart+op.width/2});ProjectStore.emit('p');ProjectStore.setSelected({type:'electrical',id:'el-test'},true);return [st.electrical[0].inVoid,ControlManage.runSiteChecklist().items.filter(i=>i.cat==='coincident').map(i=>i.title)]});
assert.equal(warns[0],true);assert.equal(warns[1].length,1);assert.match(warns[1][0],/Elementi coincidenti/);assert.match(await p.locator('#inspBody').innerText(),/Elementi coincidenti/);
assert.ok(!/⚠️ VUOTO/.test(await p.locator('body').innerText()));assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);console.log(width,'wall patterns, measured dimensions, coincident warnings OK');await p.close();}
}finally{await b.close()}
