import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 for(const [width,mode] of [[390,'Basic'],[390,'Expert'],[1200,'Basic'],[1200,'Expert']]){
 const p=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
 const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 await p.context().setOffline(true);await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunch'+mode);await p.evaluate(()=>document.querySelector('#surveyFlow[open]')?.close());
 await p.evaluate(()=>{ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});VoiceCmd.run('Disegna stanza 4,38x3,80');ProjectStore.setSelected({type:'wall',id:ProjectStore.state.walls[0].id},true)});
 const quick=p.locator('#mmWallType');
 assert.deepEqual(await quick.locator('option').evaluateAll(os=>os.map(o=>[o.value,o.text])),[['external','PARETE ESTERNA'],['partition','PARETE INTERNA'],['boundary','PARETE DI CONFINE']]);
 const state=()=>p.evaluate(()=>{let o=ProjectStore.getSelectedObj();return [o.wallType,o.thickness,o.thicknessKnown]});
 await quick.selectOption('partition');assert.deepEqual((await state()).slice(0,2),['partition',.1]);
 await quick.selectOption('boundary');assert.deepEqual(await state(),['boundary',.15,false]);
 await quick.selectOption('external');assert.deepEqual((await state()).slice(0,2),['external',.3]);
 await p.evaluate(()=>{
 const w=ProjectStore.state.walls[0];ProjectStore.editWallThickness(w,.38);ProjectStore.applyWallPreset(w,'external');ProjectStore.emit('p');
 });
 assert.deepEqual((await state()).slice(0,2),['external',.38]);
 // Recreate screenshot geometry, including coincident room-card centre and interior label.
 await p.evaluate(()=>{
 const st=ProjectStore.state;const sample=st.walls[0];
 const internal={...sample,id:'test-1.1',wallCode:'1.1i',x1:2.19,y1:0,x2:2.19,y2:3.8,wallType:'partition',thickness:.1,plasterThickness:.01,buildUp:'brick8',refLine:'center'};
 st.walls.push(internal);
 st.walls[0].wallCode='1.1a';st.walls[1].wallType='boundary';st.walls[1].wallCode='1.2';
 ProjectStore.setSelected(null);ProjectStore.emit('p');Plan2D.fitView();Plan2D.zoomBy(55/Plan2D.scale);
 });
 for(const style of ['render','tech']){
 const result=await p.evaluate(style=>{
 ProjectStore.renderStyle=style;const ctx=Plan2D.canvas.getContext('2d'),old=ctx.fillText,hatch=Desktop12.hatch;
 const labels=[],calls=[];
 ctx.fillText=function(txt,x,y,...a){ if(/^1\.\d+[a-z]?$/.test(txt))labels.push({txt,x,y});return old.call(this,txt,x,y,...a)};
 Desktop12.hatch=function(c,w,a,b,d,scale,isR){calls.push([w.wallCode,w.wallType,isR]);return hatch(c,w,a,b,d,scale,isR)};
 try{Plan2D.render()}finally{ctx.fillText=old;Desktop12.hatch=hatch}
 return {labels,calls};
 },style);
 assert.equal(result.labels.filter(l=>l.txt==='1.1i').length,1,JSON.stringify(result));
 assert.equal(result.labels.filter(l=>l.txt==='1.1a').length,1,JSON.stringify(result));
 assert.ok(result.calls.length>0&&result.calls.every(([id,type,isR])=>id==='1.1i'&&type==='partition'&&isR===(style==='render')),JSON.stringify(result));
 assert.ok(result.labels.every(l=>result.labels.filter(q=>q!==l&&Math.abs(q.x-l.x)<28&&Math.abs(q.y-l.y)<16).length===0),JSON.stringify(result));
 }
 await p.screenshot({path:'/tmp/wall'+width+mode+'.png'});
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await p.close();console.log(width,mode,'wall types, editable dimensions, codes, types of hatch, offline OK');
 }
} finally { await browser.close(); }
