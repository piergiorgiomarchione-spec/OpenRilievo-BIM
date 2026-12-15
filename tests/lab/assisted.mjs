import {chromium} from 'playwright';
import fs from 'node:fs'; import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const file=process.argv[2]||'app.html',folder=process.argv[3]||'inputs',name=process.argv[4]||'results';
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const cases=JSON.parse(fs.readFileSync(folder+'/cases.json')).slice(0,Number(process.env.LIMIT||10000))
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--disable-dev-shm-usage']})
const fn=name+'.jsonl'; fs.writeFileSync(fn,'')
fs.writeFileSync(name+'.meta.json',JSON.stringify({app:hash(file),browser:b.version(),platform:process.platform,manifest:hash(folder+'/cases.json')}))
fs.mkdirSync('frames',{recursive:true})
async function run(mode){
const p=await b.newPage({viewport:{width:1200,height:1000}});p.setDefaultTimeout(4500)
p.on('pageerror',e=>console.error(e.message))
await p.goto(pathToFileURL(file).href);await p.click('#btnLaunchExpert');await p.evaluate(()=>document.querySelector('#surveyFlow[open]')?.close());await p.waitForTimeout(300)
await p.evaluate(()=>{ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});document.querySelector('[data-tab="plan2d"]').click();VoiceCmd.toggleBar(true)})
await p.fill('#cmdInput','Disegna una stanza 4 per 4');await p.click('#btnCmdExec');await p.waitForTimeout(300)
const snap=async s=>{await p.waitForTimeout(220);await p.screenshot({path:'frames/'+name+'-'+mode+'-'+s+'.jpg',quality:90})}
const xy=await p.evaluate(()=>{if(ProjectStore.isLayerOn('ABACHI_2D')) document.querySelector('#btnAbaco2D').click();VoiceCmd.toggleBar(false);Plan2D.fitView();let r=Plan2D.canvas.getBoundingClientRect();return [r.x+r.width/2+32+2*Plan2D.scale,r.y+r.height/2+15+.60*Plan2D.scale,ProjectStore.state.walls.length]})
if(xy[2]!=4)throw Error('Missing room')
await snap('0')
if(mode==='wall'){await p.mouse.click(xy[0],xy[1]);await snap('1');await p.waitForSelector('#mmWallPhoto',{state:'visible'})}
else await p.click('[data-tab="photo360"]')
let j=0
for(const c of cases.filter(c=>c.mode===mode)){
const img=folder+'/'+(c.file||String(c.id).padStart(4,'0')+'.jpg')
if(c.sha256&&hash(img)!=c.sha256)throw Error('Input changed')
const show=j===0||c.id===10||c.id===15
if(mode==='wall'){
await p.evaluate(()=>document.querySelector('#mmWallPhoto').click())
await p.setInputFiles('#inputWallPhotoFile',img)
await p.waitForFunction(()=>!document.querySelector('#btnWpRectify').disabled,null,{polling:10})
if(c.corners){
let {x,y,width:w,height:h}=await p.locator('#wallPhotoCanvas').boundingBox()
for (const [k,[a,b]] of [[.12,.12],[.88,.12],[.88,.88],[.12,.88]].entries()){let [X,Y]=c.corners[k];const pt=(u,v)=>[x+w/2+(u-.5)*408,y+h/2+(v-.5)*272];await p.mouse.move(...pt(a,b));await p.mouse.down();await p.mouse.move(...pt(X,Y),{steps:3});await p.mouse.up()}
}
if(show)await snap(c.id+'-2')
await p.evaluate(()=>document.querySelector('#btnWpRectify').click())
}else{
await p.evaluate(()=>{window.previousImage=CV360.getSavedDataUrl()})
await p.setInputFiles('#inputMedia360',img)
await p.waitForFunction(()=>CV360.getSavedDataUrl()&&CV360.getSavedDataUrl()!==window.previousImage,null,{polling:10})
if(show)await snap(c.id+'-2')
await p.evaluate(()=>document.querySelector('#btn360ExtractWall').click())
}
if(show)await snap(c.id+'-3')
if(c.id===15){
await p.selectOption('#wpObjKind','door')
await p.click('#btnWpSeek')
const {x,y,width:w,height:h}=await p.locator('#wallPhotoCanvas').boundingBox()
await p.mouse.click(x+w/2-.32*Math.min(w-16,(h-16)/0.675),y+h/2+.08*Math.min((w-16)*.675,h-16))
console.log({x,y,w,h},await p.locator('#wpHint').textContent());await snap('tap')
const chip=p.locator('#wpDetectedList .wp-chip').first()
console.log(await chip.textContent())
if(!((await chip.textContent()).includes("0.90×2.10")))throw Error("Missing standard size")
await chip.getByText('Quote',{exact:true}).click()
const field=p.locator('dialog[open] input[name=width]')
await field.fill('9');await p.click('dialog[open] button[type=submit]')
if(!await field.isVisible())throw Error('oversize accepted')
await field.fill('0,75');await p.click('dialog[open] button[type=submit]')
await p.click('#btnWpAutoDetect')
const read=await p.evaluate(()=>[ProjectStore.state.openings.length,[...document.querySelectorAll('#wpDetectedList select')].filter(e=>e.value==='door').map(e=>e.nextElementSibling.textContent)])
console.log(read);if(read[0]||read[1].length!==1||!read[1][0].startsWith('0.75'))throw Error('redetect')
await p.click('#btnWpCommit')
const op=await p.evaluate(()=>ProjectStore.state.openings.map(e=>[e.kind,e.width]))
console.log(op);if(!op.some(([k,w])=>k==='door'&&w===.75))throw Error('commit')
if(!await p.evaluate(()=>ProjectStore.state.openings.every(o=>o.origin==='photo'&&o.verifiedState==='to_verify') && Schedules.computeData().rooms[0].rai.status==='pending')) throw Error('Photo verification status')
}else await p.evaluate(()=>WallPhoto.close(true))
j++
}
await p.close()}
try{await run('wall')}finally{await b.close()}
