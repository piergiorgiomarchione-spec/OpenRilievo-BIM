import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 const p=await b.newPage({viewport:{width:1440,height:850}});
 p.setDefaultTimeout(7500);
 await p.goto(pathToFileURL('app.html').href);
 await p.click('#btnLauncherDemo'); await p.click('#orDemo0'); await p.click('#openDemo');
 const x=await p.evaluate(()=>{
 const s=ProjectStore.state;
 const m=Utils.computeWallMiter(s.walls.find(w=>w.id==="w_int_cor_n"),s.walls);
 return [m.in2.x,m.ext2.x]});
 console.log('Nodo corridoio',x);
 assert.ok(x.every(n=>Math.abs(n)<.00001));
 await p.click('#btnProjectModal');
 await p.evaluate(()=>{window.showSaveFilePicker=async()=>{throw new DOMException('Cancel','AbortError')}});
 const r=await p.evaluate(()=>Exporters.downloadPortableZipWithPhotos());
 assert.equal(r.status,'cancelled');assert.ok(await p.isVisible('#modalProject.open'));
 await p.click('#modalProject button:has-text("Esporta IFC")');
 for(const f of ['downloadIFC4X3','downloadExtended','downloadIFC4Thermal']){
 if(!await p.isVisible('#modalExport.open'))await p.click('#btnExportModal');
 const downloading=p.waitForEvent("download");await p.click('#modalExport button[onclick*="'+f+'"]');if(f==="downloadIFC4Thermal")await p.click("#btnConfirmCurrentNorth");const dl=await downloading;
 let name=dl.suggestedFilename();console.log(name);
 const data=fs.readFileSync(await dl.path(),'utf8');
 assert.ok(data.includes(name));
 if(f==='downloadIFC4X3'){
 assert.ok(data.includes('ViewDefinition [ReferenceView]')&&data.includes('IFCPOLYGONALFACESET('));
 assert.doesNotMatch(data,/=(IFCRELSPACEBOUNDARY|IFCEXTRUDEDAREASOLID|IFCRECTANGLEPROFILEDEF|IFCMATERIALLAYERSETUSAGE|IFCCIRCLEPROFILEDEF)\(/);
 }else if(f==='downloadExtended'){
 assert.ok(!data.includes('[ReferenceView]')&&data.includes('IFCRELSPACEBOUNDARY(')&&data.includes('IFCMATERIALLAYERSETUSAGE('));
 }else assert.ok(data.includes('ReferenceView_V1.2'));
 if(process.env.IFC_DEMO_DIR)await dl.saveAs(process.env.IFC_DEMO_DIR+'/'+name);
 }
}finally{await b.close()}
