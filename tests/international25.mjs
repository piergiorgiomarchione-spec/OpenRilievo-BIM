import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try {
 for(const device of [{name:'Desktop',viewport:{width:1280,height:800}},{name:'Mobile',viewport:{width:390,height:844},isMobile:true,hasTouch:true}]){
  const page=await browser.newPage(device), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{window.SpeechRecognition=class {
    start(){window.testMic=this;window.testMicStarts=(window.testMicStarts||0)+1;this.onstart()}
    say(transcript,isFinal){this.onresult({results:[Object.assign([{transcript}],{isFinal})]});if(isFinal)this.onend()}
    abort(){this.onerror({error:'aborted'});this.onend()}
  }});
  await page.goto(pathToFileURL('app.html').href+'?lang=en');
  await page.waitForSelector('#btnLaunchBasic');
  assert.equal(await page.locator('#btnLaunchBasic h2').textContent(),'Measure your home');
  assert.equal(await page.locator('#modeLauncher [data-or-language]').inputValue(),'en');
  await page.click('#btnLaunchBasic');
  await page.evaluate(()=>document.querySelector('#surveyFlow[open]')?.close());
  const labels=await page.evaluate(async()=>{
   const log=[];
   const check=(v,label)=>{if(!v)throw Error(label);log.push(label)};
   const near=(a,b)=>Math.abs(a-b)<.00001;
   const reset=()=>ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});
   const run=t=>VoiceCmd.run(t);
   const st=()=>ProjectStore.state;
   const doc=document.querySelector('#doc20');
   check(AppLocale.isEnglish()&&doc.hidden&&doc.disabled&&getComputedStyle(doc).display==='none','English DOCFA not visible or accessible');
   check(Workshop.open('doc')===false&&!document.querySelector('dialog[data-docfa][open]'),'DOCFA command denied');
   try{Cad19.docfa({},100,'A4',[]);throw Error('DOCFA not blocked')}catch(e){check(/disabled in the English edition/.test(e.message),'DOCFA model export denied');}
   for(const [text,L,P] of [['Create room 4 by 3 metres',4,3],['Create bedroom four metres by three metres',4,3],['Draw room 350 cm × 4 m',3.5,4],['Create room 1 four point five by three metres',4.5,3],['Create room four and a half by three metres',4.5,3],['Create room 3 metres 50 centimetres by 4 metres',3.5,4],['Create room three point seven five by four metres',3.75,4]]){
    reset();const r=run(text);
    check(r.ok&&r.intent==='draw_room'&&near(r.L,L)&&near(r.P,P)&&st().walls.length===4,'Room: '+text+' => '+JSON.stringify(r));
   }
   reset();const room=run('Create room 4 by 3 metres height 3 metres');
   check(room.ok&&near(room.H,3),'Room height');
   for(const [text,w,h,wall] of [['Add window one hundred forty by one hundred sixty centimetres on wall one point one',1.4,1.6,'1.1'],['Add door 0.8 by 2.1 m on wall 1.2',.8,2.1,'1.2']]){
    const r=run(text),o=st().openings.at(-1);
    check(r.ok&&near(o.width,w)&&near(o.height,h)&&o.hostWallId===st().walls.find(x=>x.wallCode===wall).id,'Opening: '+text+' => '+JSON.stringify(r));
   }
   const sofa=run('Add sofa');check(sofa.intent==='furniture'&&st().furniture.at(-1).kind==='sofa','Furniture');
   const sockets=run('Add two sockets on wall one point three');check(sockets.ok&&sockets.kind==='outlet'&&sockets.count===2,'MEP outlets');
   const lights=run('Add two ceiling lights spaced 50 cm');check(lights.ok&&lights.intent==='ceiling_lights'&&lights.count===2,'Ceiling lights');
   check(run('Set flooring to ceramic').ok&&st().rooms[0].floorMat==='ceramica','Floor material');
   check(run('Set height to 2.8 m').ok&&near(st().roomHeight,2.8),'Set height');
   check(run('Set north to ninety degrees').ok&&st().northDeg===90,'North orientation');
   const before=JSON.stringify(st().walls)+JSON.stringify(st().rooms)+JSON.stringify(st().openings);
   for(const t of ['Create room 4 by','Create room 4 feet by 3 feet','Create room 4..5 by 3 m','Create room 4.5 by 3 metres and delete everything','Add window 140x160 on wall 9.9','Add window 140x160 on wall 1.3 or 1.4','Do not create room 5 by 4 metres','Create room 4,5 by 3','Export DOCFA']){
    check(!run(t).ok&&before===JSON.stringify(st().walls)+JSON.stringify(st().rooms)+JSON.stringify(st().openings),'No mutation on '+t);
   }
   reset();const wall=run('Draw wall four point five metres north');check(wall.ok&&near(wall.len,4.5)&&wall.dy===1,'Wall with metric spoken decimals');
   reset();const input=document.querySelector('#cmdInput');VoiceCmd.enableCloudVoice();
   check(window.testMic.lang==='en-GB','English speech locale');
   window.testMic.say('Create room four by three metres',false);
   check(st().walls.length===0&&input.value.includes('four by three'),'Interim not executed');
   window.testMic.say('Create room four by three metres',true);
   check(st().walls.length===4&&near(st().rooms[0].poly[1].x-st().rooms[0].poly[0].x,4),'Final speech executes exactly once');
   const micCount=window.testMicStarts;
   document.querySelector('#chkLauncherPaMode').checked=true;document.querySelector('#chkLauncherPaMode').dispatchEvent(new Event('change'));
   VoiceCmd.enableCloudVoice();check(UI.isPaMode()&&window.testMicStarts===micCount,'PA blocks cloud microphone');
   document.querySelector('#chkLauncherPaMode').checked=false;document.querySelector('#chkLauncherPaMode').dispatchEvent(new Event('change'));
   AppLocale.set('it');check(!doc.hidden&&!doc.disabled&&doc.getAttribute('aria-hidden')===null,'Italian DOCFA restored');
   reset();check(run('Disegna stanza 4x3').ok,'Italian command not regressed');
   Workshop.open('doc');check(!!document.querySelector('dialog[data-docfa][open]'),'Italian DOCFA dialog opens');
   AppLocale.set('en');check(!document.querySelector('dialog[data-docfa][open]'),'Switch EN closes active DOCFA dialog');
   return log;
  });
  assert.deepEqual(errors,[]);
  console.log(device.name,labels.length,'checks passed',labels);
  await page.close();
 }
}finally{await browser.close()}
