import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 for(const width of [390,1280]){
 const page=await browser.newPage({viewport:{width,height:840},isMobile:width===390,hasTouch:width===390,offline:true});
 await page.goto(pathToFileURL('app.html').href);
 await page.click('#btnLaunchBasic');
 await page.evaluate(()=>{document.querySelector('#surveyFlow[open]')?.close();ProjectStore.resetDemo();ProjectStore.state.isDemo=false;VoiceCmd.toggleBar(true)});
 await page.fill('#cmdInput','Aggiungi vano 3.40x4.58 su parete 1.4b');
 await page.press('#cmdInput','Enter');
 await page.waitForSelector('#surveyFlow');
 assert.equal(await page.inputValue('#sfSpan'),'3.4');
 assert.equal(await page.inputValue('#sfDepth'),'4.58');
 await page.click('#sfConfirm');
 const demo=await page.evaluate(()=>{
   const s=ProjectStore.state,host=s.walls.find(w=>w.wallCode==='1.4b'),branch=s.walls.find(w=>w.wallCode.startsWith('9.')&&Math.max(w.y1,w.y2)===3.4&&w.y1===w.y2);
   return {rooms:s.rooms.length,host:host.wallType,wallCount:s.walls.filter(w=>w.parentWallCode==='1.4').length,branch:branch?.wallCode};
 });
 assert.equal(demo.rooms,9);assert.equal(demo.host,'partition');assert.equal(demo.wallCount,2);assert.ok(demo.branch);
 const partials=await page.evaluate(()=>{
   const outcomes=[];
   for (const free of [false,true]) {
     ProjectStore.resetDemo();ProjectStore.state.isDemo=false;
     const s=ProjectStore.state,host=s.walls.find(w=>w.wallCode==='1.4b'),rem=s.walls.find(w=>w.wallCode==='1.4a');
     // Recreate the screenshot's selected extent while preserving the original room reference polygon.
     host.y1=3.98;rem.y2=3.98;
     const old=JSON.stringify(s.rooms[0].poly);
     const args={depth:4.58,span:3.4,offset:.58};
     const plan=ProjectStore.planAdjacentRoom(host.id,args);
     if(!plan.ok){outcomes.push({free,plan});continue}
     const result=free?ProjectStore.addRoomWithSharedWalls(plan.poly,{rNum:9,use:'Soggiorno'}):ProjectStore.addAdjacentRoom(host.id,args);
     const splits=s.walls.filter(w=>w.parentWallCode==='1.4').map(w=>({type:w.wallType,y1:w.y1,y2:w.y2,L:Utils.wallVec(w).len}));
     outcomes.push({free,ok:!!result?.room,splits,oldPreserved:old===JSON.stringify(s.rooms[0].poly)});
   }
   return outcomes;
 });
 for(const q of partials){assert.ok(q.ok,JSON.stringify(q));assert.ok(q.oldPreserved,JSON.stringify(q));assert.ok(q.splits.some(w=>w.type==='partition'&&Math.abs(w.L-3.4)<.001),JSON.stringify(q));assert.equal(q.splits.filter(w=>w.type==='partition').length,1)}
 const cases=await page.evaluate(()=>{
   const out=[];
   for(const thickness of [.07,.10])for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5])for(const reverse of [false,true]){
     const rotate=(x,y)=>({x:x*Math.cos(angle)-y*Math.sin(angle),y:x*Math.sin(angle)+y*Math.cos(angle)});
     const coord=(a,b,c,d,props)=>{const A=rotate(a,b),B=rotate(c,d);return {...props,x1:A.x,y1:A.y,x2:B.x,y2:B.y}};
     const host=coord(0,3.98,0,0,{id:'host',wallCode:'1.4b',parentWallCode:'1.4',wallType:'partition',thickness,innerSide:1,referenceLine:'inner'});
     const rem=coord(0,4.4,0,3.98,{id:'rem',wallCode:'1.4a',parentWallCode:'1.4',wallType:'external',thickness:.3,innerSide:1,referenceLine:'inner'});
     const branch=coord(-4.58,3.4,0,3.4,{id:'new',wallType:'external',thickness:.3,innerSide:-1,referenceLine:'inner'});
     if(reverse){[branch.x1,branch.x2]=[branch.x2,branch.x1];[branch.y1,branch.y2]=[branch.y2,branch.y1];branch.innerSide=1}
     const all=[host,rem,branch]; const before=JSON.stringify(all);const m=Utils.computeWallMiter(branch,all);const h=Utils.computeWallMiter(host,all);
     const inverse=q=>q.x*Math.cos(angle)+q.y*Math.sin(angle);
     const ep=reverse?[m.in1,m.ext1]:[m.in2,m.ext2];
     out.push({thickness,angle,reverse,x:ep.map(inverse),same:before===JSON.stringify(all),hostX:[h.ext1,h.ext2].map(inverse)});
   }
   return out;
 });
 for(const c of cases){assert.ok(c.same);for(const x of c.x)assert.ok(Math.abs(x+c.thickness)<.001,JSON.stringify(c));for(const x of c.hostX)assert.ok(Math.abs(x+c.thickness)<.001,JSON.stringify(c))}
 const ids=await page.evaluate(()=>{
   ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});VoiceCmd.run('Crea stanza 4x3');
   const st=ProjectStore.state;const w=st.walls.find(w=>w.wallCode==='1.1');w.parentWallCode='1.1';w.wallCode='1.1a';const w2={...w,id:'split',globalId:Utils.ifcGuid(),wallCode:'1.1b'};w2.x1=2;w.x2=2;st.walls.push(w2);
   ProjectStore.setWallPreview({x1:2,y1:0,x2:2,y2:3,wallType:'partition',innerSide:1});ProjectStore.commitWallPreview();
   return st.walls.map(w=>w.wallCode);
 });
 assert.equal(new Set(ids).size,ids.length);assert.ok(!ids.includes('1.1'));assert.ok(ids.includes('1.5'));
 console.log(width,'Demo actual UI adjacent; 16 offset T fixtures; split wall root reservation passed');
 await page.close();
 }
}finally{await browser.close()}
