import {pathToFileURL} from "node:url";
import {chromium} from "playwright";import assert from "node:assert/strict";(async()=>{
let b=await chromium.launch({executablePath:process.env.CHROME||undefined});try{
 const p=await b.newPage({viewport:{width:1440,height:800}});let errors=[];p.on('pageerror',err=>errors.push(err.message));p.on('pageerror',e=>console.log("error",e.message,e.stack.slice(0,200)));p.setDefaultTimeout(4000);
 await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunchExpert');await p.evaluate(()=>{document.querySelector("#surveyFlow[open]")?.close();ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});document.querySelector("#btnPickWallChain").click()});
 const m=p.mouse;await m.click(380,380);await m.move(600,380);await p.keyboard.type('3,50');await p.keyboard.press('Enter');await m.move(600,160);await p.keyboard.type('2,15');await p.click('#btnWallCommit');await m.move(700,300);await m.click(650,300);
 assert.deepEqual(await p.evaluate(()=>ProjectStore.state.walls.map(w=>Math.round(Math.hypot(w.x2-w.x1,w.y2-w.y1)*100))),[350,215]);console.log('chain',await p.evaluate(()=>[ProjectStore.state.walls.map(w=>[w.x1,w.y1,w.x2,w.y2]),document.querySelector('#wallDrawHud').className]));
 console.log(await p.evaluate(()=>{ProjectStore.resetDemo();Plan2D.fitView();return [Desktop12.missing().map(r=>r.use),VoiceCmd.run("controsoffitto a lastre quota 2,40 vano 1"),ProjectStore.state.rooms[0].hcs]}));
 await p.waitForTimeout(500);
 const v=await p.evaluate(()=>{
 const s=ProjectStore.state;let results=[];
 for(let [type,obj] of [['room',s.rooms[0]],['wall',s.walls.find(w=>w.wallType==='partition')],['electrical',s.electrical.find(w=>w.kind==='panel')],['furniture',s.furniture.find(w=>w.kind==='shower')],['furniture',s.furniture.find(w=>w.kind==='kitchen')]]){
 if(!obj)continue;ProjectStore.setSelected({type,id:obj.id},true);ProjectStore.inspectorOpen=true;ProjectStore.emit('p');results.push([type,obj.kind,document.querySelector('#inspector').innerText.slice(0,70),document.querySelector('#fitKitchen').hidden])}
 ProjectStore.inspectorOpen=false;return results});console.log(v);
 await p.evaluate(()=>{let o=ProjectStore.state.electrical.find(w=>w.kind==="panel");ProjectStore.setSelected({type:"electrical",id:o.id},true);ProjectStore.inspectorOpen=true;ProjectStore.emit("p")});
 await p.setInputFiles('#inspector input[accept="image/jpeg,image/png"]',{name:'test.png',mimeType:'image/png',buffer:await p.screenshot()});
 await p.waitForFunction(()=>ProjectStore.state.electrical.some(o=>o.boardPhoto));
 const result=await p.evaluate(async()=>{
 const s=ProjectStore.state;let o=s.electrical.find(q=>q.kind==="outlet");if(o){o.boxType="505";o.frutti=["S","-","C","B","C"];}
 s.rooms[0].heatSurvey="yes";s.walls.find(w=>w.wallType==="partition").buildUp="dry";s.furniture.find(f=>f.kind==="shower").hot="SI";
 const raw=JSON.stringify(s),photo=s.electrical.find(q=>q.kind==="panel").boardPhoto;
 const res=await ProjectStore.importProjectJSON(raw,{mode:"copy"});const t=ProjectStore.state;
 return [t.rooms[0].heatSurvey,t.walls.find(w=>w.wallType==="partition").buildUp,t.furniture.find(f=>f.kind==="shower").hot,res.ok,t.rooms[0].hcs,t.electrical.some(q=>q.boardPhoto===photo),t.electrical.find(q=>q.kind==="outlet")?.frutti,Desktop12.missing().length];
 });console.log(result);assert.deepEqual(result,["yes","dry","SI",true,2.4,true,["S","-","C","B","C"],0]);
 await p.evaluate(()=>{ProjectStore.inspectorOpen=false;ProjectStore.emit('p')});
 await p.click('[data-tab=view3d]');await p.waitForTimeout(400);await p.evaluate(()=>document.querySelector('#cs12').click());await p.waitForTimeout(250);
 const u=await p.evaluate(()=>Exporters.buildReleaseSnapshot(true).files.ifc4x3.content);assert.ok(u.includes('OpenRilievo_MEP')&&u.includes('OpenRilievo_Vano'));assert.deepEqual(errors,[]);console.log('MEP',u.includes('OpenRilievo_MEP'),u.includes("OpenRilievo_Vano"));
}finally{await b.close()}})()
