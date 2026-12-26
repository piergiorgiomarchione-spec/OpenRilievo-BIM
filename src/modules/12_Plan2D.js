const Plan2D = (() => {
  const canvas = document.getElementById("canvas2D"), ctx = canvas.getContext("2d");
  let cam = { x: 2.6, y: 2.05, scale: 92 }, tool = "select";
  let drawStart = null, arcEndPt = null, hoverSnap = null, dragState = null, rotStartDeg = 0, drawInnerSide = 1, drawWallType = "external", drawRefLine = "inner", chainPts = [];
  let qrPreview = null, northMoveActive = false, northPinMove = false, parapetHoldTimer = null;
  let openingBadges=[], wallBadges=[];
  let roomTargets=[], dimHitBoxes = [], placedLabelRects = [], objActionButtons = [];
  const isWallDrawingTool = (t) => (t === "wall-single" || t === "wall-chain" || t === "wall-arc" || t === "wall-int" || t === "wall-ext" || t === "wall-chain-ext" || t === "wall-chain-int" || t === "wall-parapet" || t === "wall-boundary" || t === "rect-room");
  const getDrawSpec = () => {
    if (tool === "wall-parapet") {
      const ps = Utils.getParapetSpec(Plan2D._parRailingType || "ringhiera");
      return { wallType: "parapet", thickness: ps.thickness, refLine: drawRefLine, height: 1.00, parSpec: ps };
    }
    let wt = drawWallType;
    if (tool === "wall-int" || tool === "wall-chain-int") wt = "partition";
    else if (tool === "wall-ext" || tool === "wall-chain-ext") wt = "external";
    else if (tool === "wall-boundary") wt = "boundary";
    const th = wt === "partition" ? 0.10 : (wt === "boundary" ? 0.15 : 0.30);
    return { wallType: wt, thickness: th, refLine: drawRefLine, height: ProjectStore.state.roomHeight, parSpec: null };
  };
  const collidesLabel = (x, y, w, h) => {
    const r = { x0: x - w/2 - 2, y0: y - h/2 - 2, x1: x + w/2 + 2, y1: y + h/2 + 2 };
    for (const p of placedLabelRects) {
      if (r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0) return true;
    }
    placedLabelRects.push(r);
    return false;
  };
  const patterns = {};
  // BACKGROUND CATASTRAL FLOORPLAN STATE (Ricalco 2D con calibrazione metrica 2 punti)
  const bgPlan = { img: null, dataUrl: null, x: 0, y: 0, mPerPx: 0.01, opacity: 0.48, rotDeg: 0, visible: true, fileName: "", isPdf: false, roi: null, pdfTexts: [], pageW_m: 0.210, pageH_m: 0.297, scaleDenom: null, userCalibrated: false, heightM: null };
  let bgCalibPts = [], bgRoiDrag = null, bgRectPts = null, bgRectDragIdx = -1;

  function resize() {
    const dpr = window.devicePixelRatio || 1, r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }
  let frameRect=null;
  function worldToScreen(wx, wy) { const r = frameRect||canvas.getBoundingClientRect(); return { x: r.width/2 + (wx-cam.x)*cam.scale, y: r.height/2 - (wy-cam.y)*cam.scale }; }
  function screenToWorld(sx, sy) { const r = canvas.getBoundingClientRect(); return { x: cam.x + (sx-r.width/2)/cam.scale, y: cam.y - (sy-r.height/2)/cam.scale }; }
  function fitView() {
    const st = ProjectStore.state;
    const r = canvas.getBoundingClientRect();
    const W = r.width || 390, H = r.height || 600;
    const isMob = W <= 900;
    const isBasic = (typeof document !== "undefined" && document.body && document.body.classList.contains("mode-basic"));
    if (!st.walls.length) { cam.x = 1.6; cam.y = 1.6; cam.scale = isMob ? 62 : 85; render(); return; }
    let minX=1e9, maxX=-1e9, minY=1e9, maxY=-1e9;
    for (const w of st.walls) { minX=Math.min(minX,w.x1,w.x2); maxX=Math.max(maxX,w.x1,w.x2); minY=Math.min(minY,w.y1,w.y2); maxY=Math.max(maxY,w.y1,w.y2); }
    const showAbachi = !isBasic && ProjectStore.isLayerOn("ABACHI_2D");
    let extraX=0;
    if(showAbachi){
      const tb=Schedules.buildInDrawingTables();
      extraX=Math.max(0,tb.x0+Math.max(0,...tb.tables.map(t=>t.cols.reduce((sum,n)=>sum+n,0)))-maxX);
      minY=Math.min(minY,tb.yTop-tb.tables.reduce((sum,t)=>sum+.74+.28*(1+t.rows.length),0));maxY=Math.max(maxY,tb.yTop);
    }
    const hasExtTags = (st.rooms || []).some(rm => rm.poly && rm.poly.length >= 3);
    const topPadWorld = isMob?1.32:hasExtTags ? 2.25 : 1.05;
    const padL = isMob ? 14 : 98;
    const padR = 14;
    const padT = isMob ? 86 : 74;
    const padB = isMob ? 94 : 108;
    const availW = Math.max(140, W - padL - padR);
    const availH = Math.max(140, H - padT - padB);
    const spanX = Math.max(1, (maxX - minX) + (isMob?2.85:2.4) + extraX);
    const spanY = Math.max(1, (maxY - minY) + (isMob?1.32:1.1) + topPadWorld);
    cam.scale = Utils.clamp(Math.min(availW / spanX, availH / spanY), 5, 350);
    const shiftPxX = (padL - padR) * 0.5;
    const shiftPxY = (padT - padB) * 0.5;
    cam.x = (minX + maxX + extraX) / 2 - (shiftPxX / cam.scale);
    cam.y = (minY - (isMob?1.32:1.05) + maxY + topPadWorld) / 2 + (shiftPxY / cam.scale);
    render();
  }
  function getSelectedScreenPos() {
    const sel = ProjectStore.selected, obj = ProjectStore.getSelectedObj(); if (!sel || !obj) return null;
    if (sel.type === "wall") {
      const s1 = worldToScreen(obj.x1, obj.y1), s2 = worldToScreen(obj.x2, obj.y2);
      return { x: (s1.x + s2.x) / 2, y: Math.min(s1.y, s2.y) - 24 };
    }
    if (sel.type === "wall_endpoint") {
      const s = worldToScreen(sel.endIdx===1?obj.x1:obj.x2, sel.endIdx===1?obj.y1:obj.y2);
      return { x: s.x, y: s.y - 18 };
    }
    if (sel.type === "opening") {
      const p = ProjectStore.getHostedWorld(obj), sc = worldToScreen(p.x, p.y);
      const wH = (p.wall ? p.wall.thickness : 0.30) * cam.scale;
      return { x: sc.x, y: sc.y - Math.max(38, wH * 0.8 + 26) };
    }
    if (sel.type === "electrical") {
      const p = ProjectStore.getHostedWorld(obj), sc = worldToScreen(p.x, p.y);
      return { x: sc.x, y: sc.y - 26 };
    }
    if (sel.type === "room_vertex") { const pt = obj.poly && obj.poly[sel.vIdx]; return pt ? worldToScreen(pt.x, pt.y) : null; }
    if (sel.type === "north") { const np = getNorthWorldPos(); return worldToScreen(np.x, np.y); }
    if (sel.type === "bgplan" && bgPlan.img) {
      const r = canvas.getBoundingClientRect();
      return { x: Math.max(150, r.width * 0.52), y: Math.max(146, Math.min(r.height - 34, 152)) };
    }
    if (sel.type === "room") { const m = Utils.roomAnchor(obj); return worldToScreen(m.x,m.y); }
    const rad = (obj.rotDeg || 0) * Math.PI / 180;
    const hYWorld = (Math.abs((obj.L || 0.6) * Math.sin(rad)) + Math.abs((obj.P || 0.6) * Math.cos(rad))) * 0.5;
    const scTop = worldToScreen(obj.x, obj.y + hYWorld);
    return { x: scTop.x, y: scTop.y - 24 };
  }
  function getNorthScreenPos() {
    const r = canvas.getBoundingClientRect();
    const W = r.width || 390, H = r.height || 600;
    const isMob = W <= 900;
    return { x: Math.max(44, W - 36), y: Math.max(82, H - (isMob ? 96 : 46)) };
  }
  function getNorthWorldPos() {
    const sn = getNorthScreenPos();
    return screenToWorld(sn.x, sn.y);
  }
  // R4. Gesto tattile in pianta, relativo al punto di presa anche sulla sigla.
  function slideOpening2D(g,pt) {
    const {op,wall,origin,startPx,scale}=g, st=ProjectStore.state;
    if(!op||!wall||ProjectStore.selected?.type!=="opening"||
      ProjectStore.getSelectedObj()!==op||ProjectStore.getWallById(op.hostWallId)!==wall)return;
    const v=Utils.wallVec(wall);
    const along=(pt.x-startPx.x)*v.ux-(pt.y-startPx.y)*v.uy;
    if(!g.moving&&Math.abs(along)<8)return;
    g.moving=true;
    const span=Utils.getWallClearSpan(wall,st.walls);
    let lo=span.startTrim+.05,hi=v.len-span.endTrim-op.width-.05;
    const z=op.zElevation||0;
    for(const other of st.openings){
      if(other===op||other.hostWallId!==wall.id)continue;
      const oz=other.zElevation||0;
      if(z+op.height<=oz+.0001||oz+other.height<=z+.0001)continue;
      const start=other.distanceFromStart,end=start+other.width;
      if(end<=origin+.0001)lo=Math.max(lo,end);
      else if(start>=origin+op.width-.0001)hi=Math.min(hi,start-op.width);
    }
    if(hi<lo-.000001)return;
    // Riferimento iniziale fisso per evitare accumulo di errori con il magnete.
    let d=origin+along/scale;
    if(ProjectStore.wallMagnet){
      const mid=(lo+hi)/2;
      if(Math.abs(d-mid)<.08)d=mid;
      else d=Math.round(d*20)/20;
    }
    if(Math.abs(along)<.5)d=origin;
    d=Utils.clamp(+d.toFixed(3),lo,hi);
    if(!Number.isFinite(d)||Math.abs(d-op.distanceFromStart)<.00001)return;
    const clash=Utils.hasOpeningTWallClash({...op,distanceFromStart:d},wall,st.walls);
    if(clash){
      if(!g.warned)Utils.toast("Spostamento limitato da una parete trasversale.");
      g.warned=true;
      return;
    }
    if(!g.saved){ProjectStore.snapshot();g.saved=true;}
    op.distanceFromStart=d;
    ProjectStore.emit("move");
  }

  function hitTest2D(wx, wy, activate=true) {
    const st = ProjectStore.state, sel = ProjectStore.selected, tol = 14 / cam.scale;
    if (ProjectStore.multiWallMode) {
      for (const w of st.walls) {
        if (Utils.projectPointOnSegment(wx, wy, w.x1, w.y1, w.x2, w.y2).dist < Math.max(tol * 1.2, w.thickness)) return { type: "wall", id: w.id };
      }
      return null;
    }
    if (!ProjectStore.wallsLocked && sel && (sel.type === "wall" || sel.type === "wall_endpoint")) {
      const sw = ProjectStore.getWallById(sel.id);
      if (sw) {
        if (Math.hypot(wx - sw.x1, wy - sw.y1) < tol * 1.45) return { type: "wall_endpoint", id: sw.id, endIdx: 1 };
        if (Math.hypot(wx - sw.x2, wy - sw.y2) < tol * 1.45) return { type: "wall_endpoint", id: sw.id, endIdx: 2 };
      }
    }
    const pin=worldToScreen(wx,wy),tag=openingBadges.find(b=>Math.hypot(pin.x-b.x,pin.y-b.y)<14);
    if(tag&&!ProjectStore.furnitureMode)return {type:"opening",id:tag.id};
    const wallTag=wallBadges.find(b=>Math.abs(pin.x-b.x)<=b.w/2&&Math.abs(pin.y-b.y)<=9);
    if(wallTag&&!ProjectStore.furnitureMode&&!ProjectStore.wallsLocked)return {type:"wall",id:wallTag.id};
    const sc=worldToScreen(wx,wy),badge=roomTargets.find(b=>Math.abs(sc.x-b.x)<=b.w/2&&Math.abs(sc.y-b.y)<=b.h/2);
    const candidates=[];
    for(const el of st.electrical){
      if(!ProjectStore.isLayerOn(el.layer||'IMPIANTI_LUCE'))continue;
      const p=ProjectStore.getHostedWorld(el),d=el.hostWallId?Utils.getWallMountedOffset(p.wall,el.side,/^caldaia/.test(el.kind)?Math.max(.17,7/cam.scale):.10):0;
      const dx=wx-p.x-p.nx*d,dy=wy-p.y-p.ny*d,dist=Math.hypot(dx,dy);
      if(dist<tol*1.12||el.L&&Math.abs(dx*p.nx+dy*p.ny)<tol&&Math.abs(dx*p.ux+dy*p.uy)<el.L/2)candidates.push({el,dist});
    }
    const nearest=candidates.sort((a,b)=>a.dist-b.dist)[0];
    if(!ProjectStore.furnitureMode&&badge&&(!nearest||!['switch','outlet'].includes(nearest.el.kind)||nearest.dist>tol*.7))return {type:'room',id:badge.id};
    if(nearest)return {type:'electrical',id:nearest.el.id};
    if(!ProjectStore.furnitureMode)for (const op of st.openings) { const p = ProjectStore.getHostedWorld(op),off=p.wall?Utils.getWallOffsets(p.wall).dMid:0; if (Math.hypot(wx-p.x-p.nx*off, wy-p.y-p.ny*off) < Math.max(tol, op.width*0.45)) return { type: "opening", id: op.id }; }
    for (const c of (st.columns || [])) { if (Math.hypot(wx-c.x, wy-c.y) < Math.max(tol, Math.max(c.L,c.P)*0.6)) return { type: "column", id: c.id }; }
    for (const sr of (st.stairs || [])) {
      const rad = -(sr.rotDeg || 0) * Math.PI / 180, dx = wx - sr.x, dy = wy - sr.y;
      if (Math.abs(dx*Math.cos(rad) - dy*Math.sin(rad)) <= sr.L/2 + tol*0.2 && Math.abs(dx*Math.sin(rad) + dy*Math.cos(rad)) <= sr.P/2 + tol*0.2) return { type: "stair", id: sr.id };
    }
    const sortedFu = [...st.furniture].sort((a,b) => (a.kind==="rug"?1:0) - (b.kind==="rug"?1:0));
    for (const f of sortedFu) {
      const rad = -f.rotDeg * Math.PI / 180, dx = wx-f.x, dy = wy-f.y;
      const lx = dx*Math.cos(rad) - dy*Math.sin(rad), ly = dx*Math.sin(rad) + dy*Math.cos(rad);
      if (Math.abs(lx) <= f.L/2 + tol*0.2 && Math.abs(ly) <= f.P/2 + tol*0.2) {
        if (f.kind === "kitchen") {
          const mods = ProjectStore.getKitchenModules(f);
          let hitIdx = 0;
          for (let i = 0; i < mods.length; i++) {
            if (lx >= mods[i].xStart - 0.02 && lx <= mods[i].xStart + mods[i].width + 0.02) { hitIdx = i; break; }
          }
          if(activate)f.activeModIdx = hitIdx;
        } else if (f.kind === "wardrobe") {
          const wDoors = ProjectStore.getWardrobeDoors(f);
          let hitD = 0;
          for (let i = 0; i < wDoors.length; i++) {
            if (lx >= wDoors[i].xStart - 0.02 && lx <= wDoors[i].xStart + wDoors[i].width + 0.02) { hitD = i; break; }
          }
          if(activate)f.activeDoorIdx = hitD;
        }
        return { type: "furniture", id: f.id };
      }
    }
    if(!ProjectStore.furnitureMode)for (const w of st.walls) { if (Utils.projectPointOnSegment(wx, wy, w.x1, w.y1, w.x2, w.y2).dist < Math.max(tol, w.thickness)) return { type: "wall", id: w.id }; }
    if (ProjectStore.isLayerOn("VANI_LOCALI")) {
      for (const rm of (st.rooms || [])) {
        if (rm.poly && Utils.pointInPoly(wx, wy, rm.poly)) return { type: "floor", id: rm.id };
      }
    }
    if (bgPlan.img && bgPlan.visible) {
      const iw = bgPlan.img.naturalWidth || bgPlan.img.width || 1;
      const ih = bgPlan.img.naturalHeight || bgPlan.img.height || 1;
      const hw = (iw * bgPlan.mPerPx) / 2, hh = (ih * bgPlan.mPerPx) / 2;
      const rad = -(bgPlan.rotDeg || 0) * Math.PI / 180;
      const dx = wx - bgPlan.x, dy = wy - bgPlan.y;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return { type: "bgplan", id: "bgplan" };
    }
    return null;
  }
  function metricBar9(rect,scale){
    const actions=document.getElementById("floatingUndoRedo")?.getBoundingClientRect?.();
    const quality=document.getElementById("review12")?.getBoundingClientRect?.();
    const left=rect.left||0,top=rect.top||0;
    const dock=actions?.width>0&&actions.left-left>38&&actions.left-left<rect.width&&actions.top-top>0;
    const right=dock?actions.left-left-7:Math.min(rect.width-6,104);
    const bottom=dock?actions.bottom-top:rect.height-6;
    const qualityTop=quality?.width&&quality.top>top?quality.top-top:bottom-19;
    const xMax=Math.max(16,Math.min(90,right-16));
    // Scegli una lunghezza leggibile senza alterare la proporzione metrica.
    const maxMeters=xMax/scale,decade=10**Math.floor(Math.log10(maxMeters));
    const unit=[1,1.5,2,2.5,3,4,5,6,8].filter(n=>n*decade<=maxMeters+1e-8).pop()||1;
    const meters=Number((unit*decade).toPrecision(6)),width=meters*scale;
    const x=right-width-5;
    const stacked=quality?.width?quality.right-left>x-6:rect.width<=900;
    const y=stacked?Math.min(bottom-9,qualityTop-11):(dock?actions.top-top+actions.height/2+2:bottom-10);
    return {x,y:Math.round(y),width,meters,ratio:Math.max(1,Math.round(3780/scale))};
  }
  function drawUNIDim(x1, y1, x2, y2, off, label, isR, meta = null) {
    if(meta?.kind==="wall_total"){
      const host=ProjectStore.getWallById(meta.wallId);
      if(host)label=String(Utils.fmtDim(ProjectStore.clearWallLength(host),ProjectStore.state.unit)).replace(".",",");
    }
    const dx=x2-x1, dy=y2-y1, len=Math.hypot(dx,dy); if (len<(meta?.active&&meta?.isPartial ? .0001 : .04))return;
    const nx=-dy/len, ny=dx/len, s1=worldToScreen(x1,y1), s2=worldToScreen(x2,y2);
    const sa=worldToScreen(x1+nx*off,y1+ny*off), sb=worldToScreen(x2+nx*off,y2+ny*off);
    // Avvicina le linee esterne ai muri orizzontali solo se resta spazio.
    if(meta?.kind==="wall_total" && Math.abs(sa.y-sb.y)<.01){
      const dir=Math.sign(sa.y-s1.y);
      const edge=placedLabelRects.find(p=>p.control9===(dir<0?"badge2D":"floatingUndoRedo"));
      if(edge && !ProjectStore.state.openings.some(o=>o.hostWallId===meta.wallId)){
        const limit=dir<0?edge.y1+10:edge.y0-10;
        const clearance=(ProjectStore.getWallById(meta.wallId)?.thickness||.3)*cam.scale+10;
        if((sa.y-limit)*dir>0 && (limit-s1.y)*dir>=clearance)sa.y=sb.y=limit;
      }
    }
    const isAct = meta && meta.active;
    if(meta?.kind==='wall_total'){
      const x=(sa.x+sb.x)/2,y=(sa.y+sb.y)/2;
      if(x<12||x>canvas.clientWidth-12||y<12||y>canvas.clientHeight-12)return;
    }
    ctx.save();
    ctx.strokeStyle = isAct ? (meta.isPartial?"#be123c":"#0284c7") : (isR ? "#64748b" : "#555555");
    ctx.lineWidth = isAct ? 1.25 : 0.7;
    ctx.beginPath(); ctx.moveTo(s1.x,s1.y); ctx.lineTo(sa.x,sa.y); ctx.moveTo(s2.x,s2.y); ctx.lineTo(sb.x,sb.y); ctx.moveTo(sa.x,sa.y); ctx.lineTo(sb.x,sb.y); ctx.stroke();
    const ang=Math.atan2(sb.y-sa.y,sb.x-sa.x), tick=4.5; ctx.lineWidth=isAct ? 1.6 : 1.3;
    for (const pt of [sa,sb]) { const a=ang+Math.PI/4; ctx.beginPath(); ctx.moveTo(pt.x-Math.cos(a)*tick,pt.y-Math.sin(a)*tick); ctx.lineTo(pt.x+Math.cos(a)*tick,pt.y+Math.sin(a)*tick); ctx.stroke(); }
    let ta=ang; if(ta>Math.PI/2)ta-=Math.PI; if(ta<=-Math.PI/2)ta+=Math.PI;
    let mx = (sa.x+sb.x)/2, my = (sa.y+sb.y)/2;
    const isPartDim = !!(meta && meta.isPartial);
    if(isPartDim&&isAct)label=String(label).replace(".",",");
    if (isPartDim && !isAct && cam.scale < 34) { ctx.restore(); return; }
    ctx.font = isPartDim
      ? (isAct ? "800 11px ui-monospace, monospace" : "italic 600 8.8px ui-monospace, monospace")
      : (isAct ? "800 11px ui-monospace, monospace" : "700 10.4px ui-monospace, monospace");
    const tw = ctx.measureText(label).width;
    const bw = Math.abs(Math.cos(ta)) * (tw + 8) + Math.abs(Math.sin(ta)) * 13;
    const bh = Math.abs(Math.sin(ta)) * (tw + 8) + Math.abs(Math.cos(ta)) * 13;
    if(meta?.kind==='wall_total'&&(mx<bw/2+4||mx>canvas.clientWidth-bw/2-4||my<bh/2+4||my>canvas.clientHeight-bh/2-4)){ctx.restore();return}
    if (!isAct && collidesLabel(mx, my, bw, bh)) {
      if(meta?.kind!=='wall_total'){ctx.restore();return}
      const span=Math.hypot(sb.x-sa.x,sb.y-sa.y),travel=Math.max(0,(span-tw-20)/2);
      let clear=false;
      for(const q of [.33,-.33,.68,-.68,1,-1]){
        const x=mx+Math.cos(ang)*travel*q,y=my+Math.sin(ang)*travel*q;
        if(!collidesLabel(x,y,bw,bh)){mx=x;my=y;clear=true;break}
      }
      if(!clear){ctx.restore();return}
    }
    if(isPartDim&&isAct){
      const along=Math.hypot(sb.x-sa.x,sb.y-sa.y),shift=Math.max(0,(tw+14-along)/2);
      const dir=meta.kind==="op_sx"?-1:meta.kind==="op_dx"?1:0;
      mx+=Math.cos(ang)*dir*shift;my+=Math.sin(ang)*dir*shift;
      const dx=Math.abs(Math.cos(ta))*(tw/2+6)+Math.abs(Math.sin(ta))*11;
      const dy=Math.abs(Math.sin(ta))*(tw/2+6)+Math.abs(Math.cos(ta))*11;
      mx=Utils.clamp(mx,dx+2,canvas.clientWidth-dx-2);my=Utils.clamp(my,dy+2,canvas.clientHeight-dy-2);
      collidesLabel(mx,my,dx*2,dy*2);
    }
    ctx.translate(mx, my); ctx.rotate(ta);
    ctx.textAlign = "center";
    if (isPartDim) {
      ctx.textBaseline = "middle";
      if (isAct) {
        ctx.fillStyle = "#fff8f8";
        ctx.strokeStyle = "#c11232";ctx.lineWidth=1.5;
        rr(-tw/2-5,-10,tw+10,20,5);ctx.fill();ctx.stroke();
        ctx.fillStyle="#b50725";
        ctx.fillText(label, 0, 0.5);
      } else {
        // Mask the dimension line cleanly so italic partial text sits right in the middle of the line
        ctx.fillStyle = isR ? "#e5e9ef" : "#ffffff";
        ctx.fillRect(-tw/2 - 3, -5.5, tw + 6, 11);
        ctx.fillStyle = isR ? "#334155" : "#222222";
        ctx.fillText(label, 0, 0.5);
      }
      if (meta) dimHitBoxes.push({ cx: mx, cy: my, hw: Math.max(isAct?19:14, tw / 2 + 5), hh: isAct?16:9, ang: ta, label, meta });
    } else {
      ctx.textBaseline = "middle";
      if (isAct) {
        ctx.fillStyle = "rgba(224, 242, 254, 0.96)";
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 1.1;
        rr(-tw/2 - 5, -7.5, tw + 10, 15, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#0369a1";
        ctx.fillText(label, 0, 0.5);
      } else {
        ctx.fillStyle = isR ? "#e5e9ef" : "#ffffff";
        ctx.fillRect(-tw/2 - 3.5, -6.5, tw + 7, 13);
        ctx.fillStyle = isR ? "#0f172a" : "#000000";
        ctx.fillText(label, 0, 0.5);
      }
      if (meta) {
        dimHitBoxes.push({ cx: mx, cy: my, hw: Math.max(20, tw / 2 + 7), hh: 16, ang: ta, label, meta });
      }
    }
    ctx.restore();
  }
  // R5. Il disegno conserva le quote anche in esportazione. Sullo schermo
  // i tre pulsanti HTML seguono gli stessi centri in pixel CSS.
  function syncOpMeasures5(){
    const layer=document.getElementById("opMeasures5");
    if(!layer?.replaceChildren)return;
    const sel=ProjectStore.selected;
    const boxes=sel?.type==="opening"&&!drawStart&&!ProjectStore.multiWallMode&&
      ["select","rect-room","place-room"].includes(tool)&&!OpeningReview.active?
      dimHitBoxes.filter(b=>b.meta?.active&&b.meta.opId===sel.id&&["op_sx","op_width","op_dx"].includes(b.meta.kind)):[];
    const key=JSON.stringify(boxes);
    if(layer._key===key)return;
    layer._key=key;
    layer.replaceChildren(...boxes.map(b=>{
      const btn=document.createElement("button");
      btn.type="button";btn.dataset.measure=b.meta.kind;
      const lbl={op_sx:"Distanza dal primo spigolo",op_width:"Larghezza",op_dx:"Distanza dal secondo spigolo"}[b.meta.kind];
      btn.setAttribute("aria-label",lbl+" "+b.label+" "+ProjectStore.state.unit);
      Object.assign(btn.style,{left:b.cx+"px",top:b.cy+"px",width:Math.max(38,b.hw*2)+"px",transform:"translate(-50%,-50%) rotate("+b.ang+"rad)"});
      btn.onclick=e=>{
        e.stopPropagation();
        if(ProjectStore.selected?.type==="opening"&&ProjectStore.selected.id===b.meta.opId)UI.editDimByMeta(b.meta);
      };
      return btn;
    }));
  }
  function hitDimText(sx, sy) {
    const ordered=dimHitBoxes.slice().reverse().sort((a,b)=>Number(!!b.meta?.active)-Number(!!a.meta?.active)||Math.hypot(a.cx-sx,a.cy-sy)-Math.hypot(b.cx-sx,b.cy-sy));
    for (const b of ordered) {
      const dx = sx - b.cx, dy = sy - b.cy;
      const c = Math.cos(-b.ang), s = Math.sin(-b.ang);
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh) return b;
    }
    return null;
  }
  function rr(x, y, w, h, rad) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x,y,w,h,rad); else ctx.rect(x,y,w,h); }

  function render() {
    if(qrPreview&&(qrPreview.state!==ProjectStore.state||qrPreview.floorId!==ProjectStore.state.activeFloorId)){
      qrPreview=null;document.getElementById("app")?.classList.remove("room-placement-active");
      document.getElementById("quickRoomHud").style.display="none";
    }
    const prev=frameRect;
    try{frameRect=canvas.getBoundingClientRect();return renderPlanFrame()}finally{frameRect=prev}
  }
  function renderPlanFrame() {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
    const needle7=document.getElementById("needlePlan7"),deg7=document.getElementById("degPlan7");
    if(needle7&&deg7){
      const n=Number(ProjectStore.state.northDeg??ProjectStore.state.site?.northDeg??0)||0;
      needle7.style.transform="rotate("+n+"deg)";
      const txt="N "+Number(n.toFixed(1))+"°";if(deg7.textContent!==txt)deg7.textContent=txt;
      document.getElementById("northPlan7")?.setAttribute?.("aria-label","Nord "+Number(n.toFixed(1))+" gradi");
    }
    openingBadges=[]; wallBadges=[]; roomTargets=[]; dimHitBoxes = []; placedLabelRects = []; objActionButtons = [];
    // Le quote generali possono scorrere sulla loro linea se coperte dai comandi.
    for(const id of ["badge2D","floatingUndoRedo","review12"]){
      const el=document.getElementById(id),b=el?.getBoundingClientRect?.();
      if(b?.width&&b.height&&b.right>r.left&&b.bottom>r.top)placedLabelRects.push({control9:id,x0:b.left-r.left-2,y0:b.top-r.top-2,x1:b.right-r.left+2,y1:b.bottom-r.top+2});
    }
    const metric9=metricBar9(r,cam.scale);
    placedLabelRects.push({x0:metric9.x-6,x1:metric9.x+metric9.width+6,y0:metric9.y-14,y1:metric9.y+9});
    const st = ProjectStore.state, sel = ProjectStore.selected, isR = ProjectStore.renderStyle === "render";

    ctx.clearRect(0, 0, r.width, r.height);
    // Light technical white sheet in Pure 2D CAD mode; soft studio grey in 2.5D Render mode
    ctx.fillStyle = isR ? "#e5e9ef" : "#ffffff";
    ctx.fillRect(0, 0, r.width, r.height);

    // Subtle CAD technical grid in Pure 2D mode
    if (!isR) {
      ctx.save();
      ctx.strokeStyle = "rgba(91,124,150,.13)";
      ctx.lineWidth = 0.6;
      const step = cam.scale * 0.5;
      if (step >= 12) {
        const o = worldToScreen(0, 0);
        for (let x = ((o.x % step) + step) % step; x < r.width; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, r.height); ctx.stroke(); }
        for (let y = ((o.y % step) + step) % step; y < r.height; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(r.width, y); ctx.stroke(); }
      }
      ctx.restore();
    }

    // BACKGROUND CATASTRAL FLOORPLAN UNDERLAY (Sfondo Planimetria Catastale)
    if (bgPlan.img && bgPlan.visible) {
      const bw = (bgPlan.img.naturalWidth || bgPlan.img.width) * bgPlan.mPerPx * cam.scale;
      const bh = (bgPlan.img.naturalHeight || bgPlan.img.height) * bgPlan.mPerPx * cam.scale;
      const scBg = worldToScreen(bgPlan.x, bgPlan.y);
      ctx.save();
      ctx.globalAlpha = Utils.clamp(bgPlan.opacity, 0.05, 1.0);
      ctx.translate(scBg.x, scBg.y);
      ctx.rotate(-(bgPlan.rotDeg || 0) * Math.PI / 180);
      ctx.drawImage(bgPlan.img, -bw / 2, -bh / 2, bw, bh);
      if (tool === "bg-move") {
        ctx.globalAlpha = 0.9; ctx.strokeStyle = "#a855f7"; ctx.lineWidth = 2; ctx.setLineDash([8, 5]);
        ctx.strokeRect(-bw / 2, -bh / 2, bw, bh); ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // NON-EDITABLE DXF 2D UNDERLAY SHEET (original CAD lines: montacarichi X, scale, finestre, ecc.)
    if (ProjectStore.dxfUnderlay && ProjectStore.dxfUnderlay.segs && ProjectStore.dxfUnderlay.segs.length) {
      const ul = ProjectStore.dxfUnderlay;
      ctx.save();
      ctx.strokeStyle = isR ? "rgba(71, 85, 105, 0.36)" : "rgba(100, 116, 139, 0.42)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (const s of ul.segs) {
        const a = worldToScreen(s[0], s[1]), b = worldToScreen(s[2], s[3]);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      if (ul.arcs && ul.arcs.length) {
        ctx.strokeStyle = "rgba(217, 119, 6, 0.42)";
        for (const ar of ul.arcs) {
          const sc = worldToScreen(ar[0], ar[1]);
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, ar[2] * cam.scale, -ar[4] * Math.PI / 180, -ar[3] * Math.PI / 180, false);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Floor filled per EACH Room Polygon with its own procedural material!
    const roomPolys = (st.rooms && st.rooms.length) ? st.rooms.filter(rm => rm.poly && rm.poly.length >= 3) : [];
    for (const rm of roomPolys) {
      ctx.save(); ctx.beginPath();
      rm.poly.forEach((pt, i) => { const p = worldToScreen(pt.x, pt.y); if (i===0) ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y); });
      ctx.closePath();
      const keyMat=Textures.resolveKey(rm.floorMat||"parquet");
      const matPat=isR&&(patterns[keyMat]??=ctx.createPattern(Textures.getMaterial(keyMat).canvas,"repeat"));
      if (isR && matPat) {
        ctx.save(); ctx.clip();
        const o = worldToScreen(0,0); ctx.translate(o.x, o.y); ctx.scale(cam.scale/180, cam.scale/180);
        ctx.fillStyle=matPat;
        const unit10=180/cam.scale;
        ctx.fillRect((-o.x-1)*unit10,(-o.y-1)*unit10,(r.width+2)*unit10,(r.height+2)*unit10);ctx.restore();
        if (ProjectStore.shadowsOn) {
          ctx.save(); ctx.clip();
          const sDir = ProjectStore.getShadowDir();
          const shDist = 0.26 * cam.scale;
          const sunDx = sDir.dx * shDist, sunDy = sDir.dy * shDist;
          for (const w of st.walls) {
            const hMul = w.wallType === "parapet" ? 0.42 : 1.0;
            const ddx = sunDx * hMul, ddy = sunDy * hMul;
            const s1 = worldToScreen(w.x1, w.y1), s2 = worldToScreen(w.x2, w.y2);
            const mx = (s1.x + s2.x) / 2, my = (s1.y + s2.y) / 2;
            const grad = ctx.createLinearGradient(mx, my, mx + ddx, my + ddy);
            grad.addColorStop(0, "rgba(15, 23, 42, 0.13)");
            grad.addColorStop(0.55, "rgba(15, 23, 42, 0.05)");
            grad.addColorStop(1, "rgba(15, 23, 42, 0.0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(s1.x, s1.y); ctx.lineTo(s2.x, s2.y);
            ctx.lineTo(s2.x + ddx, s2.y + ddy); ctx.lineTo(s1.x + ddx, s1.y + ddy);
            ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        }
      } else {
        ctx.fillStyle = (bgPlan.img && bgPlan.visible) ? "rgba(250,251,252,0.26)" : "#fff"; ctx.fill();
        const isTiled = rm.floorMat === "gres" || rm.floorMat === "ceramica" || rm.floorMat === "cotto" || /bagn|balcon|terraz|loggi|estern/i.test((rm.use || "") + " " + (rm.code || ""));
        if (isTiled && cam.scale >= 18) {
          ctx.save(); ctx.clip();
          let rMinX = 1e9, rMaxX = -1e9, rMinY = 1e9, rMaxY = -1e9;
          for (const pt of rm.poly) { rMinX = Math.min(rMinX, pt.x); rMaxX = Math.max(rMaxX, pt.x); rMinY = Math.min(rMinY, pt.y); rMaxY = Math.max(rMaxY, pt.y); }
          ctx.strokeStyle = "rgba(90,90,90,.18)";
          ctx.lineWidth = 0.65;
          const tile = 0.25;
          for (let tx = Math.floor(rMinX / tile) * tile; tx <= rMaxX + 0.001; tx += tile) {
            const pA = worldToScreen(tx, rMinY), pB = worldToScreen(tx, rMaxY);
            ctx.beginPath(); ctx.moveTo(pA.x, pA.y); ctx.lineTo(pB.x, pB.y); ctx.stroke();
          }
          for (let ty = Math.floor(rMinY / tile) * tile; ty <= rMaxY + 0.001; ty += tile) {
            const pA = worldToScreen(rMinX, ty), pB = worldToScreen(rMaxX, ty);
            ctx.beginPath(); ctx.moveTo(pA.x, pA.y); ctx.lineTo(pB.x, pB.y); ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // FURNITURE (with Dining Tableware: plates, cutlery, glasses & centerpiece!)
    if (ProjectStore.isLayerOn("ARREDI")) {
      const sortedFu = [...st.furniture].sort((a,b) => (a.kind==="rug"?-1:0) - (b.kind==="rug"?-1:0));
      for (const f of sortedFu) {
        const isSel = sel && sel.type === "furniture" && sel.id === f.id;
        const sc = worldToScreen(f.x, f.y), pw = f.L * cam.scale, pd = f.P * cam.scale;
        ctx.save(); ctx.translate(sc.x, sc.y); ctx.rotate(-f.rotDeg * Math.PI / 180);
        if (isR && ProjectStore.shadowsOn && f.kind !== "rug") {
          const sDir = ProjectStore.getShadowDir();
          const hFac = Utils.clamp((f.H || 0.75) * 4.5, 2, 7);
          ctx.shadowColor = "rgba(15, 23, 42, 0.09)";
          ctx.shadowBlur = hFac * 1.1;
          ctx.shadowOffsetX = sDir.dx * hFac * 0.55;
          ctx.shadowOffsetY = sDir.dy * hFac * 0.55;
        }
        ctx.strokeStyle = isSel ? "#0ea5e9" : "#393e44";
        ctx.lineWidth = isSel ? 1.8 : ProjectStore.getLayerPx("ARREDI", 6.5);

        if (f.kind === "rug") {
          ctx.fillStyle = isSel ? "rgba(56,189,248,0.22)" : (isR ? "rgba(241,237,228,0.88)" : "rgba(148,163,184,0.10)");
          rr(-pw/2,-pd/2,pw,pd,4); ctx.fill(); ctx.stroke();
        } else if (f.kind === "sofa") {
          const upholstery=({"1p":"#c87955","2p":"#4f8887","isola":"#85936e"})[f.variant]||"#627e9c";
          ctx.fillStyle = isSel ? "rgba(56,189,248,0.22)" : (isR ? upholstery : "rgba(255,255,255,0.65)");
          const mainD = (f.variant === "isola" || f.variant === "pouf") ? pd * 0.58 : pd;
          rr(-pw/2, -pd/2, pw, mainD, 7); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
          const armW = Math.max(6, pw * 0.11);
          const backH = mainD * 0.25;
          const nSeats = f.variant === "1p" ? 1 : (f.variant === "2p" ? 2 : 3);
          const innerW = pw - armW * 2;
          // Backrest + seat divisions
          ctx.fillStyle = isR ? upholstery : "rgba(241,245,249,0.5)";
          rr(-pw/2 + armW, -pd/2 + 2, innerW, backH, 4); ctx.fill(); ctx.stroke();
          // Left & Right Armrests
          rr(-pw/2 + 2, -pd/2 + 2, armW - 2, mainD - 4, 4); ctx.fill(); ctx.stroke();
          rr(pw/2 - armW, -pd/2 + 2, armW - 2, mainD - 4, 4); ctx.fill(); ctx.stroke();
          // Individual Seat Cushions & Backrest Dividers
          ctx.fillStyle = isR ? upholstery : "rgba(148,163,184,0.22)";
          const cw = innerW / nSeats;
          for (let i = 0; i < nSeats; i++) {
            const cx0 = -pw/2 + armW + i * cw;
            rr(cx0 + 1.5, -pd/2 + backH + 2, cw - 3, mainD - backH - 5, 5); ctx.fill(); ctx.stroke();
            if (i > 0) { ctx.beginPath(); ctx.moveTo(cx0, -pd/2 + 2); ctx.lineTo(cx0, -pd/2 + backH + 2); ctx.stroke(); }
          }
          if (f.variant === "isola") { ctx.fillStyle = isR ? "#f1f3f5" : "rgba(148,163,184,0.25)"; const pxI = f.mirrorX ? (-pw*0.48) : (pw*0.14); rr(pxI, -pd/2+backH+2, pw*0.34, pd-backH-5, 6); ctx.fill(); ctx.stroke(); }
          else if (f.variant === "pouf") { ctx.fillStyle = isR ? "#f1f3f5" : "rgba(148,163,184,0.25)"; rr(-pw*0.20, pd/2-pd*0.32, pw*0.40, pd*0.30, 5); ctx.fill(); ctx.stroke(); }
        } else if (f.kind === "table") {
          const isRound = f.variant === "round_110" || f.variant === "coffee_80";
          const isOval = f.variant === "oval_180";
          const nCh = f.hasChairs ? Utils.clamp(f.chairCount !== undefined ? f.chairCount : (isRound ? 3 : 4), 0, 4) : 0;
          const chW = 0.40 * cam.scale, chD = 0.36 * cam.scale;
          let posList = [], settingList = [];
          if (nCh > 0) {
            if (isRound) {
              const radC = pw / 2 + chD * 0.42, radS = Math.max(pw * 0.22, pw / 2 - 0.20 * cam.scale);
              for (let ci = 0; ci < nCh; ci++) {
                const a = -Math.PI / 2 + (ci * Math.PI * 2) / nCh;
                posList.push([Math.cos(a) * radC, Math.sin(a) * radC, a + Math.PI / 2]);
                settingList.push([Math.cos(a) * radS, Math.sin(a) * radS, a + Math.PI / 2]);
              }
            } else if (f.variant === "sq_90") {
              const sqC = [[0,-pd/2-chD*0.42,0],[0,pd/2+chD*0.42,Math.PI],[-pw/2-chD*0.42,0,-Math.PI/2],[pw/2+chD*0.42,0,Math.PI/2]];
              const sqS = [[0,-pd*0.26,0],[0,pd*0.26,Math.PI],[-pw*0.26,0,-Math.PI/2],[pw*0.26,0,Math.PI/2]];
              posList = sqC.slice(0, nCh); settingList = sqS.slice(0, nCh);
            } else {
              const rcC = [[-pw*0.24,-pd/2-chD*0.42,0],[pw*0.24,-pd/2-chD*0.42,0],[-pw*0.24,pd/2+chD*0.42,Math.PI],[pw*0.24,pd/2+chD*0.42,Math.PI]];
              const rcS = [[-pw*0.24,-pd*0.28,0],[pw*0.24,-pd*0.28,0],[-pw*0.24,pd*0.28,Math.PI],[pw*0.24,pd*0.28,Math.PI]];
              posList = rcC.slice(0, nCh); settingList = rcS.slice(0, nCh);
            }
            ctx.save(); ctx.shadowColor = "transparent";
            ctx.fillStyle = isR ? "#e2e8f0" : "rgba(241,245,249,0.85)";
            ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.85;
            for (const [cx, cy, ang] of posList) {
              ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
              rr(-chW/2, -chD/2, chW, chD, 3); ctx.fill(); ctx.stroke();
              ctx.fillStyle = isR ? "#94a3b8" : "#cbd5e1"; ctx.fillRect(-chW/2, -chD/2, chW, chD*0.24);
              ctx.restore();
            }
            ctx.restore();
          }
          ctx.fillStyle = isR ? (isRound ? "#8fa89b" : "#c29b72") : "rgba(255,255,255,0.78)";
          if (isRound || isOval) { ctx.beginPath(); ctx.ellipse(0,0,pw/2,pd/2,0,0,Math.PI*2); ctx.fill(); ctx.stroke(); }
          else { rr(-pw/2,-pd/2,pw,pd,4); ctx.fill(); ctx.stroke(); }
          ctx.shadowColor = "transparent";
          // TABLEWARE ACCESSORIES (ON/OFF): plates, cutlery & glasses at every chair + center bottle!
          if (f.tableware) {
            ctx.save();
            // Centerpiece bottle (dark emerald bottle + cork)
            const bR = Math.max(3, 0.046 * cam.scale);
            ctx.fillStyle = "#14532d"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.9;
            ctx.beginPath(); ctx.arc(0, 0, bR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.arc(0, 0, bR * 0.38, 0, Math.PI * 2); ctx.fill();
            // Place settings (plate, fork, knife, glass) per seat
            const plR = Math.max(4, 0.11 * cam.scale), glR = Math.max(2, 0.032 * cam.scale);
            for (const [sx, sy, ang] of settingList) {
              ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
              ctx.fillStyle = "#ffffff"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.85;
              ctx.beginPath(); ctx.arc(0, 0, plR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              ctx.strokeStyle = "rgba(148,163,184,0.7)"; ctx.lineWidth = 0.55;
              ctx.beginPath(); ctx.arc(0, 0, plR * 0.65, 0, Math.PI * 2); ctx.stroke();
              // Fork (left) & Knife (right)
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.0;
              ctx.beginPath(); ctx.moveTo(-plR - 3, -plR * 0.75); ctx.lineTo(-plR - 3, plR * 0.75); ctx.stroke();
              ctx.beginPath(); ctx.moveTo( plR + 3, -plR * 0.75); ctx.lineTo( plR + 3, plR * 0.75); ctx.stroke();
              // Glass (top-right relative to diner)
              ctx.fillStyle = "rgba(186, 230, 253, 0.85)"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.75;
              ctx.beginPath(); ctx.arc(plR * 0.82, plR * 0.88, glR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              ctx.restore();
            }
            ctx.restore();
          }
        } else if (f.kind === "bed") {
          for(const d of [-1,1])if(f.nightstands==="both"||f.nightstands===(d<0?"sx":"dx")){
            ctx.save();ctx.translate(d*(pw/2+.24*cam.scale),-pd/2+.23*cam.scale);
            ctx.fillStyle=isR?"#b09476":"#fafafa";rr(-.21*cam.scale,-.20*cam.scale,.42*cam.scale,.40*cam.scale,2);
            ctx.fill();ctx.stroke();ctx.fillStyle="#fff6de";ctx.beginPath();ctx.arc(0,0,.088*cam.scale,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore()
          }
          ctx.fillStyle = isR ? "#f8fafc" : "rgba(148,163,184,0.22)"; rr(-pw/2,-pd/2,pw,pd,5); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
          ctx.fillStyle = isR ? "#b08968" : "#696969"; rr(-pw/2,-pd/2,pw,pd*0.09,2); ctx.fill();
          ctx.fillStyle = isR ? "#e2e8f0" : "rgba(255,255,255,0.2)";
          if (f.variant === "single" || f.variant === "bunk") {
            rr(-pw*0.36,-pd*0.38,pw*0.72,pd*0.18,4); ctx.fill(); ctx.stroke();
            if (f.variant === "bunk") {
              // Bunk bed ladder & upper rail indicator
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.4;
              ctx.strokeRect(-pw/2+2, -pd/2+2, pw-4, pd-4);
              ctx.fillStyle = "#475569"; ctx.font = "700 7.5px ui-monospace, monospace"; ctx.textAlign = "center";
              ctx.fillText("CASTELLO", 0, pd*0.16);
              ctx.fillRect(pw/2-3, -pd*0.12, 5, pd*0.28);
            }
          } else {
            rr(-pw*0.42,-pd*0.38,pw*0.38,pd*0.18,4); ctx.fill(); ctx.stroke();
            rr(pw*0.04,-pd*0.38,pw*0.38,pd*0.18,4); ctx.fill(); ctx.stroke();
          }
        } else if (f.kind === "wardrobe") {
          ctx.fillStyle = isR ? "#e5e7eb" : "rgba(148,163,184,0.20)"; rr(-pw/2,-pd/2,pw,pd,2); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
          const wDoors = ProjectStore.getWardrobeDoors(f);
          const actD = Utils.clamp(typeof f.activeDoorIdx === "number" ? f.activeDoorIdx : 0, 0, Math.max(0, wDoors.length - 1));
          const isSlide = f.doorType === "scorrevole";
          wDoors.forEach((dr, i) => {
            const x0 = dr.xStart * cam.scale, mw = dr.width * cam.scale, x1 = x0 + mw;
            const isActD = isSel && i === actD;
            if (isActD) {
              ctx.save(); ctx.fillStyle = "rgba(14,165,233,0.22)"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.6;
              ctx.fillRect(x0 + 0.5, -pd/2 + 0.5, mw - 1, pd - 1); ctx.strokeRect(x0 + 0.5, -pd/2 + 0.5, mw - 1, pd - 1); ctx.restore();
            }
            ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.9;
            if (i > 0) { ctx.beginPath(); ctx.moveTo(x0, -pd/2); ctx.lineTo(x0, pd/2); ctx.stroke(); }
            ctx.beginPath();
            ctx.moveTo(x0 + 2, -pd/2 + 2); ctx.lineTo(x1 - 2, pd/2 - 2);
            ctx.moveTo(x1 - 2, -pd/2 + 2); ctx.lineTo(x0 + 2, pd/2 - 2);
            ctx.stroke();
            if (isSel && cam.scale >= 34) {
              ctx.fillStyle = isActD ? "#0369a1" : "#333333"; ctx.font = "800 7.5px ui-monospace, monospace";
              ctx.textAlign = "center"; ctx.textBaseline = "middle";
              ctx.fillText(String(Math.round(dr.width * 100)), (x0 + x1) / 2, 0);
            }
          });
          if (isSlide) {
            ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.6;
            wDoors.forEach((dr, i) => {
              const x0 = dr.xStart * cam.scale + 3, x1 = (dr.xStart + dr.width) * cam.scale - 3, yOff = (i % 2 === 0) ? pd/2 - 3 : pd/2 - 7;
              ctx.beginPath(); ctx.moveTo(x0, yOff); ctx.lineTo(x1, yOff); ctx.stroke();
            });
          } else {
            ctx.save(); ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.9; ctx.setLineDash([4, 3]);
            wDoors.forEach((dr, i) => {
              const x0 = dr.xStart * cam.scale, mw = dr.width * cam.scale, x1 = x0 + mw;
              const hingeLeft = (i % 2 === 0), hx = hingeLeft ? x0 : x1, leafR = mw * 0.92;
              ctx.beginPath(); ctx.moveTo(hx, pd/2); ctx.lineTo(hx, pd/2 + leafR); ctx.stroke();
              ctx.beginPath();
              if (hingeLeft) ctx.arc(hx, pd/2, leafR, 0, Math.PI / 2, false);
              else ctx.arc(hx, pd/2, leafR, Math.PI / 2, Math.PI, false);
              ctx.stroke();
            });
            ctx.restore();
          }
          if (isSel) {
            const radW = (f.rotDeg || 0) * Math.PI / 180, cwR = Math.cos(radW), swR = Math.sin(radW);
            const offW = f.L / 2 + Math.max(0.24, 18 / cam.scale);
            for (const [sideK, sgn] of [["sx", -1], ["dx", 1]]) {
              const bx = f.x + cwR * sgn * offW, by = f.y + swR * sgn * offW;
              const sb = worldToScreen(bx, by);
              if(wDoors.length>1)objActionButtons.push({x:sb.x+swR*29,y:sb.y+cwR*29,r:12,kind:"ward_remove",fuId:f.id,index:sgn<0?0:wDoors.length-1,symbol:"−",color:"#bc3333",title:"Elimina anta"});
              objActionButtons.push({ x: sb.x, y: sb.y, r: 12, kind: "ward_add", fuId: f.id, side: sideK, symbol: "+", color: "#16a34a", title: "Aggiungi Anta" });
            }
          }
        } else if (f.kind === "wc") {
          ctx.fillStyle = "#ffffff"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = isSel ? 1.8 : 1.1;
          const wt = f.wcType || "cassetta";
          if (wt === "cassetta") {
            // Back cistern box + bowl
            rr(-pw*0.48, -pd/2, pw*0.96, pd*0.26, 3); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
            ctx.beginPath(); ctx.ellipse(0, pd*0.10, pw*0.44, pd*0.40, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
          } else {
            // Filo muro (flush back) or Sospeso (dashed shadow line at wall)
            ctx.beginPath();
            ctx.moveTo(-pw*0.46, -pd/2); ctx.lineTo(pw*0.46, -pd/2);
            ctx.lineTo(pw*0.46, pd*0.05); ctx.quadraticCurveTo(pw*0.46, pd/2, 0, pd/2);
            ctx.quadraticCurveTo(-pw*0.46, pd/2, -pw*0.46, pd*0.05); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
            if (wt === "sospeso") { ctx.setLineDash([3,2]); ctx.beginPath(); ctx.moveTo(-pw*0.46, -pd/2+3); ctx.lineTo(pw*0.46, -pd/2+3); ctx.stroke(); ctx.setLineDash([]); }
            // Dashed rectangular concealed cistern embedded inside the wall behind WC
            ctx.save(); ctx.setLineDash([3,2]); ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.0;
            const cW = Math.max(pw * 1.15, 0.42 * cam.scale), cD = Math.max(5, 0.09 * cam.scale);
            ctx.strokeRect(-cW/2, -pd/2 - cD - 1, cW, cD);
            ctx.restore();
          }
          ctx.beginPath(); ctx.ellipse(0, pd*0.10, pw*0.26, pd*0.22, 0, 0, Math.PI*2); ctx.stroke();
        } else if (f.kind === "bidet") {
          ctx.fillStyle = "#ffffff"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = isSel ? 1.8 : 1.1;
          ctx.beginPath();
          ctx.moveTo(-pw*0.46, -pd/2); ctx.lineTo(pw*0.46, -pd/2);
          ctx.lineTo(pw*0.46, pd*0.05); ctx.quadraticCurveTo(pw*0.46, pd/2, 0, pd/2);
          ctx.quadraticCurveTo(-pw*0.46, pd/2, -pw*0.46, pd*0.05); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
          ctx.beginPath(); ctx.ellipse(0, pd*0.08, pw*0.28, pd*0.24, 0, 0, Math.PI*2); ctx.stroke();
          ctx.fillStyle = "#64748b"; ctx.beginPath(); ctx.arc(0, -pd*0.32, Math.max(2, pw*0.08), 0, Math.PI*2); ctx.fill();
          if (f.bidetType === "sospeso") { ctx.setLineDash([3,2]); ctx.beginPath(); ctx.moveTo(-pw*0.46, -pd/2+3); ctx.lineTo(pw*0.46, -pd/2+3); ctx.stroke(); ctx.setLineDash([]); }
        } else if (f.kind === "sink") {
          ctx.fillStyle = "#ffffff"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = isSel ? 1.8 : 1.1;
          if (f.sinkShape === "round") {
            const rad = Math.min(pw, pd) / 2;
            rr(-pw/2,-pd/2,pw,pd,rad*.48);ctx.fill();ctx.stroke();ctx.shadowColor="transparent";
            ctx.fillStyle = isR ? "#f1f5f9" : "#ffffff";
            rr(-pw*.4,-pd*.27,pw*.8,pd*.64,rad*.43);ctx.fill();ctx.stroke();
            ctx.fillStyle = "#475569"; ctx.beginPath(); ctx.arc(0, -rad*0.68, Math.max(2.2, rad*0.13), 0, Math.PI*2); ctx.fill();
            ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = Math.max(1.8, rad*0.10);
            ctx.beginPath(); ctx.moveTo(0, -rad*0.68); ctx.lineTo(0, -rad*0.28); ctx.stroke();
            ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(0, rad*0.12, Math.max(2, rad*0.11), 0, Math.PI*2); ctx.stroke();
          } else {
            rr(-pw/2, -pd/2, pw, pd, 4); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
            rr(-pw*0.38, -pd*0.24, pw*0.76, pd*0.62, 4); ctx.stroke();
            ctx.fillStyle = "#64748b"; ctx.beginPath(); ctx.arc(0, -pd*0.34, Math.max(2, pw*0.05), 0, Math.PI*2); ctx.fill();
            ctx.beginPath(); ctx.arc(0, pd*0.08, Math.max(2, pw*0.045), 0, Math.PI*2); ctx.stroke();
          }
          if (f.sinkPedestal === "colonna" || f.sinkPedestal === "semicolonna") {
            ctx.setLineDash([2,2]); ctx.strokeStyle = "rgba(100,116,139,0.55)"; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.arc(0, -pd*0.05, Math.min(pw,pd)*0.18, 0, Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
          }
        } else if (f.kind === "kitchen") {
          ctx.fillStyle = isR ? "#f1f5f9" : "#ffffff"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = isSel ? 1.8 : 1.1;
          rr(-pw/2, -pd/2, pw, pd, 2); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
          const mods = ProjectStore.getKitchenModules(f);
          const fillerPx=(Number(f.kitchenFiller)||0)*cam.scale/2;
          if(fillerPx>.01){ctx.save();ctx.fillStyle="#cbd5e1";ctx.strokeStyle="#64748b";ctx.lineWidth=.8;
            for(const x of [-pw/2,pw/2-fillerPx]){ctx.fillRect(x,-pd/2,fillerPx,pd);ctx.strokeRect(x,-pd/2,fillerPx,pd)}
            ctx.restore();}
          const actIdx = typeof f.activeModIdx === "number" ? f.activeModIdx : 0;
          mods.forEach((mod, mi) => {
            const mw = mod.width * cam.scale;
            const x0 = mod.xStart * cam.scale;
            const mcx = x0 + mw / 2;
            const isActM = isSel && mi === actIdx;
            if (isActM) {
              ctx.save();
              ctx.fillStyle = "rgba(14, 165, 233, 0.22)";
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.6;
              ctx.fillRect(x0 + 0.5, -pd/2 + 0.5, mw - 1, pd - 1);
              ctx.strokeRect(x0 + 0.5, -pd/2 + 0.5, mw - 1, pd - 1);
              ctx.restore();
            }
            if (mi > 0) {
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.95;
              ctx.beginPath(); ctx.moveTo(x0, -pd/2); ctx.lineTo(x0, pd/2); ctx.stroke();
            }
            if (mod.type === "sink") {
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.05;
              rr(mcx - mw*0.36, -pd*0.34, mw*0.72, pd*0.68, 3); ctx.stroke();
              ctx.beginPath(); ctx.arc(mcx, 0, Math.max(2.2, mw*0.07), 0, Math.PI*2); ctx.stroke();
            } else if (mod.type === "hob") {
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.05;
              rr(mcx - mw*0.38, -pd*0.36, mw*0.76, pd*0.72, 2); ctx.stroke();
              for (const [bx, by] of [[-0.18,-0.16],[0.18,-0.16],[-0.18,0.16],[0.18,0.16]]) {
                ctx.beginPath(); ctx.arc(mcx + mw*bx, pd*by, Math.max(2.2, Math.min(mw,pd)*0.11), 0, Math.PI*2); ctx.stroke();
              }
            } else if (mod.type === "fridge") {
              ctx.fillStyle = isR ? "rgba(186,230,253,0.45)" : "rgba(224,242,254,0.65)";
              ctx.fillRect(x0 + 1.5, -pd/2 + 1.5, mw - 3, pd - 3);
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.05;
              ctx.beginPath(); ctx.moveTo(x0 + 3, -pd/2 + 3); ctx.lineTo(x0 + mw - 3, pd/2 - 3);
              ctx.moveTo(x0 + mw - 3, -pd/2 + 3); ctx.lineTo(x0 + 3, pd/2 - 3); ctx.stroke();
              ctx.fillStyle = "#0369a1"; ctx.font = "800 7.2px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
              ctx.fillText("FR 210", mcx, -2);
            } else if (mod.type === "oven") {
              ctx.fillStyle = isR ? "rgba(254,215,170,0.48)" : "rgba(255,237,213,0.7)";
              ctx.fillRect(x0 + 1.5, -pd/2 + 1.5, mw - 3, pd - 3);
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.1;
              rr(mcx - mw*0.36, -pd*0.30, mw*0.72, pd*0.56, 2); ctx.stroke();
              ctx.fillStyle = "#9a3412"; ctx.font = "800 7.2px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
              ctx.fillText("FO 210", mcx, -2);
            } else if (mod.type === "dishwasher") {
              ctx.fillStyle = isR ? "rgba(226,232,240,0.55)" : "rgba(241,245,249,0.75)";
              ctx.fillRect(x0 + 1.5, -pd/2 + 1.5, mw - 3, pd - 3);
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.9; ctx.setLineDash([3, 2]);
              ctx.beginPath(); ctx.moveTo(x0 + 3, pd/2 - 3); ctx.lineTo(mcx, -pd/2 + 4); ctx.lineTo(x0 + mw - 3, pd/2 - 3); ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = "#334155"; ctx.font = "800 7.0px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
              ctx.fillText("DW", mcx, -1);
            }
            const hasCab = !!(Array.isArray(f.wallCabinets) && f.wallCabinets[mi] && mod.type!=="hob" && mod.type !== "fridge" && mod.type !== "oven");
            if (hasCab) {
              const cabD = Math.min(pd * 0.62, 0.35 * cam.scale);
              ctx.save();
              ctx.fillStyle = "rgba(14, 165, 233, 0.16)";
              ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.1; ctx.setLineDash([4, 2]);
              ctx.fillRect(x0 + 1, -pd/2 + 1, mw - 2, cabD);
              ctx.strokeRect(x0 + 1, -pd/2 + 1, mw - 2, cabD);
              ctx.restore();
            }
            if(mod.type==="hob"){ctx.save();ctx.setLineDash([3,3]);ctx.strokeStyle="#165d77";ctx.strokeRect(x0+.04*mw,-pd*.46,.92*mw,pd*.82);ctx.restore()}
            if (isSel && mod.type !== "hob" && mod.type !== "fridge" && mod.type !== "oven") {
              const radK = (f.rotDeg || 0) * Math.PI / 180, ckR = Math.cos(radK), skR = Math.sin(radK);
              const lxB = mod.xCenter;
              const lyB = hasCab ? (f.P * 0.5 - 0.17) : (f.P * 0.5 + Math.max(0.18, 14 / cam.scale));
              const bx = f.x + lxB * ckR - lyB * skR, by = f.y + lxB * skR + lyB * ckR;
              const sb = worldToScreen(bx, by);
              objActionButtons.push({ x: sb.x, y: sb.y, r: 10, kind: "kit_cab", fuId: f.id, modIdx: mi, symbol: hasCab ? "−" : "+", color: hasCab ? "#dc2626" : "#16a34a", title: hasCab ? "Rimuovi Pensile" : "Aggiungi Pensile" });
            }
            if (cam.scale >= 38) {
              ctx.fillStyle = isActM ? "#0369a1" : "#555555";
              ctx.font = isActM ? "800 7.0px ui-monospace, monospace" : "600 6.5px ui-monospace, monospace";
              ctx.textAlign = "center"; ctx.textBaseline = "bottom";
              const tag = String(Math.round(mod.width*100));
              ctx.fillText(tag, mcx, pd/2 - 2);
            }
          });
        }else if(f.kind==="bath"){
          ctx.fillStyle="#fff";ctx.strokeStyle=isSel?"#0284c7":"#383838";ctx.fillRect(-pw/2,-pd/2,pw,pd);ctx.strokeRect(-pw/2,-pd/2,pw,pd);rr(-pw*.45,-pd*.4,pw*.9,pd*.8,Math.min(10,pd*.27));ctx.stroke();ctx.beginPath();ctx.arc(pw*.35,0,2,0,7);ctx.stroke();
        } else if (f.kind === "shower") {
          ctx.fillStyle = isR ? "#f8fafc" : "#ffffff"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = isSel ? 1.8 : 1.1;
          rr(-pw/2, -pd/2, pw, pd, 3); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
          // Shower tray inner bevel & diagonal drain lines
          ctx.strokeStyle = "rgba(100,116,139,0.55)"; ctx.lineWidth = 0.75;
          ctx.strokeRect(-pw/2+4, -pd/2+4, pw-8, pd-8);
          ctx.beginPath(); ctx.moveTo(-pw/2+4,-pd/2+4); ctx.lineTo(pw/2-4,pd/2-4); ctx.moveTo(pw/2-4,-pd/2+4); ctx.lineTo(-pw/2+4,pd/2-4); ctx.stroke();
          ctx.fillStyle = "#64748b"; ctx.beginPath(); ctx.arc(0, 0, Math.max(2.5, Math.min(pw,pd)*0.06), 0, Math.PI*2); ctx.fill();
          Desktop12.shower(ctx,Utils.getShowerWallSides(f,st.walls),pw,pd);
          // DYNAMIC SHOWER CABIN (BOX): draws cyan glass ONLY on free sides NOT touching a wall!
          if (f.hasCabin) {
            const sides = Utils.getShowerWallSides(f, st.walls);
            ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 3.0;
            if (!sides.top)    { ctx.beginPath(); ctx.moveTo(-pw/2, -pd/2); ctx.lineTo(pw/2, -pd/2); ctx.stroke(); }
            if (!sides.bottom) { ctx.beginPath(); ctx.moveTo(-pw/2,  pd/2); ctx.lineTo(pw/2,  pd/2); ctx.stroke(); }
            if (!sides.left)   { ctx.beginPath(); ctx.moveTo(-pw/2, -pd/2); ctx.lineTo(-pw/2, pd/2); ctx.stroke(); }
            if (!sides.right)  { ctx.beginPath(); ctx.moveTo( pw/2, -pd/2); ctx.lineTo( pw/2, pd/2); ctx.stroke(); }
          }
        } else if (f.kind === "plant") {
          ctx.fillStyle = isR ? "rgba(34,139,64,0.20)" : "rgba(34,197,94,0.22)"; ctx.beginPath(); ctx.arc(0,0,pw/2,0,Math.PI*2); ctx.fill(); ctx.shadowColor="transparent";
          ctx.fillStyle = isR ? "#2f855a" : "rgba(34,197,94,0.55)";
          for (let a=0;a<8;a++) { ctx.save(); ctx.rotate(a*Math.PI/4); ctx.beginPath(); ctx.ellipse(pw*0.24,0,pw*0.24,pw*0.09,0,0,Math.PI*2); ctx.fill(); ctx.restore(); }
        } else if (f.kind === "desk") {
          // Study / Office Chair tucked in front (+pd/2) when hasChair !== false
          if (f.hasChair !== false) {
            const chW = Math.min(pw * 0.42, 0.48 * cam.scale), chD = 0.42 * cam.scale;
            ctx.save(); ctx.shadowColor = "transparent";
            ctx.fillStyle = isR ? "#334155" : "rgba(241,245,249,0.90)";
            ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.9;
            const cx=f.variant==="desk_corner"?-.175*pw:0,cy=f.variant==="desk_corner"?0:pd/2;
            rr(cx-chW/2,cy-chD*.15,chW,chD,5);ctx.fill();ctx.stroke();
            ctx.fillStyle=isR?"#1e293b":"#cbd5e1";rr(cx-chW*.46,cy+chD*.58,chW*.92,chD*.24,3);ctx.fill();ctx.stroke();
            ctx.restore();
          }
          // Desktop surface + side drawer seam
          if(f.variant==="desk_corner"){
            ctx.fillStyle=isR?"#c8a27a":"white";ctx.beginPath();
            for(const [a,b] of [[-.5,-.5],[.5,-.5],[.5,.5],[.12,.5],[.12,0],[-.5,0]])ctx.lineTo(a*pw,b*pd);
            ctx.closePath();ctx.fill();ctx.stroke();
            if(f.hasNotebook!==false){ctx.fillStyle="#294259";rr(-pw*.28,-pd*.34,pw*.21,pd*.17,2);ctx.fill()}
          }else{
          ctx.fillStyle = isR ? "#c8a27a" : "rgba(255,255,255,0.82)";
          rr(-pw/2, -pd/2, pw, pd, 3); ctx.fill(); ctx.stroke(); ctx.shadowColor = "transparent";
          ctx.strokeStyle = isSel ? "#0ea5e9" : "rgba(71,85,105,0.45)"; ctx.lineWidth = 0.75;
          ctx.beginPath(); ctx.moveTo(pw*0.24, -pd/2); ctx.lineTo(pw*0.24, pd/2); ctx.stroke();
          // Open Notebook / Laptop on desk when hasNotebook !== false
          if (f.hasNotebook !== false) {
            const nbW = Math.min(pw * 0.34, 0.36 * cam.scale), nbD = Math.min(pd * 0.44, 0.25 * cam.scale);
            ctx.fillStyle = isR ? "#cbd5e1" : "#e2e8f0";
            ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 0.85;
            rr(-nbW/2 - pw*0.08, -nbD*0.35, nbW, nbD, 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#0f172a";
            ctx.fillRect(-nbW/2 - pw*0.08 + 1, -nbD*0.35 - Math.max(2.5, nbD*0.18), nbW - 2, Math.max(2.5, nbD*0.20));
            ctx.fillStyle = "#475569";
            ctx.fillRect(-nbW*0.36 - pw*0.08, -nbD*0.18, nbW*0.72, nbD*0.45);
          }
          }
        } else if (f.kind === "cabinet_low") {
          ctx.fillStyle=isR?"#b58b65":"#eee";rr(-pw/2,-pd/2,pw,pd,2);ctx.fill();ctx.stroke();
          ctx.beginPath();ctx.moveTo(-pw*.48,-pd*.39);ctx.lineTo(pw*.48,-pd*.39);ctx.stroke();
        } else if (f.kind === "tv_unit") {
          ctx.fillStyle = isR ? "#8b6343" : "rgba(255,255,255,0.7)"; rr(-pw/2,-pd/2,pw,pd,3); ctx.fill(); ctx.stroke(); ctx.shadowColor="transparent";
          ctx.fillStyle = "#0f172a"; rr(-.50918*cam.scale,-pd*.12,1.01836*cam.scale,Math.max(3.5,pd*.16),2); ctx.fill();
        } else {
          ctx.fillStyle = isR ? "#e2e8f0" : "rgba(148,163,184,0.20)"; rr(-pw/2,-pd/2,pw,pd,3); ctx.fill(); ctx.stroke();
        }
        // Selection bounding box handle in 2D
        if (isSel) {
          ctx.shadowColor = "transparent"; ctx.strokeStyle=isSel?"#0ea5e9":"#393e44"; ctx.lineWidth = 1.6; ctx.setLineDash([4,3]);
          ctx.strokeRect(-pw/2-3, -pd/2-3, pw+6, pd+6); ctx.setLineDash([]);
        }
        // LAYER QUOTE_OGGETTI: Smaller italic grey (alpha 0.9) object dimensions with ARROWHEADS!
        if (ProjectStore.isLayerOn("QUOTE_OGGETTI") && f.kind !== "rug" && (pw > 24 || isSel)) {
          ctx.shadowColor = "transparent";
          const qCol = isSel ? "rgba(14,165,233,0.95)" : (isR ? "rgba(100,116,139,0.9)" : "rgba(136,19,55,0.92)");
          ctx.strokeStyle = qCol; ctx.fillStyle = qCol; ctx.lineWidth = 0.7;
          const drawArrowDim = (x1, y1, x2, y2, lbl, isVert) => {
            ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
            const ang = Math.atan2(y2-y1, x2-x1), ah = 4.2;
            const head = (px, py, a) => {
              ctx.beginPath(); ctx.moveTo(px, py);
              ctx.lineTo(px - Math.cos(a-0.42)*ah, py - Math.sin(a-0.42)*ah);
              ctx.lineTo(px - Math.cos(a+0.42)*ah, py - Math.sin(a+0.42)*ah);
              ctx.closePath(); ctx.fill();
            };
            head(x2, y2, ang); head(x1, y1, ang + Math.PI);
            ctx.save(); ctx.translate((x1+x2)/2, (y1+y2)/2);
            if (isVert) ctx.rotate(-Math.PI/2);
            ctx.font = "italic 500 7.0px ui-monospace, monospace";
            ctx.textAlign = "center"; ctx.textBaseline = "bottom";
            ctx.fillText(lbl, 0, -1.5);
            ctx.restore();
          };
          // Drawn STRICTLY INSIDE the furniture footprint!
          const padIn = Math.min(8, Math.min(pw, pd) * 0.22);
          if (f.kind === "table" && (f.variant === "round_110" || f.variant === "coffee_80")) {
            drawArrowDim(-pw/2 + 4, 0, pw/2 - 4, 0, "Ø " + Utils.fmtDim(f.L, st.unit), false);
          } else if (f.kind === "table" && f.variant === "sq_90") {
            drawArrowDim(-pw/2 + 4, pd/2 - padIn, pw/2 - 4, pd/2 - padIn, Utils.fmtDim(f.L, st.unit), false);
          } else {
            drawArrowDim(-pw/2 + 4, pd/2 - padIn, pw/2 - 4, pd/2 - padIn, Utils.fmtDim(f.L, st.unit), false);
            drawArrowDim(pw/2 - padIn, -pd/2 + 4, pw/2 - padIn, pd/2 - 4, Utils.fmtDim(f.P, st.unit), true);
          }
        }
        ctx.restore();
      }
    }

    // GHOST LOWER-FLOOR FACADE REFERENCE (Coerenza filo esterno tra IfcBuildingStorey)
    if (ProjectStore.showGhostLowerFloor && ProjectStore.getLowerFloorWalls) {
      const gWalls = ProjectStore.getLowerFloorWalls();
      if (gWalls.length) {
        ctx.save();
        ctx.strokeStyle = "rgba(14, 165, 233, 0.42)";
        ctx.lineWidth = 1.6; ctx.setLineDash([8, 4, 2, 4]);
        for (const gw of gWalls) {
          const gm = Utils.computeWallMiter(gw, gWalls);
          const sa = worldToScreen(gm.ext1.x, gm.ext1.y), sb = worldToScreen(gm.ext2.x, gm.ext2.y);
          ctx.beginPath(); ctx.moveTo(sa.x, sa.y); ctx.lineTo(sb.x, sb.y); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // WALLS & PARAPETS (2-Pass Clean Intersections with Fixed-Line / Fili Fissi Engine!)
    const visWalls = st.walls.filter(w => ProjectStore.isLayerOn(w.wallType === "partition" ? "MURI_INTERNI_TRAMEZZI" : "MURI_ESTERNI"));
    const miters = visWalls.map(w => {
      const m = Utils.computeWallMiter(w, visWalls), v = m.v, off = m.off || Utils.getWallOffsets(w);
      const ops = st.openings.filter(o => o.hostWallId === w.id).sort((a,b) => a.distanceFromStart - b.distanceFromStart);
      const segs = []; let cur = 0;
      for (const op of ops) { if (op.distanceFromStart > cur) segs.push([cur, op.distanceFromStart]); cur = op.distanceFromStart + op.width; }
      if (cur < v.len) segs.push([cur, v.len]);
      return { w, m, v, off, ops, segs };
    });
    for (const { w, m, v, off, segs } of miters) {
      const isSel = (sel && (sel.type === "wall" || sel.type === "wall_endpoint") && sel.id === w.id) || ProjectStore.selectedWallIds.has(w.id);
      const isPar = w.wallType === "parapet";
      const isBnd = w.wallType==="boundary";
      ctx.fillStyle = isSel ? "rgba(14,165,233,0.45)" : (isBnd ? (isR ? "rgba(148,163,184,0.34)" : "rgba(226,232,240,0.42)") : (isPar ? (w.railingType==="vetro" ? "rgba(125,211,252,0.45)" : (isR ? "#64748b" : "#f1f5f9")) : (isR ? "#334155" : "#dedede")));
      for (const [d0, d1] of segs) {
        const isF = d0<0.005, isL = d1>v.len-0.005;
        const i1 = isF ? m.in1 : { x: w.x1 + v.ux*d0 + v.nx*off.dIn, y: w.y1 + v.uy*d0 + v.ny*off.dIn };
        const i2 = isL ? m.in2 : { x: w.x1 + v.ux*d1 + v.nx*off.dIn, y: w.y1 + v.uy*d1 + v.ny*off.dIn };
        const e1 = isF ? m.ext1 : { x: i1.x + m.ox, y: i1.y + m.oy };
        const e2 = isL ? m.ext2 : { x: i2.x + m.ox, y: i2.y + m.oy };
        const si1=worldToScreen(i1.x,i1.y), si2=worldToScreen(i2.x,i2.y), se1=worldToScreen(e1.x,e1.y), se2=worldToScreen(e2.x,e2.y);
        ctx.beginPath(); ctx.moveTo(si1.x,si1.y); ctx.lineTo(si2.x,si2.y); ctx.lineTo(se2.x,se2.y); ctx.lineTo(se1.x,se1.y); ctx.closePath(); ctx.fill();if(!isSel && w.wallType==="partition")Desktop12.hatch(ctx,w,si1,si2,se1,cam.scale,isR);
      }
    }
    for (const { w, m, v, off, ops, segs } of miters) {
      const isSel = (sel && (sel.type === "wall" || sel.type === "wall_endpoint") && sel.id === w.id) || ProjectStore.selectedWallIds.has(w.id);
      const isPar = w.wallType === "parapet";
      const isBnd = w.wallType==="boundary";
      const wLyrId = isBnd ? "MURI_SPESSORE_IGNOTO" : (w.wallType === "partition" ? "MURI_INTERNI_TRAMEZZI" : "MURI_ESTERNI");
      for (const [d0, d1] of segs) {
        const isF = d0<0.005, isL = d1>v.len-0.005;
        const i1 = isF ? m.in1 : { x: w.x1 + v.ux*d0 + v.nx*off.dIn, y: w.y1 + v.uy*d0 + v.ny*off.dIn };
        const i2 = isL ? m.in2 : { x: w.x1 + v.ux*d1 + v.nx*off.dIn, y: w.y1 + v.uy*d1 + v.ny*off.dIn };
        const e1 = isF ? m.ext1 : { x: i1.x + m.ox, y: i1.y + m.oy };
        const e2 = isL ? m.ext2 : { x: i2.x + m.ox, y: i2.y + m.oy };
        const si1=worldToScreen(i1.x,i1.y), si2=worldToScreen(i2.x,i2.y), se1=worldToScreen(e1.x,e1.y), se2=worldToScreen(e2.x,e2.y);
        ctx.save();
        ctx.strokeStyle = isSel ? "#0ea5e9" : (isPar ? (w.railingType==="vetro"?"#0284c7":"#475569") : (isR ? "#0f172a" : "#000000"));
        ctx.lineWidth = isSel ? 2.6 : (isPar ? 1.3 : ProjectStore.getLayerPx(wLyrId, isR ? 5.2 : 6.8));
        ctx.lineCap = "square"; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(si1.x,si1.y); ctx.lineTo(si2.x,si2.y); ctx.stroke();
        if (isBnd) {
          if (ProjectStore.isLayerOn("MURI_SPESSORE_IGNOTO")) {
            ctx.strokeStyle = isSel ? "#0ea5e9" : "#65798a";
            ctx.lineWidth = isSel ? 2.6 : 1.4;
            ctx.setLineDash([12, 4, 2, 4]);
            ctx.beginPath(); ctx.moveTo(se1.x, se1.y); ctx.lineTo(se2.x, se2.y); ctx.stroke();
          }
        } else {
          ctx.strokeStyle = isSel ? "#0ea5e9" : (isPar?"#475569":(isR?"#1e293b":"#000000"));
          ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(se1.x,se1.y); ctx.lineTo(se2.x,se2.y); ctx.stroke();
        }
        if (isPar && w.railingType === "ringhiera") {
          ctx.setLineDash([4,4]); ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.moveTo((si1.x+se1.x)/2,(si1.y+se1.y)/2); ctx.lineTo((si2.x+se2.x)/2,(si2.y+se2.y)/2); ctx.stroke();
        }
        ctx.setLineDash([]);
        if (!isF || !m.joinedStart) { ctx.beginPath(); ctx.moveTo(si1.x,si1.y); ctx.lineTo(se1.x,se1.y); ctx.stroke(); }
        if (!isL || !m.joinedEnd) { ctx.beginPath(); ctx.moveTo(si2.x,si2.y); ctx.lineTo(se2.x,se2.y); ctx.stroke(); }
        if(!isPar && !isBnd && cam.scale*w.thickness>7 && ProjectStore.showWallLabels!==false){
          ctx.setLineDash([3,3]);ctx.lineWidth=1;ctx.strokeStyle="#394552";ctx.lineCap="butt";
          for(const [a,b,joined] of [[si1,se1,isF&&m.joinedStart],[si2,se2,isL&&m.joinedEnd]]){
            if(joined){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
          }
        }
        ctx.restore();
      }
      if (isSel && !isPar) {
        const sr1 = worldToScreen(w.x1, w.y1), sr2 = worldToScreen(w.x2, w.y2);
        ctx.save();
        ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 2.2; ctx.setLineDash([10, 4, 2, 4]);
        ctx.beginPath(); ctx.moveTo(sr1.x, sr1.y); ctx.lineTo(sr2.x, sr2.y); ctx.stroke();
        ctx.setLineDash([]);
        const rmx = (w.x1 + w.x2) * 0.5, rmy = (w.y1 + w.y2) * 0.5;
        const smA = worldToScreen(rmx, rmy);
        const growthSign = off.ref === "outer" ? off.sIn : -off.sIn;
        const tickW = off.ref === "center" ? 0 : Math.max(0.16, off.th * 0.85);
        if (tickW > 0) {
          const smB = worldToScreen(rmx + v.nx * growthSign * tickW, rmy + v.ny * growthSign * tickW);
          ctx.strokeStyle = "#f59e0b"; ctx.fillStyle = "#f59e0b"; ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.moveTo(smA.x, smA.y); ctx.lineTo(smB.x, smB.y); ctx.stroke();
          const angT = Math.atan2(smB.y - smA.y, smB.x - smA.x), ah = 5.5;
          ctx.beginPath(); ctx.moveTo(smB.x, smB.y);
          ctx.lineTo(smB.x - Math.cos(angT - 0.5) * ah, smB.y - Math.sin(angT - 0.5) * ah);
          ctx.lineTo(smB.x - Math.cos(angT + 0.5) * ah, smB.y - Math.sin(angT + 0.5) * ah);
          ctx.closePath(); ctx.fill();
        }
        const refTag = off.ref === "outer" ? "FILO EST" : (off.ref === "center" ? "ASSE" : "FILO INT");
        ctx.font = "800 7.5px ui-monospace, monospace";
        const tw = ctx.measureText(refTag).width + 8;
        ctx.fillStyle = "#0284c7"; rr(smA.x - tw/2, smA.y - 18, tw, 12, 3.5); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(refTag, smA.x, smA.y - 11.5);
        ctx.restore();
      }
      const hasSelOp = sel && sel.type === "opening" && ops.some(o => o.id === sel.id);
      if ((ProjectStore.isLayerOn("QUOTE_UNI") && !isPar && cam.scale>=36 && (w.wallType!=="partition"||!st.rooms?.length||cam.scale>=105)) || isSel || hasSelOp) {
        const outSign = -off.sIn;
        const isPart = w.wallType === "partition";
        const dimOrigin=Utils.getWallFaces(w).in1;
        const cs = Utils.getWallClearSpan(w, st.walls);
        const s0 = cs.startTrim, sEnd = v.len - cs.endTrim;
        const hasExtWin = ops.some(o => o.kind === "window" || o.kind === "french_door");
        const extClear = hasExtWin ? Math.max(0.58, 52 / cam.scale) : 0.52;
        const baseOff = (off.dOut-off.dIn) + outSign * (hasSelOp?Math.max(.57,57/cam.scale):(isPart ? 0.28 : extClear));
        const totOff  = hasSelOp?baseOff+outSign*Math.max(.30,26/cam.scale):(off.dOut-off.dIn) + outSign * (isPart ? 0.52 : (extClear + 0.30));
        if(hasSelOp){
          const op=ops.find(o=>o.id===sel.id);
          const a=op.distanceFromStart,b=a+op.width;
          const chain=[[s0,a,"op_sx"],[a,b,"op_width"],[b,sEnd,"op_dx"]];
          for(const [lo,hi,kind] of chain){
            if(hi<=lo)continue;
            drawUNIDim(dimOrigin.x+v.ux*lo,dimOrigin.y+v.uy*lo,dimOrigin.x+v.ux*hi,dimOrigin.y+v.uy*hi,baseOff,Utils.fmtDim(hi-lo,st.unit),isR,{kind,active:true,isPartial:true,opId:op.id});
          }
          drawUNIDim(cs.x1,cs.y1,cs.x2,cs.y2,totOff,Utils.fmtDim(cs.clearLen,st.unit),isR,{kind:"wall_total",wallId:w.id});
        }else if (ops.length) {
          let prev = s0;
          for (let oi = 0; oi < ops.length; oi++) {
            const op = ops[oi];
            const isOpSel = sel && sel.type === "opening" && sel.id === op.id;
            const prevOp = oi > 0 ? ops[oi - 1] : null;
            const isPrevSel = prevOp && sel && sel.type === "opening" && sel.id === prevOp.id;
            if (op.distanceFromStart - prev > 0.03) {
              const metaSeg = isOpSel ? { kind: "op_sx", opId: op.id, active: true, isPartial: true } : (isPrevSel ? { kind: "op_dx", opId: prevOp.id, active: true, isPartial: true } : { isPartial: true });
              drawUNIDim(dimOrigin.x+v.ux*prev, dimOrigin.y+v.uy*prev, dimOrigin.x+v.ux*op.distanceFromStart, dimOrigin.y+v.uy*op.distanceFromStart, baseOff, Utils.fmtDim(op.distanceFromStart-prev, st.unit), isR, metaSeg);
            }
            drawUNIDim(dimOrigin.x+v.ux*op.distanceFromStart, dimOrigin.y+v.uy*op.distanceFromStart, dimOrigin.x+v.ux*(op.distanceFromStart+op.width), dimOrigin.y+v.uy*(op.distanceFromStart+op.width), baseOff, Utils.fmtDim(op.width, st.unit), isR, { kind: "op_width", opId: op.id, active: isOpSel, isPartial: true });
            prev = op.distanceFromStart + op.width;
          }
          if (sEnd - prev > 0.03) {
            const lastOp = ops[ops.length - 1];
            const isLastSel = lastOp && sel && sel.type === "opening" && sel.id === lastOp.id;
            drawUNIDim(dimOrigin.x+v.ux*prev, dimOrigin.y+v.uy*prev, cs.x2, cs.y2, baseOff, Utils.fmtDim(sEnd-prev, st.unit), isR, isLastSel ? { kind: "op_dx", opId: lastOp.id, active: true, isPartial: true } : { isPartial: true });
          }
          drawUNIDim(cs.x1, cs.y1, cs.x2, cs.y2, totOff, Utils.fmtDim(cs.clearLen, st.unit), isR, { kind: "wall_total", wallId: w.id, active: isSel });
        } else {
          drawUNIDim(cs.x1, cs.y1, cs.x2, cs.y2, totOff, Utils.fmtDim(cs.clearLen, st.unit), isR, { kind: "wall_total", wallId: w.id, active: isSel });
        }
      }

    }

    // Draw Editable Endpoint Grips on Selected Wall (hidden when wallsLocked!)
    if (!ProjectStore.wallsLocked && !ProjectStore.multiWallMode && sel && (sel.type === "wall" || sel.type === "wall_endpoint")) {
      const sw = ProjectStore.getWallById(sel.id);
      if (sw) {
        for (const [idx, px, py] of [[1, sw.x1, sw.y1], [2, sw.x2, sw.y2]]) {
          const s = worldToScreen(px, py);
          const isAct = sel.type === "wall_endpoint" && sel.endIdx === idx;
          ctx.save();
          ctx.fillStyle = isAct ? "#ffffff" : "#0ea5e9";
          ctx.strokeStyle = "#0369a1"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(s.x, s.y, isAct ? 7.5 : 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
    }

    // COLUMNS (with live dimensions when selected!)
    if (ProjectStore.isLayerOn("COLONNE_PILASTRI")) {
      for (const c of (st.columns || [])) {
        const isSel = sel && sel.type === "column" && sel.id === c.id, sc = worldToScreen(c.x,c.y), pw = c.L*cam.scale, pd = c.P*cam.scale;
        ctx.save(); ctx.translate(sc.x,sc.y); ctx.rotate(-(c.rotDeg||0)*Math.PI/180);
        ctx.fillStyle = isSel ? "rgba(14,165,233,0.45)" : (isR ? "#334155" : "#dedede");
        ctx.strokeStyle = isSel ? "#0284c7" : (isR ? "#0f172a" : "#000000");
        ctx.lineWidth = isSel ? 2.2 : ProjectStore.getLayerPx("COLONNE_PILASTRI", 6.5);
        if (c.kind === "column_round") { ctx.beginPath(); ctx.arc(0,0,pw/2,0,Math.PI*2); ctx.fill(); ctx.stroke(); }
        else { ctx.fillRect(-pw/2,-pd/2,pw,pd); ctx.strokeRect(-pw/2,-pd/2,pw,pd); }
        if (isSel || ProjectStore.isLayerOn("QUOTE_OGGETTI")) {
          const lbl = c.kind === "column_round" ? `Ø${Utils.fmtDim(c.L, st.unit)}` : `${Utils.fmtDim(c.L, st.unit)}×${Utils.fmtDim(c.P, st.unit)}`;
          ctx.font = isSel ? "700 8.5px ui-monospace, monospace" : "italic 600 7.2px ui-monospace, monospace";
          const tw = ctx.measureText(lbl).width + 6;
          if (isSel) {
            ctx.fillStyle = "rgba(15,23,42,0.92)"; ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1;
            rr(-tw/2, -pd/2 - 17, tw, 13, 3.5); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(lbl, 0, -pd/2 - 10.5);
          } else if (pw > 18) {
            ctx.fillStyle = "#334155"; ctx.textAlign = "center"; ctx.textBaseline = "top";
            ctx.fillText(lbl, 0, pd/2 + 2);
          }
        }
        ctx.restore();
      }
    }

    // STAIRS (Vano Scala — IfcStair: 1 Rampa, 2 Rampe a U, 2 Rampe a L + Pianerottoli intermedio e finale)
    if (ProjectStore.isLayerOn("COLONNE_PILASTRI")) {
      for (const sr of VillaTools.visibleSteps(st)) {
        const isSel = !sr.lower && sel && sel.type === "stair" && sel.id === sr.id;
        const sc = worldToScreen(sr.x, sr.y), pw = sr.L * cam.scale, pd = sr.P * cam.scale;
        const rw = Utils.clamp(sr.rampW || 1.05, 0.70, sr.P) * cam.scale;
        const midL = Math.max(0, (sr.midLandingL || 0)) * cam.scale;
        const endL = Math.max(0, (sr.endLandingL || 0)) * cam.scale;
        const flipY = sr.climbDir === "DX" ? -1 : 1;
        ctx.save(); ctx.translate(sc.x, sc.y); ctx.rotate(-(sr.rotDeg || 0) * Math.PI / 180);
        if (flipY < 0) ctx.scale(1,-1); if(sr.lower)ctx.globalAlpha=.54;
        ctx.fillStyle = isSel ? "rgba(56,189,248,0.22)" : (isR ? "#f1f5f9" : "#ffffff");
        ctx.strokeStyle = isSel ? "#0ea5e9" : "#222222";
        ctx.lineWidth = isSel ? 2.0 : 1.3;
        ctx.fillRect(-pw/2, -pd/2, pw, pd); ctx.strokeRect(-pw/2, -pd/2, pw, pd);

        const drawTreads = (x0, y0, x1, y1, horiz, stepPx) => {
          const span = horiz ? Math.abs(x1 - x0) : Math.abs(y1 - y0);
          const cnt = VillaTools.stairs(sr).count;
          ctx.strokeStyle = isSel ? "#0284c7" : "#555555"; ctx.lineWidth = 0.85;
          for (let i = 1; i < cnt; i++) {
            const t = i / cnt;
            ctx.beginPath();
            if (horiz) { const xx = x0 + (x1 - x0) * t; ctx.moveTo(xx, y0); ctx.lineTo(xx, y1); }
            else { const yy = y0 + (y1 - y0) * t; ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); }
            ctx.stroke();
          }
        };
        const drawArrow = (pts) => {
          ctx.save();ctx.lineJoin="round";ctx.strokeStyle = isSel ? "#0284c7" : "#131313"; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 3.2;
          ctx.beginPath(); pts.forEach((p, i) => i===0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));ctx.strokeStyle="#fff";ctx.lineWidth=5.8;ctx.stroke();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=3.2;ctx.stroke();
          ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], 3.2, 0, Math.PI*2); ctx.fill();
          const a = pts[pts.length - 2], b = pts[pts.length - 1], ang = Math.atan2(b[1]-a[1], b[0]-a[0]), ah = 14;
          ctx.beginPath(); ctx.moveTo(b[0], b[1]);
          ctx.lineTo(b[0] - Math.cos(ang-0.45)*ah, b[1] - Math.sin(ang-0.45)*ah);
          ctx.lineTo(b[0] - Math.cos(ang+0.45)*ah, b[1] - Math.sin(ang+0.45)*ah);
          ctx.closePath(); ctx.fill();ctx.restore();
        };
        if (sr.kind === "elevator") {
          // Architectural Elevator Shaft (IfcTransportElement): outer shaft, X diagonals, inner cabin, door opening & auto-floors badge!
          const nFl = sr.servedFloorIds?.length || (sr.autoFloors!==false?ProjectStore.getAllFloorsData().length:sr.floorsCount||1);
          ctx.fillStyle = isSel ? "rgba(56,189,248,0.24)" : (isR ? "#e2e8f0" : "#ffffff");
          ctx.strokeStyle = isSel ? "#0ea5e9" : "#131313";
          ctx.lineWidth = isSel ? 2.2 : 1.5;
          ctx.fillRect(-pw/2, -pd/2, pw, pd); ctx.strokeRect(-pw/2, -pd/2, pw, pd);
          const pad = Math.min(pw, pd) * 0.12;
          ctx.strokeStyle = isSel ? "#0284c7" : "#555555"; ctx.lineWidth = 1.05;
          ctx.strokeRect(-pw/2 + pad, -pd/2 + pad, pw - pad*2, pd - pad*2);
          ctx.beginPath();
          ctx.moveTo(-pw/2, -pd/2); ctx.lineTo(pw/2, pd/2);
          ctx.moveTo(pw/2, -pd/2); ctx.lineTo(-pw/2, pd/2);
          ctx.stroke();
          // Fronte cabina, coordinata locale Y negativa nello spazio 3D.
          ctx.fillStyle = "#0284c7";
          ctx.fillRect(-pw*0.30, pd/2 - 2.5, pw*0.60, 4.5);
          // Live badge showing floor count linked to building storeys
          ctx.fillStyle = "rgba(15,23,42,0.88)";
          const bw = Math.max(46, Math.min(pw * 0.92, 74)), bh = 16;
          ctx.fillRect(-bw/2, -bh/2, bw, bh);
          ctx.fillStyle = "#38bdf8"; ctx.font = "800 8.5px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(`ASC · ${nFl}P`, 0, 0.5);
          ctx.restore();
          continue;
        }
        const treadPx = VillaTools.stairs(sr).p1*.01*cam.scale;
        if (sr.config === "1_rampa") {
          const xEndLand = pw/2 - endL;
          if (sr.midLandingL > .05) {
            const xM0 = -(midL+endL)/2, xM1 = (midL-endL)/2;
            drawTreads(-pw/2, -pd/2, xM0, pd/2, true, treadPx);
            ctx.fillStyle = "rgba(148,163,184,0.18)"; ctx.fillRect(xM0, -pd/2, midL, pd); ctx.strokeRect(xM0, -pd/2, midL, pd);
            drawTreads(xM1, -pd/2, xEndLand, pd/2, true, treadPx);
          } else {
            drawTreads(-pw/2, -pd/2, xEndLand, pd/2, true, treadPx);
          }
          if (endL > 4) { ctx.fillStyle = "rgba(148,163,184,0.22)"; ctx.fillRect(xEndLand, -pd/2, endL, pd); ctx.strokeRect(xEndLand, -pd/2, endL, pd); }
          drawArrow([[-pw/2 + 8, 0], [pw/2 - 8, 0]]);
        } else if (sr.config === "2_rampe_u") {
          const rW2 = Math.min(rw, pd * 0.5);
          const xMid = pw/2 - Math.max(midL, 0.70 * cam.scale);
          const xEnd = -pw/2 + endL;
          drawTreads(-pw/2, pd/2 - rW2, xMid, pd/2, true, treadPx);
          ctx.fillStyle = "rgba(148,163,184,0.20)"; ctx.fillRect(xMid, -pd/2, pw/2 - xMid, pd); ctx.strokeRect(xMid, -pd/2, pw/2 - xMid, pd);
          drawTreads(xEnd, -pd/2, xMid, -pd/2 + rW2, true, treadPx);
          if (endL > 4) { ctx.fillStyle = "rgba(148,163,184,0.24)"; ctx.fillRect(-pw/2, -pd/2, endL, rW2); ctx.strokeRect(-pw/2, -pd/2, endL, rW2); }
          ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.2;
          ctx.strokeRect(-pw/2, -pd/2 + rW2, xMid + pw/2, Math.max(2, pd - rW2*2));
          drawArrow([[-pw/2 + 8, pd/2 - rW2/2], [(xMid + pw/2)/2, pd/2 - rW2/2], [(xMid + pw/2)/2, -pd/2 + rW2/2], [-pw/2 + 8, -pd/2 + rW2/2]]);
        } else {
          const rW2 = Math.min(rw, Math.min(pw, pd));
          const ml = Math.max(midL, rW2);
          const xCorner = pw/2 - ml, yCorner = pd/2 - rW2;
          drawTreads(-pw/2, yCorner, xCorner, pd/2, true, treadPx);
          ctx.fillStyle = "rgba(148,163,184,0.20)"; ctx.fillRect(xCorner, yCorner, ml, rW2); ctx.strokeRect(xCorner, yCorner, ml, rW2);
          const yEnd = -pd/2 + endL;
          drawTreads(pw/2 - rW2, yEnd, pw/2, yCorner, false, treadPx);
          if (endL > 4) { ctx.fillStyle = "rgba(148,163,184,0.24)"; ctx.fillRect(pw/2 - rW2, -pd/2, rW2, endL); ctx.strokeRect(pw/2 - rW2, -pd/2, rW2, endL); }
          drawArrow([[-pw/2 + 8, pd/2 - rW2/2], [pw/2 - rW2/2, pd/2 - rW2/2], [pw/2 - rW2/2, -pd/2 + 8]]);
        }
        ctx.strokeStyle = isSel ? "#0ea5e9" : "#696969"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-8, -pd/2 - 3); ctx.lineTo(8, pd/2 + 3); ctx.stroke();
        if (flipY < 0) ctx.scale(1, -1);
        if (isSel || ProjectStore.isLayerOn("QUOTE_OGGETTI")) {
          const nSteps = VillaTools.stairs(sr).n;
          const lbl = `SCALA ${Utils.fmtDim(sr.L, st.unit)}×${Utils.fmtDim(sr.P, st.unit)} (${nSteps} al.)`;
          ctx.font = "700 7.6px ui-monospace, monospace";
          const tw = ctx.measureText(lbl).width + 8;
          ctx.fillStyle = "rgba(15,23,42,0.88)"; ctx.strokeStyle = isSel ? "#38bdf8" : "#696969"; ctx.lineWidth = 0.9;
          rr(-tw/2, -pd/2 - 16, tw, 13, 3.5); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(lbl, 0, -pd/2 - 9.5);
        }
        ctx.restore();
      }
    }

    // OPENINGS + PERPENDICULAR LABELS
    for (const op of st.openings) {
      const lyr = op.kind==="door"?"INFISSI_PORTE":(op.kind==="aperture"?"INFISSI_APERTURE":"INFISSI_FINESTRE");
      if (!ProjectStore.isLayerOn(lyr)) continue;
      const w = ProjectStore.getWallById(op.hostWallId); if (!w) continue;
      const isSel = sel && sel.type === "opening" && sel.id === op.id, v = Utils.wallVec(w), wOff = Utils.getWallOffsets(w);
      
      const d0 = op.distanceFromStart, d1 = d0 + op.width;
      const fIn=Utils.getWallFaces(w).in1;
      const p0 = worldToScreen(fIn.x+v.ux*d0,fIn.y+v.uy*d0), p1 = worldToScreen(fIn.x+v.ux*d1,fIn.y+v.uy*d1);
      const ox = -v.nx*wOff.sIn*wOff.th, oy = -v.ny*wOff.sIn*wOff.th;
      const e0 = worldToScreen(fIn.x+v.ux*d0+ox,fIn.y+v.uy*d0+oy), e1 = worldToScreen(fIn.x+v.ux*d1+ox,fIn.y+v.uy*d1+oy);
      ctx.save(); ctx.strokeStyle = isSel ? "#0ea5e9" : (op.kind==="door"?(isR?"#7c4a21":"#475569"):(isR?"#0284c7":"#475569")); ctx.lineWidth = isSel ? 2.2 : 1.5;
      if (op.kind === "aperture") {
        ctx.setLineDash(op.archStyle === "arch" ? [3,3] : [6,4]);
        ctx.beginPath(); ctx.moveTo(p0.x,p0.y); ctx.lineTo(p1.x,p1.y); ctx.moveTo(e0.x,e0.y); ctx.lineTo(e1.x,e1.y); ctx.stroke();
        if (op.archStyle === "arch") {
          ctx.setLineDash([]); ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(p0.x,p0.y); ctx.quadraticCurveTo((p0.x+e1.x)/2,(p0.y+e1.y)/2, p1.x,p1.y); ctx.stroke();
        }
      } else if (op.kind === "door") {
        if(op.isEntrance){ctx.save();ctx.fillStyle="#fff";ctx.strokeStyle="#9098a4";ctx.lineWidth=.8;ctx.beginPath();for(const pt of [p0,p1,e1,e0])ctx.lineTo(pt.x,pt.y);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
        // Draw frame jambs (montanti) when zoomed in
        if (cam.scale >= 70) {
          ctx.save(); ctx.fillStyle = isSel ? "#0ea5e9" : "#7c4a21";
          const jt = 0.045;
          const drawJamb = (dStart, dEnd) => {
            const a=worldToScreen(fIn.x+v.ux*dStart,fIn.y+v.uy*dStart), b=worldToScreen(fIn.x+v.ux*dEnd,fIn.y+v.uy*dEnd);
            const c=worldToScreen(fIn.x+v.ux*dEnd+ox,fIn.y+v.uy*dEnd+oy), d=worldToScreen(fIn.x+v.ux*dStart+ox,fIn.y+v.uy*dStart+oy);
            ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y); ctx.closePath(); ctx.fill();
          };
          drawJamb(d0, d0 + jt); drawJamb(d1 - jt, d1);
          ctx.restore();
        }
        if(op.doorType==="basculante"){
          ctx.save();ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p0.x,p0.y);ctx.lineTo(p1.x,p1.y);ctx.stroke();
          const x=v.nx*wOff.sIn*op.height*cam.scale,y=-v.ny*wOff.sIn*op.height*cam.scale;
          ctx.setLineDash([5,3]);ctx.lineWidth=1.15;ctx.beginPath();
          ctx.moveTo(p0.x,p0.y);ctx.lineTo(p0.x+x,p0.y+y);ctx.lineTo(p1.x+x,p1.y+y);ctx.lineTo(p1.x,p1.y);
          ctx.lineTo(p0.x+x,p0.y+y);ctx.moveTo(p0.x,p0.y);ctx.lineTo(p1.x+x,p1.y+y);
          ctx.stroke();ctx.restore();
        }else if (op.doorType === "scorrevole") {
          const mx0 = (p0.x+e0.x)/2, my0 = (p0.y+e0.y)/2, mx1 = (p1.x+e1.x)/2, my1 = (p1.y+e1.y)/2;
          const dxS = mx1 - mx0, dyS = my1 - my0;
          ctx.lineWidth = 3.0; ctx.beginPath(); ctx.moveTo(mx0 + dxS*0.25, my0 + dyS*0.25); ctx.lineTo(mx1 + dxS*0.25, my1 + dyS*0.25); ctx.stroke();
          ctx.lineWidth = 1.0; ctx.setLineDash([4,3]); ctx.beginPath(); ctx.moveTo(mx0, my0); ctx.lineTo(mx1, my1); ctx.stroke(); ctx.setLineDash([]);
        } else {
          const hStart = op.swingDir === "SX", oSign = (op.swingSense === "spingere" ? 1 : -1) * w.innerSide;
          const hx = hStart ? fIn.x+v.ux*d0 : fIn.x+v.ux*d1, hy = hStart ? fIn.y+v.uy*d0 : fIn.y+v.uy*d1;
          const sh = worldToScreen(hx,hy), sl = worldToScreen(hx+v.nx*oSign*op.width, hy+v.ny*oSign*op.width);
          ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(sh.x,sh.y); ctx.lineTo(sl.x,sl.y); ctx.stroke();
          const cPt = hStart ? p1 : p0, aC = Math.atan2(cPt.y-sh.y,cPt.x-sh.x), aO = Math.atan2(sl.y-sh.y,sl.x-sh.x);
          let diff = aO - aC; while(diff>Math.PI)diff-=Math.PI*2; while(diff<-Math.PI)diff+=Math.PI*2;
          ctx.lineWidth = 0.85; ctx.setLineDash([4,3]); ctx.beginPath(); ctx.arc(sh.x,sh.y,op.width*cam.scale,aC,aO,diff<0); ctx.stroke();
        }
        // ENTRANCE DOOR ARCHITECTURAL ARROW: Stocky Dark Red (#8b0000) with Black border 0.30 mm, STRICTLY OUTSIDE perimeter wall!
        if (op.isEntrance) {
          const midA = d0 + op.width / 2;
          const inX = v.nx * w.innerSide, inY = v.ny * w.innerSide;
          const baseW = { x: fIn.x + v.ux * midA - inX * (w.thickness + 0.44), y: fIn.y + v.uy * midA - inY * (w.thickness + 0.44) };
          const tipW  = { x: fIn.x + v.ux * midA - inX * (w.thickness + 0.04), y: fIn.y + v.uy * midA - inY * (w.thickness + 0.04) };
          const sBase = worldToScreen(baseW.x, baseW.y), sTip = worldToScreen(tipW.x, tipW.y);
          const ang = Math.atan2(sTip.y - sBase.y, sTip.x - sBase.x);
          const lenPx = Math.max(16, Math.hypot(sTip.x - sBase.x, sTip.y - sBase.y));
          const shaftW = Math.max(8, Math.min(14, lenPx * 0.44));
          const headL = Math.max(10, lenPx * 0.50);
          const headW = shaftW * 2.0;
          ctx.save();
          ctx.translate(sBase.x, sBase.y);
          ctx.rotate(ang);
          ctx.setLineDash([]);
          ctx.fillStyle = "#8b0000";
          ctx.strokeStyle = "#000000";
          ctx.lineWidth = Math.max(2.1, ProjectStore.getLayerPx("INFISSI_PORTE", 7.2));
          ctx.beginPath();
          ctx.moveTo(0, -shaftW / 2);
          ctx.lineTo(lenPx - headL, -shaftW / 2);
          ctx.lineTo(lenPx - headL, -headW / 2);
          ctx.lineTo(lenPx, 0);
          ctx.lineTo(lenPx - headL, headW / 2);
          ctx.lineTo(lenPx - headL, shaftW / 2);
          ctx.lineTo(0, shaftW / 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else {
        const midOffX = ox * 0.5, midOffY = oy * 0.5;
        const unitOutX = -v.nx * w.innerSide, unitOutY = -v.ny * w.innerSide;
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.moveTo(p0.x,p0.y); ctx.lineTo(p1.x,p1.y); ctx.lineTo(e1.x,e1.y); ctx.lineTo(e0.x,e0.y); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = isSel ? "#0ea5e9" : "#696969"; ctx.lineWidth = 0.85;
        ctx.beginPath(); ctx.moveTo(p0.x,p0.y); ctx.lineTo(p1.x,p1.y); ctx.moveTo(e0.x,e0.y); ctx.lineTo(e1.x,e1.y); ctx.stroke();
        const drawFrameRect = (dStart, dEnd, depthD) => {
          const hd = depthD / 2;
          const a = worldToScreen(fIn.x+v.ux*dStart+midOffX-unitOutX*hd, fIn.y+v.uy*dStart+midOffY-unitOutY*hd);
          const b = worldToScreen(fIn.x+v.ux*dEnd  +midOffX-unitOutX*hd, fIn.y+v.uy*dEnd  +midOffY-unitOutY*hd);
          const c = worldToScreen(fIn.x+v.ux*dEnd  +midOffX+unitOutX*hd, fIn.y+v.uy*dEnd  +midOffY+unitOutY*hd);
          const d = worldToScreen(fIn.x+v.ux*dStart+midOffX+unitOutX*hd, fIn.y+v.uy*dStart+midOffY+unitOutY*hd);
          ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y); ctx.closePath();
          ctx.fill(); ctx.stroke();
        };
        const drawSpanLines = (ds, de) => {
          const sashOff = 0.03;
          ctx.strokeStyle = isSel ? "#0ea5e9" : "#555555"; ctx.lineWidth = 0.8;
          for (const sg of [-1, 1]) {
            const la = worldToScreen(fIn.x+v.ux*ds+midOffX+unitOutX*sashOff*sg, fIn.y+v.uy*ds+midOffY+unitOutY*sashOff*sg);
            const lb = worldToScreen(fIn.x+v.ux*de+midOffX+unitOutX*sashOff*sg, fIn.y+v.uy*de+midOffY+unitOutY*sashOff*sg);
            ctx.beginPath(); ctx.moveTo(la.x,la.y); ctx.lineTo(lb.x,lb.y); ctx.stroke();
          }
          ctx.strokeStyle = isSel ? "#38bdf8" : (isR ? "#0284c7" : "#555555"); ctx.lineWidth = 1.8;
          const ga = worldToScreen(fIn.x+v.ux*ds+midOffX, fIn.y+v.uy*ds+midOffY);
          const gb = worldToScreen(fIn.x+v.ux*de+midOffX, fIn.y+v.uy*de+midOffY);
          ctx.beginPath(); ctx.moveTo(ga.x,ga.y); ctx.lineTo(gb.x,gb.y); ctx.stroke();
        };
        const latW = 0.05, latD = 0.06; // Montanti laterali 5x6 cm
        const cenW = 0.08, cenD = 0.05; // Montante centrale (2 ante) 5x8 cm
        if (op.kind === "french_door" && op.doorType === "scorrevole") {
          const midD = (d0 + d1) / 2;
          ctx.save(); ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 1.8;
          const s1a = worldToScreen(fIn.x+v.ux*(d0+latW)+midOffX-unitOutX*0.02, fIn.y+v.uy*(d0+latW)+midOffY-unitOutY*0.02);
          const s1b = worldToScreen(fIn.x+v.ux*(midD+0.03)+midOffX-unitOutX*0.02, fIn.y+v.uy*(midD+0.03)+midOffY-unitOutY*0.02);
          const s2a = worldToScreen(fIn.x+v.ux*(midD-0.03)+midOffX+unitOutX*0.02, fIn.y+v.uy*(midD-0.03)+midOffY+unitOutY*0.02);
          const s2b = worldToScreen(fIn.x+v.ux*(d1-latW)+midOffX+unitOutX*0.02, fIn.y+v.uy*(d1-latW)+midOffY+unitOutY*0.02);
          ctx.beginPath(); ctx.moveTo(s1a.x,s1a.y); ctx.lineTo(s1b.x,s1b.y); ctx.moveTo(s2a.x,s2a.y); ctx.lineTo(s2b.x,s2b.y); ctx.stroke();
          ctx.restore();
        } else if ((op.leaves || 2) === 2) {
          const midD = (d0 + d1) / 2;
          drawSpanLines(d0 + latW, midD - cenW / 2);
          drawSpanLines(midD + cenW / 2, d1 - latW);
        } else {
          drawSpanLines(d0 + latW, d1 - latW);
        }
        ctx.save();
        ctx.fillStyle = isSel ? "#38bdf8" : "#f8fafc";
        ctx.strokeStyle = isSel ? "#0284c7" : "#222222"; ctx.lineWidth = 1.0;
        drawFrameRect(d0, d0 + latW, latD);
        drawFrameRect(d1 - latW, d1, latD);
        if (op.leaves > 2) {
          for (let k=1; k<op.leaves; k++) {
            const pos = d0 + (d1-d0)*k/op.leaves;
            drawFrameRect(pos-cenW/2,pos+cenW/2,cenD);
          }
        }
        if ((op.leaves || 2) === 2 && !(op.kind === "french_door" && op.doorType === "scorrevole")) {
          const midD = (d0 + d1) / 2;
          drawFrameRect(midD - cenW / 2, midD + cenW / 2, cenD);
        }
        if (op.kind === "french_door" && op.doorType !== "scorrevole" && !(op.leaves>2)) {
          const inSign = w.innerSide, nLeaves = (op.leaves || 2) === 2 ? 2 : 1;
          const swX = v.nx * inSign, swY = v.ny * inSign;
          const drawPfLeaf = (hingeD, openDir, leafW) => {
            const hW = { x: fIn.x + v.ux * hingeD, y: fIn.y + v.uy * hingeD };
            const sH = worldToScreen(hW.x, hW.y);
            const sTip = worldToScreen(hW.x + swX * leafW, hW.y + swY * leafW);
            const sEnd = worldToScreen(hW.x + v.ux * openDir * leafW, hW.y + v.uy * openDir * leafW);
            const rPx = leafW * cam.scale;
            ctx.strokeStyle = isSel ? "#0ea5e9" : (isR ? "#0284c7" : "#333333");
            ctx.lineWidth = 1.6; ctx.setLineDash([]);
            ctx.beginPath(); ctx.moveTo(sH.x, sH.y); ctx.lineTo(sTip.x, sTip.y); ctx.stroke();
            const a1 = Math.atan2(sEnd.y - sH.y, sEnd.x - sH.x), a2 = Math.atan2(sTip.y - sH.y, sTip.x - sH.x);
            let da = a2 - a1; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
            ctx.lineWidth = 0.9; ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.arc(sH.x, sH.y, rPx, a1, a2, da < 0); ctx.stroke();
            ctx.setLineDash([]);
          };
          if (nLeaves === 2) {
            const lw = Math.max(0.25, (op.width - latW * 2) * 0.5);
            drawPfLeaf(d0 + latW, 1, lw);
            drawPfLeaf(d1 - latW, -1, lw);
          } else {
            const lw = Math.max(0.35, op.width - latW * 2);
            if (op.swingDir === "DX") drawPfLeaf(d1 - latW, -1, lw);
            else drawPfLeaf(d0 + latW, 1, lw);
          }
        }
        if (op.openMode === "vasistas") {
          const inX = v.nx * w.innerSide, inY = v.ny * w.innerSide;
          const va = worldToScreen(fIn.x+v.ux*(d0+latW), fIn.y+v.uy*(d0+latW));
          const vb = worldToScreen(fIn.x+v.ux*(d1-latW), fIn.y+v.uy*(d1-latW));
          const vm = worldToScreen(fIn.x+v.ux*((d0+d1)/2)+inX*0.22, fIn.y+v.uy*((d0+d1)/2)+inY*0.22);
          ctx.strokeStyle = isSel ? "#0ea5e9" : (isR ? "#0284c7" : "#696969"); ctx.lineWidth = 1.0; ctx.setLineDash([4,3]);
          ctx.beginPath(); ctx.moveTo(va.x,va.y); ctx.lineTo(vm.x,vm.y); ctx.lineTo(vb.x,vb.y); ctx.stroke();
          ctx.setLineDash([]);
        }
        if (op.kind === "window" && op.openMode !== "vasistas" && !(op.leaves>2)) {
          const inX = v.nx * wOff.sIn, inY = v.ny * wOff.sIn;
          const nL = op.leaves === 1 ? 1 : 2;
          const leafW = op.width / nL;
          const b0x = fIn.x + v.ux * d0, b0y = fIn.y + v.uy * d0;
          const b1x = fIn.x + v.ux * d1, b1y = fIn.y + v.uy * d1;
          ctx.save();
          ctx.strokeStyle = isSel ? "#0ea5e9" : (isR ? "#0284c7" : "#696969");
          ctx.lineWidth = 0.78; ctx.setLineDash([3.5, 3]);
          const drawWinLeaf = (hxW, hyW, tipX, tipY) => {
            const sh = worldToScreen(hxW, hyW);
            const sOpen = worldToScreen(hxW + inX * leafW, hyW + inY * leafW);
            const sClosed = worldToScreen(tipX, tipY);
            ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sOpen.x, sOpen.y); ctx.stroke();
            const rPx = Math.hypot(sOpen.x - sh.x, sOpen.y - sh.y);
            const a1 = Math.atan2(sClosed.y - sh.y, sClosed.x - sh.x);
            const a2 = Math.atan2(sOpen.y - sh.y, sOpen.x - sh.x);
            let diff = a2 - a1; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
            ctx.beginPath(); ctx.arc(sh.x, sh.y, rPx, a1, a2, diff < 0); ctx.stroke();
          };
          if (nL === 1) {
            if (op.swingDir === "DX") drawWinLeaf(b1x, b1y, b0x, b0y);
            else drawWinLeaf(b0x, b0y, b1x, b1y);
          } else {
            const bmx = (b0x + b1x) * 0.5, bmy = (b0y + b1y) * 0.5;
            drawWinLeaf(b0x, b0y, bmx, bmy);
            drawWinLeaf(b1x, b1y, bmx, bmy);
          }
          ctx.restore();
        }
        if (op.hasShutterBox) {
          const inX = v.nx * wOff.sIn, inY = v.ny * wOff.sIn;
          const isFlush = op.shutterBoxType === "filo_muro";
          const sbD = isFlush ? -Math.min(0.14, wOff.th * 0.55) : 0.14;
          const sa = worldToScreen(fIn.x+v.ux*Math.max(0, d0-0.06), fIn.y+v.uy*Math.max(0, d0-0.06));
          const sb = worldToScreen(fIn.x+v.ux*Math.min(v.len, d1+0.06), fIn.y+v.uy*Math.min(v.len, d1+0.06));
          const sc = worldToScreen(fIn.x+v.ux*Math.min(v.len, d1+0.06)+inX*sbD, fIn.y+v.uy*Math.min(v.len, d1+0.06)+inY*sbD);
          const sd = worldToScreen(fIn.x+v.ux*Math.max(0, d0-0.06)+inX*sbD, fIn.y+v.uy*Math.max(0, d0-0.06)+inY*sbD);
          ctx.strokeStyle = isSel ? "#0ea5e9" : "#696969"; ctx.lineWidth = 0.9; ctx.setLineDash([3,3]);
          ctx.beginPath(); ctx.moveTo(sa.x,sa.y); ctx.lineTo(sd.x,sd.y); ctx.lineTo(sc.x,sc.y); ctx.lineTo(sb.x,sb.y); ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
      // UNI 7895 Architectural Axis Label:
      // - Finestre e Porte-Finestre: cerchio codice (F1/PF1) nel VANO INTERNO, sole misure L/H ESTERNE al muro!
      // - Porte e Aperture: codice e misure L/H subito dopo il filo interno del muro!
      const midAlong = d0 + op.width / 2;
      const inN = wOff.sIn;
      const hasRad = st.electrical.some(e => e.hostWallId === w.id && Math.abs(e.distanceFromStart - midAlong) < op.width * 0.7);
      const isWinExt = (op.kind === "window" || op.kind === "french_door");
      let axStart, axMid, axEnd;
      if (isWinExt) {
        const outX = -v.nx * inN, outY = -v.ny * inN;
        const extDimDist = Math.max(0.24, 27 / cam.scale);
        const extTipDist = extDimDist + Math.max(0.14, 14 / cam.scale);
        const badgeInDist = hasRad ? Math.max(0.46, 36 / cam.scale) : Math.max(0.30, 24 / cam.scale);
        axStart = worldToScreen(fIn.x + v.ux*midAlong + ox + outX*extTipDist, fIn.y + v.uy*midAlong + oy + outY*extTipDist);
        axMid   = worldToScreen(fIn.x + v.ux*midAlong + ox + outX*extDimDist, fIn.y + v.uy*midAlong + oy + outY*extDimDist);
        axEnd   = worldToScreen(fIn.x + v.ux*midAlong + v.nx*inN*badgeInDist, fIn.y + v.uy*midAlong + v.ny*inN*badgeInDist);
      } else {
        const dimDist = hasRad ? Math.max(0.32, 30 / cam.scale) : Math.max(0.18, 17 / cam.scale);
        const badgeDist = dimDist + Math.max(0.28, 28 / cam.scale);
        axStart = worldToScreen(fIn.x + v.ux*midAlong + ox*1.06, fIn.y + v.uy*midAlong + oy*1.06);
        axMid   = worldToScreen(fIn.x + v.ux*midAlong + v.nx*inN*dimDist, fIn.y + v.uy*midAlong + v.ny*inN*dimDist);
        axEnd   = worldToScreen(fIn.x + v.ux*midAlong + v.nx*inN*badgeDist, fIn.y + v.uy*midAlong + v.ny*inN*badgeDist);
      }

      if(cam.scale<36&&!isSel&&!op._ruleWarn){ctx.restore();continue}
      ctx.setLineDash([]);
      ctx.strokeStyle = isSel ? "#0ea5e9" : (isR ? "rgba(30,41,59,0.52)" : "rgba(148,163,184,0.52)");
      ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.moveTo(axStart.x, axStart.y); ctx.lineTo(axEnd.x, axEnd.y); ctx.stroke();

      openingBadges.push({id:op.id,x:axEnd.x,y:axEnd.y});
      // Code badge at inner end (Box for Door P1, Circle for Window/PF)
      ctx.save();
      ctx.translate(axEnd.x, axEnd.y);
      ctx.fillStyle = "rgba(255,255,255,0.94)";
      ctx.strokeStyle = isSel ? "#0ea5e9" : (isR ? (op.kind==="door" ? "#b45309" : "#0284c7") : "#555555");
      ctx.lineWidth = 1.05;
      const codeLbl = (op.hasShutterBox && (op.kind === "window" || op.kind === "french_door")) ? `${op.code},c` : op.code;
      const radB = codeLbl.length > 3 ? 12.5 : 10;
      if (op.kind === "door") { ctx.fillRect(-11, -7, 22, 14); ctx.strokeRect(-11, -7, 22, 14); }
      else { ctx.beginPath(); ctx.arc(0, 0, radB, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      ctx.font = codeLbl.length > 3 ? "700 7.2px ui-monospace, monospace" : "700 8px ui-monospace, monospace";
      ctx.fillStyle = isSel ? "#0ea5e9" : (isR ? "#0f172a" : "#333333");
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if(/^pingr?$/i.test(codeLbl)){
        ctx.fillText("P",-8,.5);ctx.font="italic 700 8px sans-serif";ctx.fillText("ingr",2,.5)
      }else ctx.fillText(codeLbl,0,.5);
      if(op.kind==="window" && op.zElevation+op.height>(w.height||st.roomHeight)+1e-6){
        ctx.beginPath();ctx.arc(radB*.78,-radB*.78,4.6,0,Math.PI*2);ctx.fillStyle="#dc2626";ctx.fill();ctx.strokeStyle="white";ctx.lineWidth=1.2;ctx.stroke();
      }
      ctx.restore();

      // L and H straddling the perpendicular axis RIGHT AFTER the wall face (with crisp background halo)
      ctx.save();
      const axisAng = Math.atan2(axEnd.y - axStart.y, axEnd.x - axStart.x);
      let txtAng = axisAng;
      if (txtAng > Math.PI / 2) txtAng -= Math.PI;
      if (txtAng <= -Math.PI / 2) txtAng += Math.PI;
      ctx.translate(axMid.x, axMid.y); ctx.rotate(txtAng);
      ctx.font = "700 8.2px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.strokeStyle = isR ? "rgba(229,233,239,0.92)" : "rgba(255,255,255,0.95)";
      ctx.lineWidth = 2.6;
      const wLbl = Utils.fmtDim(op.width, st.unit), hLbl = Utils.fmtDim(op.height, st.unit);
      ctx.fillStyle = isSel ? "#0ea5e9" : (isR ? "#0f172a" : "#333333");
      ctx.textBaseline = "bottom";
      ctx.strokeText(wLbl, 0, -2.0); ctx.fillText(wLbl, 0, -2.0);
      ctx.textBaseline = "top";
      ctx.strokeText(hLbl, 0, 2.0); ctx.fillText(hLbl, 0, 2.0);
      ctx.restore();

      // Window sill ("Soglia = 1.00") tucked cleanly against outer wall face (offset along sill so it never crosses axis L/H!)
      if (op.kind === "window") {
        ctx.save();
        const sogAlong=midAlong;
        const sogOut = 6.5 / cam.scale;
        const sogPt = worldToScreen(fIn.x+v.ux*sogAlong+ox-v.nx*inN*sogOut,fIn.y+v.uy*sogAlong+oy-v.ny*inN*sogOut);
        let wallAng = -v.angle;
        if (wallAng > Math.PI / 2) wallAng -= Math.PI;
        if (wallAng <= -Math.PI / 2) wallAng += Math.PI;
        ctx.translate(sogPt.x, sogPt.y); ctx.rotate(wallAng);
        ctx.font = "italic 600 7.2px -apple-system, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const sVal = st.unit === "cm" ? Math.round(op.zElevation * 100) : op.zElevation.toFixed(2).replace(".", ",");
        ctx.strokeStyle = isR ? "rgba(229,233,239,0.92)" : "rgba(255,255,255,0.95)";
        ctx.lineWidth = 2.6;
        ctx.strokeText(`Soglia ${sVal}`, 0, 0);
        ctx.fillStyle = "#334155";
        ctx.fillText(`Soglia ${sVal}`, 0, 0);
        ctx.restore();
      }
      if (op._ruleWarn) {
        const wPt = worldToScreen(fIn.x + v.ux * midAlong, fIn.y + v.uy * midAlong);
        ctx.save();
        const badgeTxt = "⚠️ REGOLA";
        ctx.font = "800 7.5px ui-monospace, monospace";
        const btw = ctx.measureText(badgeTxt).width + 8;
        ctx.fillStyle = "rgba(220,38,38,0.92)";
        rr(wPt.x - btw/2, wPt.y - 22, btw, 13, 3.5); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(badgeTxt, wPt.x, wPt.y - 15.5);
        ctx.restore();
      }
      ctx.restore();
    }

    // OPENING REVIEW SEMI-OPAQUE COLORED OVERLAY IN 2D (Porta / Finestra / PF / Varco / Chiudi muro)
    if (typeof OpeningReview !== "undefined" && OpeningReview.active) {
      for (const op of st.openings) {
        const w = ProjectStore.getWallById(op.hostWallId); if (!w) continue;
        const v = Utils.wallVec(w), d0 = op.distanceFromStart, d1 = d0 + op.width;
        const ox = -v.nx * w.innerSide * w.thickness, oy = -v.ny * w.innerSide * w.thickness;
        const fIn=Utils.getWallFaces(w).in1;
      const p0 = worldToScreen(fIn.x + v.ux * d0, fIn.y + v.uy * d0);
        const p1 = worldToScreen(fIn.x + v.ux * d1, fIn.y + v.uy * d1);
        const e0 = worldToScreen(fIn.x + v.ux * d0 + ox, fIn.y + v.uy * d0 + oy);
        const e1 = worldToScreen(fIn.x + v.ux * d1 + ox, fIn.y + v.uy * d1 + oy);
        const stInfo = OpeningReview.styleOf(op);
        ctx.save();
        ctx.fillStyle = stInfo.fill2D;
        ctx.strokeStyle = stInfo.stroke2D;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(e1.x, e1.y); ctx.lineTo(e0.x, e0.y); ctx.closePath();
        ctx.fill(); ctx.stroke();
        if (OpeningReview.view(op)._revState === "none") {
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(e1.x, e1.y); ctx.moveTo(p1.x, p1.y); ctx.lineTo(e0.x, e0.y); ctx.stroke();
        }
        const mx = (p0.x + p1.x + e0.x + e1.x) / 4, my = (p0.y + p1.y + e0.y + e1.y) / 4;
        const lbl = `${stInfo.short} ${op.width.toFixed(2)}`;
        ctx.font = "800 8.5px ui-monospace, monospace";
        const tw = ctx.measureText(lbl).width + 10;
        ctx.fillStyle = stInfo.badgeBg; ctx.strokeStyle = stInfo.stroke2D; ctx.lineWidth = 1.4;
        rr(mx - tw / 2, my - 8, tw, 16, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(lbl, mx, my + 0.5);
        ctx.restore();
      }
    }

    const compactBadges=[];
    // EDITABLE RED FLOOR POLYLINE + VERTEX HANDLES FOR EACH VANO (IfcSpace)
    if (ProjectStore.isLayerOn("VANI_LOCALI")) {
      let gMinX = 1e9, gMaxX = -1e9, gMinY = 1e9, gMaxY = -1e9;
      let topMostDrawnY = -1e9;
      for (const w of st.walls) {
        gMinX = Math.min(gMinX, w.x1, w.x2); gMaxX = Math.max(gMaxX, w.x1, w.x2);
        gMinY = Math.min(gMinY, w.y1, w.y2); gMaxY = Math.max(gMaxY, w.y1, w.y2);
        // Compute highest outer dimension line Y for this wall
        const v = Utils.wallVec(w), outSign = -w.innerSide;
        const wOpsTop = st.openings.filter(o => o.hostWallId === w.id);
        const hasExtWinTop = wOpsTop.some(o => o.kind === "window" || o.kind === "french_door");
        const maxDimOff = outSign * (w.thickness + (hasExtWinTop ? Math.max(1.18, 96 / cam.scale) : (wOpsTop.length ? 1.12 : 0.80)));
        const dY1 = w.y1 + v.ny * maxDimOff, dY2 = w.y2 + v.ny * maxDimOff;
        topMostDrawnY = Math.max(topMostDrawnY, w.y1, w.y2, dY1, dY2);
      }
      for (const rm of (st.rooms || [])) {
        for (const pt of (rm.poly || [])) {
          gMinX = Math.min(gMinX, pt.x); gMaxX = Math.max(gMaxX, pt.x);
          gMinY = Math.min(gMinY, pt.y); gMaxY = Math.max(gMaxY, pt.y);
          topMostDrawnY = Math.max(topMostDrawnY, pt.y);
        }
      }
      if (topMostDrawnY < -1e8) topMostDrawnY = 5.6;

      const extTags = [];
      const measureTagBox = (rm, m) => {
        const isExt = Utils.isRoomExternal(rm);
        const hVal = rm.height || st.roomHeight;
        const volVal = +(m.netArea * hVal).toFixed(2);
        const l1 = rm.code.toUpperCase();
        const l2 = `(${(rm.use || "LOCALE").toUpperCase()})`;
        const l3 = `S = ${m.netArea.toFixed(2).replace(".", ",")} m²`;
        const l4 = isExt ? "" : `Vol = ${volVal.toFixed(2).replace(".", ",")} m³`;
        ctx.save();
        ctx.font = "800 10px -apple-system, sans-serif"; const w1 = ctx.measureText(l1).width;
        ctx.font = "italic 500 9px Arial,sans-serif"; const w2 = ctx.measureText(l2).width;
        ctx.font = "600 9px Arial"; const w3 = ctx.measureText(l3).width; const w4 = l4 ? ctx.measureText(l4).width : 0;
        ctx.restore();
        const boxW = Math.max(54, Math.ceil(Math.max(w1, w2, w3, w4)) + 10);
        const boxH = isExt ? 33 : 42;
        return { boxW, boxH, l1, l2, l3, l4, isExt };
      };
      const drawTagBox = (rm, m, tx, ty, isExtBox, isSelRm) => {
        const { boxW, boxH, l1, l2, l3, l4 } = measureTagBox(rm, m);
        roomTargets.push({id:rm.id,x:tx,y:ty,w:boxW,h:boxH});
        ctx.save();
        ctx.translate(tx, ty);
        ctx.fillStyle=isSelRm?"#c3f6eb":"#f1fcf9";
        ctx.strokeStyle=isSelRm?"#00746d":"#59928f";
        ctx.lineWidth = isSelRm ? 1.4 : 0.85;
        rr(-boxW / 2, -boxH / 2, boxW, boxH, 5); ctx.fill(); ctx.stroke();
        Desktop12.roomMark(ctx,rm,st,boxW,boxH);

        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const drawCrisp = (txt, y, font, fill) => {
          ctx.font = font;
          ctx.fillStyle=txt===l1?"#00655d":fill;
          ctx.fillText(txt, 0, y);
        };
        if (l4) {
          drawCrisp(l1, -13, "800 10px -apple-system, sans-serif", "#0f172a");
          drawCrisp(l2, -4, "italic 500 9px Arial,sans-serif", "#1e293b");
          drawCrisp(l3, 5.5, "600 9px Arial", "#1e293b");
          drawCrisp(l4, 14.5, "600 9px Arial", "#1e293b");
        } else {
          drawCrisp(l1, -9.5, "800 10px -apple-system, sans-serif", "#0f172a");
          drawCrisp(l2, 0.5, "italic 500 9px Arial,sans-serif", "#1e293b");
          drawCrisp(l3, 10, "600 9px Arial", "#1e293b");
        }
        ctx.restore();
      };

      for (const rm of (st.rooms || [])) {
        if (!rm.poly || rm.poly.length < 3) continue;
        const isSelRm = sel && (sel.type === "room" || sel.type === "room_vertex") && sel.id === rm.id;
        const m = Utils.computeRoomNetArea(rm, st.walls, st.columns);

        // Red floor boundary polyline
        ctx.save();
        ctx.strokeStyle = isSelRm ? "#078577" : "transparent";
        ctx.lineWidth = isSelRm ? 1.7 : isR?.9:1.35;
        ctx.setLineDash([]);
        ctx.beginPath();
        rm.poly.forEach((pt, i) => { const s = worldToScreen(pt.x, pt.y); if (i===0) ctx.moveTo(s.x,s.y); else ctx.lineTo(s.x,s.y); });
        ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);

        // Discreet non-interactive corner markers (read-only room boundary)
        ctx.fillStyle = isSelRm?"#078577":"transparent";
        for (let i = 0; i < rm.poly.length; i++) {
          const s = worldToScreen(rm.poly[i].x, rm.poly[i].y);
          ctx.beginPath(); ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();

        // Check if label fits comfortably inside room footprint
        let rMinX=1e9, rMaxX=-1e9, rMinY=1e9, rMaxY=-1e9;
        for (const pt of rm.poly) { rMinX=Math.min(rMinX,pt.x); rMaxX=Math.max(rMaxX,pt.x); rMinY=Math.min(rMinY,pt.y); rMaxY=Math.max(rMaxY,pt.y); }
        const { boxW, boxH } = measureTagBox(rm, m);
        const wPx = (rMaxX - rMinX) * cam.scale, hPx = (rMaxY - rMinY) * cam.scale;
        const fitsInside = (wPx >= boxW * 1.48 && hPx >= boxH * 1.60);
        const anchor=Utils.roomAnchor(rm),sc=worldToScreen(anchor.x,anchor.y);
        if ((cam.scale<36 || canvas.clientWidth<600&&cam.scale<48)) {
          compactBadges.push(()=>{
          const label=String(rm.use||'Vano').replace('Soggiorno','Sogg.').replace("Balcone","Balc.");
          const shift=0;
          ctx.save();ctx.translate(sc.x,sc.y+shift);ctx.textAlign="center";ctx.textBaseline="middle";
          ctx.fillStyle=isSelRm?"#c3f6eb":"#f1fcf9";ctx.strokeStyle=isSelRm?"#00746d":"#59928f";ctx.lineWidth=isSelRm?1.4:1;const inset=wPx>65&&hPx>47?44:4;
          const w=Math.max(24,Math.min(72,wPx-inset));
          if(hPx<48||wPx<62){
            const tiny=wPx>50?label:String(rm.code||"").replace(/^VANO /,"");
            const tinyW=Math.max(18,Math.min(w-16,56));roomTargets.push({id:rm.id,x:sc.x,y:sc.y,w:tinyW,h:14});rr(-tinyW/2,-7,tinyW,14,4);ctx.fill();ctx.stroke();ctx.font=wPx>50?"italic 9px Arial":"bold 9px Arial";ctx.fillStyle="#132f43";ctx.fillText(tiny,0,0,tinyW-2);ctx.restore();return;
          }
          roomTargets.push({id:rm.id,x:sc.x,y:sc.y,w,h:28});rr(-w/2,-14,w,28,5);ctx.fill();ctx.stroke();Desktop12.roomMark(ctx,rm,st,w,28);
          ctx.font="italic 600 9px Arial";ctx.fillStyle="#00655d";ctx.fillText(label,0,-5,w-4);
          ctx.font="bold 10px Arial";ctx.fillStyle="#132f43";ctx.fillText(m.netArea.toFixed(2).replace('.',',')+" m²",0,6,w-4);ctx.restore()})
        }else if (fitsInside || VillaTools.demo()&&wPx>=boxW+4&&hPx>=boxH+4) {
          drawTagBox(rm, m, sc.x, sc.y, false, isSelRm);
        } else {
          extTags.push({ rm, m, sc, isSelRm, boxW, boxH });
        }
      }

      // Align ALL external room labels cleanly in a single horizontal row ABOVE the highest drawn dimension line!
      if (extTags.length > 0) {
        extTags.sort((a, b) => a.sc.x - b.sc.x);
        const topDrawnScreenY = worldToScreen(0, topMostDrawnY).y;
        // Place bottom edge of label box (rowY + 25) at least 34px ABOVE the highest drawn dimension/wall!
        const rowY = topDrawnScreenY - 34 - 21;
        const gap = 6;
        let prevRight = 72; // Clear of left vertical dock
        for (const item of extTags) {
          item.tx = Math.max(prevRight + item.boxW / 2, item.sc.x);
          prevRight = item.tx + item.boxW / 2 + gap;
        }
        // Shift left slightly if rightmost box exceeds viewport width
        const maxRight = r.width - 12;
        const overflow = prevRight - gap - maxRight;
        if (overflow > 0) {
          for (const item of extTags) item.tx = Math.max(72 + item.boxW / 2, item.tx - overflow);
        }
        for (const item of extTags) {
          const { rm, m, sc, isSelRm, tx, boxH } = item;
          // Straight leader line from room center (sc.x, sc.y) up to bottom edge of top-aligned label!
          ctx.save();
          ctx.strokeStyle = isSelRm ? "#ef4444" : "#555555";
          ctx.lineWidth = 1.1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(sc.x, sc.y);
          ctx.lineTo(tx, rowY + boxH / 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = isSelRm ? "#ef4444" : "#0ea5e9";
          ctx.beginPath(); ctx.arc(sc.x, sc.y, 3.0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          drawTagBox(rm, m, tx, rowY, true, isSelRm);
        }
      }
    }

    // MEP / IMPIANTI
    for (const el of st.electrical) {
      const lyr = el.layer || "IMPIANTI_LUCE"; if (!ProjectStore.isLayerOn(lyr)) continue;
      const isSel = sel && sel.type === "electrical" && sel.id === el.id, p = ProjectStore.getHostedWorld(el);
      const off = el.hostWallId ? Utils.getWallMountedOffset(p.wall, el.side, /^caldaia/.test(el.kind)?Math.max(.17,7/cam.scale):0.10) : 0; const sc = worldToScreen(p.x+p.nx*off, p.y+p.ny*off);
      ctx.save(); ctx.translate(sc.x, sc.y); ctx.rotate(-p.angle);
      const isFire = lyr === "SICUREZZA_ANTINCENDIO";
      const col = !isR&&!isSel&&!el.inVoid?"#333":el.inVoid ? "#ef4444" : (isSel ? "#0ea5e9" : (isFire ? "#dc2626" : (lyr==="IMPIANTI_FM"?"#ea580c":(lyr==="IMPIANTI_GAS"?"#ca8a04":(lyr==="IMPIANTI_IDRAULICI"?"#2563eb":"#eab308")))));
      // Optional 15m / 20m Fire Coverage Radius Circle
      if (isFire && ProjectStore.showFireRadius && el.radius) {
        ctx.save(); ctx.strokeStyle = "rgba(220,38,38,0.45)"; ctx.fillStyle = "rgba(220,38,38,0.06)"; ctx.lineWidth = 1.2; ctx.setLineDash([6,4]);
        ctx.beginPath(); ctx.arc(0, 0, el.radius * cam.scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      if(['outlet','switch'].includes(el.kind)){ctx.fillStyle='#fff';ctx.strokeStyle=isSel?'#008aad':'#25394a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();ctx.stroke()}
      if (el.inVoid) {
        ctx.save();ctx.translate(14,-14);ctx.fillStyle="#fde68a";ctx.strokeStyle="#b45309";ctx.lineWidth=1.4;
        ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(8,7);ctx.lineTo(-8,7);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.fillStyle="#78350f";ctx.font="700 11px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("!",0,2);ctx.restore();
      }
      if (Desktop12.plate(ctx,el,isR)) {ctx.restore();continue;}
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = isSel ? 2.1 : 1.35;
      const wPx = (el.L || 0.20) * cam.scale;
      if (el.kind === "radiator" || el.kind === "fancoil" || el.kind === "ac_split") {
        ctx.fillStyle = isSel ? "rgba(56,189,248,0.28)" : "rgba(255,255,255,0.88)";
        if (el.kind === "radiator") {
          const n = Math.max(2, parseInt(el.elements, 10) || 8), cellW = wPx / n;
          ctx.fillRect(-wPx/2, -5.5, wPx, 11); ctx.strokeRect(-wPx/2, -5.5, wPx, 11);
          for (let i = 1; i < n; i++) { const x = -wPx/2 + cellW * i; ctx.beginPath(); ctx.moveTo(x, -5.5); ctx.lineTo(x, 5.5); ctx.stroke(); }
        } else {
          ctx.fillRect(-wPx/2, -5, wPx, 10); ctx.strokeRect(-wPx/2, -5, wPx, 10);
        }
      } else if (el.kind === "scaldabagno_el" || el.kind === "scaldaacqua_pdc") {
        const radPx = Math.max(6, wPx * 0.48);
        ctx.fillStyle = isSel ? "rgba(56,189,248,0.35)" : "rgba(224,242,254,0.92)";
        ctx.beginPath(); ctx.arc(0, 0, radPx, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#0369a1"; ctx.font = "800 6.5px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(el.kind === "scaldaacqua_pdc" ? "PdC" : "SB", 0, 0.5);
      } else if (el.kind === "panel") {
        ctx.fillStyle = isSel ? "rgba(56,189,248,0.3)" : "rgba(255,255,255,0.9)";
        ctx.fillRect(-wPx/2, -6, wPx, 12); ctx.strokeRect(-wPx/2, -6, wPx, 12);
        ctx.beginPath(); ctx.moveTo(-wPx/2,-6); ctx.lineTo(wPx/2,6); ctx.stroke();
        const legend="Q.E. "+(el.modules||6)+"mod";
        ctx.save();if(Math.cos(p.angle)<-.01)ctx.rotate(Math.PI);
        ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillStyle="#102a43";ctx.lineWidth=3.5;ctx.strokeStyle="white";ctx.strokeText(legend,0,-10);ctx.fillText(legend,0,-10);ctx.restore();
      } else if (el.kind === "caldaia" || el.kind === "caldaia_int" || el.kind === "caldaia_est") {
        const bW = Math.max(18, (el.L || 0.50) * cam.scale);
        const bD = Math.max(12, 0.32 * cam.scale);
        ctx.fillStyle = isSel ? "rgba(56,189,248,0.28)" : "rgba(255,255,255,0.96)";
        ctx.strokeStyle = isSel ? "#0284c7" : "#222222"; ctx.lineWidth = isSel ? 1.8 : 1.3;
        ctx.fillRect(-bW/2, -bD/2, bW, bD); ctx.strokeRect(-bW/2, -bD/2, bW, bD);
        ctx.save();ctx.lineWidth=1.1;ctx.setLineDash([3,3]);ctx.beginPath();
        ctx.moveTo(-bW/2,-bD/2);ctx.lineTo(bW/2,bD/2);ctx.moveTo(-bW/2,bD/2);ctx.lineTo(bW/2,-bD/2);ctx.stroke();ctx.restore();
        ctx.fillStyle = "#0f172a"; ctx.font = `800 ${Math.max(12, bD * .79).toFixed(1)}px ui-monospace, monospace`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.save();ctx.strokeStyle="#fff";ctx.lineWidth=3;ctx.strokeText("C",0,.5);ctx.restore();ctx.fillText("C",0,.5);
      } else if (el.kind === "ceiling_light") {
        ctx.fillStyle = (isR?"rgba(250, 204, 21, 0.35)":"#555"); ctx.strokeStyle = isSel ? "#0ea5e9" : (isR?"#eab308":"#555"); ctx.lineWidth = isSel ? 2.1 : 1.7;
        ctx.beginPath(); ctx.arc(0,0,6.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-4.4,-4.4); ctx.lineTo(4.4,4.4); ctx.moveTo(4.4,-4.4); ctx.lineTo(-4.4,4.4); ctx.stroke();
      } else if (el.kind === "wall_sconce" || el.kind === "wall_sconce_ext") {
        const dirY = (el.side || 1) < 0 ? 1 : -1;
        ctx.strokeStyle = isSel ? "#0ea5e9" : (isR?"#eab308":"#555"); ctx.lineWidth = isSel ? 2.0 : 1.6;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, dirY * 6); ctx.stroke();
        ctx.fillStyle = el.kind === "wall_sconce_ext" ? (isR?"rgba(250, 204, 21, 0.55)":"#555") : (isR?"rgba(250, 204, 21, 0.32)":"#555");
        ctx.beginPath(); ctx.arc(0, dirY * 10, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-3.6, dirY * 10 - 3.6); ctx.lineTo(3.6, dirY * 10 + 3.6); ctx.moveTo(3.6, dirY * 10 - 3.6); ctx.lineTo(-3.6, dirY * 10 + 3.6); ctx.stroke();
      } else if (el.kind === "switch") {
        ctx.beginPath(); ctx.arc(0,0,3.5,0,Math.PI*2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(2.5,-2.5); ctx.lineTo(8,-8); ctx.stroke();
      } else if (el.kind === "outlet") {
        ctx.beginPath(); ctx.arc(0,0,4.5,Math.PI,0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0,-4.5); ctx.lineTo(0,-9); ctx.stroke();
      } else if (el.kind === "gas") {
        ctx.fillStyle = (isR?"#facc15":"#555"); ctx.strokeStyle = "#000000"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-7,-5); ctx.lineTo(0,0); ctx.lineTo(-7,5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(7,-5); ctx.lineTo(0,0); ctx.lineTo(7,5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0,0,3.2,0,Math.PI*2); ctx.fill(); ctx.stroke();
      } else if (el.kind === "ext_polv" || el.kind === "ext_co2") {
        const eR = Math.max(5, (el.L||.22)*cam.scale/2);
        ctx.fillStyle = "#dc2626"; ctx.strokeStyle = isSel ? "#0ea5e9" : "#131313"; ctx.lineWidth = isSel ? 2.2 : 1.5;
        ctx.beginPath(); ctx.arc(0, 0, eR, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(-eR*0.36, -eR*0.74, eR*0.72, eR*0.26);
        ctx.font = `800 ${Math.max(9, eR * 0.88).toFixed(1)}px sans-serif`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("E", 0, eR * 0.14);
      } else if (el.kind === "idrante_45") {
        const scale12=Math.max(.78,wPx/16);ctx.scale(scale12,scale12);
        ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#000000"; ctx.lineWidth = 1.3;
        ctx.fillRect(-8, -6, 16, 12); ctx.strokeRect(-8, -6, 16, 12);
        ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-5, 3); ctx.lineTo(5, -3); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.font = "800 6px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("H45", 0, 2.5);
      } else if (el.kind === "naspo") {
        const scale12=Math.max(.78,wPx/15);ctx.scale(scale12,scale12);
        ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#000000"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(0, 0, 4.6, 0.2, Math.PI*1.75); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI*2); ctx.stroke();
      } else if (el.kind === "pulsante_em") {
        ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#000000"; ctx.lineWidth = 1.3;
        ctx.fillRect(-6, -6, 12, 12); ctx.strokeRect(-6, -6, 12, 12);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
        ctx.fillStyle = "#000000"; ctx.beginPath(); ctx.arc(0,0,2.0,0,Math.PI*2); ctx.fill();
      } else if (el.kind === "sirena") {
        ctx.fillStyle = "#ea580c"; ctx.strokeStyle = "#000000"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-6,-3); ctx.lineTo(2,-6); ctx.lineTo(2,6); ctx.lineTo(-6,3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#facc15"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(3, 0, 3.5, -0.9, 0.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(3, 0, 6.2, -0.9, 0.9); ctx.stroke();
      } else if (el.kind === "ril_fumo") {
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0,0,6.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#64748b"; ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.moveTo(-3.5,2); ctx.quadraticCurveTo(-1.5,-2, 0,0); ctx.quadraticCurveTo(1.5,2, 3.5,-2); ctx.stroke();
        ctx.fillStyle = "#dc2626"; ctx.beginPath(); ctx.arc(0,-3.5,1.5,0,Math.PI*2); ctx.fill();
      } else if (el.kind === "ril_gas") {
        ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0,-7); ctx.lineTo(7,0); ctx.lineTo(0,7); ctx.lineTo(-7,0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#000000"; ctx.font = "800 7px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("G", 0, 0.5);
      } else if (el.kind === "sprinkler") {
        ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-6,0); ctx.lineTo(6,0); ctx.moveTo(0,-6); ctx.lineTo(0,6); ctx.stroke();
        ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.arc(0,0,3.2,0,Math.PI*2); ctx.fill(); ctx.stroke();
      } else if (el.kind === "luce_em") {
        ctx.fillStyle = "#16a34a"; ctx.strokeStyle = "#000000"; ctx.lineWidth = 1.1;
        ctx.fillRect(-8, -4.5, 16, 9); ctx.strokeRect(-8, -4.5, 16, 9);
        ctx.fillStyle = "#ffffff"; ctx.font = "800 6.5px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("EXIT", 0, 0.5);
      } else if (el.kind === "cassetta_ps") {
        ctx.fillStyle = "#16a34a"; ctx.strokeStyle = "#000000"; ctx.lineWidth = 1.1;
        ctx.fillRect(-7, -5.5, 14, 11); ctx.strokeRect(-7, -5.5, 14, 11);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(-1.5, -4, 3, 8); ctx.fillRect(-4, -1.5, 8, 3);
      } else {
        ctx.beginPath(); ctx.moveTo(0,-5); ctx.lineTo(5,4); ctx.lineTo(-5,4); ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
    }

    for(const paint of compactBadges)paint();
    // A compact editable fallback only for a side that maps to one visible wall.
    if(ProjectStore.isLayerOn('VANI_LOCALI')&&ProjectStore.isLayerOn('QUOTE_UNI')){
      const shown=new Set(dimHitBoxes.filter(b=>b.meta?.kind==='wall_total').map(b=>b.meta.wallId));
      const visibleIds=new Set(visWalls.map(w=>w.id));
      const dims=[];
      for(const rm of st.rooms||[]){
        if(!rm.poly||rm.poly.length<3)continue;
        const selected=sel?.id===rm.id&&['room','room_vertex'].includes(sel.type);
        const edges=Utils.roomDimensions(rm,st.walls),anchor=Utils.roomAnchor(rm);
        for(const [idx,e] of edges.entries()){
          if(!selected&&edges.length===4&&idx>1&&cam.scale<40&&Math.abs(edges[idx-2].len-e.len)<.001)continue;
          const {a,b,nx,ny,len}=e;
          const wall=Utils.editableEdge(e,st.walls);
          if(wall&&st.openings.some(op=>op.hostWallId===wall.id&&Math.abs(op.distanceFromStart+op.width/2-Utils.wallVec(wall).len/2)*cam.scale<38))continue;
          if(!wall||!visibleIds.has(wall.id)||shown.has(wall.id)||Math.abs(ProjectStore.clearWallLength(wall)-e.len)>.0049)continue;
          const d=Math.max(.2,(cam.scale>=36?24:11)/cam.scale);
          const x=(a.x+b.x)/2+d*nx,y=(a.y+b.y)/2+d*ny;
          if(!Utils.pointInPoly(x,y,rm.poly))continue;
          let pt=worldToScreen(x,y);
          const angle=Math.atan2(-e.uy,e.ux);
          const c=worldToScreen(anchor.x,anchor.y);
          if(Math.abs(c.x-pt.x)<46&&Math.abs(c.y-pt.y)<15&&len*cam.scale>100){
            const q={x:x-e.ux*len*.28,y:y-e.uy*len*.28};
            if(Utils.pointInPoly(q.x,q.y,rm.poly))pt=worldToScreen(q.x,q.y);
          }
          const label=String(Utils.fmtDim(len,st.unit)).replace('.',',');
          const size=selected?12:cam.scale<42?9:10;
          const width=size*.58*label.length+5;
          if(len*cam.scale<width+3)continue;
          const bw=Math.abs(Math.cos(angle))*width+Math.abs(Math.sin(angle))*(size+5);
          const bh=Math.abs(Math.sin(angle))*width+Math.abs(Math.cos(angle))*(size+5);
          if(roomTargets.some(b=>Math.abs(pt.x-b.x)<(bw+b.w)/2+2&&Math.abs(pt.y-b.y)<(bh+b.h)/2+2)||collidesLabel(pt.x,pt.y,bw,bh))continue;
          if(pt.x<bw/2||pt.y<bh/2||pt.x>r.width-bw/2||pt.y>r.height-bh/2)continue;
          shown.add(wall.id);
          dims.push({pt,angle,label,selected,width,size});
          dimHitBoxes.push({cx:pt.x,cy:pt.y,hw:Math.max(18,width/2+4),hh:12,ang:angle,label,meta:{kind:"wall_total",wallId:wall.id,compact:true}});
        }
      }
      ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
      for(const {pt,angle,label,selected,width,size} of dims.sort((a,b)=>+!!a.selected- +!!b.selected)){
        ctx.save();ctx.translate(pt.x,pt.y);ctx.rotate(angle+(Math.abs(angle)>Math.PI/2?Math.PI:0));
        ctx.font=(selected?'900 ':'500 ')+size+'px Arial,sans-serif';
        ctx.fillStyle='rgba(255,255,255,.92)';ctx.fillRect(-width/2,-size/2-1,width,size+2);
        ctx.fillStyle=selected?'#006a64':'#163e54';ctx.fillText(label,0,0);
        ctx.restore();
      }
      ctx.restore();
    }
    // Place stable, readable wall codes in a dedicated late pass, after dimensions,
    // furniture, openings and room cards. Internal walls have the same scale gate.
    const wallSelected=w=>((sel?.type==="wall"||sel?.type==="wall_endpoint")&&sel.id===w.id)||ProjectStore.selectedWallIds.has(w.id);
    for(const {w,v,off,ops,segs} of [...miters].sort((a,b)=>+wallSelected(b.w)- +wallSelected(a.w)||+(b.w.wallType==="partition")- +(a.w.wallType==="partition"))){
      const isSel=wallSelected(w),isPar=w.wallType==="parapet";
      if(!w.wallCode||(!isSel&&(isPar||cam.scale<36)))continue;
      const tagW=Math.max(32,Math.ceil(w.wallCode.length*7.2)+10),tagH=18;
      const pos=t=>worldToScreen(w.x1+v.ux*t+v.nx*off.dMid,w.y1+v.uy*t+v.ny*off.dMid);
      const mid=Utils.wallCardPosition(w,ops,0,v.len)??v.len/2;
      const anchors=[mid,...segs.flatMap(([a,b])=>[.5,.25,.75,.1,.9].map(f=>a+(b-a)*f)),...Array.from({length:11},(_,i)=>v.len*i/10)];
      const points=Array.from(new Set(anchors)).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid)).map(pos)
        .filter(p=>p.x>=-tagW/2&&p.x<=r.width+tagW/2&&p.y>=-tagH&&p.y<=r.height+tagH);
      const clamp=p=>({x:Utils.clamp(p.x,tagW/2+2,r.width-tagW/2-2),y:Utils.clamp(p.y,tagH/2+2,r.height-tagH/2-2)});
      const overlaps=(x,y)=>
        roomTargets.some(b=>Math.abs(x-b.x)<(tagW+b.w)/2+3&&Math.abs(y-b.y)<(tagH+b.h)/2+3)
        ||openingBadges.some(b=>Math.abs(x-b.x)<tagW/2+14&&Math.abs(y-b.y)<tagH/2+14);
      let spot=null,leader=null;
      for(const delta of [0,20,-20,34,-34,50,-50,68,-68]){
        for(const a of points){
          const p=clamp({x:a.x+delta*v.nx,y:a.y-delta*v.ny});
          if(overlaps(p.x,p.y)||collidesLabel(p.x,p.y,tagW,tagH))continue;
          spot=p;leader=a;break;
        }
        if(spot)break;
      }
      // In an unusually dense viewport, leave crowded codes hidden rather than
      // obscuring another tag; selected walls always remain identifiable.
      if(!spot&&isSel&&points.length){leader=points[0];spot=clamp(leader);}
      if(!spot)continue;
      ctx.save();
      if(Math.hypot(spot.x-leader.x,spot.y-leader.y)>8){
        ctx.strokeStyle="#126b83";ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(leader.x,leader.y);ctx.lineTo(spot.x,spot.y);ctx.stroke();
      }
      ctx.fillStyle=isSel?"#036b66":isPar?"#fff5db":"#ffffff";
      ctx.strokeStyle=isSel?"#ffffff":"#126b83";ctx.lineWidth=isSel?1.6:1.2;
      rr(spot.x-tagW/2,spot.y-tagH/2,tagW,tagH,4);ctx.fill();ctx.stroke();
      ctx.fillStyle=isSel?"#ffffff":"#103856";ctx.font="800 11.5px ui-monospace, monospace";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(w.wallCode,spot.x,spot.y+.5);
      ctx.restore();
      wallBadges.push({id:w.id,x:spot.x,y:spot.y,w:tagW});
    }
    syncOpMeasures5();
    if (drawStart && hoverSnap) {
      const dSpec = getDrawSpec();
      const th = tool === "draw-kitchen" ? 0.60 : dSpec.thickness;
      const dx = hoverSnap.x - drawStart.x, dy = hoverSnap.y - drawStart.y;
      const len = Math.hypot(dx, dy);
      const s0 = worldToScreen(drawStart.x, drawStart.y), s1 = worldToScreen(hoverSnap.x, hoverSnap.y);

      // 1. Opposite-Wall Polar Alignment Guides (Object Snap Tracking!)
      if (hoverSnap.guides && hoverSnap.guides.length) {
        ctx.save();
        for (const g of hoverSnap.guides) {
          const ga = worldToScreen(g.x1, g.y1), gb = worldToScreen(g.x2, g.y2);
          ctx.strokeStyle = "#10b981"; ctx.lineWidth = 1.4; ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.moveTo(ga.x, ga.y); ctx.lineTo(gb.x, gb.y); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#10b981"; ctx.beginPath(); ctx.arc(ga.x, ga.y, 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#065f46"; ctx.font = "700 9px ui-monospace, monospace";
          ctx.fillText(g.label, (ga.x + gb.x) / 2 + 5, (ga.y + gb.y) / 2 - 5);
        }
        ctx.restore();
      }

      // 2. Interactive Rectangular Room Ghost Preview (4 Semi-Transparent External Walls + Live L × P)
      if (tool === "rect-room" && Math.abs(dx) > 0.05 && Math.abs(dy) > 0.05) {
        const xMin = Math.min(drawStart.x, hoverSnap.x), xMax = Math.max(drawStart.x, hoverSnap.x);
        const yMin = Math.min(drawStart.y, hoverSnap.y), yMax = Math.max(drawStart.y, hoverSnap.y);
        const thE = 0.30;
        const pInTL = worldToScreen(xMin, yMax), pInBR = worldToScreen(xMax, yMin);
        const pExTL = worldToScreen(xMin - thE, yMax + thE), pExBR = worldToScreen(xMax + thE, yMin - thE);
        ctx.save();
        // Outer semi-transparent wall ring (4 external walls 30 cm)
        ctx.fillStyle = "rgba(14, 165, 233, 0.28)";
        ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.rect(pExTL.x, pExTL.y, pExBR.x - pExTL.x, pExBR.y - pExTL.y);
        ctx.rect(pInTL.x, pInTL.y, pInBR.x - pInTL.x, pInBR.y - pInTL.y);
        ctx.fill("evenodd");
        ctx.strokeRect(pExTL.x, pExTL.y, pExBR.x - pExTL.x, pExBR.y - pExTL.y);
        // Thick dashed construction perimeter on inner face
        ctx.strokeStyle = "#0ea5e9"; ctx.lineWidth = 2.8; ctx.setLineDash([8, 5]);
        ctx.strokeRect(pInTL.x, pInTL.y, pInBR.x - pInTL.x, pInBR.y - pInTL.y);
        ctx.setLineDash([]);
        // Dynamic Arrowed Dimensions (L & P) outside ghost rectangular room!
        const rL = xMax - xMin, rP = yMax - yMin;
        const drawDynArrow = (ax, ay, bx, by, txt) => {
          const ang = Math.atan2(by - ay, bx - ax), ah = 7;
          ctx.save(); ctx.strokeStyle = "#ef4444"; ctx.fillStyle = "#ef4444"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
          for (const [px, py, a] of [[bx, by, ang], [ax, ay, ang + Math.PI]]) {
            ctx.beginPath(); ctx.moveTo(px, py);
            ctx.lineTo(px - Math.cos(a - 0.4) * ah, py - Math.sin(a - 0.4) * ah);
            ctx.lineTo(px - Math.cos(a + 0.4) * ah, py - Math.sin(a + 0.4) * ah);
            ctx.closePath(); ctx.fill();
          }
          ctx.translate((ax + bx) / 2, (ay + by) / 2);
          let ta = ang; if (ta > Math.PI / 2) ta -= Math.PI; if (ta <= -Math.PI / 2) ta += Math.PI;
          ctx.rotate(ta); ctx.font = "700 11.5px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
          ctx.strokeStyle = "rgba(255,255,255,0.92)"; ctx.lineWidth = 3; ctx.strokeText(txt, 0, -4);
          ctx.fillStyle = "#b91c1c"; ctx.fillText(txt, 0, -4); ctx.restore();
        };
        drawDynArrow(pInTL.x, pExTL.y - 16, pInBR.x, pExTL.y - 16, `L = ${Utils.fmtDim(rL, st.unit)} ${st.unit}`);
        drawDynArrow(pExBR.x + 16, pInTL.y, pExBR.x + 16, pInBR.y, `P = ${Utils.fmtDim(rP, st.unit)} ${st.unit}`);
        // Live L × P & Area badge
        const lbl = `VANO: ${Utils.fmtDim(rL, st.unit)} × ${Utils.fmtDim(rP, st.unit)} ${st.unit} (${(rL*rP).toFixed(2)} m²)`;
        const cx = (pInTL.x + pInBR.x) / 2, cy = (pInTL.y + pInBR.y) / 2;
        ctx.font = "700 10.5px ui-monospace, monospace";
        const tw = ctx.measureText(lbl).width + 16;
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)"; ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.2;
        rr(cx - tw / 2, cy - 11, tw, 22, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(lbl, cx, cy);
        ctx.restore();
      } else if (tool === "wall-arc" && arcEndPt) {
        const ax = drawStart.x, ay = drawStart.y, cx = arcEndPt.x, cy = arcEndPt.y, bx = hoverSnap.x, by = hoverSnap.y;
        const D = 2 * (ax*(by-cy) + bx*(cy-ay) + cx*(ay-by));
        const arcPts = [];
        let radLbl = "Retto";
        if (Math.abs(D) > 1e-4) {
          const ux = ((ax*ax+ay*ay)*(by-cy) + (bx*bx+by*by)*(cy-ay) + (cx*cx+cy*cy)*(ay-by)) / D;
          const uy = ((ax*ax+ay*ay)*(cx-bx) + (bx*bx+by*by)*(ax-cx) + (cx*cx+cy*cy)*(bx-ax)) / D;
          const R = Math.hypot(ax-ux, ay-uy);
          if (Number.isFinite(R) && R > 0.15 && R < 80) {
            const normA = a => ((a % (Math.PI*2)) + Math.PI*2) % (Math.PI*2);
            const a1 = Math.atan2(ay-uy, ax-ux), aM = Math.atan2(by-uy, bx-ux), a2 = Math.atan2(cy-uy, cx-ux);
            const d12 = normA(a2-a1), d1M = normA(aM-a1), sweep = d1M <= d12 ? d12 : -(Math.PI*2 - d12);
            radLbl = `R=${R.toFixed(2)}m • Svil=${(Math.abs(sweep)*R).toFixed(2)}m`;
            for (let k = 0; k <= 16; k++) {
              const ang = a1 + sweep * (k / 16);
              arcPts.push({ x: ux + Math.cos(ang)*R, y: uy + Math.sin(ang)*R });
            }
          }
        }
        if (arcPts.length < 2) arcPts.push(drawStart, arcEndPt);
        ctx.save();
        ctx.strokeStyle = "rgba(14, 165, 233, 0.35)"; ctx.lineWidth = Math.max(4, th * cam.scale); ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath();
        arcPts.forEach((p, idx) => { const sp = worldToScreen(p.x, p.y); idx === 0 ? ctx.moveTo(sp.x, sp.y) : ctx.lineTo(sp.x, sp.y); });
        ctx.stroke();
        ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 2.6; ctx.setLineDash([8, 4, 2, 4]); ctx.stroke(); ctx.setLineDash([]);
        const sMid = worldToScreen(bx, by);
        const lbl = `ARCO • ${radLbl}`;
        ctx.font = "700 10.5px ui-monospace, monospace"; const tw = ctx.measureText(lbl).width + 14;
        ctx.fillStyle = "rgba(15,23,42,0.92)"; ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.2;
        rr(sMid.x - tw/2, sMid.y - 26, tw, 20, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(lbl, sMid.x, sMid.y - 16);
        ctx.restore();
      } else if (len > 0.02) {
        const nx = -dy / len, ny = dx / len;
        const gOff = Utils.getWallOffsets({ thickness: th, innerSide: drawInnerSide, referenceLine: tool === "draw-kitchen" ? "inner" : dSpec.refLine });
        const gi0 = worldToScreen(drawStart.x + nx * gOff.dIn, drawStart.y + ny * gOff.dIn);
        const gi1 = worldToScreen(hoverSnap.x + nx * gOff.dIn, hoverSnap.y + ny * gOff.dIn);
        const e0 = worldToScreen(drawStart.x + nx * gOff.dOut, drawStart.y + ny * gOff.dOut);
        const e1 = worldToScreen(hoverSnap.x + nx * gOff.dOut, hoverSnap.y + ny * gOff.dOut);
        ctx.save();
        ctx.fillStyle = "rgba(14, 165, 233, 0.28)";
        ctx.strokeStyle = "rgba(2, 132, 199, 0.92)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gi0.x, gi0.y); ctx.lineTo(gi1.x, gi1.y); ctx.lineTo(e1.x, e1.y); ctx.lineTo(e0.x, e0.y);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 3.2; ctx.setLineDash([10, 4, 2, 4]);
        ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke();
        ctx.setLineDash([]);
        const dimOff = gOff.dOut + 0.28 * (-drawInnerSide);
        const da0 = worldToScreen(drawStart.x + nx * dimOff, drawStart.y + ny * dimOff);
        const da1 = worldToScreen(hoverSnap.x + nx * dimOff, hoverSnap.y + ny * dimOff);
        const dAng = Math.atan2(da1.y - da0.y, da1.x - da0.x), ah = 7;
        ctx.strokeStyle = "#ef4444"; ctx.fillStyle = "#ef4444"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(da0.x, da0.y); ctx.lineTo(da1.x, da1.y); ctx.stroke();
        for (const [px, py, a] of [[da1.x, da1.y, dAng], [da0.x, da0.y, dAng + Math.PI]]) {
          ctx.beginPath(); ctx.moveTo(px, py);
          ctx.lineTo(px - Math.cos(a - 0.4) * ah, py - Math.sin(a - 0.4) * ah);
          ctx.lineTo(px - Math.cos(a + 0.4) * ah, py - Math.sin(a + 0.4) * ah);
          ctx.closePath(); ctx.fill();
        }
        // Live Dynamic Length & Angle Badge floating clearly along the wall
        const midX = (s0.x + s1.x + e0.x + e1.x) / 4, midY = (s0.y + s1.y + e0.y + e1.y) / 4;
        const deg = Math.round(((Math.atan2(dy, dx) * 180 / Math.PI) % 360 + 360) % 360);
        const lbl = `L = ${Utils.fmtDim(len, st.unit)} ${st.unit} • ${deg}°${hoverSnap.symbol ? " " + hoverSnap.symbol : ""}`;
        ctx.font = "700 11px ui-monospace, monospace";
        const tw = ctx.measureText(lbl).width + 16;
        ctx.fillStyle = "rgba(15, 23, 42, 0.94)"; ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.3;
        rr(midX - tw / 2, midY - 28, tw, 22, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(lbl, midX, midY - 17);
        ctx.restore();
      }
      // Endpoint target crosshair
      ctx.save();
      ctx.fillStyle = "#38bdf8"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(s1.x, s1.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    if (sel && sel.type === "column") {
      const colObj = ProjectStore.getSelectedObj();
      if (colObj) {
        const dists = Utils.computeObjectWallDistances(colObj, visWalls);
        for (const ds of dists) {
          const sa = worldToScreen(ds.x1, ds.y1), sb = worldToScreen(ds.x2, ds.y2);
          ctx.save();
          ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 1.3; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(sa.x, sa.y); ctx.lineTo(sb.x, sb.y); ctx.stroke();
          ctx.setLineDash([]);
          const mx = (sa.x + sb.x) / 2, my = (sa.y + sb.y) / 2;
          const lbl = Utils.fmtDim(ds.dist, st.unit);
          ctx.font = "700 9.5px ui-monospace, monospace";
          const tw = ctx.measureText(lbl).width + 8;
          ctx.fillStyle = "rgba(224,242,254,0.95)"; ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 1.0;
          rr(mx - tw/2, my - 7, tw, 14, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#0369a1"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(lbl, mx, my + 0.5);
          ctx.restore();
        }
      }
    }
    if(ProjectStore.contact){
      const {a,b}=ProjectStore.contact,p=worldToScreen(a.x,a.y),q=worldToScreen(b.x,b.y);
      ctx.save();ctx.strokeStyle='#00ae85';ctx.lineWidth=4;ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();ctx.restore()
    }
    for (const btn of objActionButtons) {
      ctx.save();
      ctx.fillStyle = btn.color; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.font = `900 ${Math.round(btn.r * 1.35)}px sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(btn.symbol, btn.x, btn.y + 0.5);
      ctx.restore();
    }

    if(dragState?.ahead10){
      const {x,y,ux,uy}=dragState.ahead10,a=worldToScreen(x,y),b=worldToScreen(x+2*ux,y+2*uy);
      ctx.save();ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.setLineDash([8,5]);
      ctx.strokeStyle="#fff";ctx.lineWidth=4;ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle="#007465";ctx.stroke();ctx.restore();
    }
    if (dragState && dragState.polarGuide && !dragState.ahead10) {
      const g = dragState.polarGuide, s0 = worldToScreen(g.x1, g.y1), s1 = worldToScreen(g.x2, g.y2);
      ctx.save(); ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = "#16a34a"; ctx.font = "700 11.5px ui-monospace, monospace";
      ctx.fillText(`${g.lbl} (${Math.hypot(g.x2-g.x1, g.y2-g.y1).toFixed(2)}m)`, s1.x + 8, s1.y - 8);
      ctx.restore();
    }

    // IN-DRAWING CAD TABULAR SCHEDULES (Right of the floorplan in World Space — also exported to DXF!)
    if (ProjectStore.isLayerOn("ABACHI_2D") && st.walls.length) {
      const tbData = Schedules.buildInDrawingTables();
      let curY = tbData.yTop;
      const rowH = 0.28, titleH = 0.34, gapY = 0.40;
      ctx.save();
      for (const tbl of tbData.tables) {
        const totW = tbl.cols.reduce((a, b) => a + b, 0);
        const totH = titleH + rowH * (1 + tbl.rows.length);
        const sTL = worldToScreen(tbData.x0, curY);
        const wPx = totW * cam.scale, hPx = totH * cam.scale;
        const tHPx = titleH * cam.scale, rHPx = rowH * cam.scale;

        // Table background (crisp CAD white/light-slate)
        ctx.fillStyle = isR ? "rgba(255,255,255,0.92)" : "#ffffff";
        ctx.fillRect(sTL.x, sTL.y, wPx, hPx);

        // Title bar (strictly fitted inside wPx!)
        ctx.fillStyle = isR ? "#0f172a" : "#222222";
        ctx.fillRect(sTL.x, sTL.y, wPx, tHPx);
        ctx.fillStyle = "#ffffff";
        const titleSz = Math.max(5.5, Math.min(10.5, cam.scale * 0.135));
        ctx.font = `700 ${titleSz}px ui-monospace, monospace`;
        ctx.textAlign = "left"; ctx.textBaseline = "middle";
        ctx.fillText(tbl.title, sTL.x + 4, sTL.y + tHPx / 2, Math.max(10, wPx - 8));

        // Header row background
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(sTL.x, sTL.y + tHPx, wPx, rHPx);

        // Grid lines + strictly clipped/fitted cell text
        ctx.strokeStyle = "#334155"; ctx.lineWidth = 0.85;
        ctx.strokeRect(sTL.x, sTL.y, wPx, hPx);

        const allRows = [tbl.headers, ...tbl.rows];
        const fontSz = Math.max(5.2, Math.min(9.6, cam.scale * 0.125));
        for (let rIdx = 0; rIdx < allRows.length; rIdx++) {
          const ry = sTL.y + tHPx + rIdx * rHPx;
          ctx.beginPath(); ctx.moveTo(sTL.x, ry); ctx.lineTo(sTL.x + wPx, ry); ctx.stroke();
          const isHeader = rIdx === 0;
          const isTot = allRows[rIdx][0] === "TOT";
          if (isTot) { ctx.fillStyle = "rgba(14,165,233,0.12)"; ctx.fillRect(sTL.x, ry, wPx, rHPx); }
          let cx = sTL.x;
          for (let cIdx = 0; cIdx < tbl.cols.length; cIdx++) {
            const cw = tbl.cols[cIdx] * cam.scale;
            if (rIdx === 0 && cIdx > 0) {
              ctx.beginPath(); ctx.moveTo(cx, sTL.y + tHPx); ctx.lineTo(cx, sTL.y + hPx); ctx.stroke();
            }
            ctx.fillStyle = (isHeader || isTot) ? "#0f172a" : "#333333";
            ctx.font = `${(isHeader || isTot) ? "700" : "500"} ${fontSz}px ui-monospace, monospace`;
            ctx.textAlign = "left"; ctx.textBaseline = "middle";
            ctx.fillText(String(allRows[rIdx][cIdx] || ""), cx + 3, ry + rHPx / 2, Math.max(8, cw - 6));
            cx += cw;
          }
        }
        curY -= (totH + gapY);
      }
      ctx.restore();
    }

    // POINT 1: MICRO-GAP (< 25 cm) & OPEN NODES DIAGNOSTIC OVERLAY
    if (ProjectStore.microGapDiag) {
      const diag = ProjectStore.microGapDiag;
      ctx.save();
      for (const g of (diag.gaps || [])) {
        const s1 = worldToScreen(g.x, g.y), s2 = worldToScreen(g.tx, g.ty);
        ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.6; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(s1.x, s1.y); ctx.lineTo(s2.x, s2.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(245, 158, 11, 0.25)"; ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s1.x, s1.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const lbl = `GAP ${Math.round(g.dist * 100)}cm`;
        ctx.font = "800 8px ui-monospace, monospace";
        const tw = ctx.measureText(lbl).width + 8;
        ctx.fillStyle = "rgba(180, 83, 9, 0.94)"; rr(s1.x - tw/2, s1.y - 24, tw, 13, 3.5); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(lbl, s1.x, s1.y - 17.5);
      }
      for (const n of (diag.openNodes || [])) {
        const sn = worldToScreen(n.x, n.y);
        ctx.fillStyle = "rgba(239, 68, 68, 0.22)"; ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sn.x, sn.y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#dc2626"; ctx.font = "800 7.5px ui-monospace, monospace";
        ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        ctx.fillText("APERTO", sn.x, sn.y - 12);
      }
      ctx.restore();
    }

    // POINT 3: UNCOVERED CLOSED ROOM REGIONS OVERLAY (1-TAP -> IfcSpace)
    if (ProjectStore.uncoveredRegions && ProjectStore.uncoveredRegions.length) {
      ctx.save();
      ProjectStore.uncoveredRegions.forEach((u, idx) => {
        if (!u.poly || u.poly.length < 3) return;
        ctx.beginPath();
        u.poly.forEach((pt, i) => { const s = worldToScreen(pt.x, pt.y); if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
        ctx.closePath();
        ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
        ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
        ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        const sc = worldToScreen(u.cx, u.cy);
        const lbl = `+ CREA VANO (${u.area.toFixed(2)} m²)`;
        ctx.font = "800 9px ui-monospace, monospace";
        const tw = ctx.measureText(lbl).width + 12;
        ctx.fillStyle = "rgba(2, 132, 199, 0.94)"; ctx.strokeStyle = "#bae6fd"; ctx.lineWidth = 1.2;
        rr(sc.x - tw/2, sc.y - 10, tw, 20, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(lbl, sc.x, sc.y + 0.5);
      });
      ctx.restore();
    }

    // SHARED WALL PREVIEW GHOST (from Chiudi Vano or 3D +Muro!)
    if (ProjectStore.wallPreview) {
      const wp = ProjectStore.wallPreview, wv = Utils.wallVec(wp);
      const {in1,in2,ext1,ext2}=Utils.getWallFaces(wp);
      const [a,b,c,d]=[in1,in2,ext2,ext1].map(p=>worldToScreen(p.x,p.y));
      ctx.save();
      ctx.fillStyle = "rgba(34, 197, 94, 0.36)";
      ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 2.4; ctx.setLineDash([7, 4]);
      ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      const mx = (a.x+b.x+c.x+d.x)/4, my = (a.y+b.y+c.y+d.y)/4;
      const lbl = `ANTEPRIMA: ${Utils.fmtDim(wv.len, st.unit)} ${st.unit}`;
      ctx.font = "700 11.5px ui-monospace, monospace";
      const tw = ctx.measureText(lbl).width + 12;
      ctx.fillStyle = "rgba(15,23,42,0.92)"; ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 1.2;
      rr(mx - tw/2, my - 10, tw, 20, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#bbf7d0"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(lbl, mx, my);
      ctx.restore();
    }

    // QUICK ROOM PREVIEW GHOST (attached to selected boundary wall — no duplicate parallel wall!)
    if (qrPreview && qrPreview.poly && qrPreview.poly.length === 4) {
      const pts = qrPreview.poly.map(pt => worldToScreen(pt.x, pt.y));
      ctx.save();
      ctx.fillStyle = "rgba(34, 197, 94, 0.24)";
      ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 2.6; ctx.setLineDash([8, 5]);
      ctx.beginPath();
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      const cx = (pts[0].x + pts[2].x) / 2, cy = (pts[0].y + pts[2].y) / 2;
      const lbl = `ANTEPRIMA: ${qrPreview.code} (${qrPreview.L.toFixed(2)}×${qrPreview.P.toFixed(2)}m) — Tocca altro muro per spostare`;
      ctx.font = "700 11.5px ui-monospace, monospace";
      const tw = ctx.measureText(lbl).width + 14;
      ctx.fillStyle = "rgba(15,23,42,0.92)"; ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 1.2;
      rr(cx - tw/2, cy - 11, tw, 22, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#bbf7d0"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(lbl, cx, cy);
      ctx.restore();
    }

    // BACKGROUND ROI CROP RECTANGLE OVERLAY
    if (bgPlan.img && bgPlan.visible && (bgPlan.roi || bgRoiDrag)) {
      const rBox = bgRoiDrag || bgPlan.roi;
      const xMin = Math.min(rBox.x1, rBox.x2), xMax = Math.max(rBox.x1, rBox.x2);
      const yMin = Math.min(rBox.y1, rBox.y2), yMax = Math.max(rBox.y1, rBox.y2);
      const pTL = worldToScreen(xMin, yMax), pBR = worldToScreen(xMax, yMin);
      ctx.save();
      ctx.fillStyle = "rgba(34, 197, 94, 0.10)";
      ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 2; ctx.setLineDash([7, 4]);
      ctx.fillRect(pTL.x, pTL.y, pBR.x - pTL.x, pBR.y - pTL.y);
      ctx.strokeRect(pTL.x, pTL.y, pBR.x - pTL.x, pBR.y - pTL.y);
      ctx.setLineDash([]);
      ctx.fillStyle = "#16a34a"; ctx.font = "700 9.5px ui-monospace, monospace";
      ctx.fillText(`AREA PIANTA (${(xMax-xMin).toFixed(1)}×${(yMax-yMin).toFixed(1)}m)`, pTL.x + 5, pTL.y - 5);
      ctx.restore();
    }

    // BACKGROUND 2-POINT CALIBRATION OVERLAY
    if (tool === "bg-rectify" && bgRectPts && bgRectPts.length === 4) {
      ctx.save();
      const sPts = bgRectPts.map(p => worldToScreen(p.x, p.y));
      ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2; ctx.setLineDash([7, 4]);
      ctx.beginPath(); ctx.moveTo(sPts[0].x, sPts[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(sPts[i].x, sPts[i].y);
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      const lbls = ["1·AS", "2·AD", "3·BD", "4·BS"];
      sPts.forEach((sp, i) => {
        ctx.fillStyle = i === bgRectDragIdx ? "#22c55e" : "#0284c7";
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.font = "800 9px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(i + 1), sp.x, sp.y);
        ctx.fillStyle = "#e0f2fe"; ctx.font = "700 9px sans-serif";
        ctx.fillText(lbls[i], sp.x, sp.y - 16);
      });
      ctx.restore();
    }
    if (tool === "bg-calibrate" && bgCalibPts.length) {
      ctx.save();
      const sPts = bgCalibPts.map(p => worldToScreen(p.x, p.y));
      if (sPts.length === 2) {
        ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(sPts[0].x, sPts[0].y); ctx.lineTo(sPts[1].x, sPts[1].y); ctx.stroke(); ctx.setLineDash([]);
      }
      sPts.forEach((sp, idx) => {
        ctx.fillStyle = "#f59e0b"; ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#0f172a"; ctx.font = "800 9px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(idx === 0 ? "A" : "B", sp.x, sp.y + 0.5);
      });
      ctx.restore();
    }

    // NON-EDITABLE ORIGIN (0,0,0) WITH COLORED XY AXES (Semi-transparent over background plan)
    (() => {
      ctx.save();
      if (bgPlan.img && bgPlan.visible) ctx.globalAlpha = 0.28;
      const o = worldToScreen(0, 0);
      const axLen = Math.max(42, Math.min(82, cam.scale * 0.85));
      const drawAxis = (tx, ty, col, lbl, lox, loy) => {
        ctx.save();
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(tx, ty); ctx.stroke();
        const a = Math.atan2(ty - o.y, tx - o.x), ah = 7.5;
        ctx.beginPath(); ctx.moveTo(tx, ty);
        ctx.lineTo(tx - Math.cos(a - 0.42) * ah, ty - Math.sin(a - 0.42) * ah);
        ctx.lineTo(tx - Math.cos(a + 0.42) * ah, ty - Math.sin(a + 0.42) * ah);
        ctx.closePath(); ctx.fill();
        ctx.font = "800 10px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.strokeStyle = isR ? "rgba(229,233,239,0.9)" : "rgba(255,255,255,0.95)"; ctx.lineWidth = 3;
        ctx.strokeText(lbl, tx + lox, ty + loy);
        ctx.fillText(lbl, tx + lox, ty + loy);
        ctx.restore();
      };
      drawAxis(o.x + axLen, o.y, "#ef4444", "X", 10, 0);
      drawAxis(o.x, o.y - axLen, "#22c55e", "Y", 0, -10);
      ctx.save();
      ctx.fillStyle = "#3b82f6"; ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(o.x, o.y, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = "700 8.5px ui-monospace, monospace"; ctx.textAlign = "right"; ctx.textBaseline = "top";
      ctx.strokeStyle = isR ? "rgba(229,233,239,0.9)" : "rgba(255,255,255,0.95)"; ctx.lineWidth = 2.6;
      ctx.strokeText("0,0,0", o.x - 6, o.y + 5);
      ctx.fillStyle = "#1e293b"; ctx.fillText("0,0,0", o.x - 6, o.y + 5);
      ctx.restore();
      ctx.restore();
    })();

    // GRAPHIC METRIC SCALE BAR · adiacente ai comandi, sempre nel disegno
    const scale9=metric9;
    const {x:bx,y:by,width:barW,meters,ratio}=scale9;
    ctx.save();
    ctx.fillStyle="#ffffff";ctx.strokeStyle="#879daa";ctx.lineWidth=.8;
    rr(bx-5,by-13,barW+10,21,5);ctx.fill();ctx.stroke();
    ctx.font="700 9px Arial,sans-serif";ctx.textAlign="left";ctx.textBaseline="middle";
    ctx.fillStyle="#112e43";ctx.fillText(String(meters).replace(".",",")+" m",bx,by-6,barW*.48);
    ctx.textAlign="right";ctx.font="600 8.5px Arial,sans-serif";ctx.fillStyle="#314d60";
    if(barW>=48)ctx.fillText("≈1:"+ratio,bx+barW,by-6,barW*.51);
    ctx.fillStyle="#11334a";ctx.fillRect(bx,by,barW,4);
    for(let i=1;i<4;i+=2){ctx.fillStyle="#fff";ctx.fillRect(bx+barW*i/4,by+.7,barW/4-.5,2.6)}
    ctx.restore();
  }

  new PointerController(canvas, {
    onTwoFingerStart(){
      clearTimeout(parapetHoldTimer);
      dragState=null;bgRectDragIdx=-1;bgRoiDrag=null;northMoveActive=false;
      ProjectStore.endCornerDrag();ProjectStore.endWallDrag();
      canvas.style.cursor="";render();
    },
    canRotateSelected: () => !!ProjectStore.getRotatableSelected(),
    onTwoFingerRotateStart() { const r = ProjectStore.getRotatableSelected(); if (r) { ProjectStore.snapshot(); rotStartDeg = r.getDeg(); } },
    onTwoFingerRotate(d) { const r = ProjectStore.getRotatableSelected(); if (!r) return; const res = Utils.applyMagneticAngle(rotStartDeg + d, ProjectStore.angleSnapStep); r.setDeg(res.deg); Utils.showRotBadge(res.deg, res.snapped); ProjectStore.emit("rot"); },
    onWheelRotate: d => ProjectStore.rotateSelectedBy(d),
    onZoom(f,mx,my) { const b=screenToWorld(mx,my); cam.scale=Utils.clamp(cam.scale*f,4,450); const a=screenToWorld(mx,my); cam.x+=b.x-a.x; cam.y+=b.y-a.y; render(); UI.positionMiniMenu(); },
    onWheelPan(dx,dy) { cam.x -= dx/cam.scale; cam.y += dy/cam.scale; render(); UI.positionMiniMenu(); },
    onPinch(f,dx,dy,mx,my) { const b=screenToWorld(mx,my); cam.scale=Utils.clamp(cam.scale*f,4,450); const a=screenToWorld(mx,my); cam.x+=(b.x-a.x)-dx/cam.scale; cam.y+=(b.y-a.y)+dy/cam.scale; render(); UI.positionMiniMenu(); },
    onSingleDown(pt, e) {
      UI.closeWallPopover();
      const wpt = screenToWorld(pt.x, pt.y), st = ProjectStore.state;
      if (e.button === 2 && isWallDrawingTool(tool)) { stopWallDraw(); Utils.toast("✓ Tracciamento muri terminato"); return; }
      if (e.button === 2 || e.button === 1) { dragState = { mode: "pan" }; canvas.style.cursor = "grabbing"; return; }
      for (const ab of objActionButtons) {
        if (Math.hypot(pt.x - ab.x, pt.y - ab.y) <= ab.r + 5) {
          dragState = null;
          if(ab.kind==="ward_remove") ProjectStore.removeWardrobeDoor(ab.fuId,ab.index);else if (ab.kind === "ward_add") ProjectStore.addWardrobeDoor(ab.fuId, ab.side, 0.60);
          else if (ab.kind === "kit_cab") ProjectStore.toggleKitchenWallCabinet(ab.fuId, ab.modIdx);
          return;
        }
      }
      if (qrPreview) {
        // Prefer the nearest wall by geometric distance, not array order.
        const chosen=st.walls.map(w=>({w,d:Utils.projectPointOnSegment(wpt.x,wpt.y,w.x1,w.y1,w.x2,w.y2).dist}))
          .filter(({w,d})=>d<Math.max(20/cam.scale,w.thickness*1.4))
          .sort((a,b)=>a.d-b.d)[0];
        if(chosen){updateQuickRoomPreviewWall(chosen.w.id,1);return;}
        dragState={mode:"pan"};return;
      }
      if (tool === "bg-rectify" && bgRectPts && bgRectPts.length === 4) {
        let bestI = -1, bestD = 32;
        bgRectPts.forEach((p, idx) => {
          const sp = worldToScreen(p.x, p.y);
          const d = Math.hypot(sp.x - pt.x, sp.y - pt.y);
          if (d < bestD) { bestD = d; bestI = idx; }
        });
        if (bestI >= 0) { bgRectDragIdx = bestI; dragState = { mode: "bg_rect" }; render(); return; }
        dragState = { mode: "pan" }; return;
      }
      if (tool === "bg-roi") {
        bgRoiDrag = { x1: wpt.x, y1: wpt.y, x2: wpt.x, y2: wpt.y };
        dragState = { mode: "bg_roi" };
        render(); return;
      }
      if (tool === "bg-move") {
        dragState = { mode: "bg_move", lastW: { ...wpt } };
        return;
      }
      if (tool === "bg-calibrate") {
        bgCalibPts.push({ x: wpt.x, y: wpt.y });
        render();
        if (bgCalibPts.length === 1) {
          const lbl = document.getElementById("bgCalibLbl");
          if (lbl) lbl.textContent = "📏 Punto A fissato! Ora tocca il Punto B";
          Utils.toast("📍 Punto A fissato: tocca il secondo punto (B)!");
        } else if (bgCalibPts.length >= 2) {
          const [pA, pB] = bgCalibPts;
          const curDist = Utils.dist2D(pA, pB);
          if (curDist < 0.05) { bgCalibPts.pop(); return Utils.toast("⚠️ Tocca un punto B più distante da A!"); }
          UI.askInput(verifyScale?"Controlla scala":"📏 Calibra Planimetria", `Distanza reale A–B (${st.unit})`, Utils.fmtDim(curDist, st.unit)).then(ans => {
            if (ans !== null) {
              const raw = parseFloat(String(ans).replace(",", "."));
              if (!isNaN(raw) && raw > 0.05) {
                const realM = st.unit === "cm" ? raw / 100 : raw;
                if(verifyScale){
                  const msg="Misura in pianta "+curDist.toFixed(3)+" m · scarto "+((curDist-realM)*100).toFixed(1)+" cm ("+((curDist/realM-1)*100).toFixed(2)+"%). Scala invariata.";
                  verifyScale=false;bgCalibPts=[];stopBgTool();Utils.toast(msg,8500);return;
                }
                const factor = realM / curDist;
                bgPlan.mPerPx = Utils.clamp(+(bgPlan.mPerPx * factor).toFixed(6), 0.0002, 2.0);
                bgPlan.userCalibrated = true; bgPlan.needsCalibration = false;
                bgPlan.x = +(pA.x + (bgPlan.x - pA.x) * factor).toFixed(3);
                bgPlan.y = +(pA.y + (bgPlan.y - pA.y) * factor).toFixed(3);
                syncBgUi();
                Utils.toast(`✅ Planimetria calibrata! Distanza A–B = ${realM.toFixed(2)} m`, 2600);
              }
            }
            bgCalibPts = [];
            stopBgTool();
          });
        }
        return;
      }
      if((tool==="select"||tool==="rect-room"||tool==="place-room")&&!drawStart&&!ProjectStore.multiWallMode){
        const b=hitDimText(pt.x,pt.y);
        if(b?.meta?.kind&&!ProjectStore.furnitureMode){
          const hit=hitTest2D(wpt.x,wpt.y);
          if(b.meta.active||!["room","electrical","wall_endpoint"].includes(hit?.type)){
            dragState={mode:"measureTap",meta:b.meta};return;
          }
        }
      }
      if((tool==="select"||tool==="rect-room"||tool==="place-room")&&!drawStart&&!ProjectStore.multiWallMode && !OpeningReview.active){
        const h=hitTest2D(wpt.x,wpt.y);
        if(h?.type==="opening"){
          clearTimeout(parapetHoldTimer);
          dragState={mode:"openingSelect",startPx:{x:pt.x,y:pt.y},scale:cam.scale};
          const op=ProjectStore.state.openings.find(o=>o.id===h.id);
          const wall=op&&ProjectStore.getWallById(op.hostWallId);
          if(wall){
            Object.assign(dragState,{op,wall,origin:op.distanceFromStart});
            const off=Utils.getWallOffsets(wall),p=ProjectStore.getHostedWorld(op);
            const d=off.dOut-off.sIn*Math.max(.57,57/cam.scale);
            const m=worldToScreen(p.x+p.nx*d,p.y+p.ny*d);
            const w=canvas.clientWidth,H=canvas.clientHeight;
            if(e.pointerType!=="mouse"&&w>160&&H>240){
              if(Math.abs(p.nx)>.5)cam.x-=(Utils.clamp(m.x,18,w-18)-m.x)/cam.scale;
              if(Math.abs(p.ny)>.5)cam.y+=(Utils.clamp(m.y,77,H-85)-m.y)/cam.scale;
            }
          }
          ProjectStore.setSelected(h,false);
          return;
        }
      }
      if (tool === "place-room") {
        const poly = Utils.detectRoomPolygonAt(wpt.x, wpt.y, st.walls);
        if (!poly) { Utils.toast("⚠️ Clicca all'interno di un perimetro chiuso da muri!"); return; }
        ProjectStore.snapshot();
        const rNum = (st.rooms || []).length + 1;
        const rm = { id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: `VANO ${String(rNum).padStart(2,"0")}`, use: "Locale", floorMat: "parquet", height: st.roomHeight, poly };
        st.rooms.push(rm);
        ProjectStore.bindRoomVerticesToWalls(true);
        ProjectStore.syncRoomsFromWalls();
        tool = "select";
        updateCursor2D();
        document.getElementById("btnToolSelect").classList.add("active");
        ProjectStore.setSelected({ type: "room", id: rm.id }, true);
        ProjectStore.emit("room_auto");
        const m = Utils.polygonMetrics(poly);
        Utils.toast(`✅ ${rm.code} riconosciuto automaticamente (${m.area.toFixed(2)} m²)!`, 2600);
        return;
      }
      if (tool === "draw-kitchen") {
        let kpt = { x: Math.round(wpt.x * 20) / 20, y: Math.round(wpt.y * 20) / 20 };
        let bestP = null;
        for (const w of st.walls) {
          const pr = Utils.projectPointOnSegment(wpt.x, wpt.y, w.x1, w.y1, w.x2, w.y2);
          if (pr.dist < 0.35 && (!bestP || pr.dist < bestP.dist)) bestP = { x: +pr.x.toFixed(3), y: +pr.y.toFixed(3), dist: pr.dist, w };
        }
        if (bestP) kpt = { x: bestP.x, y: bestP.y };
        if (!drawStart) {
          drawStart = kpt;
          hoverSnap = { ...kpt, guides: [] };
        } else {
          const len = Utils.dist2D(drawStart, kpt);
          if (len >= 0.30) {
            const dx = kpt.x - drawStart.x, dy = kpt.y - drawStart.y, l = Math.hypot(dx, dy);
            const ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
            const depth=.60, layout=ProjectStore.kitchenLayout11(len);
            const cx = (drawStart.x + kpt.x) / 2 - nx * drawInnerSide * (depth / 2);
            const cy = (drawStart.y + kpt.y) / 2 - ny * drawInnerSide * (depth / 2);
            const deg = Math.round(((Math.atan2(uy, ux) * 180 / Math.PI) % 360 + 360) % 360);
            ProjectStore.snapshot();
            st.furniture.push({
              id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement",
              family:"kitchen_fam",variant:"kitchen_poly",kind:"kitchen",label:"Cucina · "+layout.L+" m",
              ...layout,activeModIdx:0,x:cx+ux*(layout.L-len)/2,y:cy+uy*(layout.L-len)/2,z:0,P:depth,H:.90,rotDeg:deg
            });
            drawStart = kpt; hoverSnap = { ...kpt, guides: [] };
            ProjectStore.emit("kitchen_seg");
            Utils.toast("Cucina · "+layout.L.toFixed(2)+" m. Configura i singoli moduli con ⚙");
          }
        }
        render(); return;
      }
      if (isWallDrawingTool(tool)) {
        if(ProjectStore.furnitureMode)return Utils.toast("Esci dalla modalità Arredi per disegnare muri.");
        const snap = SnapEngine.findSnap(wpt, drawStart, st.walls, 16/cam.scale, null, true);
        if (tool === "wall-arc") {
          if (!drawStart) {
            drawStart = { x: snap.x, y: snap.y }; arcEndPt = null;
            hoverSnap = { ...snap };
            Utils.toast("↪ Punto 1 fissato: tocca il punto finale dell\x27arco (P2)");
          } else if (!arcEndPt) {
            if (Utils.dist2D(drawStart, snap) < 0.25) return Utils.toast("Sposta il punto finale almeno a 25 cm");
            arcEndPt = { x: snap.x, y: snap.y };
            hoverSnap = { x: (drawStart.x + arcEndPt.x)/2, y: (drawStart.y + arcEndPt.y)/2 + 0.5, guides: [] };
            Utils.toast("↪ Punto 2 fissato: muovi il cursore per definire la curva e clicca per creare!");
          } else {
            hoverSnap = snap;
            const dSpec = getDrawSpec();
            const segs = ProjectStore.addArcWall(drawStart, arcEndPt, hoverSnap, { wallType: dSpec.wallType, thickness: dSpec.thickness, referenceLine: dSpec.refLine, innerSide: drawInnerSide });
            stopWallDraw();
            Utils.toast(`✅ Muro ad arco creato (${segs.length} tratti IFC4X3)`);
            return;
          }
          syncWallHud(); render(); return;
        }
        if (!drawStart) {
          drawStart = { x: snap.x, y: snap.y };
          chainPts = [{ x: snap.x, y: snap.y }];
          hoverSnap = { x: snap.x, y: snap.y, type: snap.type, symbol: snap.symbol, guides: [] };
          dragState = { mode: "draw_wall_drag" };
          syncWallHud();
        } else {
          hoverSnap = snap;
          dragState = { mode: "draw_wall_refine", moved: false };
          syncWallHud();
        }
        render(); return;
      }
      const hit = hitTest2D(wpt.x, wpt.y);
      if (hit && hit.type === "room_edge_split") {
        const rm = (st.rooms || []).find(r => r.id === hit.id);
        if (rm && rm.poly) {
          ProjectStore.snapshot();
          const splitRes = ProjectStore.splitWallAtPoint(rm, hit.edgeIdx, hit.mx, hit.my);
          const vx = splitRes ? splitRes.sx : hit.mx, vy = splitRes ? splitRes.sy : hit.my;
          const newIdx = hit.edgeIdx + 1;
          rm.poly.splice(newIdx, 0, { x: vx, y: vy, bind: splitRes ? { wallId: splitRes.w1.id, endIdx: 2, face: "inner" } : null });
          ProjectStore.bindRoomVerticesToWalls(false);
          const newSel = { type: "room_vertex", id: rm.id, vIdx: newIdx };
          ProjectStore.setSelected(newSel, false);
          ProjectStore.emit("room_split");
          dragState = { mode: "drag_obj", startW: { x: vx, y: vy }, lastW: { x: vx, y: vy }, cornerStart: { x: vx, y: vy }, polarGuide: null, snap: true };
          ProjectStore.beginCornerDrag(vx, vy);
          Utils.toast(splitRes ? "➕ Vertice inserito su polilinea e muro! Trascinalo per risegare entrambi." : "➕ Vertice inserito nella polilinea! Trascinalo per risegare il vano.");
          return;
        }
      }
      if (hit) {
        if(hit.type==="wall" && tool==="select"){
          dragState={mode:"wallPending10",wallId:hit.id,startW:{...wpt},lastW:{...wpt},startPx:{...pt},snap:false};
          const w=ProjectStore.getWallById(hit.id);
          if(w?.wallType==="parapet")parapetHoldTimer=setTimeout(()=>{
            if(dragState?.mode!=="wallPending10")return;
            dragState.mode="handled10";ProjectStore.setSelected(hit,false);UI.openParapetMenu(hit.id,pt.x,pt.y);
          },350);
          return;
        }
        if (hit.type !== "north") northPinMove = false;
        ProjectStore.setSelected(hit.type==="floor"?null:hit, false);
        if (hit.type==="floor" || hit.type === "bgplan" || hit.type === "room" || ((hit.type === "wall" || hit.type === "wall_endpoint") && ProjectStore.wallsLocked)) {
          dragState = { mode: "pan" };
          return;
        }
        let cornerStart = null;
        if (hit.type === "wall_endpoint") {
          const w = ProjectStore.getWallById(hit.id);
          if (w) cornerStart = hit.endIdx === 1 ? { x: w.x1, y: w.y1 } : { x: w.x2, y: w.y2 };
        }
        clearTimeout(parapetHoldTimer); northMoveActive = northPinMove;
        if (typeof UI !== "undefined" && UI.closeParapetMenu) UI.closeParapetMenu();
        dragState = { mode: "drag_obj", startW: { ...wpt }, lastW: { ...wpt }, startPx: { x: pt.x, y: pt.y }, cornerStart, polarGuide: null, snap: false, northMode: hit.type === "north" ? (northPinMove ? "move" : "pending") : null };
        if (hit.type === "wall") {
          const hwPar = ProjectStore.getWallById(hit.id);
          if (hwPar && hwPar.wallType === "parapet") {
            parapetHoldTimer = setTimeout(() => {
              if (dragState && !dragState.snap) {
                dragState = null;
                if (navigator.vibrate) try { navigator.vibrate(22); } catch (_) {}
                UI.openParapetMenu(hwPar.id, pt.x, pt.y);
              }
            }, 320);
          }
        }
      } else dragState = { mode: "pan" };
    },
    onSingleMove(pt, dx, dy) {
      const wpt = screenToWorld(pt.x, pt.y), st = ProjectStore.state;
      if(dragState?.mode==="measureTap")return;
      if(dragState?.mode==="openingSelect"){
        slideOpening2D(dragState,pt);
        return;
      }
      if (isWallDrawingTool(tool) || tool === "draw-kitchen") {
        hoverSnap = SnapEngine.findSnap(wpt, drawStart, st.walls, 16/cam.scale, null, true);
        if (dragState && dragState.mode === "draw_wall_refine") dragState.moved = true;
        syncWallHud();
        render(); return;
      }
      if (!dragState) return;
      if(dragState.mode==="wallPending10"){
        if(Math.hypot(pt.x-dragState.startPx.x,pt.y-dragState.startPx.y)<=5)return;
        clearTimeout(parapetHoldTimer);
        if(ProjectStore.wallsLocked){dragState.mode="pan";return}
        const id=dragState.wallId;
        if(!ProjectStore.selectedWallIds.has(id)&&ProjectStore.multiWallMode)ProjectStore.toggleWallInMulti(id);
        else ProjectStore.setSelected({type:"wall",id},false);
        dragState.mode="drag_obj";
      }
      if (dragState.mode === "bg_rect" && bgRectPts && bgRectDragIdx >= 0) { bgRectPts[bgRectDragIdx] = { x: +wpt.x.toFixed(3), y: +wpt.y.toFixed(3) }; render(); return; }
      if (dragState.mode === "bg_roi" && bgRoiDrag) { bgRoiDrag.x2 = wpt.x; bgRoiDrag.y2 = wpt.y; render(); return; }
      if (dragState.mode === "bg_move") { bgPlan.x = +(bgPlan.x + (wpt.x - dragState.lastW.x)).toFixed(3); bgPlan.y = +(bgPlan.y + (wpt.y - dragState.lastW.y)).toFixed(3); dragState.lastW = { ...wpt }; render(); return; }
      if (dragState.mode === "pan") { cam.x -= dx/cam.scale; cam.y += dy/cam.scale; render(); UI.positionMiniMenu(); }
      else if (dragState.mode === "drag_obj") {
        if (!dragState.snap&&dragState.cornerStart&&dragState.startPx&&Math.hypot(pt.x-dragState.startPx.x,pt.y-dragState.startPx.y)<=5)return;
        if (dragState.startPx && Math.hypot(pt.x - dragState.startPx.x, pt.y - dragState.startPx.y) > 7) clearTimeout(parapetHoldTimer);
        if (!dragState.snap) {
          ProjectStore.snapshot();
          dragState.snap = true;
          if (dragState.cornerStart) ProjectStore.beginCornerDrag(dragState.cornerStart.x, dragState.cornerStart.y);
          else if (ProjectStore.selectedWallIds.size > 1 && ProjectStore.selected && ProjectStore.selected.type === "wall") ProjectStore.beginMultiWallDrag(ProjectStore.selectedWallIds);
          else if (ProjectStore.selected && ProjectStore.selected.type === "wall") ProjectStore.beginWallDrag(ProjectStore.selected.id);
        }
        let targetW = { x: wpt.x, y: wpt.y };
        dragState.polarGuide = null;
        const refPt = dragState.cornerStart || dragState.startW;
        const sel10=ProjectStore.selected;
        dragState.ahead10=null;
        if(sel10?.type==="wall"||sel10?.type==="wall_endpoint"||sel10?.type==="room_vertex"){
          const d=dragState,dx=wpt.x-d.startW.x,dy=wpt.y-d.startW.y;
          const axes=d.axes10??=st.walls.filter(w=>d.cornerStart?[1,2].some(n=>Math.hypot(w["x"+n]-refPt.x,w["y"+n]-refPt.y)<.06):w.id===sel10.id)
            .map(w=>{const v=Utils.wallVec(w);return d.cornerStart?{x:v.ux,y:v.uy}:{x:v.nx,y:v.ny}});
          if(!d.base10){
            d.base10=true;
            if(d.cornerStart||ProjectStore.selectedWallIds.size>1){
              if(!d.cornerStart)axes.length=0;
              axes.push({x:1,y:0},{x:0,y:1});
            }
          }
          const len=Math.hypot(dx,dy),dot=a=>a.x*dx+a.y*dy;
          let axis=axes.slice().sort((a,b)=>Math.abs(dot(b))-Math.abs(dot(a)))[0];
          if(d.lock10&&Math.abs(dot(d.lock10))>=len*.80)axis=d.lock10;
          const fixed=sel10.type==="wall"&&ProjectStore.selectedWallIds.size===1;
          const lock=axis&&(fixed||SnapEngine.ortho&&Math.abs(dot(axis))>=len*(axis===d.lock10 ? .80 : .87));
          d.lock10=lock?axis:null;
          let u=lock?axis:{x:dx/(len||1),y:dy/(len||1)},t=dot(u);
          if(lock&&d.cornerStart&&SnapEngine.enabled)t=Math.round(t*20)/20;
          targetW={x:refPt.x+t*u.x,y:refPt.y+t*u.y};
          if(Math.abs(t)>.002)d.ahead10={...targetW,ux:u.x*Math.sign(t),uy:u.y*Math.sign(t)};
        }else
        if (SnapEngine.ortho && ProjectStore.selected?.type!=="opening") {
          const tdx = wpt.x - refPt.x, tdy = wpt.y - refPt.y;
          const dist = Math.hypot(tdx, tdy);
          if (dist > 0.03) {
            const ang = Math.abs(Math.atan2(tdy, tdx) * 180 / Math.PI);
            if (ang < 18 || ang > 162) {
              targetW.y = refPt.y;
              dragState.polarGuide = { x1: refPt.x, y1: refPt.y, x2: targetW.x, y2: targetW.y, lbl: tdx >= 0 ? "Polare 0°" : "Polare 180°" };
            } else if (Math.abs(ang - 90) < 18) {
              targetW.x = refPt.x;
              dragState.polarGuide = { x1: refPt.x, y1: refPt.y, x2: targetW.x, y2: targetW.y, lbl: tdy >= 0 ? "Polare 90°" : "Polare 270°" };
            }
          }
        }
        if (ProjectStore.selected && ProjectStore.selected.type === "north") {
          const sn = getNorthScreenPos();
          const ang = ((Math.atan2(pt.x - sn.x, -(pt.y - sn.y)) * 180 / Math.PI) % 360 + 360) % 360;
          const snapped = SnapEngine.enabled ? (Math.round(ang / 15) * 15) % 360 : Math.round(ang);
          ProjectStore.state.northDeg = snapped;
          ProjectStore.state.northConfirmed = true;
          dragState.northRotated = true;
          Utils.showRotBadge(snapped, SnapEngine.enabled);
          ProjectStore.emit("north_rot");
          dragState.lastW = targetW;
          return;
        }
        if (dragState.cornerStart) {
          // 5cm modular stepping when stretching a corner if Snap is active
          let cx = targetW.x, cy = targetW.y;
          if (SnapEngine.enabled && !dragState.lock10) {
            cx = Math.round(cx * 20) / 20;
            cy = Math.round(cy * 20) / 20;
          }
          ProjectStore.moveCornerTo(cx, cy);
        } else {
          ProjectStore.moveSelectedDelta(targetW.x - dragState.lastW.x, targetW.y - dragState.lastW.y);
        }
        dragState.lastW = targetW;
      }
    },
    onSingleUp(pt, moved) {
      if (isWallDrawingTool(tool) && tool !== "wall-arc" && drawStart && hoverSnap) {
        // Tap on second point (not a drag refinement) commits the ghost wall immediately!
        if (tool === "rect-room") {
          const okRect = Math.abs(hoverSnap.x - drawStart.x) >= 0.30 && Math.abs(hoverSnap.y - drawStart.y) >= 0.30;
          if (okRect && ((dragState && dragState.mode === "draw_wall_drag" && moved) || (dragState && dragState.mode === "draw_wall_refine" && !moved))) {
            commitGhostWall();
          }
        } else if (dragState && dragState.mode === "draw_wall_refine" && !moved && Utils.dist2D(drawStart, hoverSnap) >= 0.05) {
          commitGhostWall();
        }
      }
      if (dragState && dragState.mode === "bg_rect") { bgRectDragIdx = -1; dragState = null; render(); return; }
      if (dragState && dragState.mode === "bg_roi" && bgRoiDrag) {
        if (Math.abs(bgRoiDrag.x2 - bgRoiDrag.x1) > 0.5 && Math.abs(bgRoiDrag.y2 - bgRoiDrag.y1) > 0.5) {
          bgPlan.roi = { ...bgRoiDrag };
          Utils.toast("✂️ Area pianta selezionata! Ora premi Crea Muri + Aperture.", 2600);
          const skipC = document.getElementById("chkBgSkipCartiglio"); if (skipC) skipC.checked = false;
          stopBgTool();
          setTimeout(() => document.getElementById("modalBgPlan").classList.add("open"), 120);
        }
        bgRoiDrag = null;
      }
      const wasWallDrag = moved && dragState && (dragState.mode === "drag_obj") && ProjectStore.selected && (ProjectStore.selected.type === "wall" || ProjectStore.selected.type === "wall_endpoint");
      const draggedWId = wasWallDrag ? ProjectStore.selected.id : null;
      clearTimeout(parapetHoldTimer); northMoveActive = false; ProjectStore.endCornerDrag(); ProjectStore.endWallDrag(); dragState = null;
      if (wasWallDrag && !ProjectStore.wallsLocked) ProjectStore.finishLocalJunctions(draggedWId);
      render();
    },
    onTap(pt) {
if(dragState?.mode==="wallPending10"){ProjectStore.toggleWallInMulti(dragState.wallId);return}
      if(dragState?.mode==="handled10")return;
      if(dragState?.mode==="openingSelect")return;
      if(dragState?.mode==="measureTap"){UI.editDimByMeta(dragState.meta);return}
      if (tool !== "select") return;
      const wTap = screenToWorld(pt.x, pt.y);
      if (ProjectStore.uncoveredRegions && ProjectStore.uncoveredRegions.length) {
        const hitUIdx = ProjectStore.uncoveredRegions.findIndex(u => u.poly && Utils.pointInPoly(wTap.x, wTap.y, u.poly));
        if (hitUIdx >= 0) { ProjectStore.createRoomFromUncovered(hitUIdx); return; }
      }
      const h = hitTest2D(wTap.x, wTap.y);
      if (typeof OpeningReview !== "undefined" && OpeningReview.active && h && h.type === "opening") {
        OpeningReview.cycleOpening(h.id);
        return;
      }
      if (ProjectStore.multiWallMode) {
        if (h && h.type === "wall") ProjectStore.toggleWallInMulti(h.id);else ProjectStore.setSelected(null);
        return;
      }
      if (!h && !ProjectStore.selected && ProjectStore.state.walls.length >= 3) {
        const stTap = ProjectStore.state;
        const poly = Utils.detectRoomPolygonAt(wTap.x, wTap.y, stTap.walls);
        const already = poly && (stTap.rooms || []).some(r => r.poly && Utils.pointInPoly(wTap.x, wTap.y, r.poly));
        if (poly && !already) {
          ProjectStore.snapshot();
          const rNum = (stTap.rooms || []).length + 1;
          const newRm = {
            id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
            code: `VANO ${String(rNum).padStart(2, "0")}`, use: `Stanza ${rNum}`,
            floorMat: "parquet", height: stTap.roomHeight || 2.70, poly
          };
          stTap.rooms.push(newRm);
          ProjectStore.bindRoomVerticesToWalls(true);
          ProjectStore.emit("room_restore");
          Utils.toast(`✅ Pavimento e ${newRm.code} ripristinati!`, 2400);
          return;
        }
      }
      if(h?.type==="floor")return Workshop.floor(h.id);
      ProjectStore.setSelected(h, h?.type==="electrical");
    },
    onDoubleTap(pt) { if(dragState?.mode==="wallPending10"){ProjectStore.toggleWallInMulti(dragState.wallId);return}
      if(dragState?.mode==="handled10")return;
      if(dragState?.mode==="measureTap"){UI.editDimByMeta(dragState.meta);return} if (tool === "select") { const h = hitTest2D(...Object.values(screenToWorld(pt.x, pt.y))); if(h?.type==="floor")return Workshop.floor(h.id);if (h) ProjectStore.setSelected(h, true); else this.onZoom(1.6,pt.x,pt.y); } }
  });


  let typedWall=false;
  const lengthField=document.getElementById("wallLenInput");
  const inChain=()=>tool.startsWith("wall-chain");
  lengthField.addEventListener("focus",()=>lengthField.select());
  lengthField.addEventListener("input",()=>typedWall=true);
  document.addEventListener("keydown",ev=>{
    if(!drawStart||!isWallDrawingTool(tool)||tool==="rect-room"||tool==="wall-arc"||ev.ctrlKey||ev.altKey||ev.metaKey||ev.target.closest?.("input,textarea,select,[contenteditable=true]")||document.querySelector("dialog[open],.modal.open"))return;
    if(/^[0-9.,]$/.test(ev.key)){ev.preventDefault();ev.stopPropagation();lengthField.focus();lengthField.value=ev.key;typedWall=true;}
  },true);
  function finishDrawing(){
    if(!inChain()){if(lengthField.value.trim())commitWallByLength(lengthField.value);else commitGhostWall();return}
    if(typedWall){
      if(!commitWallByLength(lengthField.value))return;
    }
    stopWallDraw();
  }
  function syncWallHud() {
    const hud = document.getElementById("wallDrawHud");
    if (!hud) return;
    const kHud = document.getElementById("kitchenDrawHud");
    if (kHud) kHud.classList.toggle("open", tool === "draw-kitchen");
    const isWallTool = isWallDrawingTool(tool);
    const tick=document.getElementById("btnWallCommit");
    tick.title=inChain()?"Termina concatenazione (salva solo una misura digitata)":"Conferma e fissa muro";
    tick.setAttribute("aria-label",tick.title);tick.textContent=inChain()?"✓ Fine":"✓";
    document.getElementById("addSegment").hidden=!inChain();
    if (!isWallTool) { typedWall=false;lengthField.value="";hud.classList.remove("open"); return; }
    hud.classList.add("open");
    const dSpec = getDrawSpec();
    const refShort = { inner: "Int", center: "Asse", outer: "Est" }[dSpec.refLine] || "Int";
    const modeLbl = tool === "rect-room" ? "Vano 4M" : (tool === "wall-arc" ? "Arco" : (tool === "wall-parapet" ? "Parap." : ((tool === "wall-chain" || tool === "wall-chain-ext" || tool === "wall-chain-int") ? "Concat." : "Muro")));
    const thCm = Math.round(dSpec.thickness * 100);
    document.getElementById("wdTypeLbl").textContent = `${modeLbl} ${thCm}cm`;
    const refBtn = document.getElementById("btnWallRefCycle");
    if (refBtn) refBtn.textContent = `Filo: ${refShort}`;
    const inp = document.getElementById("wallLenInput"), angB = document.getElementById("wallAngBadge");
    if (drawStart && hoverSnap) {
      const dx = hoverSnap.x - drawStart.x, dy = hoverSnap.y - drawStart.y, len = Math.hypot(dx, dy);
      const deg = Math.round(((Math.atan2(dy, dx) * 180 / Math.PI) % 360 + 360) % 360);
      if (!typedWall && document.activeElement !== inp) inp.value = len > 0.01 ? Utils.fmtDim(len, ProjectStore.state.unit) : "";
      inp.placeholder = `L (${ProjectStore.state.unit})`;
      angB.textContent = `${deg}°${hoverSnap.symbol ? " " + hoverSnap.symbol : ""}`;
    } else if (angB) {
      angB.textContent = tool === "wall-arc" ? "3 Punti" : "Pronto";
    }
  }
  function commitGhostWall() {
    if (!drawStart || !hoverSnap) return;
    typedWall=false;lengthField.blur();lengthField.value="";
    const st = ProjectStore.state;
    if (tool === "rect-room") {
      const xMin = +Math.min(drawStart.x, hoverSnap.x).toFixed(3), xMax = +Math.max(drawStart.x, hoverSnap.x).toFixed(3);
      const yMin = +Math.min(drawStart.y, hoverSnap.y).toFixed(3), yMax = +Math.max(drawStart.y, hoverSnap.y).toFixed(3);
      const rL = +(xMax - xMin).toFixed(3), rP = +(yMax - yMin).toFixed(3);
      if (rL < 0.30 || rP < 0.30) return Utils.toast("Trascina un rettangolo di almeno 30×30 cm!");
      ProjectStore.snapshot(); st.isDemo = false;
      const rNum = (st.rooms || []).length + 1, H = st.roomHeight;
      const res = ProjectStore.addRoomWithSharedWalls(
        [{x:xMin,y:yMin},{x:xMax,y:yMin},{x:xMax,y:yMax},{x:xMin,y:yMax}],
        { rNum, code: `VANO ${String(rNum).padStart(2, "0")}`, use: "Locale", mat: "parquet", H }
      );
      stopWallDraw(); ProjectStore.emit("rect_room_add");
      const shMsg = res && res.sharedCount ? ` (${res.sharedCount} muro condiviso → tramezzo 10cm)` : " (4 pareti esterne)";
      Utils.toast(`✅ VANO ${String(rNum).padStart(2,"0")} (${rL.toFixed(2)}×${rP.toFixed(2)}m)${shMsg}!`);
      return;
    }
    const len = Utils.dist2D(drawStart, hoverSnap);
    if (len < 0.05) return Utils.toast("Sposta il dito o inserisci una misura!");
    const dSpec = getDrawSpec();
    const isChain = (tool === "wall-chain" || tool === "wall-chain-ext" || tool === "wall-chain-int");
    const isInt = dSpec.wallType === "partition", isPar = dSpec.wallType === "parapet", isBnd = dSpec.wallType === "boundary";
    const parSpec = dSpec.parSpec;
    const parRType = parSpec ? parSpec.railingType : undefined;
    const endX = +hoverSnap.x.toFixed(3), endY = +hoverSnap.y.toFixed(3);
    const closedExisting = st.walls.some(o => Math.hypot(o.x1 - endX, o.y1 - endY) < 0.08 || Math.hypot(o.x2 - endX, o.y2 - endY) < 0.08);
    ProjectStore.snapshot();
    st.isDemo = false;
    const nw = {
      id: Utils.uid("w"), globalId: Utils.ifcGuid(), ifcClass: isPar ? "IfcRailing" : "IfcWall",
      x1: +drawStart.x.toFixed(3), y1: +drawStart.y.toFixed(3),
      x2: endX, y2: endY,
      thickness: dSpec.thickness,
      height: dSpec.height,
      wallType: dSpec.wallType,
      railingType: parRType,
      thermalBoundary: isBnd ? "unknown" : (isInt ? "heated_adjacent" : "exterior"),
      thicknessKnown: isPar ? true : !isBnd,
      thicknessSource: isPar ? "observed" : (isBnd ? "assumed" : "observed"),
      dimSource: "observed",
      stratigraphy: isPar ? parSpec.stratigraphy : (isBnd ? "Muro di confine (altra proprietà)" : (isInt ? "Tramezzo 10 cm (convenzionale)" : "Muratura esterna 30 cm (convenzionale)")),
      innerSide: drawInnerSide,
      referenceLine: dSpec.refLine
    };
    st.walls.push(nw);
    ProjectStore.autoConnectWall(nw.id, false);
    let autoCreatedRoom = null;
    const closedChainOrigin = chainPts.length >= 3 && Math.hypot(endX - chainPts[0].x, endY - chainPts[0].y) < 0.08;
    if (closedChainOrigin) {
      const poly = chainPts.map(p => ({ x: +p.x.toFixed(3), y: +p.y.toFixed(3) }));
      const m = Utils.polygonMetrics(poly);
      if (m.area > 0.20) {
        const rNum = (st.rooms || []).length + 1;
        autoCreatedRoom = {
          id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
          code: `VANO ${String(rNum).padStart(2,"0")}`, use: isPar ? "Terrazzo / Balcone" : "Locale",
          isExternal: isPar, floorMat: isPar ? "cotto" : "parquet", height: st.roomHeight, poly
        };
        st.rooms.push(autoCreatedRoom);
        ProjectStore.bindRoomVerticesToWalls(true);
      }
      chainPts = [];
      ProjectStore.emit("wall_add");
      stopWallDraw();
      Utils.toast(autoCreatedRoom ? `✅ Polilinea chiusa! ${autoCreatedRoom.code} (${m.area.toFixed(2)} m²) creato.` : "✅ Polilinea chiusa!");
      return;
    }
    if (closedExisting && st.walls.length >= 3) {
      const nv = Utils.wallVec(nw);
      const testPt = { x: (nw.x1 + nw.x2)/2 + nv.nx * nw.innerSide * 0.35, y: (nw.y1 + nw.y2)/2 + nv.ny * nw.innerSide * 0.35 };
      const alreadyInRoom = (st.rooms || []).some(rm => rm.poly && Utils.pointInPoly(testPt.x, testPt.y, rm.poly));
      if (!alreadyInRoom) {
        const poly = Utils.detectRoomPolygonAt(testPt.x, testPt.y, st.walls);
        if (poly) {
          const rNum = (st.rooms || []).length + 1;
          autoCreatedRoom = {
            id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
            code: `VANO ${String(rNum).padStart(2,"0")}`, use: isPar ? "Terrazzo / Balcone" : "Locale",
            isExternal: isPar, floorMat: isPar ? "cotto" : "parquet", height: st.roomHeight, poly
          };
          st.rooms.push(autoCreatedRoom);
          ProjectStore.bindRoomVerticesToWalls(false);
        }
      }
    }
    ProjectStore.bindRoomVerticesToWalls(false);
    ProjectStore.syncRoomsFromWalls();
    if (!isChain && !isPar) {
      ProjectStore.emit("wall_add");
      stopWallDraw();
      Utils.toast(`${isInt ? "Tramezzo" : "Muro"} aggiunto (${Utils.fmtDim(len, st.unit)} ${st.unit})`);
      return;
    }
    chainPts.push({ x: endX, y: endY });
    const prevDx = endX - nw.x1, prevDy = endY - nw.y1, prevL = Math.hypot(prevDx, prevDy) || 1;
    drawStart = { x: endX, y: endY };
    hoverSnap = { x: +(endX + (prevDx / prevL) * 0.80).toFixed(3), y: +(endY + (prevDy / prevL) * 0.80).toFixed(3), guides: [] };
    ProjectStore.emit("wall_add");
    syncWallHud();
    Utils.toast(autoCreatedRoom ? `✅ Circuito chiuso! ${autoCreatedRoom.code} creato automaticamente.` : `⛓️ ${isPar ? "Parapetto" : "Muro"} fissato (${Utils.fmtDim(len, st.unit)} ${st.unit}) — punta la direzione del lato successivo (Esc/✕ per finire)`);
  }
  function commitWallByLength(valStr) {
    if (!drawStart) return;
    const raw = Number(String(valStr).replace(",", "."));if(!Number.isFinite(raw)||raw<=0){Utils.toast("Inserisci una lunghezza positiva");return false;}
    if (isNaN(raw) || raw <= 0) return;
    const meters = ProjectStore.state.unit === "cm" ? raw / 100 : raw;
    let ux = 1, uy = 0;
    if (hoverSnap) {
      const dx = hoverSnap.x - drawStart.x, dy = hoverSnap.y - drawStart.y, l = Math.hypot(dx, dy);
      if (l > 0.01) { ux = dx / l; uy = dy / l; }
    }
    hoverSnap = { x: +(drawStart.x + ux * meters).toFixed(3), y: +(drawStart.y + uy * meters).toFixed(3), guides: [] };
    const before=ProjectStore.state.walls.length;commitGhostWall();return before!==ProjectStore.state.walls.length;
  }
  function flipDrawSide() { drawInnerSide = -drawInnerSide; render(); }
  function setDrawWallType(wt) { if (["external","partition","boundary"].includes(wt)) { drawWallType = wt; syncWallHud(); render(); } }
  function setDrawRefLine(rl) { if (["inner","center","outer"].includes(rl)) { drawRefLine = rl; syncWallHud(); render(); } }
  function cycleDrawRefLine() {
    const ord = ["inner","center","outer"];
    drawRefLine = ord[(ord.indexOf(drawRefLine) + 1) % ord.length];
    syncWallHud(); render();
    const lbls = { inner: "Filo Interno", center: "Asse Centrale", outer: "Filo Esterno" };
    Utils.toast(`📏 Filo Fisso disegno: ${lbls[drawRefLine]}`);
  }
  function stopWallDraw() {
    drawStart = null; arcEndPt = null; hoverSnap = null; chainPts = []; tool = "select";
    document.getElementById("btnToolSelect").classList.add("active");
    document.getElementById("btnToolWall").classList.remove("active");
    updateCursor2D(); syncWallHud(); render();
  }

  function updateQuickRoomPreviewWall(wallId, sideSign = 1) {
    const w=ProjectStore.getWallById(wallId);
    if(!w||!qrPreview)return;
    const plan=ProjectStore.planAdjacentRoom(w.id,{depth:qrPreview.P,sideSign,use:qrPreview.use,code:qrPreview.code});
    qrPreview.hostWallId=w.id;
    qrPreview.sideSign=sideSign;
    qrPreview.L=+Utils.wallVec(w).len.toFixed(3);
    qrPreview.poly=plan.ok?plan.netPoly:[];
    qrPreview.plan=plan;
    const label=document.getElementById("qrHudLbl"),confirm=document.getElementById("btnQrConfirm");
    if(label){
      label.style.whiteSpace="normal";label.style.overflowWrap="anywhere";
      label.textContent=plan.ok?`${qrPreview.code} · ${AppLocale.isEnglish()?"Wall":"Parete"} ${w.wallCode||""} · ${plan.span.toFixed(2)}×${plan.depth.toFixed(2)} m`:plan.message;
    }
    if(confirm)confirm.disabled=!plan.ok;
    render();
  }
  function startQuickRoomPreview(cfg) {
    const st=ProjectStore.state, sel=ProjectStore.selected;
    let hostW=(sel&&(sel.type==="wall"||sel.type==="wall_endpoint"))?ProjectStore.getWallById(sel.id):null;
    if(!hostW)hostW=st.walls.find(w=>w.wallType==="external"&&!w.arcGroupId)||st.walls.find(w=>w.wallType!=="parapet"&&!w.arcGroupId);
    if(!hostW){Utils.toast("Disegna prima una parete rettilinea.");return false;}
    qrPreview={...cfg,hostWallId:hostW.id,sideSign:1,poly:[],state:st,floorId:st.activeFloorId};
    document.getElementById("app")?.classList.add("room-placement-active");
    document.getElementById("quickRoomHud").style.display="flex";
    updateQuickRoomPreviewWall(hostW.id,1);
    Utils.toast("⚡ Tocca una parete: la larghezza del vano segue il muro selezionato. Premi ✓ Conferma.",3200);
    return true;
  }
  function flipQuickRoomPreview() {
    if(!qrPreview)return;
    updateQuickRoomPreviewWall(qrPreview.hostWallId,-qrPreview.sideSign);
  }
  function cancelQuickRoomPreview() {
    qrPreview=null;
    document.getElementById("app")?.classList.remove("room-placement-active");
    document.getElementById("quickRoomHud").style.display="none";
    const confirm=document.getElementById("btnQrConfirm");
    if(confirm)confirm.disabled=false;
    render();
  }
  function confirmQuickRoomPreview() {
    if(!qrPreview)return;
    if(qrPreview.state!==ProjectStore.state||qrPreview.floorId!==ProjectStore.state.activeFloorId){cancelQuickRoomPreview();return;}
    if(!qrPreview.plan?.ok)return;
    const st=ProjectStore.state,codeDone=qrPreview.code;
    const res=ProjectStore.addAdjacentRoom(qrPreview.hostWallId,{
      depth:qrPreview.P,sideSign:qrPreview.sideSign,
      rNum:ProjectStore.nextRoomNumber(),code:qrPreview.code,use:qrPreview.use,mat:qrPreview.mat,H:qrPreview.H
    });
    if(!res.ok){Utils.toast(res.message);updateQuickRoomPreviewWall(qrPreview.hostWallId,qrPreview.sideSign);return;}
    st.isDemo=false;
    res.room.origin="typed_room";res.room.verifiedState="measured";res.room.heightVerified="measured";
    cancelQuickRoomPreview();
    ProjectStore.emit("quick_room");
    Plan2D.fitView();
    Utils.toast(`✅ ${codeDone} · ${res.span.toFixed(2)}×${res.depth.toFixed(2)} m · muro condiviso`);
  }

  function commitWallByDir(ux, uy) {
    if (!drawStart) return;
    const inp = document.getElementById("wallLenInput");
    const raw = parseFloat(String((inp && inp.value) || "1.00").replace(",", "."));
    if (isNaN(raw) || raw <= 0) return;
    const meters = ProjectStore.state.unit === "cm" ? raw / 100 : raw;
    hoverSnap = { x: +(drawStart.x + ux * meters).toFixed(3), y: +(drawStart.y + uy * meters).toFixed(3), guides: [] };
    commitGhostWall();
  }
  function syncBgUi() {
    const has = !!bgPlan.img;
    const info = document.getElementById("bgPlanInfo");
    if (info) {
      if (has) {
        const wM = ((bgPlan.img.naturalWidth || bgPlan.img.width) * bgPlan.mPerPx).toFixed(2);
        const hM = ((bgPlan.img.naturalHeight || bgPlan.img.height) * bgPlan.mPerPx).toFixed(2);
        const roiTxt = bgPlan.roi ? " • ✂️ Area" : "";
        const dTxt = bgPlan.pdfTexts && bgPlan.pdfTexts.length ? ` • ${bgPlan.pdfTexts.length} testi catastali` : (bgPlan.isPdf ? " • PDF raster" : "");
        const hTxt = bgPlan.heightM ? ` • H=${bgPlan.heightM}m` : "";
        const sTxt = bgPlan.scaleDenom ? ` • 1:${bgPlan.scaleDenom}` : "";
        if (bgPlan.needsCalibration) {
          info.textContent = `⚠️ ${bgPlan.fileName || "Pianta"} • Scala non supportata o incerta. Calibra su due punti${hTxt}${dTxt}`;
        } else {
          info.textContent = `✅ ${bgPlan.fileName || "Pianta"} • ${wM}×${hM}m${sTxt}${hTxt}${dTxt}${roiTxt}`;
        }
      } else info.textContent = "Nessuna planimetria caricata (supporta PDF catastale e JPG/PNG).";
    }
    ["btnBgCalibrate2Pt","btnBgMoveMode","btnBgClear","btnBgRot90","btnBgRot0","btnBgScale200","btnBgScale100","btnBgScale50","btnBgCropRoi","btnBgRectify4Pt"].forEach(id => {
      const el = document.getElementById(id); if (el) el.disabled = !has;
    });
    ["btnBgAutoVectorize","btnBgDetectOpeningsModal","btnBgDetectSymbolsModal"].forEach(id => {
      const el = document.getElementById(id); if (el) el.disabled = (!has || !!bgPlan.needsCalibration);
    });
    const scIn = document.getElementById("inputBgScale"); if (scIn) scIn.value = bgPlan.mPerPx.toFixed(4);
    const hIn = document.getElementById("inputBgHeight");
    if (hIn) hIn.value = (bgPlan.heightM || ProjectStore.state.roomHeight || 2.70).toFixed(2);
    const hSrc = document.getElementById("lblBgHeightSrc");
    if (hSrc) hSrc.textContent = bgPlan.heightM ? (bgPlan.ocrMeta && bgPlan.ocrMeta.height ? "✓ OCR" : "✓ PDF") : "";
    const opIn = document.getElementById("inputBgOpacity"); if (opIn) opIn.value = Math.round(bgPlan.opacity * 100);
    const opLb = document.getElementById("lblBgOpacity"); if (opLb) opLb.textContent = Math.round(bgPlan.opacity * 100) + "%";
    const rtIn = document.getElementById("inputBgRot"); if (rtIn) rtIn.value = Math.round(bgPlan.rotDeg);
    const rtLb = document.getElementById("lblBgRot"); if (rtLb) rtLb.textContent = Math.round(bgPlan.rotDeg) + "°";
    const visCk = document.getElementById("chkBgVisible"); if (visCk) visCk.checked = bgPlan.visible;
    const barBtn = document.getElementById("btnBgPlanModal");
    if (barBtn) barBtn.classList.toggle("active", has && bgPlan.visible);
  }
  function applyCadastralA4Scale(denom = 200) {
    if (!bgPlan.img) return;
    const d = Number(denom);
    if (d !== 50 && d !== 100 && d !== 200) {
      return Utils.toast("⚠️ Scala non supportata o incerta. Calibra su due punti.", 4200);
    }
    const iw = bgPlan.img.naturalWidth || bgPlan.img.width || 1;
    const paperW = bgPlan.pageW_m || 0.210;
    bgPlan.mPerPx = +((paperW * d) / iw).toFixed(6);
    bgPlan.scaleDenom = d;
    bgPlan.scaleStatus = "ok";
    bgPlan.userCalibrated = true; bgPlan.needsCalibration = false;
    bgPlan.needsCalibration = false;
    bgPlan.roi = null;
    syncBgUi(); render();
    Utils.toast(`📐 Scala 1:${d} applicata (${(paperW * d).toFixed(2)} m). Verifica sempre una distanza nota con 📏 Calibra 2Pt.`, 3600);
  }
  function mountBgImage(cleanImg, cleanUrl, fileName, meta = {}) {
    bgPlan.img = cleanImg; bgPlan.dataUrl = cleanUrl; bgPlan.fileName = Security.safeStr(fileName, 48, "Planimetria");
    bgPlan.visible = true; bgPlan.rotDeg = 0; bgPlan.roi = null; bgPlan.isPdf = !!meta.isPdf;
    bgPlan.pdfTexts = Array.isArray(meta.pdfTexts) ? meta.pdfTexts : [];
    bgPlan.scaleStatus = meta.scaleStatus || (meta.scaleDenom ? "ok" : "missing");
    bgPlan.scaleDetected = Array.isArray(meta.scaleDetected) ? meta.scaleDetected : [];
    bgPlan.scaleReason = meta.scaleReason || null;
    bgPlan.placementResolved = !!meta.placementResolved;
    bgPlan.scaleDenom = (meta.scaleDenom === 50 || meta.scaleDenom === 100 || meta.scaleDenom === 200) ? meta.scaleDenom : null;
    bgPlan.userCalibrated = false;
    bgPlan.heightM = meta.heightM || null;
    bgPlan.ocrMeta = { scale: false, height: false };
    if ((!bgPlan.heightM || (!bgPlan.scaleDenom && bgPlan.scaleStatus === "missing")) && typeof CadastralAI !== "undefined" && CadastralAI.scanCadastralMetadataFromImage) {
      try {
        const ocr = CadastralAI.scanCadastralMetadataFromImage(cleanImg);
        if (!bgPlan.heightM && ocr.heightM) { bgPlan.heightM = ocr.heightM; bgPlan.ocrMeta.height = true; }
        if (!bgPlan.scaleDenom && bgPlan.scaleStatus === "missing" && (ocr.scaleDenom === 50 || ocr.scaleDenom === 100 || ocr.scaleDenom === 200)) {
          bgPlan.scaleDenom = ocr.scaleDenom; bgPlan.scaleStatus = "ok"; bgPlan.ocrMeta.scale = true;
        }
      } catch (_) {}
    }
    const iw = cleanImg.naturalWidth || cleanImg.width || 1000;
    const ih = cleanImg.naturalHeight || cleanImg.height || 1000;
    const hasExactPlacement = !!(meta.placementResolved && meta.imgW_m && meta.imgW_m > 0.002 && meta.imgW_m < 3.0);
    const paperW = hasExactPlacement ? meta.imgW_m : null;
    const paperH = (hasExactPlacement && meta.imgH_m && meta.imgH_m > 0.002) ? meta.imgH_m : null;
    bgPlan.pageW_m = paperW || (meta.pageW_m || (iw >= ih ? 0.297 : 0.210));
    bgPlan.pageH_m = paperH || (meta.pageH_m || (iw >= ih ? 0.210 : 0.297));
    bgPlan.needsCalibration = true;

    if (bgPlan.isPdf && bgPlan.scaleDenom && hasExactPlacement) {
      bgPlan.mPerPx = +((paperW * bgPlan.scaleDenom) / iw).toFixed(6);
      bgPlan.needsCalibration = false;
    } else {
      bgPlan.mPerPx = +(12.0 / Math.max(100, iw)).toFixed(6);
      bgPlan.needsCalibration = true;
    }

    if (bgPlan.heightM && bgPlan.heightM >= 1.9 && bgPlan.heightM <= 5.5) {
      const hasExistingSurvey = !ProjectStore.state.isDemo && ((ProjectStore.state.walls || []).length > 0 || (ProjectStore.state.rooms || []).length > 0);
      const srcH = bgPlan.ocrMeta.height ? "OCR immagine" : "testo PDF";
      if (!hasExistingSurvey) {
        ProjectStore.state.roomHeight = bgPlan.heightM;
        ProjectStore.emit("pdf_height");
      } else if (Math.abs(ProjectStore.state.roomHeight - bgPlan.heightM) > 0.01 && typeof UI !== "undefined" && UI.askConfirm) {
        UI.askConfirm(
          "↕ Altezza rilevata nel PDF",
          `Trovata altezza H = ${bgPlan.heightM.toFixed(2)} m (fonte: ${srcH}). Il rilievo attuale usa H = ${ProjectStore.state.roomHeight.toFixed(2)} m. Vuoi aggiornarla?`,
          "Applica H"
        ).then(ok => {
          if (ok) { ProjectStore.state.roomHeight = bgPlan.heightM; ProjectStore.emit("pdf_height"); }
        });
      }
    }
    bgPlan.x = +cam.x.toFixed(2); bgPlan.y = +cam.y.toFixed(2);
    syncBgUi(); render();
    ProjectStore.setSelected({ type: "bgplan", id: "bgplan" }, false);
    if (bgPlan.needsCalibration) {
      const why = (bgPlan.scaleStatus === "excluded" || bgPlan.scaleStatus === "conflict")
        ? bgPlan.scaleReason
        : (!hasExactPlacement && bgPlan.isPdf
          ? "Dimensioni immagine nel PDF non determinabili con certezza. Calibra su due punti."
          : "Scala non supportata o incerta. Calibra su due punti.");
      Utils.toast(`⚠️ ${why}`, 5200);
    } else {
      const parts = [`1:${bgPlan.scaleDenom}${bgPlan.ocrMeta.scale ? " OCR" : ""}`, `${(paperW * bgPlan.scaleDenom).toFixed(2)}×${((paperH || (paperW * ih / iw)) * bgPlan.scaleDenom).toFixed(2)} m`];
      if (bgPlan.heightM) parts.push(`H=${bgPlan.heightM.toFixed(2)}m`);
      Utils.toast(`🗺️ PDF catastale estratto (${parts.join(" • ")}). Verifica una distanza nota.`, 4600);
    }
  }
    async function loadBgPlanFile(file) {
    if (!file) return;
    const isPdf = /\.pdf$/i.test(file.name || "") || file.type === "application/pdf";
    if(!isPdf&&!/\.(?:jpg|jpeg|png)$/i.test(file.name||"")&&!/^image\/(jpeg|png)$/i.test(file.type||""))return Utils.toast("Seleziona PDF, JPG o PNG.");
    if (isPdf) {
      try {
        Utils.toast("📄 Decodifica PDF catastale & testi catastali offline...", 2000);
        let res;
        if(file.size>64*1024*1024)throw Error("PDF oltre 64 MiB. Estrai la pagina necessaria.");
        const ab=await file.arrayBuffer();
        const manual=document.getElementById("pdfSheetChoice")?.checked;
        if(!manual){
          try{res=await CadastralAI.extractImageFromPDF(ab);if(res.pageCount>1)res=null}catch{}
        }
        if(!res)res=await selectPdfSheet(ab);
        if(!res)return;
        mountBgImage(res.img, res.dataUrl, file.name, { isPdf: true, scaleDenom: res.scaleDenom, scaleStatus: res.scaleStatus, scaleDetected: res.scaleDetected, scaleReason: res.scaleReason, placementResolved: res.placementResolved, heightM: res.heightM, pageW_m: res.pageW_m, pageH_m: res.pageH_m, imgW_m: res.imgW_m, imgH_m: res.imgH_m, pdfTexts: res.pdfTexts });
        ProjectStore.setSource20("pdf",file);
      } catch (err) {
        Utils.toast("⚠️ " + (err.message || "PDF non decodificabile"), 4200);
      }
      return;
    }
    const chk = await Security.validateMagicBytes(file, false);
    if (!chk.ok) return Utils.toast("⚠️ " + chk.reason, 3000);
    const fr = new FileReader();
    fr.onerror=()=>Utils.toast("Impossibile leggere lo sfondo.");
    fr.onload = e => {
      const img = new Image();
      img.onerror=()=>Utils.toast("Immagine non leggibile.");
      img.onload = () => {
        let cleanUrl = e.target.result;
        try { cleanUrl = Security.stripExifToDataUrl(img, 2400); } catch (err) { return Utils.toast("⚠️ " + err.message, 3000); }
        const cleanImg = new Image();
        cleanImg.onload = () => { mountBgImage(cleanImg, cleanUrl, file.name, { isPdf: false }); ProjectStore.setSource20("image",new Blob([Uint8Array.from(atob(cleanUrl.split(",")[1]),c=>c.charCodeAt(0))],{type:"image/jpeg"})); };
        cleanImg.src = cleanUrl;
      };
      img.src = e.target.result;
    };
    fr.readAsDataURL(file);
  }
  let verifyScale=false;
  function startBgCalibrate(check=false) {
    verifyScale=check===true;
    if (!bgPlan.img) return Utils.toast("Carica prima una planimetria!");
    bgCalibPts = []; bgRoiDrag = null;
    tool = "bg-calibrate";
    UI.closeModals();
    const hud = document.getElementById("bgCalibHud");
    const lbl = document.getElementById("bgCalibLbl");
    if (lbl) lbl.textContent = "📏 Tocca Punto A sulla planimetria (es. inizio muro / barra 10m)";
    if (hud) hud.classList.add("open");
    render();
  }
  function startBgCropRoi() {
    if (!bgPlan.img) return Utils.toast("Carica prima una planimetria!");
    bgCalibPts = []; bgRoiDrag = null;
    tool = "bg-roi";
    UI.closeModals();
    const hud = document.getElementById("bgCalibHud");
    const lbl = document.getElementById("bgCalibLbl");
    if (lbl) lbl.textContent = "✂️ Trascina un rettangolo attorno alla sola pianta (escludendo cartiglio)";
    if (hud) hud.classList.add("open");
    render();
  }
  function startBgMove() {
    if (!bgPlan.img) return Utils.toast("Carica prima una planimetria!");
    bgCalibPts = []; bgRoiDrag = null;
    tool = "bg-move";
    UI.closeModals();
    const hud = document.getElementById("bgCalibHud");
    const lbl = document.getElementById("bgCalibLbl");
    if (lbl) lbl.textContent = "✥ Trascina la planimetria di sfondo nella posizione voluta";
    if (hud) hud.classList.add("open");
    render();
  }
  function solveLinear8Bg(A, b) {
    const n = 8, M = A.map((r, i) => [...r, b[i]]);
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      if (Math.abs(M[piv][col]) < 1e-11) return null;
      [M[col], M[piv]] = [M[piv], M[col]];
      const div = M[col][col];
      for (let c = col; c <= n; c++) M[col][c] /= div;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const f = M[r][col];
        for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
      }
    }
    return M.map(r => r[n]);
  }
  function computeBgHomography(dstPts, srcPts) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const X = dstPts[i].x, Y = dstPts[i].y, u = srcPts[i].x, v = srcPts[i].y;
      A.push([X, Y, 1, 0, 0, 0, -u * X, -u * Y]); b.push(u);
      A.push([0, 0, 0, X, Y, 1, -v * X, -v * Y]); b.push(v);
    }
    const h = solveLinear8Bg(A, b);
    return h ? [...h, 1] : null;
  }
  function startBgRectify() {
    if (!bgPlan.img) return Utils.toast("Carica prima una planimetria!");
    bgCalibPts = []; bgRoiDrag = null; bgRectDragIdx = -1;
    const iw = bgPlan.img.naturalWidth || bgPlan.img.width || 1;
    const ih = bgPlan.img.naturalHeight || bgPlan.img.height || 1;
    const hw = (iw * bgPlan.mPerPx) * 0.42, hh = (ih * bgPlan.mPerPx) * 0.42;
    bgRectPts = [
      { x: +(bgPlan.x - hw).toFixed(3), y: +(bgPlan.y + hh).toFixed(3) },
      { x: +(bgPlan.x + hw).toFixed(3), y: +(bgPlan.y + hh).toFixed(3) },
      { x: +(bgPlan.x + hw).toFixed(3), y: +(bgPlan.y - hh).toFixed(3) },
      { x: +(bgPlan.x - hw).toFixed(3), y: +(bgPlan.y - hh).toFixed(3) }
    ];
    tool = "bg-rectify";
    UI.closeModals();
    const hud = document.getElementById("bgCalibHud");
    const lbl = document.getElementById("bgCalibLbl");
    const btnOk = document.getElementById("btnBgRectifyApply");
    if (lbl) lbl.textContent = "📐 Trascina i 4 spigoli (1-4) sui vertici della pianta, poi premi ✓";
    if (btnOk) btnOk.style.display = "inline-flex";
    if (hud) hud.classList.add("open");
    render();
  }
  function applyBgPerspectiveRectify() {
    if (!bgPlan.img || !bgRectPts || bgRectPts.length !== 4) return;
    const iw = bgPlan.img.naturalWidth || bgPlan.img.width, ih = bgPlan.img.naturalHeight || bgPlan.img.height;
    const wWorld = iw * bgPlan.mPerPx, hWorld = ih * bgPlan.mPerPx;
    const bgLeft = bgPlan.x - wWorld / 2, bgTop = bgPlan.y + hWorld / 2;
    const rad = -(bgPlan.rotDeg || 0) * Math.PI / 180, cosR = Math.cos(rad), sinR = Math.sin(rad);
    const srcPts = bgRectPts.map(p => {
      const dx = p.x - bgPlan.x, dy = p.y - bgPlan.y;
      const ux = dx * cosR - dy * sinR + bgPlan.x;
      const uy = dx * sinR + dy * cosR + bgPlan.y;
      return { x: Utils.clamp((ux - bgLeft) / bgPlan.mPerPx, 0, iw - 1), y: Utils.clamp((bgTop - uy) / bgPlan.mPerPx, 0, ih - 1) };
    });
    const topW = Math.hypot(srcPts[1].x - srcPts[0].x, srcPts[1].y - srcPts[0].y);
    const botW = Math.hypot(srcPts[2].x - srcPts[3].x, srcPts[2].y - srcPts[3].y);
    const leftH = Math.hypot(srcPts[3].x - srcPts[0].x, srcPts[3].y - srcPts[0].y);
    const rightH = Math.hypot(srcPts[2].x - srcPts[1].x, srcPts[2].y - srcPts[1].y);
    const avgW = Math.max(80, (topW + botW) * 0.5), avgH = Math.max(80, (leftH + rightH) * 0.5);
    const scOut = Math.min(1, 1600 / Math.max(avgW, avgH));
    const outW = Math.max(80, Math.round(avgW * scOut)), outH = Math.max(80, Math.round(avgH * scOut));
    const dstPts = [{ x: 0, y: 0 }, { x: outW - 1, y: 0 }, { x: outW - 1, y: outH - 1 }, { x: 0, y: outH - 1 }];
    const Hmat = computeBgHomography(dstPts, srcPts);
    if (!Hmat) return Utils.toast("⚠️ Spigoli non validi (quadrilatero degenere)");

    const srcC = document.createElement("canvas"); srcC.width = iw; srcC.height = ih;
    const sCtx = srcC.getContext("2d", { willReadFrequently: true }); sCtx.drawImage(bgPlan.img, 0, 0);
    const sDat = sCtx.getImageData(0, 0, iw, ih).data;
    const dstC = document.createElement("canvas"); dstC.width = outW; dstC.height = outH;
    const dCtx = dstC.getContext("2d");
    const dImg = dCtx.createImageData(outW, outH), dDat = dImg.data;
    for (let y = 0; y < outH; y++) {
      for (let x = 0; x < outW; x++) {
        const denom = Hmat[6] * x + Hmat[7] * y + 1;
        const sx = (Hmat[0] * x + Hmat[1] * y + Hmat[2]) / denom;
        const sy = (Hmat[3] * x + Hmat[4] * y + Hmat[5]) / denom;
        const o = (y * outW + x) * 4;
        if (sx >= 0 && sx < iw - 1 && sy >= 0 && sy < ih - 1) {
          const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0;
          const i00 = (y0 * iw + x0) * 4, i10 = i00 + 4, i01 = i00 + iw * 4, i11 = i01 + 4;
          const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
          dDat[o] = (sDat[i00] * w00 + sDat[i10] * w10 + sDat[i01] * w01 + sDat[i11] * w11) | 0;
          dDat[o + 1] = (sDat[i00 + 1] * w00 + sDat[i10 + 1] * w10 + sDat[i01 + 1] * w01 + sDat[i11 + 1] * w11) | 0;
          dDat[o + 2] = (sDat[i00 + 2] * w00 + sDat[i10 + 2] * w10 + sDat[i01 + 2] * w01 + sDat[i11 + 2] * w11) | 0;
          dDat[o + 3] = 255;
        } else { dDat[o] = 255; dDat[o + 1] = 255; dDat[o + 2] = 255; dDat[o + 3] = 255; }
      }
    }
    dCtx.putImageData(dImg, 0, 0);
    const newUrl = dstC.toDataURL("image/jpeg", 0.92);
    const newImg = new Image();
    const newMPerPx = +(bgPlan.mPerPx / scOut).toFixed(5);
    newImg.onload = () => {
      bgPlan.img = newImg; bgPlan.dataUrl = newUrl; bgPlan.rotDeg = 0; bgPlan.roi = null;
      bgPlan.mPerPx = newMPerPx;
      stopBgTool(); syncBgUi();
      ProjectStore.setSelected({ type: "bgplan", id: "bgplan" }, false);
      render();
      Utils.toast("✅ Prospettiva foto raddrizzata in pianta piana! Ora calibra 2Pt e premi 🧱 Genera Muri.", 3600);
    };
    newImg.src = newUrl;
  }
  function stopBgTool() {
    bgCalibPts = []; bgRoiDrag = null; bgRectPts = null; bgRectDragIdx = -1;
    if (tool === "bg-calibrate" || tool === "bg-move" || tool === "bg-roi" || tool === "bg-rectify") tool = "select";
    const bRa = document.getElementById("btnBgRectifyApply"); if (bRa) bRa.style.display = "none";
    const hud = document.getElementById("bgCalibHud"); if (hud) hud.classList.remove("open");
    document.getElementById("btnToolSelect").classList.add("active");
    render();
  }
  function clearBgPlan(silent = false) {
    bgPlan.img = null; bgPlan.dataUrl = null; bgPlan.fileName = ""; bgPlan.roi = null; bgPlan.isPdf = false;
    bgPlan.rotDeg = 0; bgPlan.scaleDenom = null; bgPlan.userCalibrated = false; bgPlan.heightM = null; bgPlan.pdfTexts = [];
    const fInp = document.getElementById("inputBgPlanFile"); if (fInp) fInp.value = "";
    stopBgTool(); syncBgUi(); render();
    if (!silent) ProjectStore.setSource20("pdf",null);
    if (!silent) Utils.toast("🗑 Sfondo planimetria rimosso");
  }
  function setBgParam(k, v) {
    bgPlan[k] = v; syncBgUi(); render();
  }
  function toggleNorthPinMove() { northPinMove = !northPinMove; northMoveActive = northPinMove; render(); if (northPinMove) Utils.toast("✥ Trascina o tocca il punto in cui spostare il Nord", 2600); return northPinMove; }
  function updateCursor2D(pt = null) {
    const isDraw = (isWallDrawingTool(tool) || tool === "draw-kitchen" || tool === "bg-calibrate" || tool === "bg-roi" || tool === "place-room");
    if (isDraw) { canvas.style.cursor = "crosshair"; return; }
    if (tool === "bg-move") { canvas.style.cursor = (dragState && dragState.mode === "bg_move") ? "grabbing" : "grab"; return; }
    if (dragState && dragState.mode === "pan") { canvas.style.cursor = "grabbing"; return; }
    if (dragState && dragState.mode === "drag_obj") { canvas.style.cursor = "move"; return; }
    if (pt && tool === "select") {
      if (hitDimText(pt.x, pt.y)) { canvas.style.cursor = "pointer"; return; }
      const wpt = screenToWorld(pt.x, pt.y);
      const h = hitTest2D(wpt.x, wpt.y, false);
      canvas.style.cursor = (h && h.type !== "bgplan") ? "pointer" : "default";
      return;
    }
    canvas.style.cursor = "default";
  }
  canvas.addEventListener("pointermove", e => {
    if (e.buttons !== 0 || (drawStart && (typedWall || document.activeElement===lengthField))) return;
    const rect = canvas.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const isWallHover = (isWallDrawingTool(tool) || tool === "draw-kitchen");
    if (isWallHover) {
      const wpt = screenToWorld(pt.x, pt.y);
      hoverSnap = SnapEngine.findSnap(wpt, drawStart, ProjectStore.state.walls, 16 / cam.scale, null, true);
      syncWallHud();
      render();
    }
    updateCursor2D(pt);
  });
  function captureFloor(){
    const pane=document.getElementById("pane-plan2d"),org=pane.style.cssText,prev={...cam}
    try{
      pane.style.setProperty("display","block","important");pane.style.setProperty("visibility","hidden","important")
      pane.style.setProperty("width","1300px","important");pane.style.setProperty("height","900px","important")
      resize();fitView();return canvas.toDataURL("image/png")
    }finally{cam=prev;pane.style.cssText=org;resize()}
  }
  return { captureFloor,screenToWorld,worldToScreen,finishDrawing, canvas, resize, render, fitView, getSelectedScreenPos, toggleNorthPinMove, get northPinMove() { return northPinMove; }, commitGhostWall, commitWallByLength, commitWallByDir, flipDrawSide, setDrawWallType, get drawWallType() { return drawWallType; }, setDrawRefLine, get drawRefLine() { return drawRefLine; }, cycleDrawRefLine, stopWallDraw, startQuickRoomPreview, flipQuickRoomPreview, confirmQuickRoomPreview, cancelQuickRoomPreview, loadBgPlanFile, applyCadastralA4Scale, startBgCalibrate, startBgCropRoi, startBgRectify, applyBgPerspectiveRectify, startBgMove, stopBgTool, clearBgPlan, setBgParam, syncBgUi, get bgPlan() { return bgPlan; }, zoomBy(f){cam.scale=Utils.clamp(cam.scale*f,4,450);render();UI.positionMiniMenu()},get activeTool(){return tool},get scale() { return cam.scale; }, setTool(t) { if(ProjectStore.furnitureMode&&(isWallDrawingTool(t)||["rect-room","place-room"].includes(t)))ProjectStore.setFurnitureMode(false);tool=t; drawStart=null; arcEndPt=null; hoverSnap=null; chainPts=[]; if (t!=="bg-calibrate"&&t!=="bg-move"&&t!=="bg-roi") { const h=document.getElementById("bgCalibHud"); if(h) h.classList.remove("open"); } updateCursor2D(); syncWallHud(); render(); } };
})();

/* ============================================================================
   MODULE 7: VIEWER 360° & WEBGL 3D PHOTOREALISTIC STUDIO
   - Direct Drag-on-Object in 3D + Highlighted 3D Selection Gizmo Box
   - Detailed 3D Dining Set (plates, glasses, cutlery), Sofa Cushions, Lamp Shades, Red Room Polyline on Floor
   ============================================================================ */
