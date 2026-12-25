import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const p=await b.newPage({viewport,isMobile:viewport.width===390});let errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.context().setOffline(true);await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunchBasic');await p.evaluate(()=>document.querySelector('#surveyFlow[open]')?.close());
  const result=await p.evaluate(()=>{
   const check=(v,msg)=>{if(!v)throw Error(msg);return msg}, logs=[];
   const reset=()=>ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});
   const count=()=>ProjectStore.state.walls.length;const run=t=>VoiceCmd.run(t), sr=(c,t)=>Object.assign([{confidence:c,transcript:t}],{isFinal:true});
   const inter=t=>Object.assign([{transcript:t}],{isFinal:false});
   const input=document.getElementById('cmdInput');
   function sess(){const s={};input.value=''; VoiceCmd.createSpeechSession(s,{inputEl:input});s.onstart();return s;}
   for(const [command,L,P] of [['Crea stanza quattro virgola tre due per tre',4.32,3],['Crea stanza quattro e mezzo per tre metri',4.5,3],['Crea stanza 4 m 35 cm per 3 m',4.35,3]]){reset();let r=run(command);logs.push(check(r.ok&&Math.abs(r.L-L)<.0001&&Math.abs(r.P-P)<.0001,command));}
   reset();run('Crea stanza 6x4');let r=run('aggiungi finestra cento quaranta per cento sessanta centimetri su parede uno punto uno');let op=ProjectStore.state.openings[0];logs.push(check(r.ok&&op.width===1.4&&op.height===1.6&&op.hostWallId===ProjectStore.state.walls.find(w=>w.wallCode==='1.1').id,'IT separated cardinals and wall code'));
   reset();run('Crea stanza 6x4');r=run('porta 80 * 210 su parete 1.1');op=ProjectStore.state.openings[0];logs.push(check(r.ok&&op.width===.8&&op.height===2.1,'User typed dimensions with asterisk'));
   for(const command of ['crea stanza 4 per','crea stanza 4..5 x 3','crea stanza 4x3 e poi cancella tutto','crea stanza 4 mm per 3 mm','disegna parete 4mm']){reset();r=run(command);logs.push(check(!r.ok&&!count(),'Rejected '+command));}
   reset();run('crea stanza 4x3');r=run('aggiungi porta 80 su parete 1.1');logs.push(check(!r.ok&&!ProjectStore.state.openings.length,'Missing door height does not fall back'));
   reset();let s=sess();s.onresult({resultIndex:0,results:[sr(.50,'Crea stanza quattro per tre')]});logs.push(check(!count()&&input.value.length>0,'Low confidence retained for confirmation'));s.onend();
   reset();s=sess();s.onresult({resultIndex:0,results:[Object.assign([{transcript:'Crea stanza 4 per 3',confidence:.85},{transcript:'Crea stanza 4 per 5',confidence:.8}],{isFinal:true})]});logs.push(check(!count(),'Close alternative with different dimensions must not mutate'));s.onend();
   reset();s=sess();s.onresult({resultIndex:0,results:[sr(.95,'Crea stanza 4 per'),inter('tre')]});logs.push(check(!count(),'Partial final plus interim must not execute'));s.onresult({resultIndex:1,results:[sr(.95,'Crea stanza 4 per'),sr(.94,'tre')]});logs.push(check(count()===4&&ProjectStore.state.rooms.length===1,'All final segments combined'));
   s.onresult({resultIndex:1,results:[sr(.95,'Crea stanza 4 per'),sr(.94,'tre')]});s.onend();logs.push(check(count()===4,'Repeated final did not duplicate'));
   reset();s=sess();s.onresult({resultIndex:0,results:[inter('Crea stanza quattro per tre')]});input.value='Crea stanza 5 per 3';s.onresult({resultIndex:0,results:[sr(.98,'Crea stanza quattro per tre')]});logs.push(check(!count()&&input.value==='Crea stanza 5 per 3','User correction remains untouched'));s.onend();
   reset();s=sess();s.onresult({resultIndex:0,results:[inter('Crea stanza 4x3')]});s.onerror({error:'aborted'});s.onend();logs.push(check(!count(),'Abort never applies interim'));
   reset();run('crea stanza 4x3');s=sess();s.onresult({resultIndex:0,results:[sr(.99,'cancella tutto')]});s.onend();logs.push(check(count()===4,'Destructive speech only staged'));
   AppLocale.set('en');reset();r=run('Create room for by three meters.');logs.push(check(r.ok&&r.L===4&&r.P===3,'Measured Whisper homophone in number slot'));
   reset();r=run('Create room for your team');logs.push(check(!r.ok&&!count(),'Prose is not a CAD command'));
   logs.push(check(VoiceCmd.normalizeSpokenEnglish('Add room 4 by 3 metres').startsWith('aggiungi stanza'),'EN add room requests adjacency instead of detached'));
   return logs;
  });
  console.log(viewport.width,result.length+' checks passed',result);assert.deepEqual(errors,[]);await p.close();
 }
}finally{await b.close()}
