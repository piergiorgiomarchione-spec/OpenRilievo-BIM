// Optional real ASR smoke test: model file is intentionally separate from Git.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const pack=process.env.OR_WHISPER_PACK,audio=process.env.OR_WHISPER_AUDIO,lang=process.env.OR_WHISPER_LANG||'it';
if(!pack||!audio)throw Error('Provide OR_WHISPER_PACK and OR_WHISPER_AUDIO local paths; OR_WHISPER_LANG=it|en.');
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 const p=await b.newPage();await p.context().setOffline(true);const requests=[],errors=[];
 p.on('request',r=>requests.push(r.url()));p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL('voice-offline.html').href);await p.locator('#pack').setInputFiles(pack);
 await p.waitForFunction(()=>/Pronto|Errore/.test(document.querySelector('#status').textContent),{},{timeout:180000});
 assert.match(await p.locator('#status').innerText(),/Pronto/);await p.locator('#language').selectOption(lang);
 await p.locator('#audio').setInputFiles(audio);
 await p.waitForFunction(()=>document.querySelector('#transcript').value||/Errore/.test(document.querySelector('#status').textContent),{},{timeout:180000});
 const text=await p.locator('#transcript').inputValue();assert.ok(text.trim().length>0,'ASR must return actual non-empty output');
 assert.match(await p.locator('#status').innerText(),/nessuna modifica automatica/);
 assert.deepEqual(errors,[]);assert.ok(requests.every(x=>x.startsWith('file:')||x.startsWith('blob:')),JSON.stringify(requests));
 console.log(JSON.stringify({rawTranscript:text,networkRequests:requests.filter(x=>/^https?:/.test(x)).length,lang,manualReview:true}));
 // Actual semantic accuracy must be judged separately from smoke/inference success.
}finally{await b.close()}
