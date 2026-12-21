import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 const p=await browser.newPage(),errors=[];
 p.setDefaultTimeout(15000);
 await p.context().setOffline(true);
 p.on('pageerror',err=>errors.push(err.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto(pathToFileURL('app.html').href);
 await p.click('#orDemo1');await p.click('#openDemo');await p.click('#prSkip');
 const audit=await p.evaluate(async()=>{
  const results=[],st=ProjectStore.state;
  const check=(v,label)=>{if(!v)throw Error(label);results.push(label)};
  const node=selector=>document.querySelector(selector);
  check(!node('[onclick],[onchange],[oninput]'),'Controlli senza attributi evento inline');
  const marker=document.createElement('span');
  marker.textContent='MARCATORE_PRIVATO_24';
  document.body.append(marker);
  check(!Exporters.getCleanSelfHTML().includes(marker.textContent),'HTML trasferibile senza DOM di lavoro');
  marker.remove();
  st.northDeg=90;st.site={lat:42.35,lon:13.4,alt:700};
  for(const [label,ifc] of [['IFC4X3',Exporters.buildIFC4X3String()],['IFC4 termico',Exporters.buildIFC4ThermalString()]]){
   const axis=ifc.match(/IFCMAPCONVERSION\(([^)]+)\)/)?.[1].split(',').slice(-3).map(Number);
   check(axis&&Math.abs(axis[0])<1e-6&&axis[1]===1&&axis[2]===1,label+' con nord a 90°');
   if(label==='IFC4 termico')check(ifc.includes('IFCSLAB('),'Solaio nel modello termico');
  }
  st.openings.find(e=>e.kind==='window').doorType='battente';
  Workshop.open('qty');
  node('dialog.or19 [data-cmd=step2]').click();
  check(/Finestra/.test(node('dialog.or19 table').textContent),'Quantità, finestra con attributo porta residuo');
  node('dialog.or19').close();
  for(const [cmd,kind] of [['punto luce','wall_sconce'],['pulsante emergenza','pulsante_em'],['luce di emergenza','luce_em']]){
   const n=st.electrical.length;
   const r=await VoiceCmd.run('aggiungi '+cmd+' su parete uno punto quattro');
   const last=st.electrical.at(-1);
   check(r?.ok&&st.electrical.length===n+1&&last.kind===kind&&last.hostWallId===st.walls.find(w=>w.wallCode==='1.4').id,'Voce su parete 1.4, '+cmd);
  }
  ProjectStore.wallsLocked=true;
  const before=JSON.stringify(st.walls);
  check(!ProjectStore.setWallLengthTopology(st.walls[0].id,3.83),'Blocco della modifica diretta di lunghezza');
  const denied=await VoiceCmd.run('crea stanza 4 per 3');
  check(denied.reason==='walls_locked'&&JSON.stringify(st.walls)===before,'Voce, nessuna modifica a muri bloccati');
  ProjectStore.wallsLocked=false;
  for(const [format,bytes] of [['png',[137,80,78,71,13,10,26,10]],['webp',[82,73,70,70,0,0,0,0,87,69,66,80]]]){
   const data=Uint8Array.from(bytes),path='allegati/sfondo.jpg';
   const src=Archive20.verify(new Map([[path,data]]),{extras:[{path,bytes:data.length,sha256:Security.sha256Hex(data)}]});
   check(src.image.type==='image/'+format,'Formato originale sfondo '+format);
  }
  async function entries(){
   const files=[];
   await Archive20.extend(files,{projectId:ProjectStore.getActiveProjId()},{complete:true},ProjectStore.state);
   return files.map(x=>x.name);
  }
  const first=await entries();
  check(first.includes('anteprima.png'),'Anteprima del piano attivo');
  const count=ProjectStore.getAllFloorsData().length;
  ProjectStore.addFloor(false);
  const second=await entries(),drawings=names=>names.filter(v=>/\.(dxf|csv)$/.test(v)).join('|');
  check(ProjectStore.getAllFloorsData().length===count+1&&first.some(v=>v.endsWith('.dxf'))&&drawings(first)===drawings(second),'Nessuna tavola vuota per il nuovo piano');
  const pa=node('#chkLauncherPaMode');pa.checked=true;pa.dispatchEvent(new Event('change'));
  node('#btnInstallApp').click();
  check(node('#installSheet span.installLink')&&!node('#installSheet a'),'Modalità PA senza link esterno attivo');
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('accesso negato')}}});
  node('#installSheet [data-copy]').click();
  await Promise.resolve();
  check(getSelection().toString().includes('openrilievo.it/app.html'),'Selezione manuale se gli appunti sono negati');
  return results;
 });
 assert.deepEqual(errors,[]);
 console.log(audit.length,'controlli superati',audit);
}finally{await browser.close()}
