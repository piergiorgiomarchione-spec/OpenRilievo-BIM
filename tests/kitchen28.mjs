import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
  for(const width of [390,1280]){
    const p=await browser.newPage({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600});
    const errors=[],requests=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
    await p.addInitScript(()=>{try{localStorage.setItem("or-guide-120","yes")}catch{}});await p.context().setOffline(true);await p.goto(pathToFileURL('app.html').href);
    await p.click('#btnLaunchExpert');await p.evaluate(()=>{document.querySelector('#surveyFlow[open]')?.close();ProjectStore.resetDemo();Plan2D.fitView()});
    const start=await p.evaluate(()=>{const f=ProjectStore.state.furniture.find(x=>x.id==='fu_kitchen');ProjectStore.setSelected({type:'furniture',id:f.id});return f.L});
    await p.locator('#fitKitchen').click();
    const fit=await p.evaluate(()=>{
      const f=ProjectStore.state.furniture.find(x=>x.id==='fu_kitchen'),ms=ProjectStore.getKitchenModules(f),w=ProjectStore.getWallById('w_int_sc'),o=Utils.getWallOffsets(w),v=Utils.wallVec(w);
      const n=(f.x-w.x1)*v.nx+(f.y-w.y1)*v.ny,side=n>=o.dMid?1:-1,face=side===o.sIn?o.dIn:o.dOut;
      const t=ProjectStore.state.furniture.find(x=>x.id==='fu_3');
      // Both renderers' largest chair radius reaches <1.07 m.
      return {len:f.L,widths:ms.map(m=>m.width),types:ms.map(m=>m.type),filler:f.kitchenFiller,faceGap:Math.abs(n-face)-f.P/2,tableY:t.y,tableEdge:t.y+t.L/2+.26+.23}
    });
    console.log(width,'demo',start,fit);
    assert.ok(fit.len>start&&fit.len<=3.40,'demo kitchen must expand along wall');
    assert.ok(Math.abs(fit.widths.reduce((a,b)=>a+b,0)+fit.filler-fit.len)<.00001);
    assert.ok(fit.widths.every(w=>[.3,.45,.6,.9].includes(w)));
    assert.equal(fit.types.filter(t=>t==='hob').length,1);assert.equal(fit.types.filter(t=>t==='sink').length,1);
    assert.ok(fit.faceGap>=0&&fit.faceGap<.02);assert.ok(fit.tableEdge<3.4);
    // Reopen personal device state; filler dimensions are preserved in serialized project import.
    assert.equal(await p.evaluate(async()=>{
      const raw=JSON.stringify(ProjectStore.state),res=await ProjectStore.importProjectJSON(raw,{mode:"copy"});
      const f=ProjectStore.state.furniture.find(x=>x.id==='fu_kitchen');return res.ok&&Math.abs(f.L-(ProjectStore.getKitchenModules(f).reduce((a,b)=>a+b.width,0)+f.kitchenFiller))<.00001
    }),true);
    // User enters furniture via catalogue; structurals remain visible but not selectable or draggable.
    await p.evaluate(()=>{UI.openCatalog('arredi');UI.closeModals()});
    assert.ok(await p.locator('#furnLock28').isVisible());
    const test=await p.evaluate(()=>{
      const st=ProjectStore.state,wall=st.walls[0],opening=st.openings[0],initial=JSON.stringify([st.walls,st.openings]);
      ProjectStore.setSelected({type:'wall',id:wall.id});ProjectStore.moveSelectedDelta(.2,.2);
      ProjectStore.setSelected({type:'opening',id:opening.id});ProjectStore.deleteSelected();
      const f=st.furniture.find(q=>q.id==='fu_3');ProjectStore.setSelected({type:'furniture',id:f.id});
      const old=f.x;ProjectStore.wallMagnet=false;ProjectStore.moveSelectedDelta(.1,0);
      return [ProjectStore.furnitureMode,ProjectStore.wallsLocked,JSON.stringify([st.walls,st.openings])===initial,f.x!==old]
    });
    assert.deepEqual(test,[true,true,true,true]);
    await p.click('[data-tab=view3d]');await p.waitForTimeout(100);assert.ok(await p.locator('#furnLock28').isVisible());
    await p.locator('#furnLock28').click();
    assert.equal(await p.evaluate(()=>ProjectStore.furnitureMode),false);assert.equal(await p.evaluate(()=>ProjectStore.wallsLocked),false);
    assert.equal(await p.evaluate(()=>{const w=ProjectStore.state.walls[0];ProjectStore.setSelected({type:'wall',id:w.id});return ProjectStore.selected.id===w.id}),true);
    // Openings split clear span: kitchen must fill only usable contiguous part.
    const free=await p.evaluate(()=>{
      ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});const st=ProjectStore.state;
      st.walls=[{id:'a',wallCode:'1',x1:0,y1:0,x2:5.12,y2:0,height:2.7,thickness:.3,referenceLine:'outer',innerSide:1,wallType:'external'}];
      st.openings=[{id:'op',kind:'door',hostWallId:'a',distanceFromStart:2.5,width:.9,height:2.1,zElevation:0}];
      st.furniture=[{id:'k',kind:'kitchen',x:1.2,y:.8,L:1.8,P:.6,H:.9,rotDeg:0,modTypes:['sink','hob'],modWidths:[.9,.9],wallCabinets:[true,false]}];ProjectStore.emit('test28');
      const f=st.furniture[0];const ok=ProjectStore.fitKitchenToNearestWall(f.id);
      return {ok,L:f.L,x:f.x,y:f.y,types:f.modTypes,ends:[f.x-f.L/2,f.x+f.L/2],pens:f.wallCabinets}
    });
    console.log(width,'door separation',free);
    assert.ok(free.ok&&free.ends[0]>=-.001&&free.ends[1]<2.5);
    assert.ok(free.L>1.8&&free.L<2.5);assert.ok(free.y>=.61);
    assert.equal(free.types.filter(k=>k==='sink').length,1);assert.equal(free.types.filter(k=>k==='hob').length,1);assert.equal(free.pens[0],true);
    // Structural history cannot be undone by accident while furniture is locked.
    const history=await p.evaluate(()=>{
      ProjectStore.resetEmptyImmediate({roomHeight:2.7,northDeg:0});
      VoiceCmd.run('Disegna stanza 4x3');
      ProjectStore.setFurnitureMode(true);const before=JSON.stringify(ProjectStore.state.walls);ProjectStore.undo();
      const blocked=JSON.stringify(ProjectStore.state.walls)===before;
      ProjectStore.setFurnitureMode(false);ProjectStore.undo();
      return [blocked,ProjectStore.state.walls.length===0];
    });assert.deepEqual(history,[true,true]);
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await p.close();
  }
}finally{await browser.close()}
