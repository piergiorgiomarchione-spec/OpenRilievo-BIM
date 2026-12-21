
const SurveyFlow=(()=>{
 const by=id=>document.getElementById(id);
 function panel(title,content){
   const d=document.createElement("dialog");d.id="surveyFlow";d.setAttribute("aria-labelledby","sfTitle");
   d.innerHTML='<header>OPENRILIEVO &nbsp; / &nbsp; BIM</header><h2 id="sfTitle"></h2>'+content+
     '<p id="sfMessage" role="status"></p><button id="sfBack" type="button">Annulla</button>';
   d.querySelector("h2").textContent=title;document.body.appendChild(d);d.showModal();
   by("sfBack").onclick=()=>d.close();
   d.onclose=()=>{d.rec?.abort();d.remove()};
   return d;
 }
 function mic(d,id,cb){
   const input=by(id),b=document.createElement("button");b.type="button";b.textContent="🎙 Parla";
   b.disabled=UI.isPaMode?.()||!(window.SpeechRecognition||window.webkitSpeechRecognition);
   input.after(b);
   b.onclick=async()=>{
     if(UI.isPaMode?.())return;
     const consent=document.createElement("dialog");
     consent.style.cssText="max-width:min(360px,88vw);border:0;border-radius:14px;padding:20px";
     consent.innerHTML='<form method="dialog"><p>La dettatura di sistema può trasmettere l’audio a servizi esterni. Procedere?</p><button value="no" autofocus>Annulla</button> <button value="yes">Attiva microfono</button></form>';
     document.body.append(consent);
     await new Promise(resolve=>{consent.onclose=resolve;consent.showModal()});
     consent.remove();
     if(!d.open||consent.returnValue!=="yes"||UI.isPaMode?.())return;
     d.rec?.abort();let r;try{r=d.rec=new (window.SpeechRecognition||window.webkitSpeechRecognition)()}catch{by("sfMessage").textContent="Dettatura non disponibile";return}
     r.lang="it-IT";r.interimResults=true;
     r.onresult=e=>{
       if(!d.open||r!==d.rec)return;
       const t=e.results[0][0].transcript;
       input.value=cb?cb(t):t;input.scrollLeft=input.scrollWidth;
       input.dispatchEvent(new Event("input"));
     };
     r.onerror=()=>{if(d.open&&r===d.rec)by("sfMessage").textContent="Voce non disponibile. Digita il dato."};
     r.onend=()=>b.textContent="🎙 Parla";
     b.textContent="In ascolto…";try{r.start()}catch{b.textContent="🎙 Parla";by("sfMessage").textContent="Dettatura non disponibile. Scrivi il dato."}
   };
 }
 function skipped(){try{return localStorage.getItem("or.skipPractice")==="1"}catch{return false}}
 function start(force=false){
   const st=ProjectStore.state;
   if(by("surveyFlow")||(!force&&(st.walls.length||st.practice?.type||skipped())))return;
   document.querySelector("#introVilla button")?.click();
   const d=panel("Dati progetto",`
<label class="projLabel">Nome del rilievo<input id="sfName" autocomplete="off" name="titoloRilievo" maxlength="120" type="text" placeholder="Es. Alloggio B · Piano 1"></label>
<div class="projCity"><label>Comune<input id="sfCity" autocomplete="off" placeholder="Cerca comune o CAP"></label><label>Prov.<output id="sfProv">—</output></label></div>
<div class="geoActions"><button type="button" id="sfElenco" aria-expanded="false" aria-controls="sfChoice">Elenco Comuni</button><button type="button" id="sfGPS">Usa GPS</button></div>
<select hidden aria-label="Comuni corrispondenti" id="sfChoice"></select>
<div id="sfGeoInfo" role="status"></div><div id="sfConfirmGPS" hidden><button type="button" id="sfUseGPS"></button><button type="button" id="sfNoGPS">Ignora GPS</button></div><div id="sfData" aria-live="polite"></div>
<label>Indirizzo e civico<input id="sfAddr" maxlength="160" placeholder="Via, numero"></label>
<label>Proprietà<input id="sfOwner" maxlength="180" placeholder="Nominativo o ente"></label>
<label class="projTypes">Immobile<select id="sfKind" hidden><option>Appartamento</option><option>Villa</option><option>Edificio</option><option>Altro</option><option>Locale commerciale</option></select></label>
<div id="kindIcons"></div>
<label class="projSkip"><input id="sfSkip" type="checkbox"> Non chiedere all’avvio</label>
<button id="sfDone" class="go">Inizia rilievo →</button>
<div class="projExtra"><button id="sfPdf" title="Salva e apri il PDF catastale">Carica PDF catastale</button><button id="sfMap" title="Salva e localizza">Mappa</button></div>
<button id="sfNow" hidden type="button">Vai direttamente alla pianta →</button>
`);
   const city=by("sfCity"),addr=by("sfAddr"),kind=by("sfKind"),choice=by("sfChoice"),owner=by("sfOwner");
   d.classList.add('projB')
   const initial=st.practice?.type||(/Villetta/i.test(st.name)?'Villa':'')||({MultiFamily:'Edificio',SingleFamily:'Appartamento',Retail:'Locale commerciale'}[st.buildingType]||'Altro')
   by('sfName').value=/^nuovo rilievo$/i.test(st.name||'')?'':st.name||''
   if(force)by('sfDone').textContent='Salva dati'
   let kindEdited=false
   const icons=['M3 4h18v16H3zM12 4v7H3m9 9v-5m0-4h5','M2 11l10-8 10 8M5 9v12h14V9M10 21v-7h4v7','M5 21V3h14v18M9 7h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1M2 21h20','M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM17 15v6m-3-3h6']
   function chooseKind(v){
     kind.value=v
     for(const el of by('kindIcons').children)el.setAttribute('aria-pressed',el.dataset.kind===(kind.selectedIndex===4?'Altro':v))
   }
   for(let j=0;j<4;j++){
     let el=document.createElement('button');el.type='button';el.dataset.kind=kind.options[j].value
     el.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[j]+'"/></svg>'+['Alloggio','Villetta','Edificio','Altro'][j]
     el.onclick=()=>{kindEdited=true;chooseKind(el.dataset.kind);by('moreKind').hidden=j!==3}
     by('kindIcons').append(el)
   }
   const sub=document.createElement('select');sub.id='moreKind';sub.setAttribute('aria-label','Altra tipologia');sub.add(new Option('Altro'));sub.add(new Option('Locale commerciale'));sub.hidden=!['Altro','Locale commerciale'].includes(initial);sub.value=initial
   sub.onchange=()=>{kindEdited=true;chooseKind(sub.value)}
   by('kindIcons').after(sub);chooseKind(initial)
   city.setAttribute('inputmode','search')
   city.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(choices.length===1||choices[choice.selectedIndex]){selectCity(choices[choice.selectedIndex]||choices[0]);addr.focus()}else if(choices.length){mostra(true);choice.focus()}}})

   by("sfNow").onclick=()=>d.close();by("sfNow").hidden=true;
   by("sfBack").textContent=force?"Annulla":"Salta";
   by("sfSkip").checked=skipped();
   by("sfSkip").onchange=e=>{try{localStorage.setItem("or.skipPractice",e.target.checked?"1":"0")}catch{by("sfMessage").textContent="Preferenze non disponibili."}};

   let choices=[],gps=null,request=0,proposta=null;
   const elenco=by('sfElenco'),locate=by('sfGPS'),notice=by('sfGeoInfo'),accept=by('sfUseGPS');
   function info(){
     const c=choices[choice.selectedIndex];
     by("sfProv").textContent=c?c[1]:'—';
     by("sfData").textContent=c?(c[9]==null||c[8]==null?'Clima incompleto · ':'')+'Zona '+(c[7]||'—')+' · '+(c[8]??'—')+' GG · '+(c[6]??'—')+' m s.l.m.':choices.length?'Seleziona il Comune nell’elenco':city.value.trim()?'Nessun risultato. Controlla nome o CAP.':'Cerca per Comune, CAP o codice catastale';
   }
   function mostra(on){
     choice.hidden=!on;elenco.setAttribute('aria-expanded',String(on));
     elenco.textContent=on?'Chiudi elenco':'Elenco Comuni';
   }
   function resetGPS(){
     ++request;gps=null;proposta=null;notice.textContent='';by("sfConfirmGPS").hidden=true;locate.disabled=UI.isPaMode();
   }
   function rows(list,index,show){
     choices=list.slice(0,100);
     if(index>=100){choices[99]=list[index];index=99}
     if(list.length>100)notice.textContent="Primi 100 risultati. Scrivi alcune lettere del Comune per restringere la ricerca.";
     const frag=document.createDocumentFragment();
     for(const c of choices)frag.append(new Option(c[0]+' ('+c[1]+') · '+c[3],c[3]));
     choice.replaceChildren(frag);choice.selectedIndex=index;mostra(show&&!!choices.length);info();
   }
   function selectCity(c){
     if(!c)return;
     resetGPS();city.value=c[0];rows([c],0,false);
   }
   function lookup(){
     resetGPS();
     const text=city.value.trim().replace(/[.,]$/,"");
     const m=text.match(/^(.*?)\bcomune\s+(?:di\s+)?(.+)$/i);
     if(m){const via=m[1].match(/\b((?:via|viale|piazza|corso|strada|vicolo|largo|località)\s+.+)/i);if(via)addr.value=via[1].trim().replace(/(?:\s+(?:nel|del|in))?[, ]*$/i,"");}
     const q=m?m[2]:text,hits=q?SiteClimate.matchedComuni(q):[];
     rows(hits.length?hits:q?SiteClimate.searchComuni(q,80):[],hits.length===1?0:-1,hits.length!==1);
   }
   city.oninput=lookup;
   choice.onchange=()=>selectCity(choices[choice.selectedIndex]);
   elenco.onclick=()=>{
     if(proposta||locate.disabled)resetGPS();
     if(!choice.hidden){mostra(false);return}
     const old=choices[choice.selectedIndex];
     const all=(city.value.trim()?SiteClimate.searchComuni(city.value.trim(),101):SiteClimate.getAllComuni().slice()).sort((a,b)=>a[0].localeCompare(b[0],'it')||a[1].localeCompare(b[1]));
     rows(all,old?all.findIndex(c=>c[3]===old[3]):-1,true);
     choice.focus();
     try{if(choice.showPicker)choice.showPicker()}catch(e){}
   };
   locate.disabled=UI.isPaMode();
   locate.onclick=()=>{
     if(UI.isPaMode())return;
     resetGPS();
     if(!window.isSecureContext||!navigator.geolocation){notice.textContent='GPS non disponibile in questa pagina. Usa l’elenco offline o apri l’app in HTTPS.';return}
     const n=request;locate.disabled=true;notice.textContent='Ricerca posizione…';
     const live=()=>!UI.isPaMode()&&d.open&&n===request&&st===ProjectStore.state;
     const fail=e=>{
       if(!live())return;
       locate.disabled=UI.isPaMode();
       notice.textContent=(e?.code===1?'Permesso GPS negato. ':e?.code===3?'Tempo GPS scaduto. ':'GPS non disponibile. ')+'Puoi usare Elenco Comuni.';
     };
     try{
       navigator.geolocation.getCurrentPosition(p=>{
         if(!live())return;
         locate.disabled=UI.isPaMode();
         const {latitude:lat,longitude:lon,accuracy}=p.coords;
         if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return fail();
         const {comune:c,distKm}=SiteClimate.nearestComune(lat,lon);
         if(!c||!Number.isFinite(distKm)||distKm>50){notice.textContent='Nessun Comune vicino. Scegli dall’elenco.';return}
         proposta={c,lat,lon};
         notice.textContent='Centro più vicino a '+distKm.toFixed(1).replace('.',',')+' km'+(Number.isFinite(accuracy)?' · precisione GPS ±'+Math.ceil(accuracy)+' m':'')+'. Verifica il Comune. Conferma per salvare le coordinate con i dati.';
         accept.textContent='Usa '+c[0]+' ('+c[1]+') e posizione GPS';by("sfConfirmGPS").hidden=false;
       },fail,{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
     }catch(e){fail(e)}
   };
   by("sfNoGPS").onclick=resetGPS;
   accept.onclick=()=>{
     if(!proposta)return;
     const p=proposta;selectCity(p.c);gps=p;
     notice.textContent='Posizione GPS selezionata. Salva per confermare.';
   };
   city.value=st.site?.comune||"";addr.value=st.practice?.address||st.site?.indirizzo||"";owner.value=st.practice?.owner||"";
   const initialCity=city.value.trim();lookup();
   const pre=choices.find(c=>c[3]===st.site?.belfiore)||choices.find(c=>c[1]===st.site?.prov&&c[0].toLowerCase()===initialCity.toLowerCase());
   if(pre)selectCity(pre);
   const originalKey=pre?.[3]||st.site?.belfiore;
   chooseKind(initial);
   function save(action){
     const c=choices[choice.selectedIndex];
     if(!city.value.trim()&&initialCity){by("sfData").textContent="Scegli un Comune oppure annulla per conservare i dati.";city.focus();return}
     if(locate.disabled){by("sfGeoInfo").textContent="Attendi la posizione o premi Elenco Comuni per annullare il GPS.";return}
     if(proposta){by("sfGeoInfo").textContent="Conferma la proposta GPS o cambia Comune prima di salvare.";accept.focus();return}
     const changed=!!city.value.trim()&&(initialCity!==city.value.trim()||!!c&&c[3]!==originalKey);
     if(!c&&choices.length>1){mostra(true);by('sfData').textContent='Seleziona il Comune e verifica la provincia.';choice.focus();return}
     if(changed&&!c){by("sfData").textContent="Seleziona un Comune dalla lista.";city.focus();return}
     if(st!==ProjectStore.state)return d.close();
     ProjectStore.snapshot();st.name=by('sfName').value.trim()||st.name||'Nuovo rilievo';
     if(kindEdited)st.buildingType=({'Edificio':'MultiFamily','Villa':'SingleFamily','Appartamento':'SingleFamily','Locale commerciale':'Retail','Altro':'Unknown'})[kind.value]||'Unknown';
     st.practice={...st.practice,type:kind.value,owner:owner.value.trim(),address:addr.value.trim()};
     if(changed&&c&&originalKey!==c[3])st.site={comune:c[0],prov:c[1],cap:c[13].length===1?c[2]:"",belfiore:c[3],lat:c[4],lon:c[5],alt:c[6],zona:c[7],gg:c[8],tEst:c[9]};
     st.site ||= {};
     if(c&&!st.site.belfiore&&originalKey===c[3])Object.assign(st.site,{comune:c[0],prov:c[1],belfiore:c[3]});
     if(gps&&c&&gps.c[3]===c[3]){
       if(!st.site.belfiore)Object.assign(st.site,{comune:c[0],prov:c[1],belfiore:c[3]});
       Object.assign(st.site,{lat:+gps.lat.toFixed(6),lon:+gps.lon.toFixed(6)});
     }
     st.site.indirizzo=st.practice.address;ProjectStore.emit("practice");d.close();if(action)by(action).click();
   }
   by("sfDone").onclick=()=>save();by("sfMap").onclick=()=>save("btnSiteClimate");by("sfPdf").onclick=()=>save("btnBgPlanModal");
 }
 function adjacent(w,L,P,txt){
   const len=Utils.wallVec(w).len, d=panel("Parete "+w.wallCode+" · "+len.toFixed(2)+" m",`
    <label>Profondità netta in metri<input id="sfDepth" inputmode="decimal" placeholder="Quanto è profondo il vano?"></label>
    <details><summary>Usa solo una parte della parete</summary>
    <label>Lunghezza in metri<input id="sfSpan" inputmode="decimal"></label>
    <label>Distanza dal primo spigolo in metri<input id="sfOffset" value="0" inputmode="decimal"></label></details>
    <canvas id="sfPreview" width="600" height="230" aria-label="Schema del muro e del vano adiacente"></canvas>
    <strong id="sfArea"></strong><button class="go" id="sfConfirm">Conferma vano</button>`);
   const depth=by("sfDepth"),span=by("sfSpan"),offset=by("sfOffset"),confirmBtn=by("sfConfirm");
   depth.value=P??"";span.value=L;mic(d,"sfDepth",t=>VoiceCmd.normalizeSpokenItalian(t).replace(/\s*(?:metr[io]|m)$/i,""));
   const num=e=>Number(e.value.replace(",","."));
   function preview(){
     const a=num(span),b=num(depth),o=num(offset),can=by("sfPreview"),ctx=can.getContext("2d");ctx.clearRect(0,0,600,230);
     const valid=a>=.3&&o>=0&&a+o<=len+.001&&b>=.3&&b<=100;confirmBtn.disabled=!valid;
     const k=Math.min(530/len,175/(valid?b:1));ctx.fillStyle="#0e7490";ctx.fillRect(25,202,len*k,9);
     ctx.font="20px sans-serif";ctx.fillText("A",10,225);ctx.fillText("B",35+len*k,225);
     if(valid){ctx.fillStyle="#60a5fa55";ctx.fillRect(25+o*k,202-b*k,a*k,b*k);ctx.strokeStyle="#2563eb";ctx.strokeRect(25+o*k,202-b*k,a*k,b*k);}
     by("sfArea").textContent=valid?`${a.toFixed(2)} × ${b.toFixed(2)} m · ${(a*b).toFixed(2)} m² netti`:"Controlla le misure. Il segmento A–B indica la parete.";
   }
   d.oninput=preview;preview();
   confirmBtn.onclick=()=>{const r=VoiceCmd.run(txt,{confirmed:true,id:w.id,span:num(span),depth:num(depth),offset:num(offset)});if(r.ok)d.close();else by("sfMessage").textContent=r.message||"Controlla la parete selezionata."};
 }
 function chips(){
   if(typeof GuidedTour!=="undefined")GuidedTour.showFeatureHint("voice11","Tocca un suggerimento azzurro per preparare il testo, poi premi ▶. Puoi prima correggere misure e parete.");
   const bar=by("cmdChips");bar.querySelectorAll(".contextCmd").forEach(e=>e.remove());
   const w=VoiceCmd.findWallByCode("",false).wall;
   const examples=w?["Aggiungi vano su parete "+w.wallCode,"Finestra 100x140 su parete "+w.wallCode]:ProjectStore.state.rooms.length?["Pavimento in parquet","Pavimento in ceramica","Passa al 3D"]:["Disegna stanza 4x3","Crea garage 4x6"];
   for(const t of examples.reverse()){
     const b=document.createElement("button");b.className="cmd-chip contextCmd";b.style.color="#63ddff";b.textContent=t;
     b.onclick=()=>{by("cmdInput").value=t;by("cmdInput").focus()};bar.prepend(b);
   }bar.scrollLeft=0;
 }
 return {start,adjacent,chips};
})();
