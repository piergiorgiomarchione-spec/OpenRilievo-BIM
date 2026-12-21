import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 const p=await b.newPage({viewport:{width:390,height:844}});
 const issues=[];
 p.on('pageerror',e=>issues.push(e.message));
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text())});
 await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunchBasic',{timeout:5000}); await p.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
 const data=await p.evaluate(async pdf=>{
  ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});
  const st=ProjectStore.state;
  const run=t=>{if(!VoiceCmd.run(t).ok)throw Error(t)};
  run('Disegna una stanza 4 per 3');
  run('Aggiungi una stanza sulla parete 1.4 profonda 3,50 metri');
  const first=JSON.stringify(st.rooms[0].poly);
  run('Parete 2.2 lunghezza 3 metri');
  const len=code=>ProjectStore.clearWallLength(st.walls.find(w=>w.wallCode===code));
  const second=[len('2.2'),len('2.4'),JSON.stringify(st.rooms[0].poly)===first];
  run('Pavimento in cotto vano 2');
  run('Disegna una stanza 3,50 per 4');
  const before=len('3.3');
  run('Parete 3.3 lunghezza 3 metri');
  const info=await CadastralAI.extractImageFromPDF(Uint8Array.from(atob(pdf),c=>c.charCodeAt(0)).buffer);
  return [second,st.rooms[1].floorMat,before,len('3.3'),len('3.1'),st.rooms.every(r=>r.poly.every((a,i)=>{let b=r.poly[(i+1)%r.poly.length];return a.x===b.x||a.y===b.y})),info.img.naturalWidth,info.img.naturalHeight];
 },readFileSync('docs/home/rilievo/planimetria.pdf','base64'));
 console.log(data);assert.deepEqual(data,[[3,3,true],'cotto',3.5,3,3,true,1697,2400]);

 assert.deepEqual(issues,[]);
}finally{await b.close()}
