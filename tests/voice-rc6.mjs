import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true});
 const issues=[];
 page.on('pageerror',e=>issues.push(e.message));
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())});
 await page.addInitScript(()=>{window.SpeechRecognition=class {
   start(){window.testMic=this; this.onstart()}
   say(transcript,isFinal){this.onresult({results:[Object.assign([{transcript}],{isFinal})]});if(isFinal)this.onend()}
 }});
 await page.goto(pathToFileURL('app.html').href);
 await page.click('#btnLaunchBasic',{timeout:5000}); await page.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
 const result=await page.evaluate(()=>{
  const reset=()=>ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});
  const run=t=>VoiceCmd.run(t);
  const sizes=[];
  for(const t of ['disegna una stanza 7 * 8','crea un vano 3x4','disegna una stanza tre metri per quattro metri','crea vano 350 cm × 4 m','disegna stanza 5 4x3']){
   reset();const r=run(t);
   sizes.push([r.L,r.P,ProjectStore.state.walls.map(w=>w.wallCode).join('/')]);
  }
  reset();run('crea vano 3x4');
  const fail=run('aggiungi una finestra un metro per tre');
  if(fail.reason!=='wall_required'||ProjectStore.state.openings.length) throw Error('Apertura ambigua senza parete');
  run('aggiungi una finestra un metro per tre sulla parete 1.2');
  const high=ProjectStore.state.openings[0]; const blocked=[high.kind,high.width,high.height,ProjectStore.state.openings.length]; reset();run("crea vano 3x4");
  run('aggiungi finestra un metro per un metro e trenta sulla parete 1.2');
  const op=ProjectStore.state.openings[0];
  const normal=[op?.width,op?.height];
  reset();run('crea vano 7x8 altezza 4 metri');
  const input=document.getElementById('cmdInput');
  VoiceCmd.enableCloudVoice();
  const long='aggiungi una finestra un metro per tre sulla parete 1.2';
  window.testMic.say(long,false);
  const atEnd=()=>input.scrollLeft>0 && input.scrollWidth-input.clientWidth-input.scrollLeft<2;
  const interim=atEnd();
  window.testMic.say(long,true);
  const end=atEnd();
  const win=ProjectStore.state.openings[0];
  document.getElementById('btnMicToggle').click();
  const cleared=input.value==='';
  window.testMic.say('disegna un vano 3 * 4',true);
  return {sizes,blocked,normal,tall:[win?.width,win?.height],interim,end,cleared,last:ProjectStore.state.walls.at(-1)?.wallCode};
 });
 console.log(result);
 const first='1.1/1.2/1.3/1.4';
 assert.deepEqual(result,{sizes:[[7,8,first],[3,4,first],[3,4,first],[3.5,4,first],[4,3,'5.1/5.2/5.3/5.4']],blocked:['window',1,3,1],normal:[1,1.3],tall:[1,3],interim:true,end:true,cleared:true,last:'2.4'});

 assert.deepEqual(issues,[]);
}finally{await browser.close()}
