import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 for(const width of [390,1280]){
  const p=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
  const errors=[],network=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  await p.context().setOffline(true);await p.goto(pathToFileURL('app.html').href);await p.click('#btnLaunchBasic');await p.evaluate(()=>document.querySelector('#surveyFlow[open]')?.close());
  const log=await p.evaluate(()=>{
   const results=[],check=(v,t)=>{if(!v)throw Error(t);results.push(t)},state=()=>ProjectStore.state,run=s=>VoiceCmd.run(s);
   const reset=()=>ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0}),room=()=>{reset();return run('crea stanza 6x4')};
   const near=(a,b)=>Math.abs(a-b)<.00001;
   const host=code=>state().walls.find(w=>w.wallCode===code);
   const snap=()=>JSON.stringify([state().walls,state().rooms,state().openings,state().furniture,state().electrical]);
   const safe=command=>{let before=snap(),r=run(command);check(!r.ok&&snap()===before,'Rejected without mutation: '+command+' '+JSON.stringify(r));};
   for(const [command,L,P,use] of [
    ['Realizza locale larghezza quattro metri e profondità tre metri',4,3,null],
    ['Mi disegni una camera da letto quattro metri per tre metri',4,3,'Camera'],
    ['Crea cucina 4x3',4,3,'Cucina'],
    ['Crea servizio igienico largo due metri e profondo un metro e mezzo',2,1.5,'Bagno'],
    ['Crea stanza centottanta centimetri per due metri',1.8,2,null],
   ]){
    reset();const r=run(command);check(r.ok&&near(r.L,L)&&near(r.P,P)&&state().rooms.length===1&&(!use||state().rooms[0].use===use)&&state().furniture.length===0,'Room: '+command+' '+JSON.stringify(r));
   }
   reset();let r=run('Disegna muro divisorio lungo tre metri e venti centimetri nord');check(r.ok&&near(r.len,3.2)&&host('1.1').wallType==='partition'&&host('1.1').thickness===.1,'Wall partition vocabulary');
   reset();r=run('Rileva muratura perimetrale 345 centimetri est');check(r.ok&&near(r.len,3.45)&&host('1.1').wallType==='external'&&host('1.1').thickness===.3,'External wall vocabulary');
   reset();r=run('Disegna parete divisoria lungo 4 metri spessore 12 centimetri');check(r.ok&&near(r.len,4)&&near(host('1.1').thickness,.12)&&host('1.1').thicknessSource==='observed','Wall explicit length and thickness');
   room();r=run('Spessore parete 1.1 0,25');check(r.ok&&near(host('1.1').thickness,.25),'Metres for bare fractional wall thickness');
   room();r=run('Aggiungi vano attiguo alla parete uno punto uno profondità due metri');check(r.ok&&r.sharedCount===1&&near(r.L,6)&&near(r.P,2)&&state().walls.length===7,'Adjacent room with depth, shared wall');
   room();r=run('Posiziona portoncino blindato larghezza 90 centimetri altezza 210 centimetri su parete numero uno punto uno distanza sx 50 centimetri');let o=state().openings.at(-1);check(r.ok&&o.kind==='door'&&o.isEntrance&&near(o.width,.9)&&near(o.height,2.1)&&near(o.distanceFromStart,.5)&&o.verifiedState==='measured','Named door dimensions and offset');
   room();r=run('Inserisci finestra a ribalta larga 80 centimetri alta 70 centimetri sulla parete codice uno punto due quota davanzale 140 centimetri');o=state().openings.at(-1);check(r.ok&&o.kind==='window'&&o.openMode==='vasistas'&&near(o.width,.8)&&near(o.height,.7)&&near(o.zElevation,1.4),'Window technical terms and parapet');
   room();r=run('Aggiungi porta a scrigno 90x210 su parete 1.1 75 cm da destra');o=state().openings.at(-1);check(r.ok&&o.openMode==='scorrevole'&&near(o.distanceFromStart,4.35),'Pocket door, right offset');
   const code=o.code;r=run('Modifica '+code+' larghezza 100 cm');o=state().openings.at(-1);check(r.ok&&r.intent==='opening_resize'&&near(o.width,1)&&o.verifiedState==='measured','Explicit opening edit');safe('Modifica '+code+' larghezza 100 cm 90 cm');
   room();r=run('Inserisci tavolo tondo in vano 1');check(r.ok&&state().furniture.at(-1).variant==='round_110','Furniture directed to room');safe('Inserisci tavolo in vano 99');safe('Inserisci tavolo 240x100');safe('Inserisci armadio su parete 99.1');
   room();r=run('Posiziona centralino elettrico 12 moduli sulla parete 1.1');check(r.ok&&state().electrical.at(-1).modules===12&&state().electrical.at(-1).kind==='panel','Electrical panel vocabulary and modules');
   r=run('Aggiungi radiatore in ghisa 10 elementi su parete 1.2');check(r.ok&&state().electrical.at(-1).elements===10&&state().electrical.at(-1).mat==='Ghisa','Radiator material and sections');
   r=run('Installa ventilconvettore 3,5 kW su parete 1.3');check(r.ok&&near(state().electrical.at(-1).kwCool,3.5)&&state().electrical.at(-1).kind==='fancoil','Fan coil technical term');
   r=run('Aggiungi split dodici mila BTU su parete 1.4');check(r.ok&&state().electrical.at(-1).btu===12000,'Separated thousands BTU');
   r=run('Inserisci presa di corrente 504 su parete 1.1 distanza sx 60 cm quota 30 cm');let e=state().electrical.at(-1);check(r.ok&&e.boxType==='504'&&near(e.distanceFromStart,.6)&&near(e.zElevation,.3),'Outlet box and position');
   r=run('Aggiungi caldaia 28 kW su parete 1.4');check(r.ok&&state().electrical.at(-1).kw==='28','Boiler rated power');
   for(const t of ['Aggiungi quadro 99 moduli su parete 1.1','Aggiungi 20 prese su parete 1.2','Aggiungi presa su parete 9.9','Aggiungi presa 503 su parete 1.1 distanza sx 99 metri','Inserisci presa 503 su parete 1.1 quota 5 metri','Aggiungi split 12000 btu 3 kw su parete 1.1','Aggiungi caldaia 37 44 su parete 1.1','Aggiungi porta larga 80 cm su parete 1.1','Aggiungi porta 80x210x3 su parete 1.1','Aggiungi porta 80x210 su parete 1.1 distanza sx 7 metri','Crea stanza -4x3','Crea stanza 4x3x2','Crea stanza 4x3 9','Crea stanza 4x3 e aggiungi finestra 140x160 su parete 1.2','Disegna parete','Elimina parete 99.9','Non modificare la parete 1.1'])safe(t);
   reset();r=run('Crea stanza 4x3 altezza 9 m');check(!r.ok&&state().rooms.length===0,'Out of range height rejected no clamp');
   reset();r=run('Crea stanza 4x3');const input=document.querySelector('#cmdInput');const fake={};VoiceCmd.createSpeechSession(fake,{inputEl:input});fake.onstart();fake.onresult({resultIndex:0,results:[Object.assign([{confidence:.92,transcript:'Aggiungi porta 80x210 su parete 1.1'},{confidence:.89,transcript:'Aggiungi porta 90x210 su parete 1.1'}],{isFinal:true})]});check(state().openings.length===0&&input.value.includes('80x210'),'Speech disputed quote staged');fake.onend();
   AppLocale.set('en');
   reset();r=run('Sketch bedroom width four metres and depth three metres');check(r.ok&&near(r.L,4)&&near(r.P,3),'EN named dimensions and verb');
   r=run('Add patio door width 90 centimetres and height 210 centimetres on wall 1 point 1');o=state().openings.at(-1);check(r.ok&&o.kind==='french_door'&&near(o.width,.9)&&near(o.height,2.1),'EN patio door and mixed wall code');
   r=run('Install a power socket on wall one point two');check(r.ok&&state().electrical.at(-1).kind==='outlet','EN power socket');
   r=run('Place a consumer unit with twelve modules on wall one point three');check(r.ok&&state().electrical.at(-1).modules===12,'EN consumer unit modules');
   r=run('Add radiator with ten sections on wall one point four');check(r.ok&&state().electrical.at(-1).elements===10,'EN radiator sections');
   r=run('Add room two metres deep on wall one point two');check(r.ok&&r.sharedCount===1&&near(r.P,2),'EN adjacent depth');
   const w=host('1.1');w.wallCode='1.12a';r=run('Add emergency light on wall one point twelve letter a');check(r.ok&&state().electrical.at(-1).hostWallId===w.id,'EN integer wall reference with suffix');
   AppLocale.set('it');
   if(typeof ProjectStore.setFurnitureMode==="function"){
    room();run("Aggiungi finestra 140x160 su parete 1.1");const code=state().openings.at(-1).code;
    r=run("Modalità arredi");check(r.ok&&ProjectStore.furnitureMode,"Voice enables furniture locking");
    safe("Crea stanza 4x3");safe("Aggiungi porta 80x210 su parete 1.2");safe("Modifica "+code+" larghezza 100 cm");safe("Cancella tutto");
    const count=state().furniture.length;r=run("Inserisci tavolo tondo in vano 1");check(r.ok&&state().furniture.length===count+1,"Furniture placement in locked mode");
    r=run("Modalità rilievo");check(r.ok&&!ProjectStore.furnitureMode,"Voice exits furniture mode");
   }
   return results;
  });
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);console.log(width,log.length+' checks',log);
  await p.close();
 }
}finally{await browser.close()}
