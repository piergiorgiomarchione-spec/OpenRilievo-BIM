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
const cases=['panel','pale','tile'];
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
 if(kind==='panel'){
  rect(310,239,40,31,'#c7c7c7');rect(312,250,36,18,'#252525');
 }else if(kind==='pale'){
  rect(360,376,25,14,'#e1dfda');rect(365,379,3,7,'#3b3e40');rect(378,379,3,7,'#3b3e40');
 }else if(kind==='tile'){
  for(let y=230;y<422;y+=31)for(let x=0;x<638;x+=31){rect(x,y,30,30,(x+y)%3?'#aeacaa':'#bcb8b5');rect(x+5,y+5,9,13,'#989597')}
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
if(kind==='panel')assert.equal(arr.filter(([k])=>k==='panel').length,1);
if(kind==='pale'){
  assert.ok(arr.every(([k])=>k==='outlet_503'));
  if(!arr.length){await p.click('#btnWpSeek');const r=await p.locator('#wallPhotoCanvas').boundingBox(),ar=4/2.7,dw=Math.min(r.width-16,(r.height-16)*ar),dh=dw/ar;await p.mouse.click(r.x+r.width/2+(372/638-.5)*dw,r.y+r.height/2+(383/432-.5)*dh);arr=await proposed();}
  assert.ok(arr.some(([k])=>k==='outlet_503'));
}
if(kind==='tile')assert.ok(!arr.some(([k])=>['door','french_door','switch','outlet_503','panel'].includes(k)));
await p.evaluate(()=>WallPhoto.close(true));
}
assert.deepEqual(errors,[]);
await p.close();
}
}finally{await browser.close()}
