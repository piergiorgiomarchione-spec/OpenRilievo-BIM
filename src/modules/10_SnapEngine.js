const SnapEngine = (() => {
  let enabled = true, ortho = true;
  function findSnap(pt, anchor, walls, tol, excludeWallId = null, step5cm = false, columns = null, ghostWalls = null) {
    const guides = [];
    if (!enabled) {
      if (step5cm && anchor) {
        const dx = pt.x - anchor.x, dy = pt.y - anchor.y, rawL = Math.hypot(dx, dy);
        if (rawL > 0.01) {
          const qL = Math.max(0.05, Math.round(rawL * 20) / 20);
          return { x: +(anchor.x + (dx/rawL)*qL).toFixed(3), y: +(anchor.y + (dy/rawL)*qL).toFixed(3), type: "Passo 5cm", symbol: "+", guides };
        }
      }
      return { x: pt.x, y: pt.y, type: null, symbol: "", guides };
    }

    let best = null;
    const chk = (x,y,t,s,p) => { if(anchor&&Math.hypot(x-anchor.x,y-anchor.y)<=.02)return; const d=Math.hypot(x-pt.x,y-pt.y); if(d<=tol&&(!best||p<best.p||(p===best.p&&d<best.d))) best={x:+x.toFixed(3),y:+y.toFixed(3),type:t,symbol:s,d,p,guides:[]}; };
    chk(0, 0, "Origine 0,0,0", "⊕", 0);
    for (const w of (walls || [])) {
      if (excludeWallId && (excludeWallId instanceof Set ? excludeWallId.has(w.id) : w.id === excludeWallId)) continue;
      chk(w.x1, w.y1, "Filo Angolo", "□", 1);
      chk(w.x2, w.y2, "Filo Angolo", "□", 1);
      const v = Utils.wallVec(w), off = Utils.getWallOffsets ? Utils.getWallOffsets(w) : { dIn: 0, dOut: -w.innerSide * w.thickness };
      const i1x = w.x1 + v.nx * off.dIn, i1y = w.y1 + v.ny * off.dIn;
      const i2x = w.x2 + v.nx * off.dIn, i2y = w.y2 + v.ny * off.dIn;
      const e1x = w.x1 + v.nx * off.dOut, e1y = w.y1 + v.ny * off.dOut;
      const e2x = w.x2 + v.nx * off.dOut, e2y = w.y2 + v.ny * off.dOut;
      chk(i1x, i1y, "Filo Interno", "□", 1.1);
      chk(i2x, i2y, "Filo Interno", "□", 1.1);
      chk(e1x, e1y, "Filo Esterno", "◇", 1.2);
      chk(e2x, e2y, "Filo Esterno", "◇", 1.2);
      const pr = Utils.projectPointOnSegment(pt.x, pt.y, w.x1, w.y1, w.x2, w.y2);
      if (pr.t > 0.01 && pr.t < 0.99) chk(pr.x, pr.y, "Perpendicolare", "⊥", 2);
      if(off.dIn){
        const pi=Utils.projectPointOnSegment(pt.x,pt.y,i1x,i1y,i2x,i2y);
        if(pi.t>.01&&pi.t<.99)chk(pi.x,pi.y,"Filo Interno","⊥",2.1);
      }
      const prE = Utils.projectPointOnSegment(pt.x, pt.y, e1x, e1y, e2x, e2y);
      if (prE.t > 0.01 && prE.t < 0.99) chk(prE.x, prE.y, "Filo Esterno", "⊥", 2.2);
      chk((w.x1+w.x2)/2, (w.y1+w.y2)/2, "Mediana", "△", 3);
    }
    const cols = columns || (typeof ProjectStore !== "undefined" && ProjectStore.state && ProjectStore.state.columns) || [];
    for (const c of cols) {
      const rad = (c.rotDeg || 0) * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
      const hx = (c.L || 0.30) / 2, hy = (c.P || 0.30) / 2;
      for (const [lx, ly] of c.kind==="column_round"?[[hx,0],[-hx,0],[0,hx],[0,-hx]]:[[-hx,-hy],[hx,-hy],[hx,hy],[-hx,hy],[0,-hy],[0,hy],[-hx,0],[hx,0]]) {
        chk(c.x + lx * cs - ly * sn, c.y + lx * sn + ly * cs, "Filo Pilastro", "▪", 1.15);
      }
    }
    const gWalls = ghostWalls || (typeof ProjectStore !== "undefined" && ProjectStore.showGhostLowerFloor && ProjectStore.getLowerFloorWalls ? ProjectStore.getLowerFloorWalls() : []);
    for (const gw of gWalls) {
      const v = Utils.wallVec(gw), off = Utils.getWallOffsets ? Utils.getWallOffsets(gw) : { dOut: -gw.innerSide * gw.thickness };
      const e1x = gw.x1 + v.nx * off.dOut, e1y = gw.y1 + v.ny * off.dOut;
      const e2x = gw.x2 + v.nx * off.dOut, e2y = gw.y2 + v.ny * off.dOut;
      chk(e1x, e1y, "Filo Piano Inf.", "⬚", 1.3);
      chk(e2x, e2y, "Filo Piano Inf.", "⬚", 1.3);
      const prG = Utils.projectPointOnSegment(pt.x, pt.y, e1x, e1y, e2x, e2y);
      if (prG.t > 0.01 && prG.t < 0.99) chk(prG.x, prG.y, "Filo Piano Inf.", "⬚", 2.4);
    }
    if (best) return best;

    let rx = pt.x, ry = pt.y, snapType = "Libero", snapSym = "+";
    let lockedH = false, lockedV = false;
    if (anchor) {
      let dx = pt.x - anchor.x, dy = pt.y - anchor.y;
      let rawL = Math.hypot(dx, dy);
      if (rawL > 0.01) {
        let angDeg = Math.atan2(dy, dx) * 180 / Math.PI;
        if (ortho) {
          const cardNear = Math.round(angDeg / 90) * 90;
          const diagNear = Math.round(angDeg / 45) * 45;
          if (Math.abs(angDeg - cardNear) <= 14) {
            angDeg = cardNear;
            const norm = ((cardNear % 360) + 360) % 360;
            lockedH = (norm === 0 || norm === 180);
            lockedV = (norm === 90 || norm === 270);
            snapType = `Polare ${norm}°`; snapSym = "∟";
          } else if (Math.abs(angDeg - diagNear) <= 7) {
            angDeg = diagNear;
            snapType = `Polare ${((diagNear % 360) + 360) % 360}°`; snapSym = "∠";
          }
        }
        const qL = step5cm ? Math.max(0.05, Math.round(rawL * 20) / 20) : rawL;
        const rad = angDeg * Math.PI / 180;
        rx = +(anchor.x + Math.cos(rad) * qL).toFixed(3);
        ry = +(anchor.y + Math.sin(rad) * qL).toFixed(3);
        if (lockedH) ry = anchor.y;
        if (lockedV) rx = anchor.x;
      }
    } else {
      rx = Math.round(pt.x * 20) / 20;
      ry = Math.round(pt.y * 20) / 20;
      snapType = "Griglia 5cm";
    }

    if(anchor&&Math.hypot(rx-anchor.x,ry-anchor.y)<=.02)return {x:pt.x,y:pt.y,type:null,symbol:"",guides:[]};
    if(snapSym==="∠")return {x:rx,y:ry,type:snapType,symbol:snapSym,guides};
    const alignTol = Math.max(tol * 1.15, 0.015);
    let bestAlignX = null, bestAlignY = null;
    for (const w of (walls || [])) {
      if (excludeWallId && (excludeWallId instanceof Set ? excludeWallId.has(w.id) : w.id === excludeWallId)) continue;
      const f=Utils.getWallFaces(w);
      for (const ep of [f.in1,f.in2]) {
        if (anchor && Math.hypot(ep.x - anchor.x, ep.y - anchor.y) < 0.04) continue;
        if (!lockedV) {
          const dxA = Math.abs(rx - ep.x);
          if (dxA <= alignTol && Math.abs(ry - ep.y) > 0.08 && (!bestAlignX || dxA < bestAlignX.d)) bestAlignX = { d: dxA, ref: ep };
        }
        if (!lockedH) {
          const dyA = Math.abs(ry - ep.y);
          if (dyA <= alignTol && Math.abs(rx - ep.x) > 0.08 && (!bestAlignY || dyA < bestAlignY.d)) bestAlignY = { d: dyA, ref: ep };
        }
      }
    }
    if (bestAlignX) {
      rx = +bestAlignX.ref.x.toFixed(3);
      guides.push({ x1: bestAlignX.ref.x, y1: bestAlignX.ref.y, x2: rx, y2: ry, label: "⏐ Allin. X" });
      snapType = "Allin. Polare X"; snapSym = "⏐";
    }
    if (bestAlignY) {
      ry = +bestAlignY.ref.y.toFixed(3);
      guides.push({ x1: bestAlignY.ref.x, y1: bestAlignY.ref.y, x2: rx, y2: ry, label: "⎯ Allin. Y" });
      snapType = bestAlignX ? "Allin. Polare X+Y" : "Allin. Polare Y"; snapSym = bestAlignX ? "╋" : "⎯";
    }
    if(anchor&&Math.hypot(rx-anchor.x,ry-anchor.y)<=.02)return {x:pt.x,y:pt.y,type:null,symbol:"",guides:[]};
    return { x: rx, y: ry, type: snapType, symbol: snapSym, guides };
  }
  return { get enabled(){return enabled;}, set enabled(v){enabled=v;}, get ortho(){return ortho;}, set ortho(v){ortho=v;}, findSnap };
})();
