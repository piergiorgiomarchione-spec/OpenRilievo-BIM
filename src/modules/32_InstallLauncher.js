/* Launcher PWA. Nessun servizio esterno è avviato dal pulsante. */
const InstallLauncher=(()=>{
 let pending=null, installed=false, button=null, sheet=null;
 const address='https://openrilievo.it/app.html';
 const standalone=()=>installed || navigator.standalone===true || window.matchMedia('(display-mode: standalone)').matches;
 function update(){
   if(!button)return;
   button.hidden=standalone();
   button.title=pending?'Installa OpenRilievo su questo dispositivo':'Aggiungi alla schermata Home o al desktop';
 }
 function bindEvents(){
   window.addEventListener('beforeinstallprompt',event=>{
     if(location.protocol==='file:')return;
     event.preventDefault();
     pending=event;
     update();
     if(sheet?.open)sheet.querySelector('[data-native]').hidden=false;
   });
   window.addEventListener('appinstalled',()=>{installed=true;pending=null;sheet?.close();update()});
 }
 function guide(){
   const local=location.protocol==='file:';
   const apple=/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
   const target=apple?'ios':/Android/i.test(navigator.userAgent)?'android':'pc';
   const d=StartScreen.modal('Installa OpenRilievo');
   d.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation()});
   sheet=d;
   d.id='installSheet';
   d.insertAdjacentHTML("beforeend",'<p>'+(local?'Stai provando un file locale. Il link apre la versione pubblicata. I rilievi locali restano in questo browser.':'Aggiungi un accesso diretto per ritrovare subito l’app.')+'</p>'+
    '<button class="orGo" type="button" data-native hidden>Installa adesso</button>'+
    '<a class="installLink" target="_blank" rel="noopener noreferrer" href="'+address+'">openrilievo.it/app.html ↗</a>'+
    '<button type="button" data-copy>Copia link</button><div role="status" aria-live="polite"></div>'+
    '<details data-kind="ios"><summary>iPhone e iPad</summary>Apri il link in Safari. Tocca Condividi, poi Aggiungi alla schermata Home. Se disponibile, attiva Apri come app web. Tocca Aggiungi.</details>'+
    '<details data-kind="android"><summary>Android</summary>Apri il link in Chrome. Dal menu ⋮ scegli Aggiungi a schermata Home e poi Installa. Se compare Crea scorciatoia, usala per salvare il collegamento.</details>'+
    '<details data-kind="pc"><summary>Notebook e computer</summary>Apri il link in Chrome o Edge. Usa l’icona di installazione nella barra degli indirizzi. In Chrome puoi anche usare ⋮ → Trasmetti, salva e condividi → Installa questa pagina come app. In alternativa salva il link tra i preferiti.</details>'+
    '<small>Per portare i rilievi su un altro dispositivo o browser, esporta e importa lo ZIP con gli allegati.</small>');
   if(UI.isPaMode?.()){
    const txt=document.createElement('span');txt.className='installLink';txt.textContent=address;
    d.querySelector('.installLink').replaceWith(txt);
   }
   d.querySelector('[data-kind="'+target+'"]').open=true;
   const native=d.querySelector('[data-native]');
   native.hidden=!pending;native.onclick=()=>{d.close();open()};
   d.querySelector('[data-copy]').onclick=async()=>{
     const msg=d.querySelector('[role=status]');
     try{await navigator.clipboard.writeText(address);msg.textContent='Link copiato.'}
     catch{const selection=window.getSelection();selection.removeAllRanges();const range=document.createRange();range.selectNodeContents(d.querySelector('.installLink'));selection.addRange(range);msg.textContent='Usa Copia oppure tieni premuto sul link.'}
   };
   d.showModal();
 }
 async function open(){
   if(!pending)return guide();
   const event=pending;pending=null;update();
   try{await event.prompt();const choice=await event.userChoice;if(choice.outcome==='accepted'){installed=true;update()}}
   catch{guide()}
 }
 function init(){
   button=document.getElementById('btnInstallApp');
   if(!button)return;
   button.onclick=open;update();
   window.matchMedia('(display-mode: standalone)').addEventListener?.('change',update);
 }
 if(typeof window!=='undefined' && window.addEventListener)bindEvents();
 return {init};
})();

