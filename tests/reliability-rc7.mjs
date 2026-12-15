import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 for (const width of [390,1280]){
  const p=await browser.newPage({viewport:{width,height:844}});
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(pathToFileURL('app.html').href);
  await p.click('#btnLaunchBasic',{timeout:10000}); await p.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
  const data=await p.evaluate(()=>{
   const run=t=>VoiceCmd.run(t), sc=SiteClimate, db=sc.getAllComuni(), opt=id=>document.getElementById(id);
   ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});
   run('disegna una stanza 7 * 8');
   run('aggiungi porta 80x210 su parete 1.1');
   const st=ProjectStore.state;
   const obj=JSON.parse(JSON.stringify(st));delete obj.site;
   const leaves=[1,'1',2,3,4,5,6,undefined].map(n=>{
    obj.openings[0].leaves=n;
    obj.floors=[{...obj,floors:undefined,id:'ground'}];
    const clean=x=>Security.validateAndSanitizeProjectJSON(JSON.stringify(x));
    const a=clean(clean(obj));
    return [a.openings[0].leaves,a.floors[0].openings[0].leaves];
   });
   st.site=Security.validateAndSanitizeProjectJSON(JSON.stringify(obj)).site;
   const blank=[st.site.comune,st.site.gg,st.site.lat,Schedules.computeData().rooms[0].hvac.reqKwHeat];
   const exported=[Exporters.buildIFC4X3String(),Exporters.buildIFC4ThermalString(),Exporters.buildGbXMLString()];
   const fake=exported.some(s=>/IFCMAPCONVERSION|Milano|2404 GG|<Latitude>|NaN|undefined/.test(s));
   const ambiguous=run('imposta comune Castro').reason;
   const unchanged=st.site.comune;
   run('imposta comune Castro LE');
   const castro=st.site.cap;
   run('imposta comune Calliano TN');
   const calliano=st.site.cap;
   UI.openSiteClimateModal();
   const quick=opt('scSelectCap').selectedOptions[0]?.textContent;
   const search=opt('scSearchCap');
   search.value='Castro';search.dispatchEvent(new Event('input'));
   const select=opt('scSelectCap');
   const pick=[select.options.length,select.selectedIndex];
   select.value='1';select.dispatchEvent(new Event('change'));
   opt('btnSaveSiteClimate').click();
   const chosen=st.site.cap;
   const known=Exporters.buildIFC4X3String().includes('IFCMAPCONVERSION')&&Exporters.buildGbXMLString().includes('73030');
   return {leaves,blank,fake,ambiguous,unchanged,castro,calliano,quick,pick,chosen,known,
    missing:db.filter(c=>c[8]===null).map(c=>c[3]).sort(),db:[db.length,new Set(db.map(x=>x[3])).size,db.filter(c=>!/^\d{5}$/.test(c[2])||(c[8]===null?c[7]!==""||c[6]!==null:c[8]<=0)||c[7]!==sc.zoneFromGG(c[8])||!Number.isFinite(c[4]+c[5])).length],
    capitals:sc.CAPITALS.filter((c,i)=>c[5]===sc.capitalRows[i][7]&&c[6]===sc.capitalRows[i][8]).length,
    unlabeled:['modalVoiceConsent','modalNorthAlert'].filter(id=>!opt(id).getAttribute('aria-label'))};
  });
  console.log(width,data);
  assert.deepEqual(data.leaves,[1,1,2,3,4,5,6,1].map(n=>[n,n]));
  assert.deepEqual(data.blank,['',null,null,null]);assert.equal(data.fake,false);
  assert.equal(data.ambiguous,'ambiguous_site');assert.equal(data.unchanged,'');
  assert.equal(data.castro,'73030');assert.equal(data.calliano,'38060');
  assert.match(data.quick,/Calliano.*TN/);assert.deepEqual(data.pick,[2,-1]);assert.equal(data.chosen,'73030');
  assert.deepEqual(data.missing,["B567", "M433", "M434", "M435", "M436", "M437", "M438", "M439"]);assert.equal(data.known,true);assert.deepEqual(data.db,[7894,7894,0]);assert.equal(data.capitals,107);
  assert.deepEqual(data.unlabeled,[]);assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close()}
