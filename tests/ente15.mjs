import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 for(const width of [390,1366]){
 const p=await b.newPage({viewport:{width,height:844},hasTouch:width===390});p.setDefaultTimeout(4500);let errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,100))});
 await p.goto(pathToFileURL('sperimenta-ente.html').href);
 const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await fit();
 await p.click('#paCheck');assert(await p.isDisabled('#paNext'));
 for(const [i,n] of [1,0,2,1,2].entries()){
 await p.check('input[name=q'+i+'][value="'+n+'"]');await p.check('#paDone');await p.click('#paCheck');await p.click('#paNext');
 }
 await fit();
 for(const [i,n] of [0,1,1,0,1].entries())await p.check('input[name=q'+i+'][value="'+n+'"]');
 await p.click('#paGrade');assert.match(await p.innerText('#paReport'),/5\/5 · Obiettivo/);
 const grab=async(id)=>{const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);return dl};
 assert.match(await readFile(await (await grab('paSave')).path(),'utf8'),/Obiettivo raggiunto/);
 await p.click('#registro summary');await p.fill('#paLog [name=code]','IMM_01');await p.fill('#paLog [name=total]','10');await p.fill('#paLog [name=fixed]','11');await p.click('#paLog button');assert(await p.isDisabled('#paLogSave'));await p.fill('#paLog [name=fixed]','2');await p.click('#paLog button');assert.match(await p.innerText('#paRateOut'),/20%/);await fit();
 assert.match(await readFile(await (await grab('paLogSave')).path(),'utf8'),/IMM_01;Pareti;10;2/);
 await p.goto(pathToFileURL('app.html').href);await p.click('#orDemo1');await p.click('#openDemo');
 const data=await p.evaluate(()=>Schedules.assetRows());console.log(width,data.length,data[1]);assert.equal(data.length-1,await p.evaluate(()=>ProjectStore.getAllFloorsData().reduce((s,f)=>s+f.rooms.length,0)));
 assert.equal(new Set(data.slice(1).map(r=>r[2])).size,2);
 await p.evaluate(()=>document.getElementById('btnExportModal').click());
 for(const fmt of ['CSV','ODS']){
 assert.equal(await p.locator('#asset'+fmt).count(),0);const [dl]=await Promise.all([p.waitForEvent('download'),p.evaluate(fmt=>Schedules.exportAssets(fmt),fmt)]);const bytes=await readFile(await dl.path());
 if(process.env.OUT15)await dl.saveAs(process.env.OUT15+'/'+width+'.'+fmt.toLowerCase());
 assert(bytes.length>300);if(fmt==='CSV')assert.match(bytes.toString(),/Netto m²/);else assert.equal(bytes.subarray(0,2).toString(),'PK');
 }
 assert.deepEqual(errors,[]);await p.close();
 }
}finally{await b.close()}
