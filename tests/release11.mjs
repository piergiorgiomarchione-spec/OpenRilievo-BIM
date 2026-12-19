import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
const p=await browser.newPage({viewport:{width:390,height:844}});
p.setDefaultTimeout(5000);
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(pathToFileURL('app.html').href);
await p.click('#btnLaunchBasic');
await p.locator('button:visible').filter({hasText:'Dati progetto'}).first().click();
assert.equal(await p.locator('#surveyFlow button').filter({hasText:'Parla'}).count(),0);
await p.fill('#sfCity','L’appartamento si trova in via Roma 24 nel comune di Sulmona');
await p.fill('#sfOwner','Rossi Mario');
assert.equal(await p.inputValue('#sfAddr'),'via Roma 24');
await p.click('#sfDone');
await p.waitForSelector('#surveyFlow',{state:'detached'});
assert.deepEqual(await p.evaluate(()=>[ProjectStore.state.site.comune,ProjectStore.state.practice.owner]),['Sulmona','Rossi Mario']);
assert.deepEqual(await p.evaluate(()=>{
 VoiceCmd.run("Comune di Torino");VoiceCmd.run("Proprietà Mario Verdi");
 const copy=Security.validateAndSanitizeProjectJSON(JSON.stringify(ProjectStore.state));
 return [copy.practice.owner,copy.site.comune,copy.site.prov,copy.practice.address,copy.site.gg>0];
}),["Mario Verdi","Torino","TO","via Roma 24",true]);
await p.evaluate(()=>{VoiceCmd.run("Disegna stanza 4x3");VoiceCmd.toggleBar(true)});
await p.fill('#cmdInput','Aggiungi vano su parete 1.2');await p.click('#btnCmdExec');
assert.equal(await p.evaluate(()=>ProjectStore.state.rooms.length),1);
await p.fill('#sfDepth','2');await p.click('#sfConfirm');
assert.equal(await p.evaluate(()=>ProjectStore.state.walls.length),7);
const r=await p.evaluate(()=>{
 const reset=()=>ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0}),run=t=>VoiceCmd.run(t),s=()=>ProjectStore.state;
 let cases=0;
 for(let i=1;i<=4;i++)for(let L of [3,4,5,7])for(let P of [3,4,5,8])for(let explicit of [true,false]){
   reset();run("Disegna stanza "+L+"x"+P);const span=i%2?L:P;
   let t="Aggiungi vano "+(explicit?span+"x2 ":"")+"su parete 1."+i;
   if(!explicit){if(run(t).reason!=="depth_required"||s().rooms.length!==1)throw Error(t);t+=" profondo due metri"}
   const z=run(t),poly=s().rooms[1]?.poly||[];
   const dim=k=>Math.max(...poly.map(a=>a[k]))-Math.min(...poly.map(a=>a[k]));
   if(!z.ok||s().walls.length!==7||Math.abs(dim(i%2?"x":"y")-span)>.001||Math.abs(dim(i%2?"y":"x")-2)>.001)throw Error(JSON.stringify({L,P,t,z,poly}));
   if(run(t).ok||s().rooms.length!==2)throw Error("duplicato");
   cases++;
 }
 reset();run("Crea stanza 4x3");run("Aggiungi vano 3x2 su parete 1.2");
 const net=()=>Utils.computeRoomNetArea(s().rooms[1],s().walls,[]).netArea;
 if(net()!==6)throw Error("La superficie iniziale non è 6 m²");
 run("Parete 2.2 lunghezza 3 metri");
 if(net()!==9)throw Error("La superficie netta dopo la modifica non è 9 m²");
 ProjectStore.undo();if(net()!==6)throw Error("Ripristino geometria fallito");
 reset();run('Crea garage 4x6');run('Aggiungi porta basculante su parete 1.1');
 return [cases,s().rooms[0]?.use,s().openings[0]?.doorType,SiteClimate.findComune('Castegnero Nanto')?.[3],SiteClimate.zoneFromGG(null),SiteClimate.findComune('Pescara')?.[4],SiteClimate.findComune('Tortolì')?.[1]];
});
console.log(r,errs);assert.deepEqual(r,[128,'Garage','basculante','M439','',42.4641173,'OG']);assert.deepEqual(errs,[]);
}finally{await browser.close()}
