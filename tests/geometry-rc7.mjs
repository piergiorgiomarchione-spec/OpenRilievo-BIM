import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
const p=await browser.newPage({viewport:{width:390,height:844}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunchBasic'); await p.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
const results=await p.evaluate(()=>{
 const s=()=>ProjectStore.state,reset=()=>ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0}),run=t=>VoiceCmd.run(t),room=()=>{reset();run('disegna stanza 4x3')};
 const r={},lengths=()=>s().walls.map(w=>+Utils.wallVec(w).len.toFixed(3));
 reset();run('disegna una stanza 400 cm x 40');r.cm=lengths();
 for(const kind of ['porta','portafinestra']){room();run('aggiungi '+kind+' 5x3 su parete 1.1');r[kind]=s().openings.length}
 room();s().walls[1].x2+=.001;s().walls[2].x1+=.001;run('parete 1.1 lunghezza 3 metri');r.drift=lengths();
 room();run('aggiungi una stanza sulla parete 1.4 profonda 3,50 metri');run('aggiungi finestra 1x1 su parete 2.2');
 const coord=()=>{const o=s().openings[0],w=s().walls.find(w=>w.id===o.hostWallId);return w.x1+Utils.wallVec(w).ux*o.distanceFromStart};
 const x=coord();run('parete 2.2 lunghezza 3 metri');r.dx=Math.abs(coord()-x);r.length=ProjectStore.clearWallLength(s().walls.find(w=>w.wallCode==='2.2'));r.area=Utils.computeRoomNetArea(s().rooms[1],s().walls,[]).netArea;
 room();run('aggiungi finestra 2x1 su parete 1.1');r.initial=s().openings.length;run('parete 1.1 lunghezza 1 metro');r.unchanged=lengths();ProjectStore.undo();r.afterUndo=s().openings.length;
 room();run('aggiungi portafinestra 120x220 su parete 1.1');const o=s().openings[0];o.verifiedState='measured';delete o.openMode;delete o.doorType;
 const rai=()=>Utils.computeRoomRAI(s().rooms[0],s().walls,s().openings,s().rooms,8,1);
 r.unknown=[rai().status,rai().openableArea];o.doorType='battente';r.pf=rai().status;
 return r;
});
console.log(results);
assert.deepEqual(results,{cm:[4,.4,4,.4],porta:0,portafinestra:0,drift:[3,3,3.001,3],dx:0,length:3,area:9,initial:1,unchanged:[4,3,4,3],afterUndo:0,unknown:['pending',0],pf:'ok'});
await p.goto(pathToFileURL('sperimenta-ente.html').href);
const before=await p.innerText('#wlResult');await p.click('#btnWlCalc');
assert.notEqual(await p.innerText('#wlResult'),before);
for(const [id,v] of Object.entries({simEnti:'2',simRil:'3',simOre:'4',simAvv:'1'}))await p.fill('#'+id,v);
await p.click('#btnSimCalc');assert.match(await p.innerText('#simResult'),/23 ore/);
await p.fill('#simEnti','3');assert.doesNotMatch(await p.innerText('#simResult'),/23 ore/);
assert.deepEqual(errors,[]);
}finally{await browser.close()}
