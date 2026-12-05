const SnapEngine = (() => {
  let enabled = true, ortho = true;
  function findSnap(pt, anchor, walls, tol, excludeWallId = null, step5cm = false) {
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

    // 1. Direct Geometry Snaps (Origin 0,0,0 + Endpoints, Perpendicular, Midpoint)
    let best = null;
    const chk = (x,y,t,s,p) => { const d=Math.hypot(x-pt.x,y-pt.y); if(d<=tol&&(!best||p<best.p||(p===best.p&&d<best.d))) best={x:+x.toFixed(3),y:+y.toFixed(3),type:t,symbol:s,d,p,guides:[]}; };
    chk(0, 0, "Origine 0,0,0", "⊕", 0);
    for (const w of walls) {
      if (excludeWallId && (excludeWallId instanceof Set ? excludeWallId.has(w.id) : w.id === excludeWallId)) continue;
      chk(w.x1,w.y1,"Angolo","□",1);
      chk(w.x2,w.y2,"Angolo","□",1);
      const pr = Utils.projectPointOnSegment(pt.x, pt.y, w.x1, w.y1, w.x2, w.y2);
      if (pr.t > 0.01 && pr.t < 0.99) chk(pr.x, pr.y, "Perpendicolare", "⊥", 2);
      chk((w.x1+w.x2)/2,(w.y1+w.y2)/2,"Mediana","△",3);
    }
    if (best) return best;

    // 2. Polar Angle Tracking + 5 cm Incremental Stepping when drawing from anchor
    let rx = pt.x, ry = pt.y, snapType = "Libero", snapSym = "+";
    let lockedH = false, lockedV = false;
    if (anchor) {
      let dx = pt.x - anchor.x, dy = pt.y - anchor.y;
      let rawL = Math.hypot(dx, dy);
      if (rawL > 0.01) {
        let angDeg = Math.atan2(dy, dx) * 180 / Math.PI;
        if (ortho) {
          // Polar tracking every 45° (stronger magnetic pull on 0°/90°/180°/270°)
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

    // 3. Opposite-Wall Polar Alignment Snaps (Object Snap Tracking X & Y!)
    const alignTol = Math.max(tol * 1.15, 0.14);
    let bestAlignX = null, bestAlignY = null;
    for (const w of walls) {
      if (excludeWallId && (excludeWallId instanceof Set ? excludeWallId.has(w.id) : w.id === excludeWallId)) continue;
      for (const ep of [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]) {
        if (anchor && Math.hypot(ep.x - anchor.x, ep.y - anchor.y) < 0.04) continue;
        // Vertical alignment with opposite wall corner (same X)
        if (!lockedV) {
          const dxA = Math.abs(rx - ep.x);
          if (dxA <= alignTol && Math.abs(ry - ep.y) > 0.08 && (!bestAlignX || dxA < bestAlignX.d)) {
            bestAlignX = { d: dxA, ref: ep };
          }
        }
        // Horizontal alignment with opposite wall corner (same Y)
        if (!lockedH) {
          const dyA = Math.abs(ry - ep.y);
          if (dyA <= alignTol && Math.abs(rx - ep.x) > 0.08 && (!bestAlignY || dyA < bestAlignY.d)) {
            bestAlignY = { d: dyA, ref: ep };
          }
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
    return { x: rx, y: ry, type: snapType, symbol: snapSym, guides };
  }
  return { get enabled(){return enabled;}, set enabled(v){enabled=v;}, get ortho(){return ortho;}, set ortho(v){ortho=v;}, findSnap };
})();

