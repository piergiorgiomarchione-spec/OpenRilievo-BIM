const ui=id=>document.getElementById(id);
const urlParams=new URLSearchParams(location.hash.slice(1));
ui('language').value=urlParams.get('lang')==='en'?'en':'it';
let pipe=null, recorded=null, modelUrl=null, wasmUrl=null, micStream=null, recorder=null, recordingTimer=null, active=false;
const status=s=>ui('status').textContent=s;
const enable=(on)=>{ui('record').disabled=!on||!navigator.mediaDevices?.getUserMedia;ui('audio').disabled=!on;ui('transcribe').disabled=!on||!recorded;ui('send').disabled=!ui('transcript').value.trim();};
const fail=e=>{status('Errore / Error: '+(e?.message||String(e)));active=false;enable(!!pipe);};
const digest=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function parsePack(file){
 if(!file||file.size!==EXPECTED_SIZE)throw Error('Pacchetto incompatibile o incompleto / Incompatible package size');
 const header=await file.slice(0,PACK_HEADER.length).text();
 if(header!==PACK_HEADER)throw Error('Intestazione del pacchetto non valida / Invalid package header');
 const files=new Map();let offset=PACK_HEADER.length;
 for(const row of EXPECTED){const part=file.slice(offset,offset+row.bytes);offset+=row.bytes;
   if(await digest(await part.arrayBuffer())!==row.sha256)throw Error('SHA-256 non valido / Invalid SHA-256: '+row.name);
   files.set(row.name,part);
 }
 return files;
}
async function loadPack(file){
 if(active)return;active=true;pipe=null;enable(false);status('Verifica integrità SHA-256 / Verifying package…');
 try{
  const files=await parsePack(file);
  status('Inizializzo Whisper Base INT8 sul dispositivo / Initializing local model…');
  const engine=ui('engine').textContent.trim();
  const engineUrl=URL.createObjectURL(new Blob([Uint8Array.from(atob(engine),c=>c.charCodeAt(0))],{type:'text/javascript'}));
  const {pipeline,env}=await import(engineUrl);
  env.allowLocalModels=true;env.allowRemoteModels=false;env.useBrowserCache=false;env.useFSCache=false;env.useCustomCache=true;
  env.localModelPath='local-model/';
  env.customCache={match:async name=>{
    const key=String(name).replace(/^.*?whisper-base\//,'model/');
    const file=files.get(key);return file?new Response(file,{headers:{'Content-Length':String(file.size)}}):undefined;
   },put:async()=>{}};
  const wasm=env.backends.onnx.wasm;
  wasm.numThreads=1;wasm.proxy=false;
  if(modelUrl)URL.revokeObjectURL(modelUrl);
  modelUrl=URL.createObjectURL(new Blob([files.get('runtime/ort-wasm-simd-threaded.jsep.mjs')],{type:'text/javascript'}));
  if(wasmUrl)URL.revokeObjectURL(wasmUrl);
  wasmUrl=URL.createObjectURL(new Blob([files.get('runtime/ort-wasm-simd-threaded.jsep.wasm')],{type:'application/wasm'}));
  wasm.wasmPaths={mjs:modelUrl,wasm:wasmUrl};
  pipe=await pipeline('automatic-speech-recognition','onnx-community/whisper-base',{device:'wasm',dtype:'q8',local_files_only:true,progress_callback:x=>{if(x.status==='progress'||x.status==='done')status('Caricamento locale / Local load: '+(x.file||''));}});
  active=false;enable(true);status('Pronto: registra fino a 20 secondi oppure importa audio. / Ready to record or import audio.');
 }catch(e){fail(e);pipe=null;enable(false);}
}
async function onAudio(file){
 if(!file||file.size===0)throw Error('Audio vuoto / Empty audio');
 if(file.size>36*1024*1024)throw Error('File audio troppo grande / Audio file too large');
 const ctx=new AudioContext();
 try{
  const audio=await ctx.decodeAudioData(await file.arrayBuffer());
  if(audio.duration<.35||audio.duration>20.5)throw Error('Durata ammessa: 0,35-20 s / Allowed duration');
  const offline=new OfflineAudioContext(1,Math.ceil(audio.duration*16000),16000);
  const src=offline.createBufferSource();src.buffer=audio;src.connect(offline.destination);src.start();
  const pcm=(await offline.startRendering()).getChannelData(0);
  const rms=Math.sqrt(pcm.reduce((a,x)=>a+x*x,0)/pcm.length);
  if(rms<.002)throw Error('Audio silenzioso o troppo debole / Silence or very low volume');
  recorded=pcm;enable(true);status('Audio pronto / Audio ready ('+audio.duration.toFixed(1)+' s)');
 }finally{await ctx.close();}
}
function releaseMic(){if(recordingTimer)clearTimeout(recordingTimer);recordingTimer=null;micStream?.getTracks().forEach(t=>t.stop());micStream=null;}
async function onRecord(){
 if(!pipe||active)return;
 try{
  if(recorder&&recorder.state==='recording'){recorder.stop();return;}
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Microfono non disponibile qui: importa un file audio / Microphone unavailable here; import audio file.');
  micStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
  const parts=[];recorder=new MediaRecorder(micStream);
  recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
  recorder.onstop=async()=>{releaseMic();ui('record').textContent='Registra / Record';ui('audio').disabled=false;active=false;try{await onAudio(new Blob(parts,{type:recorder.mimeType}));await transcribe();}catch(e){fail(e);}};
  recorder.onerror=e=>{releaseMic();fail(e.error||e);};recorder.start();ui('audio').disabled=true;ui('transcribe').disabled=true;
  ui('record').textContent='Ferma / Stop';status('Microfono locale attivo / Local microphone recording (max 20 s)');
  recordingTimer=setTimeout(()=>{if(recorder?.state==='recording')recorder.stop();},20000);
 }catch(e){releaseMic();fail(e);}
}
async function transcribe(){
 if(!pipe||!recorded||active)return;active=true;enable(false);ui('transcript').value='';status('Whisper elabora sul dispositivo / Transcribing locally…');
 try{
   const lang=ui('language').value;
   const result=await pipe(recorded,{language:lang==='it'?'italian':'english',task:'transcribe',return_timestamps:false,max_new_tokens:96,do_sample:false});
   ui('transcript').value=String(result.text||'').trim();
   status('Controlla le quote: nessuna modifica automatica / Review dimensions; no automatic changes.');
 }catch(e){fail(e);}
 finally{active=false;enable(true);}
}
ui('pack').addEventListener('change',()=>loadPack(ui('pack').files[0]));
ui('record').addEventListener('click',onRecord);
ui('audio').addEventListener('change',async()=>{try{recorded=null;await onAudio(ui('audio').files[0]);await transcribe();}catch(e){fail(e);}});
ui('transcribe').addEventListener('click',transcribe);
ui('transcript').addEventListener('input',()=>{ui('send').disabled=!ui('transcript').value.trim();});
ui('send').addEventListener('click',async()=>{
 const text=ui('transcript').value.trim().slice(0,500);if(!text)return;
 if(window.opener&&urlParams.get('token')){window.opener.postMessage({type:'or-whisper-transcript',token:urlParams.get('token'),text},location.protocol==='file:'||location.origin==='null'?'*':location.origin);status('Testo inviato alla barra: controlla e premi ▶ / Sent for review.');}
 else {try{await navigator.clipboard.writeText(text);status('Copiato / Copied');}catch(_){ui('transcript').focus();ui('transcript').select();status('Copia il testo selezionato / Copy selected text');}}
});
window.addEventListener('pagehide',releaseMic);enable(false);
