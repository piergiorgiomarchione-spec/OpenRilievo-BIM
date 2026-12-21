const Viewer360 = (() => {
  const canvas = document.getElementById("canvas360"), ctx = canvas.getContext("2d");
  let mode = "equi", subTool = "view", yaw = 0, pitch = 0, fov = 75, ovCam = { x: 0, y: 0, zoom: 1 };
  let floorPts = [], ceilingPt = null, openingPts = [], pickingCeiling = false, pitchOffsetDeg = 0;

  const getCamH = () => {
    const el = document.getElementById("inputCamH360");
    return Utils.clamp(parseFloat(el ? el.value : 1.50) || 1.50, 0.40, 3.00);
  };
  const getPitchOffRad = () => (pitchOffsetDeg || 0) * Math.PI / 180;
  function getActiveStationXY() {
    const st = ProjectStore.state;
    const s360 = document.getElementById("selRoom360");
    const rid = s360 && s360.value;
    const rm = (st.rooms || []).find(r => r.id === rid);
    if (rm && rm.poly && rm.poly.length >= 3) {
      const m = Utils.polygonMetrics(rm.poly);
      return { x: m.cx, y: m.cy, rm };
    }
    return { x: (st.station360 && st.station360.x) || 2.0, y: (st.station360 && st.station360.y) || 2.0, rm: null };
  }
  function screenToSpherical(sx, sy) {
    const r = canvas.getBoundingClientRect(), W = r.width, H = r.height;
    const hfov = fov * Math.PI / 180, vfov = hfov * (H / W);
    const theta = yaw + (sx / W - 0.5) * hfov;
    const phi = Utils.clamp(pitch + (0.5 - sy / H) * vfov, -1.45, 1.45);
    return { theta, phi };
  }
  function sphericalToScreen(theta, phi, r=canvas.getBoundingClientRect()) {
    const W = r.width, H = r.height;
    const hfov = fov * Math.PI / 180, vfov = hfov * (H / W);
    let dt = theta - yaw;
    while (dt > Math.PI) dt -= Math.PI * 2;
    while (dt < -Math.PI) dt += Math.PI * 2;
    if (Math.abs(dt) > hfov * 0.6) return null;
    return { x: (0.5 + dt / hfov) * W, y: (0.5 - (phi - pitch) / vfov) * H };
  }
  function floorXYFromRay(theta, phi) {
    const hCam = getCamH(), phiEff = phi - getPitchOffRad();
    if (phiEff >= -0.04) return null;
    const d = Utils.clamp(hCam / Math.tan(-phiEff), 0.30, 18.0);
    return { x: +(d * Math.cos(theta)).toFixed(3), y: +(d * Math.sin(theta)).toFixed(3), d };
  }
  function recalcFloorPts() {
    floorPts = floorPts.map(p => {
      const fl = floorXYFromRay(p.theta, p.phi);
      return fl ? { ...p, ...fl } : p;
    });
    if (ceilingPt && floorPts.length) {
      let ref = floorPts[floorPts.length - 1], bestA = 1e9;
      for (const fp of floorPts) {
        let da = Math.abs(fp.theta - ceilingPt.theta); if (da > Math.PI) da = Math.PI * 2 - da;
        if (da < bestA) { bestA = da; ref = fp; }
      }
      const phiEff = ceilingPt.phi - getPitchOffRad();
      if (phiEff > 0.02) ceilingPt.H = getCamH() + ref.d * Math.tan(phiEff);
    }
  }
  function intersectRayWalls2D(ox, oy, theta, walls) {
    const dx = Math.cos(theta), dy = Math.sin(theta);
    let best = null;
    for (const w of (walls || [])) {
      const a=Utils.getWallFaces(w).in1;
      const wx = w.x2 - w.x1, wy = w.y2 - w.y1;
      const denom = dx * wy - dy * wx;
      if (Math.abs(denom) < 1e-6) continue;
      const t = ((a.x - ox) * wy - (a.y - oy) * wx) / denom;
      const u = ((a.x - ox) * dy - (a.y - oy) * dx) / denom;
      if (t > 0.15 && u >= -0.02 && u <= 1.02) {
        if (!best || t < best.t) {
          const len = Math.hypot(wx, wy) || 1;
          best = { t, u: Utils.clamp(u, 0, 1), distAlong: Utils.clamp(u, 0, 1) * len, w, x: ox + dx * t, y: oy + dy * t };
        }
      }
    }
    return best;
  }
  async function calibrateFromKnownSide() {
    if (floorPts.length < 2) return Utils.toast("⚠️ Tocca prima almeno 2 spigoli a pavimento (P1 e P2) in modalità Rileva!");
    const curL = Utils.dist2D(floorPts[0], floorPts[1]);
    const u = ProjectStore.state.unit;
    const ans = await UI.askInput("📏 Calibra Scala 360°", `Lato reale P1–P2 (${u})`, Utils.fmtDim(curL, u));
    if (ans === null) return;
    const raw = parseFloat(String(ans).replace(",", "."));
    if (isNaN(raw) || raw <= 0.10) return;
    const realM = u === "cm" ? raw / 100 : raw;
    const fac = realM / Math.max(0.05, curL);
    const newH = Utils.clamp(+(getCamH() * fac).toFixed(2), 0.45, 2.95);
    const inp = document.getElementById("inputCamH360");
    if (inp) inp.value = newH.toFixed(2);
    recalcFloorPts();
    updateHudStatus(); render();
    Utils.toast(`✅ Scala 360° calibrata su P1–P2 = ${realM.toFixed(2)} m (Hcam = ${newH.toFixed(2)} m)!`, 2800);
  }
  function extractFacingWallToWallPhoto() {
    const st = ProjectStore.state;
    if (!st.walls.length) return Utils.toast("⚠️ Ricostruisci prima la stanza (o crea i muri) per estrarre una parete!");
    const station = getActiveStationXY();
    const hit = intersectRayWalls2D(station.x, station.y, yaw, st.walls);
    const w = (hit && hit.w) || st.walls[0];
    if (!w) return;
    const v = Utils.wallVec(w), wL = v.len, wH = w.height || st.roomHeight, hCam = getCamH(), pOff = getPitchOffRad();
    const outW = 640, outH = Utils.clamp(Math.round(outW * (wH / Math.max(0.5, wL))), 200, 520);
    const src = CV360.canvas, sw = src.width, sh = src.height;
    const sData = src.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, sw, sh).data;
    const outC = document.createElement("canvas"); outC.width = outW; outC.height = outH;
    const oCtx = outC.getContext("2d"), dst = oCtx.createImageData(outW, outH), dd = dst.data;
    const face=Utils.getWallFaces(w).in1;
    const toCam = (station.x - face.x) * v.nx + (station.y - face.y) * v.ny;
    const flipU = toCam < 0;
    for (let y = 0; y < outH; y++) {
      const z = wH * (1 - y / (outH - 1));
      const dz = z - hCam;
      for (let x = 0; x < outW; x++) {
        const uFrac = flipU ? (1 - x / (outW - 1)) : (x / (outW - 1));
        const wx = face.x + v.ux * (uFrac * wL), wy = face.y + v.uy * (uFrac * wL);
        const rx = wx - station.x, ry = wy - station.y;
        const rHoriz = Math.hypot(rx, ry) || 1e-4;
        const th = Math.atan2(ry, rx);
        const ph = Math.atan2(dz, rHoriz) + pOff;
        const su = (((th + Math.PI) / (Math.PI * 2)) % 1 + 1) % 1;
        const sv = Utils.clamp(0.5 - ph / Math.PI, 0, 0.999);
        const sx = Math.min(sw - 1, Math.floor(su * sw));
        const sy = Math.min(sh - 1, Math.floor(sv * sh));
        const si = (sy * sw + sx) * 4, di = (y * outW + x) * 4;
        dd[di] = sData[si]; dd[di+1] = sData[si+1]; dd[di+2] = sData[si+2]; dd[di+3] = 255;
      }
    }
    oCtx.putImageData(dst, 0, 0);
    WallPhoto.openWithRectifiedCanvas(w.id, outC, `Prospetto 1:1 estratto da Foto 360° (Parete ${w.wallCode || ""})`);
  }
  function updateHudStatus() {
    const stEl = document.getElementById("hud360Status");
    if (!stEl) return;
    if (subTool === "reconstruct") {
      const hStr = ceilingPt ? ` • H=${ceilingPt.H.toFixed(2)}m` : "";
      const s12 = floorPts.length >= 2 ? ` • P1–P2=${Utils.dist2D(floorPts[0], floorPts[1]).toFixed(2)}m` : "";
      stEl.textContent = pickingCeiling
        ? `⬆ Tocca 1 spigolo a soffitto sopra uno spigolo pavimento (${floorPts.length} angoli${hStr})`
        : `📐 Spigoli: ${floorPts.length}${s12}${hStr}`;
    } else if (subTool === "opening") {
      stEl.textContent = `🚪 Infisso 360° (Ray-Cast reale): tocca 2 spigoli opposti (${openingPts.length}/2)`;
    } else if (subTool === "furnish") {
      stEl.textContent = `🛋️ Premi Auto-Arredi 360° oppure 🖼️ Parete→Foto per rilevare oggetti dalla parete`;
    }
  }
  function resize() { const dpr=window.devicePixelRatio||1, r=canvas.getBoundingClientRect(); if(!r.width||!r.height) return; canvas.width=Math.round(r.width*dpr); canvas.height=Math.round(r.height*dpr); ctx.setTransform(dpr,0,0,dpr,0,0); render(); }
  function render() {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
    const W=r.width, H=r.height; if (CV360.isVideo) CV360.drawVideoFrame();
    ctx.clearRect(0,0,W,H); ctx.fillStyle="#090d13"; ctx.fillRect(0,0,W,H); const src=CV360.canvas;
    if (mode==="equi") {
      const nu=((yaw+Math.PI)/(Math.PI*2)%1+1)%1, su=fov/360, sv=(fov*(H/W))/180;
      const sy=Utils.clamp((0.5-pitch/Math.PI-sv/2)*src.height,0,src.height-10), sh=Utils.clamp(sv*src.height,10,src.height-sy);
      const sx=nu*src.width-(su*src.width)/2, sw=su*src.width;
      for (const off of [-src.width,0,src.width]) ctx.drawImage(src,sx+off,sy,sw,sh,0,0,W,H);
      const hz = sphericalToScreen(yaw, getPitchOffRad(), r);
      if (hz && (subTool !== "view" || Math.abs(pitchOffsetDeg) > 0.05)) {
        ctx.save(); ctx.strokeStyle = "rgba(34,197,94,0.78)"; ctx.lineWidth = 1.3; ctx.setLineDash([6,4]);
        ctx.beginPath(); ctx.moveTo(0, hz.y); ctx.lineTo(W, hz.y); ctx.stroke();
        ctx.fillStyle = "rgba(34,197,94,0.94)"; ctx.font = "700 9px ui-monospace, monospace";
        ctx.fillText(`ORIZZONTE (Hcam=${getCamH().toFixed(2)}m${pitchOffsetDeg ? ` • Liv ${pitchOffsetDeg>0?"+":""}${pitchOffsetDeg}°` : ""})`, 78, hz.y - 4);
        ctx.restore();
      }
      if (ProjectStore.state.walls.length) {
        const stn = getActiveStationXY();
        const aim = intersectRayWalls2D(stn.x, stn.y, yaw, ProjectStore.state.walls);
        if (aim) {
          ctx.save();
          ctx.fillStyle = "rgba(15,23,42,0.78)"; ctx.strokeStyle = "rgba(56,189,248,0.75)"; ctx.lineWidth = 1;
          const lbl = `🎯 Parete ${aim.w.wallCode || ""} (d=${aim.t.toFixed(2)}m)`;
          ctx.font = "700 9.5px ui-monospace, monospace";
          const tw = ctx.measureText(lbl).width + 12;
          ctx.fillRect(W/2 - tw/2, H - 62, tw, 18); ctx.strokeRect(W/2 - tw/2, H - 62, tw, 18);
          ctx.fillStyle = "#e0f2fe"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(lbl, W/2, H - 53);
          ctx.restore();
        }
      }
      if (subTool !== "view") {
        ctx.save();
        let prevS = null;
        floorPts.forEach((p, i) => {
          const sp = sphericalToScreen(p.theta, p.phi, r);
          if (sp) {
            if (prevS) {
              ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(prevS.x, prevS.y); ctx.lineTo(sp.x, sp.y); ctx.stroke();
              const segL = Utils.dist2D(floorPts[i-1], p);
              ctx.fillStyle = "#fef08a"; ctx.font = "700 9px ui-monospace, monospace";
              ctx.fillText(`${segL.toFixed(2)}m`, (prevS.x+sp.x)/2, (prevS.y+sp.y)/2 - 6);
            }
            ctx.fillStyle = "#ef4444"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(sp.x, sp.y, 6, 0, Math.PI*2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = "700 9px ui-monospace, monospace";
            ctx.fillText(`P${i+1} (${p.d.toFixed(2)}m)`, sp.x + 8, sp.y - 4);
          }
          prevS = sp;
        });
        if (ceilingPt) {
          const sc = sphericalToScreen(ceilingPt.theta, ceilingPt.phi, r);
          if (sc) {
            ctx.fillStyle = "#38bdf8"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(sc.x, sc.y, 6.5, 0, Math.PI*2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#e0f2fe"; ctx.font = "700 10px ui-monospace, monospace";
            ctx.fillText(`SOFFITTO H=${ceilingPt.H.toFixed(2)}m`, sc.x + 8, sc.y + 4);
          }
        }
        openingPts.forEach(p => {
          const sp = sphericalToScreen(p.theta, p.phi, r);
          if (sp) {
            ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(sp.x, sp.y, 6, 0, Math.PI*2); ctx.fill(); ctx.stroke();
          }
        });
        ctx.restore();
      }
    } else {
      ctx.save(); ctx.translate(W/2+ovCam.x, H/2+ovCam.y); ctx.scale(ovCam.zoom, ovCam.zoom);
      const dw=W*0.9, dh=dw/(src.width/src.height); ctx.drawImage(src,-dw/2,-dh/2,dw,dh); ctx.restore();
    }
  }
  let building360=false;
  const round5cm=value=>Math.round(value*20)/20;
  function normalizeCorners(points,manhattan){
    let pts=points.map(({x,y})=>({x,y}));
    const dist=i=>Math.hypot(pts[(i+1)%pts.length].x-pts[i].x,pts[(i+1)%pts.length].y-pts[i].y);
    if(pts.length<3||pts.some((_,i)=>!(dist(i)>.1)))return null;
    const twiceArea=pts.reduce((a,p,i)=>a+p.x*pts[(i+1)%pts.length].y-p.y*pts[(i+1)%pts.length].x,0);
    if(!Number.isFinite(twiceArea)||Math.abs(twiceArea)<.1)return null;
    if(twiceArea<0)pts=[pts[0],...pts.slice(1).reverse()];
    if(manhattan&&pts.length===4){
      const L=round5cm((dist(0)+dist(2))/2),P=round5cm((dist(1)+dist(3))/2);
      const ux=(pts[1].x-pts[0].x)/dist(0),uy=(pts[1].y-pts[0].y)/dist(0);
      pts=[[0,0],[L,0],[L,P],[0,P]].map(([u,v])=>({x:ux*u-uy*v,y:uy*u+ux*v}));
    }
    const x0=Math.min(...pts.map(p=>p.x)),y0=Math.min(...pts.map(p=>p.y));
    return pts.map(p=>({x:p.x-x0,y:p.y-y0}));
  }
  async function buildRoomFrom360() {
    if(building360)return;
    building360=true;
    try{await commitRoom360()}finally{building360=false}
  }
  async function commitRoom360() {
    if (floorPts.length < 3) return Utils.toast("⚠️ Tocca almeno 3 spigoli a pavimento nella foto 360°!");
    const round5 = v => +(Math.round(v * 20) / 20).toFixed(2);
    const manhattan = document.getElementById("chkManhattan360") && document.getElementById("chkManhattan360").checked;
    const pts=normalizeCorners(floorPts,manhattan);
    if(!pts)return Utils.toast("Controlla ordine e distanza degli spigoli.");
    const H = ceilingPt ? Utils.clamp(round5(ceilingPt.H), 2.0, 5.0) : ProjectStore.state.roomHeight;
    const st = ProjectStore.state;
    const image=CV360.getSavedDataUrl(),roomId=Utils.uid("rm");
    if(image){
      const projectId=ProjectStore.getActiveProjId(),floorId=st.activeFloorId;
      let saved;
      try{saved=await MediaStore.savePhoto(roomId,image,{projectId,floorId})}catch{}
      if(!saved?.ok)return Utils.toast("Foto non salvata. Controlla lo spazio e riprova.");
      if(st!==ProjectStore.state||floorId!==st.activeFloorId||projectId!==ProjectStore.getActiveProjId())return;
    }
    ProjectStore.snapshot();
    if (st.isDemo) {
      st.isDemo = false; st.name = "Rilievo da Foto 360°";
      st.walls = []; st.columns = []; st.rooms = []; st.openings = []; st.electrical = []; st.furniture = [];
    }
    let offX = 0;
    for (const w of st.walls) offX = Math.max(offX, w.x1, w.x2);
    if (offX > 0) offX = round5(offX + 0.60);
    const shiftPts = pts.map(p => ({ x: +(p.x + offX).toFixed(3), y: +p.y.toFixed(3) }));
    const rNum = (st.rooms || []).length + 1;
    const newWalls = [];
    for (let i = 0; i < shiftPts.length; i++) {
      const a = shiftPts[i], b = shiftPts[(i + 1) % shiftPts.length];
      const w = {
        id: Utils.uid("w"), wallCode: `${rNum}.${i+1}`, globalId: Utils.ifcGuid(), ifcClass: "IfcWall",
        x1: a.x, y1: a.y, x2: b.x, y2: b.y, thickness: 0.30, height: H,
        wallType: "external", thicknessKnown: true, stratigraphy: "Ricostruita da Foto 360°", innerSide: 1
      };
      st.walls.push(w); newWalls.push(w);
    }
    const polyBound = shiftPts.map((p, i) => ({ x: p.x, y: p.y, bind: { wallId: newWalls[i].id, endIdx: 1, face: "inner" } }));
    const rm = {
      id: roomId, globalId: Utils.ifcGuid(), ifcClass: "IfcSpace",
      code: `VANO ${String(rNum).padStart(2, "0")}`, use: "Rilievo 360°",
      floorMat: "parquet", height: H, hasPhoto360: !!image,
      calib360: { camH: getCamH(), ptsCount: floorPts.length }, poly: polyBound
    };
    st.rooms.push(rm);

    st.roomHeight = H;
    const m = Utils.polygonMetrics(polyBound);
    st.station360 = { x: m.cx, y: m.cy, z: getCamH() };
    floorPts = []; ceilingPt = null; pickingCeiling = false;
    ProjectStore.emit("reconstruct_360");
    updateHudStatus();
    Utils.toast(`✅ ${rm.code} ricostruito da Foto 360° (${m.area.toFixed(2)} m², H=${H.toFixed(2)}m)!`, 3200);
    // Confirm proposals separately.
    document.querySelector('[data-tab="plan2d"]').click();
    Plan2D.fitView();
  }
  function analyze360Panorama() {
    const src = CV360.mediaEl || CV360.canvas;
    if (!src) return null;
    const W = 256, H = 128;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const cx = c.getContext("2d", { willReadFrequently: true });
    try { cx.drawImage(src, 0, 0, W, H); } catch (_) { return null; }
    const d = cx.getImageData(0, 0, W, H).data;
    // Scan 64 azimuth columns along the mid-wall horizon band (y: 28%..74%)
    const nCol = 64, colW = W / nCol;
    const stats = [];
    for (let k = 0; k < nCol; k++) {
      let brightOut = 0, greenOut = 0, woodDoor = 0, darkTv = 0, sageCab = 0, warmUp = 0, cnt = 0;
      const x0 = Math.floor(k * colW), x1 = Math.floor((k + 1) * colW);
      for (let y = Math.floor(H * 0.28); y < Math.floor(H * 0.74); y++) {
        const yFrac = y / H;
        for (let x = x0; x < x1; x++) {
          const i = (y * W + x) * 4, r = d[i], g = d[i+1], b = d[i+2];
          const lum = 0.299*r + 0.587*g + 0.114*b;
          cnt++;
          if ((b - r > 12 && lum > 125) || (lum > 228)) brightOut++;
          if (g - Math.max(r, b) > 10 && lum > 70) greenOut++;
          if (r - b > 36 && lum > 70 && lum < 175 && yFrac > 0.34 && yFrac < 0.72) woodDoor++;
          if (lum < 48 && Math.abs(r - b) < 22 && yFrac > 0.36 && yFrac < 0.64) darkTv++;
          if (g > r + 4 && g > b + 6 && lum > 70 && lum < 165 && yFrac > 0.52) sageCab++;
          if (r - b > 32 && lum > 80 && lum < 185 && yFrac >= 0.30 && yFrac <= 0.48) warmUp++;
        }
      }
      stats.push({ k, frac: k / nCol, brightOut: brightOut / cnt, greenOut: greenOut / cnt, woodDoor: woodDoor / cnt, darkTv: darkTv / cnt, sageCab: sageCab / cnt, warmUp: warmUp / cnt });
    }
    const maxSage = Math.max(...stats.map(s => s.sageCab));
    const maxWarmUp = Math.max(...stats.map(s => s.warmUp));
    const maxDarkTv = Math.max(...stats.map(s => s.darkTv));
    const hasKitchenSig = (maxSage > 0.08 && maxWarmUp > 0.14) || stats.filter(s => s.warmUp > 0.22).length >= 8;
    const hasTvSig = maxDarkTv > 0.16;
    const outCols = stats.filter(s => (s.brightOut + s.greenOut) > 0.22);
    const doorCols = stats.filter(s => s.woodDoor > 0.32 && (s.brightOut + s.greenOut) < 0.10);
    return { hasKitchenSig, hasTvSig, hasOutdoorOpening: outCols.length >= 2, hasWoodDoor: doorCols.length >= 2, outAzFrac: outCols.length ? outCols[Math.floor(outCols.length / 2)].frac : 0.15, doorAzFrac: doorCols.length ? doorCols[Math.floor(doorCols.length / 2)].frac : 0.85 };
  }

  function sceneHints(){
    const c=CV360.canvas,w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data;
    const lum=k=>(d[k]*3+d[k+1]*6+d[k+2])/10;
    const med=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
    let sofa=0,table=0,legs=0,lamp=0,rug=0,floor=[];
    for(let s=0;s<32;s++){
      let row=[],vert=0,flat=0,line=0,glow=0,grain=0;
      for(let y=Math.floor(h*.12);y<h*.95;y+=2){
        let sum=0;
        for(let x=s*w/32+4;x<(s+1)*w/32-4;x+=2){
          const k=4*(y*w+x),l=lum(k),vx=Math.abs(l-lum(k-12)),vy=Math.abs(l-lum(k-12*w));
          sum+=l;
          if(y<h*.39&&l>228&&vy>12)glow++;
          if(y>h*.51&&y<h*.72){
            if(vy>27)line++;
            if(vx>34&&l<116)vert++;
            if(l>74&&l<225&&vx+vy<14)flat++;
          }
          if(y>h*.81){
            if(vx+vy>14)grain++;
            if(l>50&&l<241)floor.push([d[k]-d[k+2],d[k]-d[k+1]]);
          }
        }
        row.push(sum/12);
      }
      if(glow>3)lamp++;
      if(flat>280&&line>10)sofa++;
      if(line>23&&flat>120)table++;
      if(vert>15)legs++;
      if(Math.abs(row.at(-5)-row.at(-39))>26&&grain>8)rug++;
    }
    let mat='';
    if(floor.length>120){
      const warm=med(floor.map(p=>p[0])),red=med(floor.map(p=>p[1]));
      mat=red>47&&warm>63?'cotto':warm>31?'parquet':warm<22?'ceramica':'';
    }
    return {mat,sofa:sofa>=3,table:table>=2,chairs:legs>=2,light:lamp>0,rug:rug>=3};
  }
  async function autoFurnishActiveRoom(targetRoomId=null){
    if(document.getElementById('sceneReview'))return;
    if(!CV360.getSavedDataUrl())return Utils.toast('Carica prima una panoramica 360°');
    const st=ProjectStore.state,rid=targetRoomId||document.getElementById('selRoom360')?.value||(st.rooms.length===1?st.rooms[0].id:null);
    const rm=st.rooms.find(r=>r.id===rid);
    if(!rm?.poly?.length)return Utils.toast('Seleziona il vano associato alla foto');
    const token=CV360.getLoadToken(),hints=sceneHints();
    const pick=await new Promise(resolve=>{
      const dlg=document.createElement('dialog');
      dlg.id='sceneReview';dlg.style.cssText='color:#f0f9ff;background:#11243a;border:1px solid #47718c;border-radius:18px;width:min(94vw,420px);max-height:86dvh;overflow:auto;padding:18px;margin:auto;font:15px/1.45 system-ui';
      dlg.setAttribute('aria-label','Proposte da panorama');
      const el=(tag,txt,parent=dlg)=>{const a=document.createElement(tag);a.textContent=txt;parent.append(a);return a};
      el('strong','Foto 360° · '+rm.code);
      el('p','Seleziona ciò che vedi. Le ipotesi derivano da colori e contorni. Posizioni, dimensioni e numero di sedie sono indicativi.');
      const preview=el('canvas','');preview.width=512;preview.height=256;preview.style.width='100%';preview.getContext('2d').drawImage(CV360.canvas,0,0,512,256);
      const opts={};
      for(const [key,name] of Object.entries({table:'Tavolo da pranzo',sofa:'Divano',rug:'Tappeto',light:'Punto luce a soffitto'})){
        const label=el('label','');label.style.cssText='display:flex;align-items:center;gap:8px;padding:8px 0';
        const c=opts[key]=el('input','',label);c.type='checkbox';c.name=key;c.style.cssText='width:20px;height:20px';
        el('span',name,label);
        if(hints[key])el('small','Possibile',label).style.color='#72eed3';
      }
      function select(key,label,values,def){
        const l=el('label',label+' ');l.style.display='block';const s=opts[key]=el('select','',l);s.name=key;s.style.cssText='margin:5px 0;padding:7px;background:white;color:#142639;border-radius:6px';
        for(const [k,v] of values)s.add(new Option(v,k));
        s.value=def;return s;
      }
      const chairs=select('chairs','Sedie al tavolo',[0,1,2,3,4].map(n=>[n,String(n)]),(opts.table.checked&&hints.chairs)?'4':'0');
      chairs.onchange=()=>{if(+chairs.value)opts.table.checked=true};
      opts.table.onchange=()=>{if(!opts.table.checked)chairs.value='0'};
      select('mat','Pavimento',[['','Lascia invariato'],['parquet','Parquet'],['cotto','Cotto'],['ceramica','Ceramica'],['marmo','Marmo'],['altro','Altro']],'');
      el('p',hints.mat?'Ipotesi dal colore del pavimento: '+hints.mat+'. Controlla la superficie visibile.':'Materiale incerto. Sceglilo manualmente.');
      const cancel=el('button','Annulla'),apply=el('button','Inserisci selezione');
      cancel.className='btn';apply.className='btn primary';apply.style.marginLeft='8px';
      const finish=r=>{dlg.close();dlg.remove();resolve(r)};
      cancel.onclick=()=>finish(null);dlg.oncancel=e=>{e.preventDefault();finish(null)};
      apply.onclick=()=>finish(Object.fromEntries(Object.entries(opts).map(([k,v])=>[k,v.type==='checkbox'?v.checked:v.value])));
      document.body.append(dlg);dlg.showModal();
    });
    if(!pick||st!==ProjectStore.state||!st.rooms.includes(rm)||token!==CV360.getLoadToken())return;
    const xs=rm.poly.map(p=>p.x),ys=rm.poly.map(p=>p.y);
    const x0=Math.min(...xs),y0=Math.min(...ys),x1=Math.max(...xs),y1=Math.max(...ys);
    const cx=(x0+x1)/2,cy=(y0+y1)/2,inside=(x,y)=>Utils.pointInPoly(x,y,rm.poly);
    const add=[],skipped=[];
    function place(kind,family,variant,label,L,P,H,extra={}){
      if(!pick[kind])return;
      if(st.furniture.some(f=>f.kind===kind&&inside(f.x,f.y))){skipped.push(label);return}
      const pad=extra.hasChairs ? .42 : 0;
      for(const v of (kind==='sofa'?[.82,.18,.5]:[.5,.32,.68,.2,.8]))for(const u of [.5,.32,.68,.2,.8]){
        const x=x0+(x1-x0)*u,y=y0+(y1-y0)*v;
        const a=L/2+pad,b=P/2+pad;
        if(![-a,0,a].every(dx=>[-b,0,b].every(dy=>inside(x+dx,y+dy))))continue;
        if(kind!=='rug'&&[...st.furniture,...add].some(f=>f.kind!=='rug'&&Math.abs(f.x-x)<a+f.L/2+(f.hasChairs ? .42 : 0)&&Math.abs(f.y-y)<b+f.P/2+(f.hasChairs ? .42 : 0)))continue;
        add.push({id:Utils.uid('fu'),globalId:Utils.ifcGuid(),ifcClass:'IfcFurnishingElement',family,variant,kind,label:label+' (360°)',x,y,z:0,L,P,H,rotDeg:0,origin:'photo360',...extra});return;
      }
      skipped.push(label);
    }
    place('sofa','sofa','3p','Divano',2.15,.92,.82);
    place('table','table','rect_160','Tavolo da pranzo',1.6,.9,.75,{hasChairs:+pick.chairs>0,chairCount:+pick.chairs});
    place('rug','other_fu','rug','Tappeto',2.4,1.6,.02);
    const light=pick.light&&inside(cx,cy)&&!st.electrical.some(e=>e.kind==='ceiling_light'&&inside(e.x,e.y));
    if(pick.light&&!light)skipped.push('Luce');
    if(add.length||light||pick.mat){
      ProjectStore.snapshot();st.furniture.push(...add);
      if(pick.mat)rm.floorMat=pick.mat;
      if(light)st.electrical.push({id:Utils.uid('el'),globalId:Utils.ifcGuid(),ifcClass:'IfcLightFixture',predefinedType:'POINTSOURCE',family:'elec_base',variant:'ceiling_light',kind:'ceiling_light',layer:'IMPIANTI_LUCE',label:'Luce soffitto (360°)',hostWallId:null,x:cx,y:cy,zElevation:rm.height||st.roomHeight});
      ProjectStore.emit('auto_furnish_360');
    }
    Utils.toast('Arredi e luci inseriti: '+(add.length+Number(!!light))+(pick.mat?' · '+pick.mat:'')+(skipped.length?' · Già presenti o spazio insufficiente: '+skipped.join(', '):''),4300);
  }
  async function templateLayout(targetRoomId = null) {
    const st = ProjectStore.state;
    const s360 = document.getElementById("selRoom360");
    const rid = targetRoomId || (s360 && s360.value) || (st.rooms[0] && st.rooms[0].id);
    const rm = (st.rooms || []).find(r => r.id === rid);
    if (!rm || !rm.poly || rm.poly.length < 3) return Utils.toast("⚠️ Crea o seleziona prima una stanza!");
    let minX=1e9, maxX=-1e9, minY=1e9, maxY=-1e9;
    for (const p of rm.poly) { minX=Math.min(minX,p.x); maxX=Math.max(maxX,p.x); minY=Math.min(minY,p.y); maxY=Math.max(maxY,p.y); }
    const rL = maxX - minX, rP = maxY - minY, cx = (minX+maxX)/2, cy = (minY+maxY)/2;
    if (rL < 1.2 || rP < 1.2) return Utils.toast("Vano troppo piccolo per auto-arredo");
    const existing = st.furniture.filter(f => Utils.pointInPoly(f.x, f.y, rm.poly));
    if (existing.length > 0 && !targetRoomId && !(await UI.askConfirm(`Auto-Arredi — ${rm.code}`, `Il vano ha già ${existing.length} arredi. Inserire comunque gli arredi rilevati da Foto 360°?`, "Inserisci"))) return;
    ProjectStore.snapshot();
    const scan360 = analyze360Panorama();
    const useTxt = ((rm.use || "") + " " + (rm.code || "")).toLowerCase();
    const isKitchen360 = /cucin/.test(useTxt) || (scan360 && scan360.hasKitchenSig && !/bagn|camer/.test(useTxt));
    const addF = (family, variant, kind, label, x, y, L, P, H, rotDeg = 0, extra = {}) => {
      st.furniture.push({ id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: extra.ifcClass || "IfcFurnishingElement", family, variant, kind, label, x: +x.toFixed(2), y: +y.toFixed(2), z: 0, L, P, H, rotDeg, ...extra });
    };
    // Auto-place detected outdoor French Door & internal Wood Door on room perimeter walls when missing!
    let opAdded = 0;
    const roomWalls = (st.walls || []).filter(w => {
      const mx = (w.x1+w.x2)/2, my = (w.y1+w.y2)/2;
      return mx >= minX - 0.35 && mx <= maxX + 0.35 && my >= minY - 0.35 && my <= maxY + 0.35;
    });
    if (scan360 && roomWalls.length >= 2) {
      const hasAnyPF = st.openings.some(o => (o.kind === "french_door" || o.kind === "window") && roomWalls.some(w => w.id === o.hostWallId));
      const hasAnyDr = st.openings.some(o => o.kind === "door" && roomWalls.some(w => w.id === o.hostWallId));
      const wWest = roomWalls.find(w => Math.abs((w.x1+w.x2)/2 - minX) < 0.35) || roomWalls[0];
      const wEast = roomWalls.find(w => Math.abs((w.x1+w.x2)/2 - maxX) < 0.35) || roomWalls[roomWalls.length - 1];
      if (scan360.hasOutdoorOpening && !hasAnyPF && wWest && Utils.wallVec(wWest).len >= 1.8) {
        const wl = Utils.wallVec(wWest).len;
        st.openings.push({origin:"photo",verifiedState:"to_verify", id: Utils.uid("op"), globalId: Utils.ifcGuid(), ifcClass: "IfcWindow", kind: "french_door", code: `PF${st.openings.filter(o=>o.kind==="french_door").length+1}`, hostWallId: wWest.id, distanceFromStart: +(wl*0.32).toFixed(2), width: 1.40, height: 2.20, zElevation: 0.0, side: 1, leaves: 2, frameMat: "pvc", glassType: "doppio", swingDir: "SX" });
        opAdded++;
      }
      if (scan360.hasWoodDoor && !hasAnyDr && wEast && wEast.id !== wWest.id && Utils.wallVec(wEast).len >= 1.4) {
        const wl = Utils.wallVec(wEast).len;
        st.openings.push({origin:"photo",verifiedState:"to_verify", id: Utils.uid("op"), globalId: Utils.ifcGuid(), ifcClass: "IfcDoor", kind: "door", code: `P${st.openings.filter(o=>o.kind==="door").length+1}`, hostWallId: wEast.id, distanceFromStart: +(wl*0.35).toFixed(2), width: 0.85, height: 2.10, zElevation: 0.0, side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere" });
        opAdded++;
      }
    }
    let count = 0;
    if (/bagn/.test(useTxt)) {
      addF("shower", "shower_box", "shower", "Doccia Box (360°)", maxX - 0.50, minY + 0.50, 0.90, 0.90, 2.05, 0, { ifcClass: "IfcSanitaryTerminal", predefinedType: "SHOWER", hasCabin: true });
      addF("sink", "sink_rect", "sink", "Lavabo (360°)", cx, minY + 0.28, 0.65, 0.48, 0.85, 180, { ifcClass: "IfcSanitaryTerminal", predefinedType: "WASHHANDBASIN", sinkShape: "rect", sinkPedestal: "semicolonna" });
      addF("wc", "wc_filo", "wc", "W.C. (360°)", minX + 0.55, maxY - 0.30, 0.37, 0.54, 0.42, 0, { ifcClass: "IfcSanitaryTerminal", predefinedType: "TOILETPAN", wcType: "filo_muro" });
      addF("bidet", "bidet_filo", "bidet", "Bidet (360°)", minX + 1.15, maxY - 0.30, 0.37, 0.54, 0.42, 0, { ifcClass: "IfcSanitaryTerminal", predefinedType: "BIDET", bidetType: "filo_muro" });
      count = 4;
    } else if (/camer|letto/.test(useTxt)) {
      const isDouble = rL >= 3.0 && rP >= 3.0;
      addF("bed", isDouble ? "double" : "single", "bed", isDouble ? "Letto Doppio (360°)" : "Letto Singolo (360°)", maxX - 1.10, cy, isDouble ? 1.70 : 0.95, 2.05, 0.55, 270);
      addF("wardrobe", "4a", "wardrobe", "Armadio (360°)", minX + 0.35, cy, Math.min(2.40, Math.max(1.20, rP - 0.80)), 0.60, 2.40, 90, { doors: 4, doorType: "battente" });
      count = 2;
    } else if (isKitchen360) {
      if (rm.use === "Rilievo 360°" || rm.use === "Locale") rm.use = "Cucina (360°)";
      const kL = +Math.min(3.60, Math.max(2.40, rL - 0.60)).toFixed(2);
      const pack12=ProjectStore.kitchenLayout11(kL);
      addF("kitchen_fam","kitchen_poly_60","kitchen","Cucina "+pack12.L.toFixed(2)+" m (360°)",cx,maxY-.32,pack12.L,.60,.90,0,{...pack12,wallCabinets:pack12.modTypes.map(t=>t!=="hob")});
      addF("table", "round_110", "table", "Tavolo Pranzo (360°)", maxX - Math.min(1.15, rL * 0.28), minY + Math.min(1.20, rP * 0.40), 1.15, 1.15, 0.75, 0, { hasChairs: true, chairCount: 4 });
      count = 2;
    } else if (!Utils.isRoomExternal(rm)) {
      if (rm.use === "Rilievo 360°" || rm.use === "Locale") rm.use = "Soggiorno (360°)";
      addF("sofa", rL >= 3.6 ? "isola" : (rL >= 3.0 ? "3p" : "2p"), "sofa", "Divano (360°)", cx, maxY - 0.65, rL >= 3.6 ? 2.55 : 2.15, rL >= 3.6 ? 1.55 : 0.92, 0.82, 0);
      if (!scan360 || scan360.hasTvSig) {
        addF("other_fu", "tv_unit", "tv_unit", "Mobile TV (360°)", maxX - 0.28, cy, Math.min(1.80, rP * 0.55), 0.45, 1.25, 270);
        count++;
      }
      addF("table", "round_110", "table", "Tavolino (360°)", cx, cy - 0.35, 1.00, 1.00, 0.42, 0, { hasChairs: false, chairCount: 0 });
      count += 2;
    }
    // Add central ceiling light if room has none
    if (!st.electrical.some(e => e.kind === "ceiling_light" && Utils.pointInPoly(e.x, e.y, rm.poly))) {
      st.electrical.push({ id: Utils.uid("el"), globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: "ceiling_light", kind: "ceiling_light", layer: "IMPIANTI_LUCE", label: "Punto Luce Soffitto (360°)", kw: "0.02", hostWallId: null, x: +cx.toFixed(2), y: +cy.toFixed(2), zElevation: rm.height || st.roomHeight });
    }
    if (count > 0 || opAdded > 0) {
      ProjectStore.emit("auto_furnish_360");
      Utils.toast(`Foto 360° analizzata: ${count} arredi${opAdded ? ` + ${opAdded} infissi` : ""} inseriti in ${rm.code}!`, 3200);
    }
  }
  function setSubTool(t) {
    subTool = t; mode = "equi";
    const hud = document.getElementById("hud360Bar");
    if (hud) hud.classList.toggle("open", t !== "view");
    ["btnModeEqui","btnModeReconstruct360","btnModeOpening360","btnModeFurnish360","btnModeOverlay2D"].forEach(id => {
      const el = document.getElementById(id); if (el) el.classList.remove("active");
    });
    const mapId = { view: "btnModeEqui", reconstruct: "btnModeReconstruct360", opening: "btnModeOpening360", furnish: "btnModeFurnish360" };
    const act = document.getElementById(mapId[t]); if (act) act.classList.add("active");
    updateHudStatus(); render();
  }
  new PointerController(canvas, {
    onZoom(f){ if(mode==="equi")fov=Utils.clamp(fov/f,30,125); else ovCam.zoom=Utils.clamp(ovCam.zoom*f,0.4,8); render(); },
    onPinch(f,dx,dy){ if(mode==="equi"){fov=Utils.clamp(fov/f,30,125);yaw-=dx*0.004;pitch=Utils.clamp(pitch+dy*0.004,-1.2,1.2);} else {ovCam.zoom=Utils.clamp(ovCam.zoom*f,0.4,8);ovCam.x+=dx;ovCam.y+=dy;} render(); },
    onSingleMove(pt,dx,dy){ if(mode==="equi"){yaw-=dx*0.005*(fov/75);pitch=Utils.clamp(pitch+dy*0.005*(fov/75),-1.25,1.25);} else {ovCam.x+=dx;ovCam.y+=dy;} render(); },
    onTap(pt) {
      if (mode !== "equi" || subTool === "view") return;
      const sph = screenToSpherical(pt.x, pt.y);
      if (subTool === "reconstruct") {
        if (pickingCeiling) {
          const phiEff = sph.phi - getPitchOffRad();
          if (phiEff <= 0.04) return Utils.toast("Tocca un punto SOPRA la linea verde dell'orizzonte per il soffitto!");
          let ref = floorPts[floorPts.length - 1], bestA = 1e9;
          for (const fp of floorPts) {
            let da = Math.abs(fp.theta - sph.theta); if (da > Math.PI) da = Math.PI*2 - da;
            if (da < bestA) { bestA = da; ref = fp; }
          }
          const dRef = ref ? ref.d : 2.5;
          const H = getCamH() + dRef * Math.tan(phiEff);
          ceilingPt = { theta: sph.theta, phi: sph.phi, H };
          pickingCeiling = false;
          Utils.toast(`⬆ Altezza soffitto calcolata: ${H.toFixed(2)} m`);
        } else {
          const fl = floorXYFromRay(sph.theta, sph.phi);
          if (!fl) return Utils.toast("Tocca uno spigolo a PAVIMENTO (sotto la linea verde dell'orizzonte)!");
          floorPts.push({ theta: sph.theta, phi: sph.phi, ...fl });
          Utils.toast(`📍 Spigolo P${floorPts.length} (d=${fl.d.toFixed(2)} m)`);
        }
        updateHudStatus(); render();
      } else if (subTool === "opening") {
        openingPts.push(sph);
        if (openingPts.length === 2) {
          const [p1, p2] = openingPts; openingPts = [];
          const st = ProjectStore.state, stn = getActiveStationXY(), hCam = getCamH(), pOff = getPitchOffRad();
          const h1 = intersectRayWalls2D(stn.x, stn.y, p1.theta, st.walls);
          const h2 = intersectRayWalls2D(stn.x, stn.y, p2.theta, st.walls);
          const midTheta = p1.theta + ((((p2.theta - p1.theta + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / 2);
          const hMid = intersectRayWalls2D(stn.x, stn.y, midTheta, st.walls);
          const target = (h1 && h2 && h1.w.id === h2.w.id) ? h1 : (hMid || h1 || h2);
          const w = (target && target.w) || st.walls[0];
          if (w) {
            const v = Utils.wallVec(w);
            let wEst, hEst, zBot, distStart;
            if (h1 && h2 && h1.w.id === w.id && h2.w.id === w.id) {
              wEst = round5cm(Utils.clamp(Math.abs(h2.distAlong - h1.distAlong), 0.55, Math.max(0.60, v.len - 0.15)));
              distStart = +Utils.clamp(Math.min(h1.distAlong, h2.distAlong), 0.05, Math.max(0.05, v.len - wEst - 0.05)).toFixed(2);
              const z1 = hCam + h1.t * Math.tan(p1.phi - pOff);
              const z2 = hCam + h2.t * Math.tan(p2.phi - pOff);
              zBot = round5cm(Utils.clamp(Math.min(z1, z2), 0, w.height - 0.50));
              hEst = round5cm(Utils.clamp(Math.abs(z2 - z1), 0.55, w.height - zBot));
            } else {
              const dRef = target ? target.t : 2.4;
              let dTh = Math.abs(p2.theta - p1.theta); if (dTh > Math.PI) dTh = Math.PI * 2 - dTh;
              wEst = round5cm(Utils.clamp(2 * dRef * Math.tan(Math.min(dTh / 2, 0.95)), 0.60, Math.max(0.65, v.len - 0.15)));
              const z1 = hCam + dRef * Math.tan(p1.phi - pOff);
              const z2 = hCam + dRef * Math.tan(p2.phi - pOff);
              zBot = round5cm(Utils.clamp(Math.min(z1, z2), 0, w.height - 0.50));
              hEst = round5cm(Utils.clamp(Math.abs(z2 - z1), 0.55, w.height - zBot));
              const centerAlong = target ? target.distAlong : v.len / 2;
              distStart = +Utils.clamp(centerAlong - wEst / 2, 0.05, Math.max(0.05, v.len - wEst - 0.05)).toFixed(2);
            }
            const isWin = zBot >= 0.45;
            const k = isWin ? "window" : (wEst >= 1.15 && hEst >= 2.05 ? "french_door" : "door");
            const prefix = k === "window" ? "F" : (k === "french_door" ? "PF" : "P");
            const code = prefix + (st.openings.filter(o => o.kind === k).length + 1);
            ProjectStore.snapshot();
            st.openings.push({origin:"photo",verifiedState:"to_verify",
              id: Utils.uid("op"), globalId: Utils.ifcGuid(), ifcClass: k === "door" ? "IfcDoor" : "IfcWindow",
              kind: k, code, hostWallId: w.id, distanceFromStart: distStart,
              width: wEst, height: hEst, zElevation: isWin ? zBot : 0.0, side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere", leaves: wEst >= 1.10 ? 2 : 1
            });
            ProjectStore.emit("op_360");
            Utils.toast(`✅ ${code} (${wEst.toFixed(2)}×${hEst.toFixed(2)}m) su Parete ${w.wallCode || ""} (SX=${distStart.toFixed(2)}m)!`, 3000);
          }
        }
        updateHudStatus(); render();
      }
    }
  });
  return {
    resize, render,
    setMode(m) { mode=m; if (m==="overlay2d") { subTool="view"; const h=document.getElementById("hud360Bar"); if(h) h.classList.remove("open"); } render(); },
    setSubTool,
    setPitchOffset(deg) { pitchOffsetDeg = Utils.clamp(Number(deg) || 0, -15, 15); const el = document.getElementById("valPitchOff360"); if (el) el.textContent = (pitchOffsetDeg > 0 ? "+" : "") + pitchOffsetDeg + "°"; recalcFloorPts(); updateHudStatus(); render(); },
    calibrateFromKnownSide,
    extractFacingWallToWallPhoto,
    toggleCeilingPick() { pickingCeiling = !pickingCeiling; updateHudStatus(); render(); },
    undoPt() { if (ceilingPt) ceilingPt = null; else floorPts.pop(); updateHudStatus(); render(); },
    resetPts() { floorPts = []; ceilingPt = null; openingPts = []; pickingCeiling = false; updateHudStatus(); render(); },
    normalizeCorners, buildRoomFrom360,
    autoFurnishActiveRoom, templateLayout
  };
})();

