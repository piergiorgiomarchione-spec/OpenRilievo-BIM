import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']})
try{
for(const mobile of [false,true]){
const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:880},hasTouch:mobile,isMobile:mobile}),errors=[]
p.setDefaultTimeout(14000)
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
const shot=async n=>{if(process.env.OR_GL_SHOTS)await p.screenshot({path:process.env.OR_GL_SHOTS+'/'+(mobile?'Tel':'PC')+n+'.png'})}
await p.goto(pathToFileURL('app.html').href)
await p.click('#orDemo0');await p.click('#openDemo');await p.click('#prSkip')
await p.evaluate(()=>{UI.setAppMode('expert',{persist:false,notify:false});UI.switchTab('view3d')})
await p.waitForSelector('[data-room-tap]')
await p.waitForTimeout(2050)
await p.evaluate(()=>{WebGL3D.setShadows(false);WebGL3D.setSSAO(false);WebGL3D.resetCamera();WebGL3D.zoomBy(innerWidth<600?1.08:1.10)})
const inspect=()=>p.evaluate(()=>[...document.querySelectorAll('[data-room-tap]')].map(e=>[e.dataset.roomTap,Math.round(e.getBoundingClientRect().x),Math.round(e.getBoundingClientRect().y),e.textContent]))
console.log('mobile',mobile,await inspect())
await shot('Prima')
const tap=async id=>{
 const box=await p.locator('[data-room-tap="'+id+'"]').evaluate(e=>e.getBoundingClientRect().toJSON())
 const x=box.x+box.width/2,y=box.y+box.height/2
 if(mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y)
}
const selected=()=>p.locator('[data-mat]').evaluateAll(nodes=>nodes.map(e=>e.dataset.mat))
const ids=(await inspect()).map(a=>a[0])
assert.equal(ids.length,await p.evaluate(()=>ProjectStore.state.rooms.length))
const id=ids.includes('rm_1')?'rm_1':ids[0]
assert.equal(await p.locator('[data-room-edge]').count(),0)
await tap(id)
assert(await p.evaluate(()=>{
 const cards=[...document.querySelectorAll('.wallCard')];
 return cards.every(el=>!ProjectStore.state.openings.some(op=>op.hostWallId===el.dataset.wall&&+el.dataset.along>op.distanceFromStart&&+el.dataset.along<op.distanceFromStart+op.width))
}))
assert.deepEqual(await selected(),[id])
assert.equal(await p.locator('[data-room-edge]').count(),await p.evaluate(id=>ProjectStore.state.rooms.find(r=>r.id===id).poly.length,id))
for(const color of ['#d5182c','#ffffff']){
 const n=await p.locator('[data-room-edge] line[stroke="'+color+'"][stroke-dasharray="7 4"]').count()
 assert.equal(n,await p.locator('[data-room-edge]').count())
}
assert.match(await p.locator('#roomStats3').innerText(),/m².*m³/)
assert(await p.evaluate(id=>{
 const room=Schedules.computeData().rooms.find(r=>r.id===id)
 return [room.floor,room.vol].every(n=>roomStats3.innerText.includes(n.toFixed(2).replace('.',',')))
},id))
await shot('Uno')
await tap(id)
assert.deepEqual(await selected(),[])
const id2=ids.find(i=>i!==id&&i!=='rm_4')
await tap(id2)
await tap(id)
assert.deepEqual((await selected()).sort(),[id,id2].sort())
await shot("Multipla")
assert(await p.evaluate(()=>roomStats3.scrollWidth<=roomStats3.clientWidth+1))
await tap(id)
assert.deepEqual(await selected(),[id2])
await shot('Due')
await tap(id2)
assert.deepEqual(await selected(),[])
await p.evaluate(()=>{WebGL3D.setRoomLabels(false);WebGL3D.setClipZ(1.38)})
await shot('Taglio')
await p.evaluate(()=>{UI.switchTab('plan2d');ProjectStore.setSelected({type:'room',id:'rm_1'},false);Plan2D.fitView()})
await p.waitForTimeout(350)
await shot('Pianta')
await p.evaluate(()=>{ProjectStore.resetDemo(2);WebGL3D.setRoomLabels(true);WebGL3D.setClipZ(null);UI.switchTab('view3d');WebGL3D.resetCamera()})
await p.waitForTimeout(2300)
await p.evaluate(()=>WebGL3D.zoomBy(innerWidth<600?1.0:1.2))
await shot('Palazzina')
assert(await p.evaluate(()=>ProjectStore.state.rooms.every(r=>{
 const a=Utils.roomAnchor(r);return Utils.pointInPoly(a.x,a.y,r.poly)
})))
assert.equal(await p.locator('#northMark3').count(),0)
assert.equal(await p.locator('#compassHud:visible').count(),1)
assert.equal(await p.getAttribute('#btnStudio3D','aria-pressed'),'true')
console.log('palazzina',await inspect())
assert.equal((await inspect()).length,await p.evaluate(()=>ProjectStore.state.rooms.length))
assert.deepEqual(errors,[])
await p.close()
}
}finally{await b.close()}
