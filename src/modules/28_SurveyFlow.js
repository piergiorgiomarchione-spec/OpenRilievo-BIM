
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
     d.rec?.abort();const r=d.rec=new (window.SpeechRecognition||window.webkitSpeechRecognition)();
     r.lang="it-IT";r.interimResults=true;
     r.onresult=e=>{
       if(!d.open||r!==d.rec)return;
       const t=e.results[0][0].transcript;
       input.value=cb?cb(t):t;input.scrollLeft=input.scrollWidth;
       input.dispatchEvent(new Event("input"));
     };
     r.onerror=()=>{if(d.open&&r===d.rec)by("sfMessage").textContent="Voce non disponibile. Digita il dato."};
     r.onend=()=>b.textContent="🎙 Parla";
     b.textContent="In ascolto…";r.start();
   };
 }
 function start(force=false){
   const st=ProjectStore.state;
   if(by("surveyFlow")||(!force&&(st.walls.length||st.practice?.type||localStorage.getItem("or.skipPractice")==="1")))return;
   document.querySelector("#introVilla button")?.click();
   const d=panel("Dati progetto",`
<label class="projLabel">Nome del rilievo<input id="sfName" maxlength="120" type="text" placeholder="Es. Alloggio B · Piano 1"></label>
<div class="projCity"><label>Comune<input id="sfCity" autocomplete="off" placeholder="Cerca comune o CAP"></label><label>Prov.<output id="sfProv">—</output></label></div>
<select aria-label="Comuni corrispondenti" id="sfChoice"></select><div id="sfData" aria-live="polite"></div>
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
   by('sfName').value=st.name==='Nuovo rilievo'?'':st.name||''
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
   city.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(choices.length&&choice.selectedIndex<0)choice.selectedIndex=0;if(choices[choice.selectedIndex]){city.value=choices[choice.selectedIndex][0];info();addr.focus()}}})

   by("sfNow").onclick=()=>d.close();by("sfNow").hidden=true;
   by("sfBack").textContent=force?"Annulla":"Salta";
   by("sfSkip").checked=localStorage.getItem("or.skipPractice")==="1";
   by("sfSkip").onchange=e=>localStorage.setItem("or.skipPractice",e.target.checked?"1":"0");

   let choices=[];
   function info(){
     const c=choices[choice.selectedIndex];
     by("sfProv").textContent=c?c[1]:'—'
     choice.hidden=!choices.length||!!c
     by("sfData").textContent=c?(c[9]==null||c[8]==null?'Clima incompleto · ':'')+'Zona '+(c[7]||'—')+'   ·   '+(c[8]??'—')+' GG   ·   '+(c[6]??'—')+' m s.l.m.':city.value.trim()?'Scegli un comune valido':'Zona climatica e gradi giorno'
   }
   function lookup(){
     const text=city.value.trim().replace(/[.,]$/,"");
     const m=text.match(/^(.*?)\bcomune\s+(?:di\s+)?(.+)$/i);
     if(m){const via=m[1].match(/\b((?:via|viale|piazza|corso|strada|vicolo|largo|località)\s+.+)/i);if(via)addr.value=via[1].trim().replace(/(?:\s+(?:nel|del|in))?[, ]*$/i,"");}
  
     const q=m?m[2]:text;
     const hits=q?SiteClimate.matchedComuni(q):[];
     choices=hits.length?hits:q?SiteClimate.searchComuni(q,24):[];
     choice.replaceChildren(...choices.map(c=>new Option(c[0]+" ("+c[1]+")",c[3])));
     choice.selectedIndex=hits.length===1?0:-1;choice.hidden=!choices.length;info();
   }
   city.oninput=lookup;choice.onchange=()=>{if(choices[choice.selectedIndex])city.value=choices[choice.selectedIndex][0];info()};
   city.value=st.site?.comune||"";addr.value=st.practice?.address||st.site?.indirizzo||"";owner.value=st.practice?.owner||"";
   const initialCity=city.value.trim();lookup();chooseKind(initial);
   function save(action){
     const c=choices[choice.selectedIndex];
     const changed=!!city.value.trim()&&initialCity!==city.value.trim();
     if(changed&&!c){by("sfMessage").textContent="Seleziona un Comune dalla lista.";return}
     if(st!==ProjectStore.state)return d.close();
     ProjectStore.snapshot();st.name=by('sfName').value.trim()||st.name||'Nuovo rilievo';
     if(kindEdited)st.buildingType=({'Edificio':'MultiFamily','Villa':'SingleFamily','Appartamento':'SingleFamily','Locale commerciale':'Retail','Altro':'Unknown'})[kind.value]||'Unknown';
     st.practice={...st.practice,type:kind.value,owner:owner.value.trim(),address:addr.value.trim()};
     if(changed&&c&&st.site?.belfiore!==c[3])st.site={comune:c[0],prov:c[1],cap:c[13].length===1?c[2]:"",belfiore:c[3],lat:c[4],lon:c[5],alt:c[6],zona:c[7],gg:c[8],tEst:c[9]};
     st.site ||= {};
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
   depth.value=P??"";span.value=L;mic(d,"sfDepth",t=>VoiceCmd.normalizeSpokenItalian(t).replace(/\s*metr[io]$/,""));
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
