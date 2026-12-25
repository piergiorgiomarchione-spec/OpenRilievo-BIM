import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 for(const device of [{name:"desktop",viewport:{width:1280,height:800}},{name:"mobile",viewport:{width:390,height:844},isMobile:true,hasTouch:true}]){
  const page=await browser.newPage(device),errors=[];page.setDefaultTimeout(7500);
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{window.SpeechRecognition=class {
    start(){window.testRoomMic=this;this.onstart?.();}
    say(transcript,isFinal){this.onresult?.({results:[Object.assign([{transcript}],{isFinal})]});if(isFinal)this.onend?.();}
    abort(){this.onerror?.({error:"aborted"});this.onend?.();}
  }});
  await page.goto(pathToFileURL("app.html").href);
  await page.click("#btnLaunchBasic");
  await page.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
  const reset=async()=>await page.evaluate(()=>{
    document.querySelector("#surveyFlow[open]")?.close();
    Plan2D.cancelQuickRoomPreview();VoiceCmd.toggleBar(false);
    ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});
    VoiceCmd.run("Crea stanza 6x4");Plan2D.fitView();
  });
  const result=async()=>await page.evaluate(()=>({
    rooms:ProjectStore.state.rooms.map(r=>({poly:r.poly,area:Utils.computeRoomNetArea(r,ProjectStore.state.walls,[]).netArea,binds:r.edgeBinds})),
    walls:ProjectStore.state.walls.map(w=>({id:w.id,code:w.wallCode,t:w.wallType,L:+Utils.wallVec(w).len.toFixed(3)}))
  }));
  // An incomplete standalone command must not create a default-sized room.
  await page.evaluate(()=>{ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});VoiceCmd.toggleBar(true);});
  for(const command of ["Crea stanza 4 3","Crea stanza quattro metri","Crea stanza"]){
    await page.fill("#cmdInput",command);await page.press("#cmdInput","Enter");
    assert.equal((await result()).rooms.length,0,command);
    assert.equal((await result()).walls.length,0,command);
    assert.equal(await page.inputValue("#cmdInput"),command);
  }
  await page.fill("#cmdInput","Crea stanza 4x3");await page.press("#cmdInput","Enter");
  assert.equal((await result()).rooms[0].area,12);
  assert.equal((await result()).walls.length,4);
  // Actual keyboard command entry; width 9m is adapted to 4m selected wall.
  await reset();
  await page.evaluate(()=>VoiceCmd.toggleBar(true));
  const initial=await result();
  await page.fill("#cmdInput","Aggiungi vano 9x2 su parete 1.2");await page.press("#cmdInput","Enter");
  await page.waitForSelector("#surveyFlow");
  assert.equal(await page.inputValue("#sfSpan"),"4");
  assert.equal(await page.inputValue("#sfDepth"),"2");
  assert.equal((await result()).rooms.length,1);
  await page.click("#sfConfirm");await page.waitForSelector("#surveyFlow",{state:"detached"});
  let r=await result();assert.equal(r.walls.length,7);assert.equal(r.rooms[1].area,8);
  assert.equal(r.walls.find(w=>w.code==="1.2").id,initial.walls.find(w=>w.code==="1.2").id);
  assert.equal(r.walls.filter(w=>w.t==="partition").length,1);
  assert.deepEqual(r.rooms[0].poly,initial.rooms[0].poly);
  // Undo the operation as one transaction.
  await page.evaluate(()=>ProjectStore.undo());
  assert.equal((await result()).rooms.length,1);
  await page.evaluate(()=>VoiceCmd.toggleBar(false));

  // Form with typed depth: placing the preview on a different wall must change width.
  await reset();
  const openButton=page.locator("#bbRoom:visible,#btnQuickRoom:visible").first();
  if(await openButton.count()) await openButton.click();else await page.evaluate(()=>document.querySelector("#btnQuickRoom").click());
  await page.waitForSelector("#modalQuickRoom.open");
  assert.ok(await page.locator("#qrL").isDisabled());
  await page.fill("#qrP","2.5");await page.click("#btnConfirmQuickRoom");
  assert.match(await page.innerText("#qrHudLbl"),/6\.00×2\.50/);
  const target=await page.evaluate(()=>{
    const w=ProjectStore.state.walls.find(w=>w.wallCode==="1.2");
    const q=Plan2D.worldToScreen((w.x1+w.x2)/2,(w.y1+w.y2)/2);
    const bounds=Plan2D.canvas.getBoundingClientRect();return {x:bounds.left+q.x,y:bounds.top+q.y};
  });
  if(device.hasTouch)await page.touchscreen.tap(target.x,target.y);else await page.mouse.click(target.x,target.y);
  assert.match(await page.innerText("#qrHudLbl"),/1\.2.*4\.00×2\.50/);
  assert.equal((await result()).rooms.length,1);
  await page.click("#btnQrFlip");assert.ok(await page.locator("#btnQrConfirm").isDisabled());
  await page.click("#btnQrFlip");assert.ok(await page.locator("#btnQrConfirm").isEnabled());
  await page.click("#btnQrConfirm");
  r=await result();assert.equal(r.walls.length,7);assert.equal(r.rooms[1].area,10);assert.equal(r.walls.filter(w=>w.t==="partition").length,1);
  // Simulated speech recognition uses exact same modal and never creates until reviewed.
  await reset();await page.evaluate(()=>{VoiceCmd.toggleBar(true);VoiceCmd.enableCloudVoice();});
  await page.evaluate(()=>window.testRoomMic.say("aggiungi vano",false));
  assert.equal((await result()).rooms.length,1);
  await page.evaluate(()=>window.testRoomMic.say("aggiungi vano",true));
  await page.waitForSelector("#surveyFlow");
  const w3=await page.evaluate(()=>ProjectStore.state.walls.find(w=>w.wallCode==="1.3").id);
  await page.selectOption("#sfWall",w3);
  assert.equal(await page.inputValue("#sfSpan"),"6");
  await page.fill("#sfDepth","2");assert.equal((await result()).rooms.length,1);
  await page.click("#sfConfirm");await page.waitForSelector("#surveyFlow",{state:"detached"});
  r=await result();assert.equal(r.walls.length,7);assert.equal(r.rooms[1].area,12);assert.equal(r.walls.filter(w=>w.t==="partition").length,1);

  const deepCases=await page.evaluate(()=>{
    const tests=[];const s=()=>ProjectStore.state;
    const run=t=>VoiceCmd.run(t),near=(a,b,tol=.005)=>Math.abs(a-b)<tol;
    const assert=(cond,msg)=>{if(!cond)throw Error(msg);tests.push(msg);};
    const reset=(L=6,P=4)=>{ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});run(`Crea stanza ${L}x${P}`)};
    const get=code=>s().walls.find(w=>w.wallCode===code);
    const area=r=>Utils.computeRoomNetArea(r,s().walls,[]).netArea;
    const poly=r=>JSON.stringify(r.poly);
    const noDuplicate=()=>s().walls.every((a,i)=>s().walls.slice(i+1).every(b=>{
      const av=Utils.wallVec(a),bv=Utils.wallVec(b);
      if(Math.abs(av.ux*bv.ux+av.uy*bv.uy)<.99995)return true;
      const n=(b.x1-a.x1)*av.nx+(b.y1-a.y1)*av.ny;
      if(Math.abs(n)>.002)return true;
      const a1=(b.x1-a.x1)*av.ux+(b.y1-a.y1)*av.uy,a2=(b.x2-a.x1)*av.ux+(b.y2-a.y1)*av.uy;
      return Math.min(av.len,Math.max(a1,a2))-Math.max(0,Math.min(a1,a2))<=.002;
    }));
    for(const n of [1,2,3,4])for(const known of [true,false]){
      reset();let w=get("1."+n),id=w.id;w.thicknessKnown=known;w.thickness=known?.27:.30;
      const before=poly(s().rooms[0]);const a=area(s().rooms[0]);
      const rr=run(`aggiungi vano 9x2 su parete 1.${n}`);
      assert(rr.ok&&s().walls.length===7&&noDuplicate(),"cardinal "+n+" known="+known);
      assert(get("1."+n).id===id&&get("1."+n).wallType==="partition","host id "+n+" known="+known);
      assert(near(get("1."+n).thickness,known?.27:.10),"host thickness "+n+" known="+known);
      assert(poly(s().rooms[0])===before&&near(area(s().rooms[0]),a),"old room unchanged "+n+" known="+known);
      assert(near(area(s().rooms[1]),(n%2?6:4)*2),"new net area "+n+" known="+known);
      const old=JSON.stringify(s().walls);assert(!run(`aggiungi vano 9x2 su parete 1.${n}`).ok&&JSON.stringify(s().walls)===old,"reject overlap "+n+" known="+known);
      ProjectStore.undo();assert(s().walls.length===4&&s().rooms.length===1,"undo "+n+" known="+known);
      ProjectStore.redo();assert(s().walls.length===7&&s().rooms.length===2,"redo "+n+" known="+known);
    }
    reset();const w=get("1.1");run("aggiungi finestra 100x140 su parete 1.1");
    const op=s().openings[0];op.distanceFromStart=4.5;
    const oldOp={id:op.id,d:op.distanceFromStart,width:op.width,height:op.height};
    assert(!ProjectStore.planAdjacentRoom(w.id,{span:4.7,depth:2}).ok,"cut through opening rejected");
    const partial=ProjectStore.addAdjacentRoom(w.id,{span:3,offset:.5,depth:2,rNum:2,code:"VANO 02"});
    assert(partial.ok&&s().rooms.length===2&&s().walls.length===9&&noDuplicate(),"partial segment uses single host segment");
    const newHost=ProjectStore.getWallById(op.hostWallId);const projected=newHost.x1+op.distanceFromStart*Utils.wallVec(newHost).ux;
    assert(op.id===oldOp.id&&near(projected,oldOp.d)&&op.width===oldOp.width&&op.height===oldOp.height,"split preserves opening location and dimensions");
    assert(near(area(s().rooms[1]),6),"partial room area");
    // Attachment on rotated reference line and non-inner fixed line.
    for(const angle of [15,45,99]){
      reset();let w=get("1.2"),id=w.id;w.thicknessKnown=true;w.thickness=.24;
      const t=angle*Math.PI/180,rot=(x,y)=>[+(x*Math.cos(t)-y*Math.sin(t)).toFixed(3),+(x*Math.sin(t)+y*Math.cos(t)).toFixed(3)];
      for(const wall of s().walls){[wall.x1,wall.y1]=rot(wall.x1,wall.y1);[wall.x2,wall.y2]=rot(wall.x2,wall.y2);}
      for(const p of s().rooms[0].poly)[p.x,p.y]=rot(p.x,p.y);
      ProjectStore.bindRoomVerticesToWalls(true);ProjectStore.syncRoomsFromWalls();
      ProjectStore.setWallReferenceLine(id,"center",true);
      const baseline=area(s().rooms[0]),rr=ProjectStore.addAdjacentRoom(id,{depth:2,rNum:2});
      assert(rr.ok&&s().walls.length===7&&noDuplicate(),"rotated fixed axis "+angle+" "+JSON.stringify(rr));
      assert(near(area(s().rooms[0]),baseline,.02)&&near(area(s().rooms[1]),8,.02),"rotated room area "+angle);
    }
    // Multiple rooms and another free boundary on the initial room.
    reset();assert(run("aggiungi vano 6x2 su parete 1.1").ok,"branch room 2");
    assert(run("aggiungi vano 4x2 su parete 1.2").ok,"branch room 3");
    assert(s().rooms.length===3&&s().walls.length===10&&noDuplicate(),"branch wall count");
    return tests;
  });
  assert.deepEqual(errors,[]);
  console.log(device.name,`UI keyboard/form/voice + ${deepCases.length} model checks passed`);
  await page.close();
 }
}finally{await browser.close();}
