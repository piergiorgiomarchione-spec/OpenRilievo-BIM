(()=>{
"use strict";
const $=id=>document.getElementById(id);
const lessons=[
["Avvio e dati","10","Apri l’app in una nuova scheda, attiva Modalità PA e scegli Rilievo BASIC. In Dati progetto cerca Sulmona e controlla la provincia. Lascia in bianco la proprietà. In una prova usa sempre dati fittizi.","Quale sigla trovi accanto a Sulmona?",["TO","AQ","MI"],1,"Il Comune viene cercato nell’archivio locale. Per la prova non serve la mappa."],
["Primo vano BASIC","10","In un progetto vuoto premi Crea vano. Imposta 4 m per 3 m e altezza 2,70 m. In alternativa digita «Crea vano 4 per 3». Controlla in pianta le dimensioni interne.","Quale volume ottieni senza pilastri o ribassamenti?",["32,40 m³","12,00 m³","37,80 m³"],0,"Moltiplica 12 m² per 2,70 m."],
["Rilievo EXPERT","15","Passa a EXPERT dal selettore di modalità. In Comandi inserisci «Aggiungi finestra 120x150 su parete 1.2», poi «Inserisci porta di ingresso su 1.1». Controlla entrambe le aperture nel 3D e torna alla pianta. Apri Layer e verifica il peso delle linee degli infissi.","Quale valore predefinito trovi per le finestre?",["0,35 mm","0,13 mm","0,09 mm"],2,"0,09 mm riguarda il tratto grafico. Non indica lo spessore fisico."],
["Controlli e patrimonio","10","In Abachi confronta superficie, volume e RAI con i dati del vano. Da Esporta scegli Patrimonio · ODS. Apri il foglio e verifica che la riga del vano indichi una porta e una finestra. Correggi le anomalie e annotale nel registro qui sotto.","Che cosa rappresenta una riga di Patrimonio?",["Un edificio","Un vano","Un intero piano"],1,"Ogni riga identifica un vano e il relativo piano. Controlla gli elementi condivisi prima di sommare."],
["Consegna e recupero","10","Esporta il modello IFC e, se disponibile, aprilo con un visualizzatore indipendente. Salva anche una copia ZIP del rilievo fuori dal browser. In una sessione di prova usa Importa e confronta vano, porta e finestra.","Quale file usi per riaprire il rilievo completo nell’app?",["Il CSV","La tavola PDF","La copia ZIP del progetto"],2,"Il salvataggio nel browser può perdersi quando ne cancelli i dati. Conserva una copia su un supporto dell’ente."]
];
const exam=[
["Per una prova senza servizi esterni quale combinazione scegli?",["Copia offline, modalità PA e comandi digitati","Microfono e mappe online"],0],
["Quanto misura il pavimento del vano 4 × 3 m?",["14 m²","12 m²"],1],
["La larghezza sulla foto è attendibile senza verifica?",["Sì, se l’immagine è nitida","Va confrontata con una misura nota"],1],
["Un RAI favorevole certifica da solo l’agibilità?",["No","Sì"],0],
["Quale prova conferma che il backup funziona?",["Il nome del file è corretto","Reimporto la copia e verifico i dati"],1]
];
const complete=new Set(),answers={},passed=new Set();
let index=0;
function question(q,options,i,chosen){
 return '<fieldset><legend>'+q+'</legend>'+options.map((v,j)=>'<label><input type="radio" name="q'+i+'" value="'+j+'" '+(chosen===j?'checked':'')+'> '+v+'</label>').join('')+'</fieldset>';
}
function render(i){
 index=i;
 $('paSteps').innerHTML=[...lessons.map(l=>l[0]),"Verifica finale"].map((x,n)=>'<button type="button" data-n="'+n+'" '+(i===n?'aria-current="step"':'')+'>'+(complete.has(n)?'✓ ':n+1+' · ')+x+'</button>').join('');
 $('paCount').textContent=complete.size+' di 5 esercizi completati';
 $('paBar').value=complete.size;
 const l=lessons[i],box=$('paModule');
 if(l){
 box.innerHTML='<small>MODULO '+(i+1)+' / 5 · '+l[1]+' MIN</small><h3 tabindex="-1">'+l[0]+'</h3><p>'+l[2]+'</p><a href="./app.html" target="_blank" rel="noopener">Apri l’app in una nuova scheda ↗</a>'+question(l[3],l[4],i,answers[i])+'<label><input type="checkbox" id="paDone" '+(complete.has(i)?'checked':'')+'> Ho eseguito la prova nell’app</label><p role="status" id="paHint"></p><button id="paCheck">Verifica risposta</button> <button id="paNext" '+(complete.has(i)?'':'disabled')+'>Continua →</button>';
 const clear=()=>{complete.delete(i);$('paNext').disabled=true;$('paHint').textContent='';$('paCount').textContent=complete.size+' di 5 esercizi completati';$('paBar').value=complete.size;$('paSteps').children[i].textContent=(i+1)+' · '+l[0]};
 box.onchange=()=>{clear();answers[i]=Number(box.querySelector('input[type=radio]:checked')?.value)};
 $('paCheck').onclick=()=>{
 const ok=answers[i]===l[5];
 $('paHint').textContent=(ok?'Corretto. ':'Riprova. ')+l[6]+(ok&&!$('paDone').checked?' Conferma anche la prova pratica.':'');
 if(ok&&$('paDone').checked){complete.add(i);$('paCount').textContent=complete.size+' di 5 esercizi completati';$('paBar').value=complete.size;$('paNext').disabled=false;$('paSteps').children[i].textContent='✓ '+l[0]}
 };
 $('paNext').onclick=()=>go(i+1);
 }else{
 box.onchange=null;
 box.innerHTML='<small>ULTIMI 5 MINUTI</small><h3 tabindex="-1">Verifica finale</h3>'+(complete.size<5?'<p>Completa le cinque prove prima della verifica. Puoi scegliere il prossimo modulo dal menu.</p><button id="paResume">Riprendi</button>':'<p>Obiettivo di autoverifica suggerito · 4 risposte su 5. Puoi ripetere la prova.</p>'+exam.map(([q,o],n)=>question(q,o,n)).join('')+'<label>Utilità del percorso<select id="paRate"><option>Non indicata</option><option>Alta</option><option>Media</option><option>Bassa</option></select></label><label>Passaggio da migliorare (facoltativo, senza dati personali)<textarea id="paNote" maxlength="240"></textarea></label><button id="paGrade">Calcola esito</button><div role="status" id="paResult"></div>');
 if($('paResume'))$('paResume').onclick=()=>go(lessons.findIndex((l,n)=>!complete.has(n)));
 else{
 box.oninput=()=>{$('paResult').replaceChildren();passed.clear()};
 $('paGrade').onclick=()=>{
 const res=$('paResult'),all=exam.map((q,n)=>box.querySelector('input[name=q'+n+']:checked'));
 if(all.some(v=>!v)){res.textContent="Rispondi a tutte le domande.";return}
 passed.clear();
 all.forEach((v,n)=>{if(+v.value===exam[n][2])passed.add(n)});
 const report=['OpenRilievo BIM v1.0.15 · Scheda di verifica',new Date().toLocaleDateString('it-IT'),'Esercizi dichiarati completati 5/5',...lessons.map(l=>'✓ '+l[0]),'Esito '+passed.size+'/5 · '+(passed.size>=4?'Obiettivo raggiunto':'Da ripetere'),...exam.map(([q,o,k],n)=>(passed.has(n)?'✓ ':'Da rivedere · ')+q+' '+o[k]),'Utilità · '+$('paRate').value,'Note · '+$('paNote').value,'Autoverifica locale, senza certificazione delle competenze.'];
 res.innerHTML='<div id="paReport"></div><button id="paPrint">Stampa / PDF</button> <button id="paSave">Scarica scheda</button>';
 $('paReport').textContent=report.join('\n');$('paPrint').onclick=()=>window.print();$('paSave').onclick=()=>download(report.join('\r\n'),'Verifica_OpenRilievo.txt','text/plain')
 };
 }
 }
}
function go(i){render(i);$('paModule').querySelector('h3').focus()}
$('paSteps').onclick=e=>{if(e.target.dataset.n)go(+e.target.dataset.n)};
function download(text,name,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:type+';charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
render(0);
const logs=[];
$('paLog').onsubmit=e=>{
 e.preventDefault();const f=e.target,n=+f.elements.total.value,k=+f.elements.fixed.value;
 if(k>n){$('paRateOut').textContent='Le correzioni non possono superare gli elementi verificati.';return}
 logs.push([new Date().toLocaleDateString('it-IT'),f.elements.code.value,f.elements.kind.value,n,k,f.elements.reason.value]);
 f.reset();update()
};
function update(){
 const n=logs.reduce((a,r)=>a+r[3],0),k=logs.reduce((a,r)=>a+r[4],0);
 $('paRateOut').textContent=n?k+' elementi corretti su '+n+' verificati · '+(100*k/n).toLocaleString('it-IT',{maximumFractionDigits:2})+'% di correzioni':'Nessuna verifica registrata.';
 $('paList').replaceChildren(...logs.map((r,i)=>{const li=document.createElement('li'),b=document.createElement('button');li.textContent=r.join(' · ')+' ';b.textContent='Rimuovi';b.onclick=()=>{logs.splice(i,1);update()};li.append(b);return li}));
 $('paLogSave').disabled=!n;
}
$('paLogSave').onclick=()=>download([['Data','Caso','Categoria','Verificati','Corretti','Causa'],...logs].map(r=>r.join(';')).join('\r\n'),'Registro_correzioni.csv','text/csv');
update()
})();
