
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
   b.onclick=()=>{
     if(UI.isPaMode?.()||!confirm("La dettatura di sistema può trasmettere l’audio a servizi esterni. Procedere?"))return;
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
   const d=panel("Dove si trova l’immobile?",`
    <button id="sfNow" type="button">Vai direttamente alla pianta →</button><label>Comune o frase completa<input id="sfCity" autocomplete="off" placeholder="Parla o digita il Comune"></label>
    <small>«L’appartamento si trova in via Roma 24 nel comune di Sulmona»</small>
    <select aria-label="Comuni corrispondenti" id="sfChoice"></select><div id="sfData" aria-live="polite"></div>
    <label>Via e civico<input id="sfAddr" maxlength="160" placeholder="Facoltativo"></label>
    <label>Proprietà<input id="sfOwner" maxlength="180" placeholder="Rossi Mario o denominazione"></label>
    <label>Cosa devi rilevare?<select id="sfKind"><option>Appartamento</option><option>Villa</option><option>Locale commerciale</option><option>Altro</option></select></label>
    <label><input id="sfSkip" type="checkbox"> Non chiedere all’avvio</label>
    <button type="button" onclick="Desktop12.guide()">Prima volta? Comandi</button><button id="sfDone" class="go">Salva e disegna</button><button id="sfPdf">Salva e apri DOCFA</button>
    <button id="sfMap">Salva e localizza sulla mappa</button>
    <small>La ricerca locale centra il Comune. Per il civico usa GPS o sposta il segnaposto. Verifica la particella sulla mappa catastale. Il nominativo viene incluso nelle copie della pratica.</small>
    <details><summary>Prima volta? Guarda le pillole</summary><p>Prova «Disegna stanza 4 per 3», poi «Aggiungi vano su parete 1.2». Puoi correggere le misure prima della conferma del vano adiacente.</p><a href="https://openrilievo.it/guida-strumenti.html" target="_blank" rel="noopener noreferrer">Apri la guida online</a></details>`);
   const city=by("sfCity"),addr=by("sfAddr"),kind=by("sfKind"),choice=by("sfChoice"),owner=by("sfOwner");
   by("sfNow").onclick=()=>d.close();by("sfNow").hidden=force;
   by("sfBack").textContent=force?"Annulla":"Salta e disegna";
   by("sfSkip").checked=localStorage.getItem("or.skipPractice")==="1";
   by("sfSkip").onchange=e=>localStorage.setItem("or.skipPractice",e.target.checked?"1":"0");
   if(UI.isPaMode?.())d.querySelector("a").remove();
   let choices=[];
   function info(){
     const c=choices[choice.selectedIndex];
     by("sfData").textContent=c?`${c[11]} · ${c[3]} · CAP ${c[13].length===1?c[2]:"variabile"} · zona ${c[7]||"N/D"} · ${c[8]??"N/D"} GG · quota ${c[6]??"N/D"} m · temperatura provinciale ${c[9]??"N/D"} °C. Dati da verificare. Posizione iniziale al centro del Comune.`:"Scegli il Comune o prosegui senza località.";
   }
   function lookup(){
     const text=city.value.trim().replace(/[.,]$/,"");
     const m=text.match(/^(.*?)\bcomune\s+(?:di\s+)?(.+)$/i);
     if(m){const via=m[1].match(/\b((?:via|viale|piazza|corso|strada|vicolo|largo|località)\s+.+)/i);if(via)addr.value=via[1].trim().replace(/(?:\s+(?:nel|del|in))?[, ]*$/i,"");}
     for(const o of kind.options)if(text.toLowerCase().includes(o.value.toLowerCase()))kind.value=o.value;
     const q=m?m[2]:text;
     const hits=q?SiteClimate.matchedComuni(q):[];
     choices=hits.length?hits:q?SiteClimate.searchComuni(q,24):[];
     choice.replaceChildren(...choices.map(c=>new Option(c[0]+" ("+c[1]+")",c[3])));
     choice.selectedIndex=hits.length===1?0:-1;choice.hidden=!choices.length;info();
   }
   city.oninput=lookup;choice.onchange=info;
   city.value=st.site?.comune||"";addr.value=st.practice?.address||st.site?.indirizzo||"";owner.value=st.practice?.owner||"";
   lookup();if(st.practice?.type)kind.value=st.practice.type;
   mic(d,"sfCity");mic(d,"sfOwner",t=>t.replace(/^proprietà\s+(?:del(?:la)?\s+)?(?:signor[a]?\s+)?/i,""));
   function save(action){
     const c=choices[choice.selectedIndex];
     if(city.value.trim()&&!c){by("sfMessage").textContent="Seleziona un Comune dalla lista.";return}
     if(st!==ProjectStore.state)return d.close();
     ProjectStore.snapshot();st.practice={type:kind.value,owner:owner.value.trim(),address:addr.value.trim()};
     if(c&&st.site?.belfiore!==c[3])st.site={comune:c[0],prov:c[1],cap:c[13].length===1?c[2]:"",belfiore:c[3],lat:c[4],lon:c[5],alt:c[6],zona:c[7],gg:c[8],tEst:c[9]};
     if(!c)st.site={comune:"",prov:"",cap:"",zona:"",lat:null,lon:null,gg:null,alt:null,tEst:null};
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
