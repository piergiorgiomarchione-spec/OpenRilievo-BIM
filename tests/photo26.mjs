import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true});
try{
for(const width of [390,1200]){
const p=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.context().setOffline(true);
await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunchExpert');await p.evaluate(()=>document.querySelector('#surveyFlow[open]')?.close());
const cases=['empty','french','window','dark','solid','plates'];
const proposed=()=>p.evaluate(()=>[...document.querySelectorAll('#wpDetectedList select')].map(e=>[e.value,e.nextElementSibling.textContent]));
for(const kind of cases){
const photo=await p.evaluate(kind=>{
 ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});VoiceCmd.run('Disegna stanza 4x4');WallPhoto.open(ProjectStore.state.walls[0].id);
 // Generated scene only; no external resources or personal photographs.
 const c=document.createElement('canvas');c.width=840;c.height=568;
 const g=c.getContext('2d');g.fillStyle='#99948a';g.fillRect(0,0,840,568);g.translate(101,68);
 g.fillStyle='#969590';g.fillRect(0,0,638,432);
 g.fillStyle='#706b60';g.fillRect(0,422,638,10);
 const rect=(x,y,w,h,fill)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)};
 if(kind==='french'){
  rect(295,83,245,342,'#40281c');
  for(const x of [307,426]){rect(x,96,102,315,'#bee9d0');rect(x,261,102,10,'#482b20');for(let i=0;i<20;i++){rect(x+5+i*4,120+(i%7)*7,2,70,'#859d76');}}
 }else if(kind==='window'){
  rect(310,91,190,170,'#4e2f26');rect(322,104,166,145,'#e6f4f3');
  rect(309,261,192,6,'#454139');
  for(let i=0;i<12;i++){rect(333+i*12,295,10,106,'#dad8cd');rect(341+i*12,296,3,106,'#696b6b');}
 }else if(kind==='dark'){
  // A non-glazed dark recess-like object: no automatic full-glass frame.
  rect(270,110,190,200,'#58554f');rect(277,117,176,186,'#52514b');
 }else if(kind==='solid'){
  rect(310,86,142,339,'#503a2a');rect(320,96,122,329,'#b3a68e');
  rect(410,255,16,5,'#4e493e');
 }else if(kind==='plates'){
  rect(365,274,20,12,'#666057');rect(374,277,3,6,'#3f3934');
  rect(365,373,20,12,'#59564e');rect(379,376,3,6,'#36332f');
 }
 return c.toDataURL('image/png').split(',')[1];
},kind);
await p.setInputFiles('#inputWallPhotoFile',{name:kind+'.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
await p.waitForFunction(()=>!document.querySelector('#btnWpRectify').disabled);
await p.evaluate(()=>document.querySelector('#btnWpRectify').click());
await p.waitForFunction(()=>document.querySelector('#btnWpAutoDetect').style.display!=='none');
assert.equal(await p.locator('#wpObjKind').inputValue(),'auto');
await p.click('#btnWpAutoDetect');
let arr=await proposed();
console.log(width,kind,JSON.stringify(arr));
if(kind==='empty')assert.equal(arr.length,0);
if(kind==='dark'||kind==='solid')assert.ok(!arr.some(([k])=>['window','french_door','switch','outlet_503'].includes(k)));
if(kind==='plates'){assert.ok(arr.some(([k])=>k==='switch'));assert.ok(arr.some(([k])=>k==='outlet_503'));assert.ok(!arr.some(([k])=>['window','french_door','door','radiator'].includes(k)));}
if(kind==='french'){
 const pf=arr.filter(([k])=>k==='french_door');assert.equal(pf.length,1);assert.ok(pf[0][1].includes('2 ante'));
 assert.ok(!arr.some(([k])=>k==='door'));
 await p.click('#btnWpClearItems');await p.click('#btnWpSeek');
 const r=await p.locator('#wallPhotoCanvas').boundingBox(),ar=4/2.7,dw=Math.min(r.width-16,(r.height-16)*ar),dh=dw/ar;
 await p.mouse.click(r.x+r.width/2+(.65-.5)*dw,r.y+r.height/2+(.57-.5)*dh);
 arr=await proposed();assert.deepEqual(arr.map(x=>x[0]),['french_door']);
 await p.click('#btnWpClearItems');await p.selectOption('#wpObjKind','door');
 const rr=await p.locator('#wallPhotoCanvas').boundingBox(),dd=Math.min(rr.width-16,(rr.height-16)*ar);
 await p.mouse.click(rr.x+rr.width/2+(.20-.5)*dd,rr.y+rr.height/2);
 assert.deepEqual((await proposed()).map(x=>x[0]),['door']);
}
if(kind==='window'){
 assert.ok(arr.some(([k])=>k==='window'));assert.ok(arr.some(([k])=>k==='radiator'));
 assert.ok(!arr.some(([k])=>['french_door','kitchen','door'].includes(k)));
}
await p.evaluate(()=>WallPhoto.close(true));
}
assert.deepEqual(errors,[]);
await p.close();
}
}finally{await browser.close()}
