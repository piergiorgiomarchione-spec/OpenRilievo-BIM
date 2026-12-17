import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
for(const width of [390,1440]){
const p=await b.newPage({viewport:{width,height:844},hasTouch:width===390});p.setDefaultTimeout(5000);
let errors=[];p.on('pageerror',e=>errors.push(String(e)));
await p.goto(pathToFileURL('app.html').href);
const result=await p.evaluate(()=>{
 const c=ControlManage,s={qRefW:100,elements:10,ratingScope:'per_element',tMandata:75,tRitorno:65,tAmbiente:20,dTRef:50,exponent:1.3};
 const a=c.computeRadiatorEN442(s),d=c.computeRadiatorEN442({...s,qRefW:1000,ratingScope:'whole_body'});
 const m=c.evaluateMultisplitCapacity(5000,[{ratedW:3500},{ratedW:2500}]);
 const r=c.simulateLowerSupplyTemp([{code:'A',designLoadW:500,radiators:[s]}],45,35,20).results[0];
 return [c.EXPERT_THERMAL_UI_ENABLED,a.outputW,d.outputW,m.effectiveAvailableW,r.availW,r.marginW,r.marginPct,c.computeRadiatorEN442({...s,tMandata:30,tRitorno:25}).status]
});assert.deepEqual(result,[false,1000,1000,5000,303.9,-196.1,-39.2,'ND']);console.log(width,result);
await p.click('#btnLaunchExpert');await p.evaluate(()=>document.querySelector('#surveyFlow[open]')?.close());
await p.click('#btnFeedbackQuick');await p.fill('#fbText','Vorrei vedere le quote delle finestre nella vista 3D del vano di prova');
await p.click('#btnFbVerify');assert((await p.innerText('#fbAuditBox')).length>5);
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#btnFbDownload')]);assert.equal(await dl.failure(),null);console.log(width,'Segnala OK',dl.suggestedFilename());
assert.deepEqual(errors,[]);await p.close();
}
}finally{await b.close()}
