const Utils = (() => {
  const IFC_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$";
  const ifcGuid = () => (typeof Security !== "undefined" && Security.generateIfcGuid) ? Security.generateIfcGuid() : ("0123"[Math.floor(Math.random() * 4)] + Array.from({ length: 21 }, () => IFC_CHARS[Math.floor(Math.random() * 64)]).join(""));
  const uid = (p = "id") => p + "_" + Math.random().toString(36).slice(2, 9);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist2D = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  function wallVec(w) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy) || 1e-6;
    return { dx, dy, len, ux: dx / len, uy: dy / len, nx: -dy / len, ny: dx / len, angle: Math.atan2(dy, dx) };
  }
  // Conventional display/editing profile; never stretch a nominal hollow block
  // to make it fit a different measured thickness. Explicit thermal layers take precedence.
  function wallConstruction(w) {
    const total = Math.max(.05, Number(w?.thickness) || (w?.wallType === "partition" ? .10 : .30));
    const dry = w?.wallType === "partition" && w?.buildUp === "dry";
    const explicit = Number(w?.plasterThickness);
    const plaster = dry ? .0125 : [.01,.015].includes(explicit) ? explicit : w?.wallType !== "partition" || w?.buildUp === "brick12" || total >= .14 ? .015 : .01;
    const core = +(total - 2*plaster).toFixed(4);
    const cm = w?.wallType === "partition" && !dry && !w?.layers?.length ? [5,8,10,12].find(n => Math.abs(core-n/100)<.00051) : undefined;
    const key = cm ? "brick"+cm : "";
    const brick = key && (!w?.buildUp || w.buildUp===key) ? cm : null;
    return {total, plaster, core, brick, dry, key: dry?"dry":brick?key:"", explicitLayers:!!w?.layers?.length};
  }
  function projectPointOnSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    if (l2 < 1e-9) return { t: 0, x: x1, y: y1, dist: Math.hypot(px - x1, py - y1) };
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
    return { t, x: x1 + t * dx, y: y1 + t * dy, dist: Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)) };
  }
  function lineIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
    const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(d) < 1e-6) return null;
    return { x: ((x1*y2-y1*x2)*(x3-x4)-(x1-x2)*(x3*y4-y3*x4))/d, y: ((x1*y2-y1*x2)*(y3-y4)-(y1-y2)*(x3*y4-y3*x4))/d };
  }
  // CANONICAL FIXED-LINE (FILO FISSO) CONTRACT (v1.59_2026)
  function getWallOffsets(w) {
    const th = Math.max(0.02, Number(w && w.thickness) || 0.30);
    const sIn = (w && w.innerSide === -1) ? -1 : 1;
    const ref = (w && (w.referenceLine === "center" || w.referenceLine === "outer")) ? w.referenceLine : "inner";
    let dIn = 0, dOut = -sIn * th, dMid = -sIn * (th * 0.5);
    if (ref === "center") {
      dIn = sIn * (th * 0.5);
      dOut = -sIn * (th * 0.5);
      dMid = 0;
    } else if (ref === "outer") {
      dIn = sIn * th;
      dOut = 0;
      dMid = sIn * (th * 0.5);
    }
    return { th, sIn, ref, dIn, dOut, dMid };
  }
  function getWallFaces(w) {
    const v=wallVec(w),off=getWallOffsets(w);
    const at=(n,d)=>({x:w['x'+n]+v.nx*d,y:w['y'+n]+v.ny*d});
    return {in1:at(1,off.dIn),in2:at(2,off.dIn),ext1:at(1,off.dOut),ext2:at(2,off.dOut),off,v};
  }
  function computeWallMiter(w, allWalls) {
    const v = wallVec(w), off = getWallOffsets(w);
    const ox = -v.nx * off.sIn * off.th, oy = -v.ny * off.sIn * off.th;
    const in1B = { x: w.x1 + v.nx * off.dIn, y: w.y1 + v.ny * off.dIn };
    const in2B = { x: w.x2 + v.nx * off.dIn, y: w.y2 + v.ny * off.dIn };
    const ex1B = { x: w.x1 + v.nx * off.dOut, y: w.y1 + v.ny * off.dOut };
    const ex2B = { x: w.x2 + v.nx * off.dOut, y: w.y2 + v.ny * off.dOut };
    let in1 = { ...in1B }, in2 = { ...in2B }, ext1 = { ...ex1B }, ext2 = { ...ex2B };
    let joinedStart = false, joinedEnd = false;
    const eps = 0.08, maxMiter = Math.min(1.25, Math.max(off.th, 0.30) * 2.1);
    const ordered = [...(allWalls || [])].sort((a, b) => (b.thickness || 0.1) - (a.thickness || 0.1));

    // At a split host keep both butt ends straight. Its branch terminates on
    // the nearest face, even when that face meets two segments at a shared end.
    function through(o,x,y) {
      return !!o.parentWallCode && ordered.some(t => t.id!==o.id &&
        t.parentWallCode===o.parentWallCode && t.wallType===o.wallType &&
        (Math.hypot(t.x1-x,t.y1-y)<.001 || Math.hypot(t.x2-x,t.y2-y)<.001) &&
        Math.abs((t.x2-t.x1)*(o.y2-o.y1)-(t.y2-t.y1)*(o.x2-o.x1))<.00001);
    }
    joinedStart=through(w,w.x1,w.y1);
    joinedEnd=through(w,w.x2,w.y2);
    const resolveLCorner = (isStart, o, ov, oOff, oIn1, oIn2, oEx1, oEx2) => {
      const refPt = isStart ? { x: w.x1, y: w.y1 } : { x: w.x2, y: w.y2 };
      const vwx = isStart ? v.ux : -v.ux, vwy = isStart ? v.uy : -v.uy;
      const baseIn = isStart ? in1B : in2B, baseEx = isStart ? ex1B : ex2B;
      const dO1 = Math.min(Math.hypot(o.x1 - refPt.x, o.y1 - refPt.y), Math.hypot(oIn1.x - baseIn.x, oIn1.y - baseIn.y), Math.hypot(oEx1.x - baseEx.x, oEx1.y - baseEx.y));
      const dO2 = Math.min(Math.hypot(o.x2 - refPt.x, o.y2 - refPt.y), Math.hypot(oIn2.x - baseIn.x, oIn2.y - baseIn.y), Math.hypot(oEx2.x - baseEx.x, oEx2.y - baseEx.y));
      const atO1 = dO1 <= dO2;
      const vox = atO1 ? ov.ux : -ov.ux, voy = atO1 ? ov.uy : -ov.uy;
      const oox = -ov.nx * oOff.sIn * oOff.th, ooy = -ov.ny * oOff.sIn * oOff.th;
      const wOutIntoO = (ox * vox + oy * voy) > 0.005;
      const oOutIntoW = (oox * vwx + ooy * vwy) > 0.005;
      let hitIn = null, hitOut = null;
      if (wOutIntoO === oOutIntoW) {
        hitIn = lineIntersect(in1B.x, in1B.y, in2B.x, in2B.y, oIn1.x, oIn1.y, oIn2.x, oIn2.y);
        hitOut = lineIntersect(ex1B.x, ex1B.y, ex2B.x, ex2B.y, oEx1.x, oEx1.y, oEx2.x, oEx2.y);
      } else {
        hitIn = lineIntersect(in1B.x, in1B.y, in2B.x, in2B.y, oEx1.x, oEx1.y, oEx2.x, oEx2.y);
        hitOut = lineIntersect(ex1B.x, ex1B.y, ex2B.x, ex2B.y, oIn1.x, oIn1.y, oIn2.x, oIn2.y);
      }
      const okIn = hitIn && Math.hypot(hitIn.x - baseIn.x, hitIn.y - baseIn.y) < maxMiter;
      const okOut = hitOut && Math.hypot(hitOut.x - baseEx.x, hitOut.y - baseEx.y) < maxMiter;
      if (okIn || okOut) return { inPt: okIn ? hitIn : baseIn, outPt: okOut ? hitOut : baseEx };
      return null;
    };

    const touchesEnd = (px, py, iPt, ePt, o, oIn1, oIn2, oEx1, oEx2) => {
      if (Math.hypot(o.x1 - px, o.y1 - py) < eps || Math.hypot(o.x2 - px, o.y2 - py) < eps) return true;
      if (Math.hypot(oIn1.x - iPt.x, oIn1.y - iPt.y) < eps || Math.hypot(oIn2.x - iPt.x, oIn2.y - iPt.y) < eps) return true;
      if (Math.hypot(oEx1.x - ePt.x, oEx1.y - ePt.y) < eps || Math.hypot(oEx2.x - ePt.x, oEx2.y - ePt.y) < eps) return true;
      return false;
    };

    const resolveTJunction = (isStart, o, oIn1, oIn2, oEx1, oEx2) => {
      const refPt = isStart ? { x: w.x1, y: w.y1 } : { x: w.x2, y: w.y2 };
      const midX = (w.x1 + w.x2) * 0.5, midY = (w.y1 + w.y2) * 0.5;
      const prIn = projectPointOnSegment(refPt.x, refPt.y, oIn1.x, oIn1.y, oIn2.x, oIn2.y);
      const prEx = projectPointOnSegment(refPt.x, refPt.y, oEx1.x, oEx1.y, oEx2.x, oEx2.y);
      const prRef = projectPointOnSegment(refPt.x, refPt.y, o.x1, o.y1, o.x2, o.y2);
      const minD = Math.min(prIn.dist, prEx.dist, prRef.dist);
      const bestPr = prIn.dist <= prEx.dist ? prIn : prEx;
      const seam = bestPr.t<=.01 ? through(o,o.x1,o.y1) : bestPr.t>=.99 && through(o,o.x2,o.y2);
      if (minD >= eps + 0.02 || (!seam && !(w.wallType==="partition" && o.wallType==="external") && (bestPr.t <= 0.01 || bestPr.t >= 0.99))) return null;
      const dMidIn = projectPointOnSegment(midX, midY, oIn1.x, oIn1.y, oIn2.x, oIn2.y).dist;
      const dMidEx = projectPointOnSegment(midX, midY, oEx1.x, oEx1.y, oEx2.x, oEx2.y).dist;
      const tA = dMidIn <= dMidEx ? oIn1 : oEx1, tB = dMidIn <= dMidEx ? oIn2 : oEx2;
      const hitIn = lineIntersect(in1B.x, in1B.y, in2B.x, in2B.y, tA.x, tA.y, tB.x, tB.y);
      const hitOut = lineIntersect(ex1B.x, ex1B.y, ex2B.x, ex2B.y, tA.x, tA.y, tB.x, tB.y);
      const baseIn = isStart ? in1B : in2B, baseEx = isStart ? ex1B : ex2B;
      if (hitIn && hitOut && Math.hypot(hitIn.x - baseIn.x, hitIn.y - baseIn.y) < maxMiter && Math.hypot(hitOut.x - baseEx.x, hitOut.y - baseEx.y) < maxMiter) {
        return { inPt: hitIn, outPt: hitOut };
      }
      return null;
    };

    for (const o of ordered) {
      if (o.id === w.id || (w.wallType !== "parapet" && o.wallType === "parapet")) continue;
      const ov = wallVec(o), oOff = getWallOffsets(o);
      const oIn1 = { x: o.x1 + ov.nx * oOff.dIn, y: o.y1 + ov.ny * oOff.dIn };
      const oIn2 = { x: o.x2 + ov.nx * oOff.dIn, y: o.y2 + ov.ny * oOff.dIn };
      const oEx1 = { x: o.x1 + ov.nx * oOff.dOut, y: o.y1 + ov.ny * oOff.dOut };
      const oEx2 = { x: o.x2 + ov.nx * oOff.dOut, y: o.y2 + ov.ny * oOff.dOut };
      const dot = Math.abs(v.ux * ov.ux + v.uy * ov.uy);
      // A partition meets the face of the envelope even at a split host endpoint.
      if (w.wallType==="external" && o.wallType==="partition") {
        // Only a genuine interior T may terminate an exterior return on a
        // partition. At a shared endpoint the envelope retains priority.
        if (dot<.72) for (const first of [true,false]) {
          if (first ? joinedStart : joinedEnd) continue;
          const x=first?w.x1:w.x2,y=first?w.y1:w.y2;
          const pr=projectPointOnSegment(x,y,o.x1,o.y1,o.x2,o.y2);
          const pi=projectPointOnSegment(x,y,oIn1.x,oIn1.y,oIn2.x,oIn2.y);
          const pe=projectPointOnSegment(x,y,oEx1.x,oEx1.y,oEx2.x,oEx2.y);
          if(pr.t<=.001||pr.t>=.999||Math.min(pr.dist,pi.dist,pe.dist)>.003) continue;
          const hit=resolveTJunction(first,o,oIn1,oIn2,oEx1,oEx2);
          if(!hit) continue;
          // Both ends must bear on the finite host, not its extension.
          const span=ov.len;
          const onHost=q=>{const along=(q.x-o.x1)*ov.ux+(q.y-o.y1)*ov.uy;return along>=-.001&&along<=span+.001};
          if(!onHost(hit.inPt)||!onHost(hit.outPt))continue;
          if(first){in1=hit.inPt;ext1=hit.outPt;joinedStart=true;}
          else{in2=hit.inPt;ext2=hit.outPt;joinedEnd=true;}
        }
        continue;
      }
      if (w.wallType==="partition" && o.wallType==="external" && dot<.78) {
        const a=!joinedStart&&resolveTJunction(true,o,oIn1,oIn2,oEx1,oEx2);
        const b=!joinedEnd&&resolveTJunction(false,o,oIn1,oIn2,oEx1,oEx2);
        if(a){in1=a.inPt;ext1=a.outPt;joinedStart=true;}
        if(b){in2=b.inPt;ext2=b.outPt;joinedEnd=true;}
        continue;
      }
      if(o.parentWallCode && dot<.001) {
        for(const first of [true,false]){
          if(first?joinedStart:joinedEnd)continue;
          const x=first?w.x1:w.x2,y=first?w.y1:w.y2;
          const end1=Math.hypot(x-o.x1,y-o.y1)<.001||Math.hypot(x-oEx1.x,y-oEx1.y)<.001;
          const end2=Math.hypot(x-o.x2,y-o.y2)<.001||Math.hypot(x-oEx2.x,y-oEx2.y)<.001;
          if(!(end1&&through(o,o.x1,o.y1) || end2&&through(o,o.x2,o.y2))) continue;
          const hit=resolveTJunction(first,o,oIn1,oIn2,oEx1,oEx2);
          if(!hit)continue;
          if(first){in1=hit.inPt;ext1=hit.outPt;joinedStart=true;}
          else{in2=hit.inPt;ext2=hit.outPt;joinedEnd=true;}
        }
      }
      const sameThick = Math.abs(off.th - oOff.th) <= 0.015;

      if (!joinedStart && touchesEnd(w.x1, w.y1, in1B, ex1B, o, oIn1, oIn2, oEx1, oEx2)) {
        if (dot > 0.78) { if (sameThick) joinedStart = true; }
        else {
          const hit = resolveLCorner(true, o, ov, oOff, oIn1, oIn2, oEx1, oEx2);
          if (hit) { in1 = hit.inPt; ext1 = hit.outPt; joinedStart = true; }
        }
      }
      if (!joinedEnd && touchesEnd(w.x2, w.y2, in2B, ex2B, o, oIn1, oIn2, oEx1, oEx2)) {
        if (dot > 0.78) { if (sameThick) joinedEnd = true; }
        else {
          const hit = resolveLCorner(false, o, ov, oOff, oIn1, oIn2, oEx1, oEx2);
          if (hit) { in2 = hit.inPt; ext2 = hit.outPt; joinedEnd = true; }
        }
      }
      if (!joinedStart && dot < 0.72) {
        const hit = resolveTJunction(true, o, oIn1, oIn2, oEx1, oEx2);
        if (hit) { in1 = hit.inPt; ext1 = hit.outPt; joinedStart = true; }
      }
      if (!joinedEnd && dot < 0.72) {
        const hit = resolveTJunction(false, o, oIn1, oIn2, oEx1, oEx2);
        if (hit) { in2 = hit.inPt; ext2 = hit.outPt; joinedEnd = true; }
      }
    }
    // A new return may follow the opposite face of a shared wall. Its
    // envelope has priority over the internal T at the same corner.
    if(w.wallType==='external') for(const o of ordered){
      if(o===w||o.id===w.id||o.wallType!=='external'||!(w.facadeReturn||o.facadeReturn))continue;
      const b=wallVec(o),p=getWallOffsets(o);
      if(Math.abs(b.ux*v.ux+b.uy*v.uy)>.01)continue;
      const at=(d,k)=>({x:o['x'+k]+d*b.nx,y:o['y'+k]+d*b.ny});
      for(const first of [true,false]){
        const a=first?in1B:in2B;
        const rv=w.facadeReturn?v:b;
        if(![1,2].some(k=>{
          const c=at(p.dIn,k);
          return dist2D(a,c)<.155 && Math.abs((a.x-c.x)*rv.ux+(a.y-c.y)*rv.uy)<.003;
        }))continue;
        const meet=(a,b,d)=>lineIntersect(a.x,a.y,b.x,b.y,at(d,1).x,at(d,1).y,at(d,2).x,at(d,2).y);
        const i=meet(in1B,in2B,p.dIn),e=meet(ex1B,ex2B,p.dOut);
        if(!i||!e)continue;
        if(first){in1=i;ext1=e;joinedStart=true}else{in2=i;ext2=e;joinedEnd=true}
      }
    }
    if ((ext2.x - ext1.x) * v.ux + (ext2.y - ext1.y) * v.uy < 0.02 || (in2.x - in1.x) * v.ux + (in2.y - in1.y) * v.uy < 0.02) {
      in1 = { ...in1B }; in2 = { ...in2B }; ext1 = { ...ex1B }; ext2 = { ...ex2B };
    }
    return { v, off, ox, oy, in1, in2, ext1, ext2, ref1: { x: w.x1, y: w.y1 }, ref2: { x: w.x2, y: w.y2 }, joinedStart, joinedEnd };
  }
  function polygonMetrics(pts) {
    if (!pts || pts.length < 3) return { area: 0, perim: 0, cx: 0, cy: 0 };
    let area2 = 0, perim = 0, cx = 0, cy = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const cross = a.x * b.y - b.x * a.y;
      area2 += cross;
      cx += (a.x + b.x) * cross;
      cy += (a.y + b.y) * cross;
      perim += Math.hypot(b.x - a.x, b.y - a.y);
    }
    const area = Math.abs(area2) / 2;
    if (Math.abs(area2) > 1e-6) { cx /= (3 * area2); cy /= (3 * area2); }
    else { cx = pts.reduce((s,p)=>s+p.x,0)/pts.length; cy = pts.reduce((s,p)=>s+p.y,0)/pts.length; }
    return { area, perim, cx, cy };
  }
  const fmtDim = (m, u = "m") => u === "cm" ? Math.round(m * 100).toString() : m.toFixed(2);
  function toast(msg, ms = 1900) { const el = document.getElementById("toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show"), ms); }
  function showRotBadge(deg, snapped) { const el = document.getElementById("rotBadge"); el.textContent = `↻ ${Math.round(((deg%360)+360)%360)}°`+(snapped?" 🧲":""); el.classList.add("show"); clearTimeout(showRotBadge._t); showRotBadge._t = setTimeout(() => el.classList.remove("show"), 850); }
  function applyMagneticAngle(rawDeg, snapStep) {
    const norm = ((rawDeg%360)+360)%360; if (!snapStep || snapStep<=0) return { deg: Math.round(norm), snapped: false };
    const nearest = Math.round(norm/snapStep)*snapStep, zone = snapStep>=90?16:(snapStep>=45?10:5);
    return Math.abs(norm-nearest)<=zone ? { deg: ((nearest%360)+360)%360, snapped: true } : { deg: Math.round(norm), snapped: false };
  }
  const Mat4 = {
    identity: () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]),
    multiply(a,b) { const o=new Float32Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++) o[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3]; return o; },
    perspective(fovy, aspect, near, far) { const f=1/Math.tan(fovy/2), nf=1/(near-far); return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]); },
    lookAt(eye,c,up) {
      let zx=eye[0]-c[0],zy=eye[1]-c[1],zz=eye[2]-c[2],rl=Math.hypot(zx,zy,zz)||1; zx/=rl;zy/=rl;zz/=rl;
      let xx=up[1]*zz-up[2]*zy,xy=up[2]*zx-up[0]*zz,xz=up[0]*zy-up[1]*zx; rl=Math.hypot(xx,xy,xz)||1; xx/=rl;xy/=rl;xz/=rl;
      const yx=zy*xz-zz*xy, yy=zz*xx-zx*xz, yz=zx*xy-zy*xx;
      return new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0, -(xx*eye[0]+xy*eye[1]+xz*eye[2]), -(yx*eye[0]+yy*eye[1]+yz*eye[2]), -(zx*eye[0]+zy*eye[1]+zz*eye[2]), 1]);
    },
    invert(m) {
      const inv=new Float32Array(16);
      inv[0]=m[5]*m[10]*m[15]-m[5]*m[11]*m[14]-m[9]*m[6]*m[15]+m[9]*m[7]*m[14]+m[13]*m[6]*m[11]-m[13]*m[7]*m[10];
      inv[4]=-m[4]*m[10]*m[15]+m[4]*m[11]*m[14]+m[8]*m[6]*m[15]-m[8]*m[7]*m[14]-m[12]*m[6]*m[11]+m[12]*m[7]*m[10];
      inv[8]=m[4]*m[9]*m[15]-m[4]*m[11]*m[13]-m[8]*m[5]*m[15]+m[8]*m[7]*m[13]+m[12]*m[5]*m[11]-m[12]*m[7]*m[9];
      inv[12]=-m[4]*m[9]*m[14]+m[4]*m[10]*m[13]+m[8]*m[5]*m[14]-m[8]*m[6]*m[13]-m[12]*m[5]*m[10]+m[12]*m[6]*m[9];
      inv[1]=-m[1]*m[10]*m[15]+m[1]*m[11]*m[14]+m[9]*m[2]*m[15]-m[9]*m[3]*m[14]-m[13]*m[2]*m[11]+m[13]*m[3]*m[10];
      inv[5]=m[0]*m[10]*m[15]-m[0]*m[11]*m[14]-m[8]*m[2]*m[15]+m[8]*m[3]*m[14]+m[12]*m[2]*m[11]-m[12]*m[3]*m[10];
      inv[9]=-m[0]*m[9]*m[15]+m[0]*m[11]*m[13]+m[8]*m[1]*m[15]-m[8]*m[3]*m[13]-m[12]*m[1]*m[11]+m[12]*m[3]*m[9];
      inv[13]=m[0]*m[9]*m[14]-m[0]*m[10]*m[13]-m[8]*m[1]*m[14]+m[8]*m[2]*m[13]+m[12]*m[1]*m[10]-m[12]*m[2]*m[9];
      inv[2]=m[1]*m[6]*m[15]-m[1]*m[7]*m[14]-m[5]*m[2]*m[15]+m[5]*m[3]*m[14]+m[13]*m[2]*m[7]-m[13]*m[3]*m[6];
      inv[6]=-m[0]*m[6]*m[15]+m[0]*m[7]*m[14]+m[4]*m[2]*m[15]-m[4]*m[3]*m[14]-m[12]*m[2]*m[7]+m[12]*m[3]*m[6];
      inv[10]=m[0]*m[5]*m[15]-m[0]*m[7]*m[13]-m[4]*m[1]*m[15]+m[4]*m[3]*m[13]+m[12]*m[1]*m[7]-m[12]*m[3]*m[5];
      inv[14]=-m[0]*m[5]*m[14]+m[0]*m[6]*m[13]+m[4]*m[1]*m[14]-m[4]*m[2]*m[13]-m[12]*m[1]*m[6]+m[12]*m[2]*m[5];
      inv[3]=-m[1]*m[6]*m[11]+m[1]*m[7]*m[10]+m[5]*m[2]*m[11]-m[5]*m[3]*m[10]-m[9]*m[2]*m[7]+m[9]*m[3]*m[6];
      inv[7]=m[0]*m[6]*m[11]-m[0]*m[7]*m[10]-m[4]*m[2]*m[11]+m[4]*m[3]*m[10]+m[8]*m[2]*m[7]-m[8]*m[3]*m[6];
      inv[11]=-m[0]*m[5]*m[11]+m[0]*m[7]*m[9]+m[4]*m[1]*m[11]-m[4]*m[3]*m[9]-m[8]*m[1]*m[7]+m[8]*m[3]*m[5];
      inv[15]=m[0]*m[5]*m[10]-m[0]*m[6]*m[9]-m[4]*m[1]*m[10]+m[4]*m[2]*m[9]+m[8]*m[1]*m[6]-m[8]*m[2]*m[5];
      let det=m[0]*inv[0]+m[1]*inv[4]+m[2]*inv[8]+m[3]*inv[12]; if(!det) return Mat4.identity();
      det=1/det; for(let i=0;i<16;i++) inv[i]*=det; return inv;
    }
  };
  function rayOBB(ro,rd,cx,cy,cz,hx,hy,hz,yaw) {
    const dx=ro[0]-cx,dy=ro[1]-cy,dz=ro[2]-cz,c=Math.cos(-yaw),s=Math.sin(-yaw);
    const lox=dx*c-dz*s,loy=dy,loz=dx*s+dz*c,ldx=rd[0]*c-rd[2]*s,ldy=rd[1],ldz=rd[0]*s+rd[2]*c;
    let tmin=-1e9,tmax=1e9;
    for (const [o,d,h] of [[lox,ldx,hx],[loy,ldy,hy],[loz,ldz,hz]]) {
      if (Math.abs(d)<1e-7) { if(o<-h||o>h) return null; }
      else { let t1=(-h-o)/d, t2=(h-o)/d; if(t1>t2)[t1,t2]=[t2,t1]; if(t1>tmin)tmin=t1; if(t2<tmax)tmax=t2; if(tmin>tmax||tmax<0) return null; }
    }
    return tmin >= 0 ? tmin : tmax;
  }
  function rayPlaneY(ro, rd, planeY) {
    if (Math.abs(rd[1]) < 1e-6) return null;
    const t = (planeY - ro[1]) / rd[1];
    if (t < 0) return null;
    return [ro[0] + rd[0] * t, planeY, ro[2] + rd[2] * t];
  }
  function isRoomExternal(rm) {
    if (!rm) return false;
    if (typeof rm.isExternal === "boolean") return rm.isExternal;
    return /balcon|terraz|loggi|patio|estern|portic|giardin|cortil/i.test((rm.use || "") + " " + (rm.code || ""));
  }
  // DYNAMIC SHOWER ENCLOSURE DETECTOR (v2.1):
  // Checks each of the 4 local sides (top=-P/2, bottom=+P/2, left=-L/2, right=+L/2) of a shower tray against all walls.
  // Returns { top, bottom, left, right } booleans = true if that side is flush against a wall (so cabin glass is omitted there!).
  function getShowerWallSides(f, walls) {
    const yaw = (f.rotDeg || 0) * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw);
    const toW = (lx, ly) => ({ x: f.x + lx * c - ly * s, y: f.y + lx * s + ly * c });
    const tol = 0.14;
    const isAgainstWall = (lx, ly) => {
      const pt = toW(lx, ly);
      for (const w of walls) {
        const pr = projectPointOnSegment(pt.x, pt.y, w.x1, w.y1, w.x2, w.y2);
        if (pr.dist <= tol) return true;
      }
      return false;
    };
    return {
      top: isAgainstWall(0, -f.P / 2),
      bottom: isAgainstWall(0, f.P / 2),
      left: isAgainstWall(-f.L / 2, 0),
      right: isAgainstWall(f.L / 2, 0)
    };
  }
  // Prefer a complete unbranched contour. A corner behind a return wall
  // is invisible from the click point. Keep the ray fallback for networks.
  function closedRing(walls){
    if(walls.length>512)return null;
    const nodes=new Map();
    function node(x,y){
      const k=Math.round(x*1000)+','+Math.round(y*1000);
      if(!nodes.has(k))nodes.set(k,{x,y,near:[]});
      return nodes.get(k);
    }
    for(const w of walls){
      const a=node(w.x1,w.y1),b=node(w.x2,w.y2);
      if(a===b)return null;
      a.near.push(b);b.near.push(a);
    }
    if(nodes.size!==walls.length||[...nodes.values()].some(n=>n.near.length!==2))return null;
    const start=nodes.values().next().value,poly=[];
    let prev=null,cur=start;
    do{
      poly.push({x:cur.x,y:cur.y});
      const next=cur.near[0]===prev?cur.near[1]:cur.near[0];
      prev=cur;cur=next;
    }while(cur!==start&&poly.length<nodes.size);
    if(cur!==start||poly.length!==nodes.size||!simpleContour(poly))return null;
    const signed=poly.reduce((z,a,i)=>{const b=poly[(i+1)%poly.length];return z+a.x*b.y-b.x*a.y},0);
    return signed<0?poly.reverse():poly;
  }
  function simpleContour(poly){
    const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const n=poly.length;
    for(let i=0;i<n;i++){
      const a=poly[i],b=poly[(i+1)%n];
      if(dist2D(a,b)<.0001)return false;
      for(let j=i+2;j<n;j++){
        if(i===0&&j===n-1)continue;
        const c=poly[j],d=poly[(j+1)%n];
        if(Math.max(a.x,b.x)<Math.min(c.x,d.x)||Math.max(c.x,d.x)<Math.min(a.x,b.x)||
           Math.max(a.y,b.y)<Math.min(c.y,d.y)||Math.max(c.y,d.y)<Math.min(a.y,b.y))continue;
        if(side(a,b,c)*side(a,b,d)<=0&&side(c,d,a)*side(c,d,b)<=0)return false;
      }
    }
    return true;
  }
  function detectRoomPolygonAt(px, py, walls) {
    if (!walls || walls.length < 3) return null;
    const ring=closedRing(walls);
    if(ring)return pointInPoly(px,py,ring)&&polygonMetrics(ring).area>.20?ring:null;
    const rayHit = (dx, dy) => {
      let best = null;
      for (const w of walls) {
        const wx = w.x2 - w.x1, wy = w.y2 - w.y1;
        const denom = dx * wy - dy * wx;
        if (Math.abs(denom) < 1e-6) continue;
        const t = ((w.x1 - px) * wy - (w.y1 - py) * wx) / denom;
        const u = ((w.x1 - px) * dy - (w.y1 - py) * dx) / denom;
        if (t > 0.02 && u >= -0.02 && u <= 1.02) {
          if (!best || t < best.t) best = { t, w, x: px + dx * t, y: py + dy * t };
        }
      }
      return best;
    };
    const N = 24, hits = [];
    for (let k = 0; k < N; k++) {
      const a = (k * Math.PI * 2) / N;
      const h = rayHit(Math.cos(a), Math.sin(a));
      if (!h) return null;
      hits.push(h);
    }
    const wallSeq = [];
    for (const h of hits) {
      if (!wallSeq.length || wallSeq[wallSeq.length - 1].w.id !== h.w.id) wallSeq.push(h);
    }
    if (wallSeq.length > 1 && wallSeq[0].w.id === wallSeq[wallSeq.length - 1].w.id) wallSeq.pop();
    if (wallSeq.length < 3) return null;
    const poly = [];
    for (let i = 0; i < wallSeq.length; i++) {
      const a = wallSeq[i].w, b = wallSeq[(i + 1) % wallSeq.length].w;
      const hit = lineIntersect(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1, b.x2, b.y2);
      if (hit && Math.hypot(hit.x - px, hit.y - py) < 25) {
        const pt = { x: +hit.x.toFixed(3), y: +hit.y.toFixed(3) };
        if (!poly.length || Math.hypot(pt.x - poly[poly.length - 1].x, pt.y - poly[poly.length - 1].y) > 0.05) poly.push(pt);
      }
    }
    if (poly.length < 3) return null;
    const m = polygonMetrics(poly);
    return m.area > 0.20 ? poly : null;
  }
  // Vani: punti di ancoraggio e quote del contorno, comuni alle due viste.
  function roomAnchor(rm) {
    const poly=rm.poly, m=polygonMetrics(poly);
    const center={x:m.cx,y:m.cy};
    let best=center, clearance=-1;
    function test(x,y){
      if(!pointInPoly(x,y,poly))return;
      let d=Infinity;
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length];
        d=Math.min(d,projectPointOnSegment(x,y,a.x,a.y,b.x,b.y).dist);
      }
      if(d>clearance){best={x,y};clearance=d}
    }
    test(center.x,center.y);
    if(clearance>.32)return best;
    // Scan through the interior, including narrow and concave rooms.
    const ys=[...new Set(poly.map(p=>p.y))].sort((a,b)=>a-b);
    for(let i=1;i<ys.length;i++){
      const y=(ys[i-1]+ys[i])/2,xs=[];
      poly.forEach((a,j)=>{
        const b=poly[(j+1)%poly.length];
        if((a.y>y)!==(b.y>y))xs.push(a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y));
      });
      xs.sort((a,b)=>a-b);
      for(let j=1;j<xs.length;j+=2)test((xs[j-1]+xs[j])/2,y);
    }
    return best;
  }
  function roomDimensions(rm,walls) {
    const pts=rm.poly;
    const sign=Math.sign(pts.reduce((s,p,i)=>{
      const q=pts[(i+1)%pts.length];return s+p.x*q.y-q.x*p.y;
    },0))||1;
    const sides=pts.map((a,i)=>{
      const b=pts[(i+1)%pts.length],len=dist2D(a,b)||1e-8;
      const ux=(b.x-a.x)/len,uy=(b.y-a.y)/len,nx=-uy*sign,ny=ux*sign;
      const at=(x,y)=>(x-a.x)*ux+(y-a.y)*uy;
      const matches=[];
      for(const w of walls){
        const s=at(w.x1,w.y1),t=at(w.x2,w.y2);
        const lo=Math.max(0,Math.min(s,t)),hi=Math.min(len,Math.max(s,t));
        if(hi-lo<.025||Math.abs((w.x2-w.x1)*nx+(w.y2-w.y1)*ny)>.02)continue;
        const d=(w.x1-a.x)*nx+(w.y1-a.y)*ny;
        const off=getWallOffsets(w),v=wallVec(w),dir=v.nx*nx+v.ny*ny;
        const face=d+Math.max(off.dIn*dir,off.dOut*dir);
        if(Math.abs(face)>.04&&(rm.isTrueInner||Math.abs(d)>.035))continue;
        matches.push({w,lo,hi,face});
      }
      matches.sort((p,q)=>Math.abs(p.face)-Math.abs(q.face)||q.hi-q.lo-(p.hi-p.lo));
      const shift=rm.isTrueInner?0:Math.max(0,matches[0]?.face||0);
      return {a:{x:a.x+nx*shift,y:a.y+ny*shift},ux,uy,nx,ny,matches};
    });
    const corners=sides.map(({a,ux,uy},i)=>{
      const {a:b,ux:v,uy:t}=sides[(i+sides.length-1)%sides.length];
      const p=lineIntersect(a.x,a.y,a.x+ux,a.y+uy,b.x,b.y,b.x+v,b.y+t);
      return p&&dist2D(p,a)<1?p:a;
    });
    return sides.map((s,i)=>{
      const a=corners[i],b=corners[(i+1)%sides.length];
      return {...s,a,b,len:dist2D(a,b)};
    }).filter(e=>e.len>.025);
  }
  function editableEdge(e,walls){
    const hits=e.matches.filter(({w})=>{
      const cs=getWallClearSpan(w,walls);
      if(Math.abs(cs.clearLen-e.len)>.0049)return false;
      const t=(x,y)=>(x-e.a.x)*e.ux+(y-e.a.y)*e.uy;
      const a=t(cs.x1,cs.y1),b=t(cs.x2,cs.y2);
      return Math.abs(Math.min(a,b))<.018&&Math.abs(Math.max(a,b)-e.len)<.018;
    });
    return hits.length===1?hits[0].w:null;
  }
  // Nearest usable stretch of masonry to the centre, in metres along the wall.
  function wallCardPosition(w,ops,lo,hi){
    let start=lo,best=null,score=Infinity;
    function consider(end){
      if(end-start<.16)return;
      const mid=(lo+hi)/2,p=clamp(mid,start+Math.min(.24,(end-start)/2),end-Math.min(.24,(end-start)/2));
      const cost=Math.abs(p-mid)+Math.max(0,.48-(end-start));
      if(cost<score){score=cost;best=p}
    }
    for(const o of ops.filter(o=>o.hostWallId===w.id).sort((a,b)=>a.distanceFromStart-b.distanceFromStart)){
      consider(Math.min(hi,o.distanceFromStart));
      start=Math.max(start,o.distanceFromStart+o.width);
    }
    consider(hi);return best;
  }
  function computeRoomNetArea(rm, walls, columns) {
    const m = polygonMetrics(rm && rm.poly);
    if (!rm || !rm.poly || rm.poly.length < 3) return { grossArea: 0, netArea: 0, deductedArea: 0, perim: 0, cx: 0, cy: 0 };
    let deduct = 0;
    const pts = rm.poly;
    // Subtract half-thickness of internal partition walls sharing room edges (and full thickness if partition runs inside)
    for (const w of (walls || [])) {
      if (w.wallType !== "partition") continue;
      const wLen = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
      if (wLen < 0.05) continue;
      let sharedEdgeLen = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const eLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (eLen < 0.05) continue;
        const p1 = projectPointOnSegment(w.x1, w.y1, a.x, a.y, b.x, b.y);
        const p2 = projectPointOnSegment(w.x2, w.y2, a.x, a.y, b.x, b.y);
        if (p1.dist < 0.08 && p2.dist < 0.08) {
          sharedEdgeLen += Math.abs(p2.t - p1.t) * eLen;
        } else {
          const q1 = projectPointOnSegment(a.x, a.y, w.x1, w.y1, w.x2, w.y2);
          const q2 = projectPointOnSegment(b.x, b.y, w.x1, w.y1, w.x2, w.y2);
          if (q1.dist < 0.08 && q2.dist < 0.08) sharedEdgeLen += eLen;
        }
      }
      if (sharedEdgeLen > 0.05) {
        // Conta soltanto la parte dello spessore che cade nel vano.
        const {v,off}=getWallFaces(w);
        const mx=(w.x1+w.x2)/2,my=(w.y1+w.y2)/2;
        if(!rm.isTrueInner)for(const d of [off.dIn,off.dOut]){
          if(d&&pointInPoly(mx+v.nx*d/2,my+v.ny*d/2,pts)) deduct+=sharedEdgeLen*Math.abs(d);
        }
      } else {
        // Check if partition midpoint lies strictly inside the room polygon
        const mx = (w.x1 + w.x2) / 2, my = (w.y1 + w.y2) / 2;
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          if (((pts[i].y > my) !== (pts[j].y > my)) && (mx < (pts[j].x - pts[i].x) * (my - pts[i].y) / ((pts[j].y - pts[i].y) || 1e-9) + pts[i].x)) inside = !inside;
        }
        if (inside) deduct += wLen * w.thickness;
      }
    }
    // Subtract columns/pillars inside the room polygon
    for (const c of (columns || [])) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        if (((pts[i].y > c.y) !== (pts[j].y > c.y)) && (c.x < (pts[j].x - pts[i].x) * (c.y - pts[i].y) / ((pts[j].y - pts[i].y) || 1e-9) + pts[i].x)) inside = !inside;
      }
      if (inside) deduct += (c.kind === "column_round" ? Math.PI * Math.pow((c.L || 0.3) / 2, 2) : (c.L || 0.3) * (c.P || 0.3));
    }
    const netArea = Math.max(0.05, +(m.area - deduct).toFixed(6));
    return { grossArea: +m.area.toFixed(6), netArea, deductedArea: +deduct.toFixed(6), perim: m.perim, cx: m.cx, cy: m.cy };
  }
  // Computes clear internal wall-to-wall span (luce netta interna) trimming any perpendicular wall thickness encroaching on start/end
  function getWallClearSpan(w, allWalls) {
    const v = wallVec(w);
    let startTrim = 0, endTrim = 0;
    const eps = 0.08;
    for (const o of (allWalls || [])) {
      if (o.id === w.id) continue;
      // The façade return starts at the old inside corner. Its thickness grows
      // into the exterior reveal, outside the adjacent room's clear span.
      if (o.facadeReturn && w.wallType==='external') {
        // On the opposite side the new mitre can end on the second face
        // of a partition. Use the actual meeting point, not its thickness.
        const ov=wallVec(o);
        if(Math.abs(ov.ux*v.ux+ov.uy*v.uy)<.002){
          for(const k of [1,2]){
            const p=projectPointOnSegment(o['x'+k],o['y'+k],w.x1,w.y1,w.x2,w.y2);
            if(p.dist>.003)continue;
            const a=p.t*v.len,b=(1-p.t)*v.len;
            if(a<.155 && a<b)startTrim=Math.max(startTrim,a);
            if(b<.155 && b<a)endTrim=Math.max(endTrim,b);
          }
        }
        continue;
      }
      if (w.facadeReturn && o.wallType==='external') continue;
      const ov = wallVec(o);
      // Only consider roughly perpendicular walls
      if (Math.abs(v.ux * ov.ux + v.uy * ov.uy) > 0.35) continue;
      const off=getWallOffsets(o),dir=ov.nx*v.ux+ov.ny*v.uy;
      const enc1=off.dIn/dir,enc2=off.dOut/dir;
      const pr1 = projectPointOnSegment(w.x1, w.y1, o.x1, o.y1, o.x2, o.y2);
      if (pr1.dist < eps) {
        const enc = Math.max(enc1,enc2);
        if (enc > 0.01 && enc < v.len - 0.15) startTrim = Math.max(startTrim, enc);
      }
      const pr2 = projectPointOnSegment(w.x2, w.y2, o.x1, o.y1, o.x2, o.y2);
      if (pr2.dist < eps) {
        const enc = -Math.min(enc1,enc2);
        if (enc > 0.01 && enc < v.len - 0.15) endTrim = Math.max(endTrim, enc);
      }
    }
    const origin=getWallFaces(w).in1;
    const clearLen = Math.max(0.05, v.len - startTrim - endTrim);
    return {
      startTrim, endTrim, clearLen,
      x1: origin.x + v.ux * startTrim, y1: origin.y + v.uy * startTrim,
      x2: origin.x + v.ux * (v.len - endTrim), y2: origin.y + v.uy * (v.len - endTrim)
    };
  }
  function getWallMountedOffset(wall, side = 1, margin = 0.08) {
    if (!wall) return 0;
    const off = getWallOffsets(wall);
    const s = (side || 1) < 0 ? -1 : 1;
    return s < 0 ? (off.dOut - off.sIn * margin) : (off.dIn + off.sIn * margin);
  }
  function pointInPoly(px, py, poly) {
    if (!poly || poly.length < 3) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
      if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }
  function autoNumberDuplicateRooms(rooms) {
    if (!Array.isArray(rooms)) return;
    const baseOf = (u) => String(u || "Locale").trim().replace(/\s+\d{1,2}$/, "").trim();
    const groups = new Map();
    for (const rm of rooms) {
      const b = baseOf(rm.use);
      const key = b.toLowerCase();
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ rm, base: b });
    }
    for (const items of groups.values()) {
      if (items.length >= 2) {
        items.forEach((it, idx) => { it.rm.use = `${it.base} ${String(idx + 1).padStart(2, "0")}`; });
      }
    }
  }
  function isRoomAccessory(rm) {
    if (!rm) return false;
    return /bagn|disimpegn|ripostigl|ingress|corridoi|lavander|antibagn|cantin|garage|box|w\.?c\.?/i.test((rm.use || "") + " " + (rm.code || ""));
  }
  function cardinalFromNormal(nx, ny, northDeg = 0) {
    // Plan coordinates: +Y is Top (0° when northDeg=0), +X is Right (90° E)
    // Outward vector compass angle relative to True North:
    const planAz = ((Math.atan2(nx, ny) * 180 / Math.PI) % 360 + 360) % 360;
    const az = ((planAz - (northDeg || 0)) % 360 + 360) % 360;
    const dirs = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
    return { code: dirs[Math.round(az / 45) % 8], azimutDeg: Math.round(az) };
  }
  function openingMode(o){
    if(o.isFixed)return "fisso";
    if(o.openMode)return o.openMode;
    if(o.kind==="french_door"&&["battente","scorrevole"].includes(o.doorType))return o.doorType;
    return "non_specificato";
  }
  function computeRoomRAI(rm, walls, openings, rooms, globalRatio = 8, glassFactor = 1.0, opts = {}) {
    const m = computeRoomNetArea(rm, walls, []);
    const isExt = isRoomExternal(rm);
    const isAcc = !isExt && isRoomAccessory(rm);
    const ratio = (rm && rm.raiRatio && [8, 10, 12, 16].includes(rm.raiRatio)) ? rm.raiRatio : (globalRatio || 8);
    const normRef = (opts && opts.normRef) || (rm && rm.raiNormRef) || "D.M. 5/7/1975 (rif. residenziale — verificare regolamento edilizio locale)";
    const disclaimer = "Confronto geometrico speditivo: non deduce il fattore medio di luce diurna (FLDm) e non costituisce attestazione di agibilità.";
    if (isExt) {
      return {
        status: "ext", criteriaStatus: "not_applicable", label: "Esterno (N/A)",
        glazedArea: 0, illuminatingArea: 0, openableArea: 0, reqArea: 0, delta: 0,
        illuminatingDeficit: 0, openableDeficit: 0, illuminatingOk: true, openableOk: true,
        ratio, effDenom: 0, winCodes: [], minAreaNote: "", normRef, disclaimer, extraChecks: []
      };
    }
    const winCodes = [], extraChecks = [];
    let illuminatingArea = 0, openableArea = 0, hasMissingOpenData = false;
    const pts = (rm && rm.poly) || [];
    for (const op of (openings || [])) {
      if (op.kind !== "window" && op.kind !== "french_door") continue;
      const w = (walls || []).find(x => x.id === op.hostWallId);
      if (!w) continue;
      const v = wallVec(w), midA = op.distanceFromStart + op.width / 2;
      const ox = getWallFaces(w).in1.x + v.ux * midA, oy = getWallFaces(w).in1.y + v.uy * midA;
      let touchesRm = false;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (projectPointOnSegment(ox, oy, a.x, a.y, b.x, b.y).dist < 0.14) { touchesRm = true; break; }
      }
      if (!touchesRm) continue;
      const pPlus = { x: ox + v.nx * 0.45, y: oy + v.ny * 0.45 };
      const pMinus = { x: ox - v.nx * 0.45, y: oy - v.ny * 0.45 };
      const inOtherIntPlus = (rooms || []).some(r => r.id !== rm.id && !isRoomExternal(r) && r.poly && pointInPoly(pPlus.x, pPlus.y, r.poly));
      const inOtherIntMinus = (rooms || []).some(r => r.id !== rm.id && !isRoomExternal(r) && r.poly && pointInPoly(pMinus.x, pMinus.y, r.poly));
      const inThisPlus = pointInPoly(pPlus.x, pPlus.y, pts);
      const inThisMinus = pointInPoly(pMinus.x, pMinus.y, pts);
      if ((inThisPlus && inOtherIntMinus) || (inThisMinus && inOtherIntPlus) || (inOtherIntPlus && inOtherIntMinus)) continue;

      const grossOpArea = (Number(op.width) || 0) * (Number(op.height) || 0);
      const opGlassFactor = (Number.isFinite(Number(op.glassFactor)) && Number(op.glassFactor) > 0) ? Number(op.glassFactor) : (glassFactor || 1.0);
      const illumA = grossOpArea * opGlassFactor;
      const mode=openingMode(op), isFixed=mode==="fisso", isSliding=mode==="scorrevole", isPartial=mode==="parziale";
      const isOpenUnspecified=mode==="non_specificato";
      const explicitRatio=op.openableRatio!=null&&op.openableRatio!==""&&Number.isFinite(Number(op.openableRatio));
      const openRatio=isFixed||isOpenUnspecified?0:explicitRatio?Utils.clamp(Number(op.openableRatio),0,1):(isSliding||isPartial) ? .5 : 1;
      const openA=grossOpArea*opGlassFactor*openRatio;
      if(op.verifiedState!=="measured"||isOpenUnspecified||(isPartial&&!explicitRatio))hasMissingOpenData=true;
      if (isFixed) extraChecks.push(`${op.code}: vetro fisso (illumina, non ventila)`);
      if (isSliding) extraChecks.push(`${op.code}: scorrevole (apribile 50%)`);
      if (isPartial) extraChecks.push(`${op.code}: apertura parziale (${Math.round(openRatio * 100)}%)`);
      if (isOpenUnspecified) extraChecks.push(`${op.code}: apribilità non specificata (non assunta al 100%)`);
      if (op.hasObstacle || op.deepLoggia) extraChecks.push(`${op.code}: ostacolo/affaccio profondo da verificare`);

      illuminatingArea += illumA;
      openableArea += openA;
      winCodes.push(op.code);
    }

    const reqArea = m.netArea / ratio;
    const illuminatingDeficit = Math.max(0, +(reqArea - illuminatingArea).toFixed(4));
    const openableDeficit = Math.max(0, +(reqArea - openableArea).toFixed(4));
    const illuminatingOk = illuminatingArea >= reqArea;
    const openableOk = openableArea >= reqArea;
    const bothOk = illuminatingOk && openableOk;
    const delta = +(Math.min(illuminatingArea, openableArea) - reqArea).toFixed(3);
    const effDenom = illuminatingArea > 0.001 ? +(m.netArea / illuminatingArea).toFixed(1) : 0;

    let minAreaNote = "";
    const uLow = (rm.use || "").toLowerCase();
    if (/camer|letto/.test(uLow)) minAreaNote = m.netArea >= 14 ? "Doppia ≥14 m²" : (m.netArea >= 9 ? "Singola ≥9 m²" : "Sotto soglia 9 m²");
    else if (/soggiorn|pranzo/.test(uLow)) minAreaNote = m.netArea >= 14 ? "Soggiorno ≥14 m²" : "Sotto soglia 14 m²";
    if (rm && rm.derogaNote) extraChecks.push(`Deroga/nota: ${rm.derogaNote}`);

    const status = isAcc ? "acc" : hasMissingOpenData ? "pending" : (bothOk ? "ok" : "ko");
    const criteriaStatus = isAcc ? "not_applicable" : (hasMissingOpenData ? "needs_verification" : status);
    let label;
    if (isAcc) label = "Accessorio (criterio 1/8 N/A)";
    else if (bothOk) label = `Geom. ≥ 1/${ratio} (1/${effDenom})`;
    else if (illuminatingOk && !openableOk) label = `NO Aria (−${openableDeficit.toFixed(2)} m²)`;
    else if (!illuminatingOk && openableOk) label = `NO Luce (−${illuminatingDeficit.toFixed(2)} m²)`;
    else label = `NO Luce/Aria (−${Math.max(illuminatingDeficit, openableDeficit).toFixed(2)} m²)`;

    if(status==="pending")label="Preliminare · infissi da verificare · "+label;
    return {
      status, criteriaStatus, label,
      glazedArea: +illuminatingArea.toFixed(3),
      illuminatingArea: +illuminatingArea.toFixed(3),
      openableArea: +openableArea.toFixed(3),
      reqArea: +reqArea.toFixed(3),
      delta,
      illuminatingDeficit: +illuminatingDeficit.toFixed(3),
      openableDeficit: +openableDeficit.toFixed(3),
      illuminatingOk, openableOk,
      ratio, effDenom, winCodes, minAreaNote, normRef, disclaimer, extraChecks,
      hasMissingOpenData
    };
  }

  function estimateWallUValue(w) {
    if (!w) return { u: 1.15, note: "Stimata", source: "estimated" };
    if (w.wallType === "parapet") return { u: 0.0, note: "Parapetto esterno", source: "na" };
    if (Number.isFinite(Number(w.uDeclared)) && Number(w.uDeclared) > 0) {
      return { u: +Number(w.uDeclared).toFixed(2), note: "Trasmittanza dichiarata", source: "declared" };
    }
    const rSurf = w.wallType === "partition" ? 0.26 : 0.17;
    const th = Math.max(0.05, Number(w.thickness) || 0.30);
    if (Array.isArray(w.layers) && w.layers.length) {
      let rSum = rSurf, thSum = 0;
      for (const ly of w.layers) {
        let s = Number(ly && ly.thickness) || 0;
        const lam = Number(ly && ly.lambda) || 0;
        if (s > 1.5) s = s / 100;
        if (s > 0 && lam > 0) { rSum += s / lam; thSum += s; }
      }
      if (thSum > 0) {
        const mismatch = Math.abs(thSum - th) > 0.0005;
        return {
          u: +(1 / rSum).toFixed(2),
          note: mismatch ? `Stratigrafia (${(thSum*100).toFixed(0)} cm ≠ ${(th*100).toFixed(0)} cm)` : "Stratigrafia multistrato",
          source: "layers", layersThickness: +thSum.toFixed(3), thicknessMismatch: mismatch
        };
      }
    }
    if (w.wallType === "boundary") {
      const tb = w.thermalBoundary || "unknown";
      const tbLbl = tb === "exterior" ? "verso esterno" : (tb === "ground" ? "contro terra" : (tb === "heated_adjacent" ? "verso vano riscaldato" : (tb === "unheated_adjacent" ? "verso vano non riscaldato" : "condizione termica ignota")));
      return { u: 1.10, note: `Muro di confine (${tbLbl} • stima convenzionale)`, source: "assumed" };
    }
    const stratRaw = String(w.stratigraphy || "").trim();
    const pairMatches = stratRaw.match(/\d+(?:[.,]\d+)?\s*\/\s*\d+(?:[.,]\d+)?/g);
    if (pairMatches && pairMatches.length) {
      let rSum = rSurf, thSum = 0;
      for (const tok of pairMatches) {
        const parts = tok.split("/");
        let s = parseFloat(parts[0].replace(",", "."));
        const lam = parseFloat(parts[1].replace(",", "."));
        if (s > 1.5) s = s / 100;
        if (s > 0 && lam > 0) { rSum += s / lam; thSum += s; }
      }
      if (thSum > 0) {
        const mismatch = Math.abs(thSum - th) > 0.0005;
        return {
          u: +(1 / rSum).toFixed(2),
          note: mismatch ? `Multistrato (${(thSum*100).toFixed(0)} cm ≠ ${(th*100).toFixed(0)} cm)` : "Multistrato calcolato",
          source: "stratigraphy_formula", layersThickness: +thSum.toFixed(3), thicknessMismatch: mismatch
        };
      }
    }
    const strat = stratRaw.toLowerCase();
    if (w.wallType === "partition") {
      if (/cartongess|lana|isolat/.test(strat)) return { u: 0.75, note: "Tramezzo isolato (stima)", source: "estimated" };
      return { u: +(1 / (0.26 + th / 0.36)).toFixed(2), note: "Tramezzo interno (stima)", source: "estimated" };
    }
    if (/cappott|xps|eps|lana|isolat|sugher|poliuret/.test(strat)) {
      const rIns = th >= 0.36 ? 3.2 : 2.3;
      return { u: +(1 / (0.17 + th / 0.45 + rIns)).toFixed(2), note: "Isolata / Cappotto (stima)", source: "estimated" };
    }
    if (/poroton|termolater|blocchi/.test(strat)) return { u: +(1 / (0.17 + th / 0.24)).toFixed(2), note: "Laterizio termico (stima)", source: "estimated" };
    if (/cassett|camera/.test(strat)) return { u: +(1 / (0.17 + 0.18 + th / 0.42)).toFixed(2), note: "A cassetta (stima)", source: "estimated" };
    if (/pietra|tufo|cls|calcestruz/.test(strat)) return { u: +(1 / (0.17 + th / 1.40)).toFixed(2), note: "Pietra / Cls (stima)", source: "estimated" };
    return { u: +(1 / (0.17 + th / 0.45)).toFixed(2), note: "Muratura standard (stima)", source: "estimated" };
  }

  function estimateOpeningUw(op) {
    if (!op) return { uw: 0, thermalBridge: false, note: "", source: "na" };
    if (op.kind === "aperture") return { uw: 0, thermalBridge: false, note: "Varco libero", source: "na" };
    const hasBox = !!op.hasShutterBox;
    const boxDelta = hasBox ? (Number(op.shutterBoxU) > 0 ? 0 : 0.35) : 0;
    const shutterBoxComponent = hasBox ? { present: true, uBox: Number(op.shutterBoxU) > 0 ? +Number(op.shutterBoxU).toFixed(2) : null, indicativeDelta: 0.35 } : null;
    if (Number.isFinite(Number(op.uwDeclared)) && Number(op.uwDeclared) > 0) {
      const uw = +Number(op.uwDeclared).toFixed(2);
      return { uw, uwWithBox: +(uw + boxDelta).toFixed(2), thermalBridge: hasBox, shutterBox: shutterBoxComponent, source: "declared", note: hasBox ? "Dichiarata (cassonetto separato)" : "Uw dichiarata" };
    }
    const ug = Number(op.ug), uf = Number(op.uf);
    if (Number.isFinite(ug) && ug > 0 && (op.kind === "window" || op.kind === "french_door")) {
      const w = Number(op.width) || 1.20, h = Number(op.height) || 1.40;
      const totA = Math.max(0.10, w * h);
      const ag = (Number.isFinite(Number(op.ag)) && Number(op.ag) > 0) ? Number(op.ag) : +(totA * 0.70).toFixed(3);
      const af = (Number.isFinite(Number(op.af)) && Number(op.af) > 0) ? Number(op.af) : Math.max(0.05, +(totA - ag).toFixed(3));
      const ufEff = (Number.isFinite(uf) && uf > 0) ? uf : 2.20;
      const lg = (Number.isFinite(Number(op.lg)) && Number(op.lg) > 0) ? Number(op.lg) : +(2 * (Math.max(0.2, w - 0.16) + Math.max(0.2, h - 0.16))).toFixed(3);
      const psi = (op.psi !== undefined && Number.isFinite(Number(op.psi))) ? Number(op.psi) : 0.06;
      const uw = +(((ag * ug) + (af * ufEff) + (lg * psi)) / (ag + af)).toFixed(2);
      return {
        uw, uwWithBox: +(uw + boxDelta).toFixed(2), thermalBridge: hasBox, shutterBox: shutterBoxComponent,
        source: "iso_10077_1", note: hasBox ? "Calcolata EN ISO 10077-1 (cassonetto componente separato)" : "Calcolata EN ISO 10077-1"
      };
    }
    if ((op.kind === "window" || op.kind === "french_door") && (op.frameMat || op.glassType)) {
      const FM_UF = { pvc: 1.30, legno: 1.80, alluminio: 2.20 };
      const FM_LBL = { pvc: "PVC", legno: "Legno", alluminio: "Alluminio TT" };
      const GT_UG = { singolo: 5.70, doppio: 1.40, triplo: 0.80 };
      const GT_LBL = { singolo: "Vetro Singolo", doppio: "Doppio Vetro", triplo: "Triplo Vetro" };
      const fKey = op.frameMat || "pvc", gKey = op.glassType || "doppio";
      const ufStd = FM_UF[fKey] || 1.30, ugStd = GT_UG[gKey] || 1.40;
      const wM = Number(op.width) || 1.20, hM = Number(op.height) || 1.40;
      const totA = Math.max(0.10, wM * hM);
      const ag = totA * 0.72, af = totA - ag;
      const lg = 2 * (Math.max(0.2, wM - 0.16) + Math.max(0.2, hM - 0.16));
      const psiStd = gKey === "singolo" ? 0.04 : (gKey === "triplo" ? 0.05 : 0.06);
      const uwStd = +(((ag * ugStd) + (af * ufStd) + (lg * psiStd)) / totA).toFixed(2);
      const boxStr = hasBox ? (op.shutterBoxType === "filo_muro" ? " + cassonetto filo muro" : " + cassonetto sporgente") : "";
      return {
        uw: uwStd, uwWithBox: +(uwStd + boxDelta).toFixed(2), thermalBridge: hasBox, shutterBox: shutterBoxComponent,
        source: "iso_10077_1_std", frameMat: fKey, glassType: gKey, uf: ufStd, ug: ugStd,
        note: `${FM_LBL[fKey]} + ${GT_LBL[gKey]}${boxStr}`
      };
    }
    const base = op.kind === "door" ? (op.isEntrance ? 2.20 : 2.60) : (op.kind === "french_door" ? 1.85 : 1.75);
    const uwWithBox = hasBox ? +(base + 0.35).toFixed(2) : base;
    return {
      uw: +base.toFixed(2), uwWithBox, thermalBridge: hasBox, shutterBox: shutterBoxComponent, source: "estimated",
      note: hasBox ? "Stima tipologica + cassonetto separato (+0,35 ind.)" : (op.kind === "door" ? (op.isEntrance ? "Ingresso cieco (stima)" : "Porta interna (stima)") : "Doppio vetro std (stima)")
    };
  }

  function computeRoomHVAC(rm, walls, electrical, site = {}, columns = []) {
    const isExt = isRoomExternal(rm);
    const m = computeRoomNetArea(rm, walls, columns || []);
    const hInfo = getRoomEffectiveHeight(rm, 2.70);
    const vol = isExt ? 0 : +(m.netArea * hInfo.hm).toFixed(2);
    if (isExt || vol < 0.5) {
      return {
        status: "ext", vol: 0, reqBtuCool: 0, reqKwCool: 0, reqBtuHeat: 0, reqKwHeat: 0,
        instBtuCool: null, instKwCool: null, instBtuHeat: null, instKwHeat: null,
        ratedKwCool: null, ratedKwHeat: null, availableKwCool: null, availableKwHeat: null,
        hasMissingPowerData: false, units: [], label: "Esterno (N/A)",
        basisNote: "Locale esterno non climatizzato"
      };
    }
    const zona = String((site && site.zona) || "E").toUpperCase();
    const kCoolBtu = (hInfo.isAttic || ["A", "B", "C"].includes(zona)) ? 132 : 120;
    const reqBtuCool = Math.round(vol * kCoolBtu);
    const reqKwCool = +(reqBtuCool / 3412).toFixed(2);
    const kHeatW = ({ A: 30, B: 30, C: 35, D: 40, E: 45, F: 55 })[zona] || 45;
    const reqKwHeat = +((vol * kHeatW) / 1000).toFixed(2);
    const reqBtuHeat = Math.round(reqKwHeat * 3412);

    let sumCoolKw = 0, hasCoolData = false, sumHeatKw = 0, hasHeatData = false;
    let hasMissingPowerData = false;
    const units = [];
    for (const el of (electrical || [])) {
      if (el.kind !== "ac_split" && el.kind !== "fancoil") continue;
      let ux = el.x || 0, uy = el.y || 0;
      if (el.hostWallId) {
        const w = (walls || []).find(x => x.id === el.hostWallId);
        if (w) {
          const wv = wallVec(w);
          const off = getWallMountedOffset(w, el.side, 0.30);
          ux = w.x1 + wv.ux * (el.distanceFromStart || 0) + wv.nx * off;
          uy = w.y1 + wv.uy * (el.distanceFromStart || 0) + wv.ny * off;
        }
      }
      if (!rm.poly || !pointInPoly(ux, uy, rm.poly)) continue;
      const mode = el.hvacMode || "both";
      const isCatalogDef = (el.powerSource === "catalog_default" || el.powerSource === "missing");
      const rawBtu = (!isCatalogDef && Number(el.btu) > 0) ? Number(el.btu) : null;
      const rawKw = (!isCatalogDef && el.kw !== undefined && el.kw !== "" && Number(el.kw) > 0) ? Number(el.kw) : null;
      const kwC = (!isCatalogDef && Number(el.kwCool) > 0) ? Number(el.kwCool) : (rawKw !== null ? rawKw : (rawBtu !== null ? +(rawBtu / 3412).toFixed(2) : null));
      const kwH = (!isCatalogDef && Number(el.kwHeat) > 0) ? Number(el.kwHeat) : null;
      const availC = Number(el.availableKwCool) > 0 ? Number(el.availableKwCool) : kwC;
      const availH = Number(el.availableKwHeat) > 0 ? Number(el.availableKwHeat) : kwH;

      if ((mode === "cool" || mode === "both") && kwC !== null) { sumCoolKw += availC; hasCoolData = true; }
      else if (mode === "cool" || mode === "both") { hasMissingPowerData = true; }
      if ((mode === "heat" || mode === "both") && kwH !== null) { sumHeatKw += availH; hasHeatData = true; }
      else if (mode === "heat" || mode === "both") { hasMissingPowerData = true; }

      units.push({
        label: el.label, kind: el.kind, mode,
        btu: rawBtu, ratedKwCool: kwC, ratedKwHeat: kwH,
        availableKwCool: availC, availableKwHeat: availH,
        dataState: (kwC !== null || kwH !== null) ? "declared" : "ND"
      });
    }

    const instKwCool = hasCoolData ? +sumCoolKw.toFixed(2) : null;
    const instBtuCool = hasCoolData ? Math.round(sumCoolKw * 3412) : null;
    const instKwHeat = hasHeatData ? +sumHeatKw.toFixed(2) : null;
    const instBtuHeat = hasHeatData ? Math.round(sumHeatKw * 3412) : null;

    let status = "none", label = "Nessun terminale";
    if (units.length) {
      if (!hasCoolData && !hasHeatData) {
        status = "missing_data";
        label = "ND (dati targa mancanti)";
      } else {
        const belowCool = hasCoolData && instKwCool < reqKwCool;
        const belowHeat = hasHeatData && instKwHeat < reqKwHeat;
        if (belowCool || belowHeat) {
          status = "ko";
          const parts = [];
          if (belowCool) parts.push(`Raffr. −${(reqKwCool - instKwCool).toFixed(2)} kW_f`);
          if (belowHeat) parts.push(`Risc. −${(reqKwHeat - instKwHeat).toFixed(2)} kW_t`);
          label = `⚠️ Sotto ipotesi vol. (${parts.join(" / ")})`;
        } else if (hasMissingPowerData) {
          status = "needs_verification";
          label = "Parziale (alcuni dati targa ND — da verificare)";
        } else {
          status = "preliminary";
          label = "Ipotesi vol. coperta (verifica L.10 / EN 12831 richiesta)";
        }
      }
    }
    if (!site || !/^[A-F]$/.test(site.zona || "")) return {
      status:"missing_site", label:"Imposta la località", basisNote:"Zona climatica non impostata", vol, units,
      reqBtuCool:null, reqKwCool:null, reqBtuHeat:null, reqKwHeat:null,
      instBtuCool, instKwCool, instBtuHeat, instKwHeat, hasMissingPowerData,
      ratedKwCool:instKwCool, ratedKwHeat:instKwHeat, availableKwCool:instKwCool, availableKwHeat:instKwHeat
    };
    return {
      status, vol, zona, kCoolBtu, kHeatW,
      reqBtuCool, reqKwCool, reqBtuHeat, reqKwHeat,
      instBtuCool, instKwCool, instBtuHeat, instKwHeat,
      ratedKwCool: instKwCool, ratedKwHeat: instKwHeat,
      availableKwCool: instKwCool, availableKwHeat: instKwHeat,
      hasMissingPowerData, units, label,
      basisNote: "Coefficienti volumetrici orientativi (kW frigoriferi/termici ≠ kW elettrici). Non sostituisce calcolo UNI EN 12831 / Legge 10."
    };
  }

  // Reuse the two faces for all four directions and successive objects.
  // Walls can be edited in place, so array identity alone is insufficient.
  const measurementFaces=new WeakMap();
  function measurementSegments(walls){
    const key=JSON.stringify(walls.map(w=>[w.id,w.x1,w.y1,w.x2,w.y2,w.innerSide,w.thickness,
      w.referenceLine,w.parentWallCode,w.wallType,w.facadeReturn]));
    const hit=measurementFaces.get(walls);
    if(hit?.key===key)return hit.segments;
    const segments=walls.flatMap(w=>{
      const m=computeWallMiter(w,walls);
      return [[m.in1,m.in2],[m.ext1,m.ext2]];
    });
    measurementFaces.set(walls,{key,segments});
    return segments;
  }

  // Local inward normals keep reflex corners on the room side. Use the
  // original outline for very narrow rooms where a 12 mm inset folds back.
  function thermalFootprint(poly){
    const n=poly.length;
    const turn=poly.reduce((z,a,i)=>{const b=poly[(i+1)%n];return z+a.x*b.y-b.x*a.y},0)<0?-1:1;
    const normals=poly.map((a,i)=>{
      const b=poly[(i+1)%n],l=dist2D(a,b)||1;
      return {x:turn*(a.y-b.y)/l,y:turn*(b.x-a.x)/l};
    });
    let edge=poly;
    if(n<=512){
      const inset=poly.map((p,i)=>{
        const a=normals[(i+n-1)%n],b=normals[i],f=.012/Math.max(.25,1+a.x*b.x+a.y*b.y);
        return {x:p.x+(a.x+b.x)*f,y:p.y+(a.y+b.y)*f};
      });
      if(inset.every((a,i)=>{
        const j=(i+1)%n,b=inset[j],c=poly[i],d=poly[j];
        return (b.x-a.x)*(d.x-c.x)+(b.y-a.y)*(d.y-c.y)>0&&pointInPoly(a.x,a.y,poly)&&pointInPoly((a.x+b.x)/2,(a.y+b.y)/2,poly);
      })&&simpleContour(inset))edge=inset;
    }
    // A fan about the centroid would cover the void of a U-shaped room.
    // Split horizontal bands at consecutive vertices instead.
    const triangles=[],ys=[...new Set(edge.map(a=>a.y))].sort((a,b)=>a-b);
    if(n>1024)return {edge,triangles};
    for(let k=1;k<ys.length;k++){
      const y=ys[k-1],z=ys[k],mid=(y+z)*.5,hits=[];
      for(let i=0;i<n;i++){
        const a=edge[i],b=edge[(i+1)%n];
        if((a.y>mid)===(b.y>mid))continue;
        const at=v=>a.x+(b.x-a.x)*(v-a.y)/(b.y-a.y);
        hits.push({x:at(mid),lo:{x:at(y),y},hi:{x:at(z),y:z}});
      }
      if(triangles.length+hits.length>8192)return {edge,triangles:[]};
      hits.sort((a,b)=>a.x-b.x);
      for(let i=1;i<hits.length;i+=2){
        const a=hits[i-1],b=hits[i];
        if(b.lo.x-a.lo.x>1e-8)triangles.push([a.lo,b.lo,b.hi]);
        if(b.hi.x-a.hi.x>1e-8)triangles.push([a.lo,b.hi,a.hi]);
      }
    }
    return {edge,triangles};
  }
  function liftStops(sr,levels,host,count,step,gap){
    count=Math.max(1,Math.trunc(count)||1);
    if(sr.liftGroup)return [0]; // One physical element per floor already.
    const at=levels.find(l=>l.f.id===host);
    if(gap>0&&at&&levels.length>1){
      const ids=sr.servedFloorIds;
      const used=Array.isArray(ids)&&ids.length?levels.filter(l=>ids.includes(l.f.id)):
        sr.autoFloors!==false?levels:levels.slice(levels.indexOf(at),levels.indexOf(at)+count);
      if(used.length)return used.map(l=>l.z-at.z);
    }
    return Array.from({length:count},(_,i)=>i*step);
  }
  function computeObjectWallDistances(obj, walls) {
    if (!obj || !Array.isArray(walls) || !walls.length) return [];
    const yaw = (obj.rotDeg || 0) * Math.PI / 180;
    const cs = Math.abs(Math.cos(yaw)), sn = Math.abs(Math.sin(yaw));
    const hx = ((obj.L || 0.30) * cs + (obj.P || 0.30) * sn) * 0.5;
    const hy = ((obj.L || 0.30) * sn + (obj.P || 0.30) * cs) * 0.5;
    const cx = obj.x || 0, cy = obj.y || 0;
    const dirs = [
      { key: "O", dx: -1, dy: 0, sx: cx - hx, sy: cy },
      { key: "E", dx:  1, dy: 0, sx: cx + hx, sy: cy },
      { key: "S", dx:  0, dy: -1, sx: cx, sy: cy - hy },
      { key: "N", dx:  0, dy:  1, sx: cx, sy: cy + hy }
    ];
    const out = [], segments=measurementSegments(walls);
    for (const d of dirs) {
      let best = null;
      for (const [a,b] of segments) {
        const wx = b.x - a.x, wy = b.y - a.y;
        const denom = d.dx * wy - d.dy * wx;
        if (Math.abs(denom) < 1e-6) continue;
        const t = ((a.x - d.sx) * wy - (a.y - d.sy) * wx) / denom;
        const u = ((a.x - d.sx) * d.dy - (a.y - d.sy) * d.dx) / denom;
        if (t >= 0.02 && t <= 12.0 && u >= -0.02 && u <= 1.02) {
          if (!best || t < best.dist) {
            best = { key: d.key, dist: +t.toFixed(3), x1: d.sx, y1: d.sy, x2: +(d.sx + d.dx * t).toFixed(3), y2: +(d.sy + d.dy * t).toFixed(3) };
          }
        }
      }
      if (best && best.dist >= 0.04) out.push(best);
    }
    return out;
  }

  function validateOpeningRule(op, walls, rooms, opts = {}) {
    if (!op || !walls) return { ok: true, severity: "ok", msg: "" };
    const w = walls.find(x => x.id === op.hostWallId);
    if (!w) return { ok: true, severity: "ok", msg: "" };
    if (op.kind === "aperture") return { ok: true, severity: "ok", msg: "Varco libero" };
    const v = wallVec(w), midA = op.distanceFromStart + op.width / 2;
    const mx = getWallFaces(w).in1.x + v.ux * midA, my = getWallFaces(w).in1.y + v.uy * midA;
    const offA = Math.max(0.32, w.thickness + 0.25);
    const p1 = { x: mx + v.nx * offA, y: my + v.ny * offA };
    const p2 = { x: mx - v.nx * offA, y: my - v.ny * offA };
    const classifyPt = (pt) => {
      for (const rm of (rooms || [])) {
        if (rm.poly && pointInPoly(pt.x, pt.y, rm.poly)) return isRoomExternal(rm) ? "EXT_BALC" : "INT";
      }
      return "OUT";
    };
    const s1 = classifyPt(p1), s2 = classifyPt(p2);
    if (s1 === "INT" && s2 === "INT") {
      if (op.kind !== "door") return { ok: false, severity: "warn", expected: "door", msg: `⚠️ ${op.code}: tra 2 vani interni è prevista una Porta (P)` };
      return { ok: true, severity: "ok", msg: "OK (Porta interna)" };
    }
    if ((s1 === "INT" && s2 === "EXT_BALC") || (s2 === "INT" && s1 === "EXT_BALC")) {
      if (op.kind === "french_door") return { ok: true, severity: "ok", msg: "OK (Porta-Finestra su balcone)" };
      if (op.kind === "window") {
        if (opts.strictBalconyPF) {
          return { ok: false, severity: "warn", expected: "french_door", msg: `⚠️ ${op.code}: regola restrittiva attiva — affaccio su balcone impostato come Finestra invece di PF` };
        }
        if ((Number(op.zElevation) || 0) <= 0.15) {
          return { ok: false, severity: "warn", expected: "french_door", msg: `⚠️ ${op.code}: varco a pavimento (z≤0,15 m) su balcone — proporre Porta-Finestra (PF)` };
        }
        return { ok: true, severity: "info", suggested: "french_door", msg: `OK (Finestra su balcone con parapetto z=${(Number(op.zElevation)||0).toFixed(2)} m)` };
      }
      return { ok: false, severity: "warn", expected: "french_door", msg: `⚠️ ${op.code}: tra interno e balcone usare Finestra (F) o Porta-Finestra (PF)` };
    }
    if ((s1 === "INT" && s2 === "OUT") || (s2 === "INT" && s1 === "OUT")) {
      if (op.kind === "window" || op.kind === "door") return { ok: true, severity: "ok", msg: op.kind === "door" ? (op.isEntrance ? "OK (Ingresso P0)" : "OK (Porta)") : "OK (Finestra su perimetrale)" };
      if (op.kind === "french_door") return { ok: true, severity: "info", msg: "Porta-Finestra (aggiungi balcone adiacente se presente)" };
    }
    return { ok: true, severity: "ok", msg: "OK" };
  }

  function hasOpeningTWallClash(op, hostWall, allWalls) {
    if (!op || !hostWall || !allWalls) return null;
    const v = wallVec(hostWall);
    const s0 = op.distanceFromStart, s1 = op.distanceFromStart + op.width;
    const eps = 0.14;
    for (const o of allWalls) {
      if (o.id === hostWall.id) continue;
      const ov = wallVec(o);
      if (Math.abs(v.ux * ov.ux + v.uy * ov.uy) > 0.45) continue;
      for (const ep of [{ x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }]) {
        const pr = projectPointOnSegment(ep.x, ep.y, hostWall.x1, hostWall.y1, hostWall.x2, hostWall.y2);
        if (pr.dist < eps + (hostWall.thickness || 0.1) * 0.5 && pr.t > 0.02 && pr.t < 0.98) {
          const hitAlong = pr.t * v.len;
          const halfT = Math.max(0.05, (o.thickness || 0.10) / 2);
          if (hitAlong + halfT > s0 + 0.02 && hitAlong - halfT < s1 - 0.02) {
            return { wall: o, hitAlong, halfT };
          }
        }
      }
    }
    return null;
  }

  function getRoomEffectiveHeight(rm, defaultH = 2.70) {
    if (!rm) return { hm: defaultH, isAttic: false, hMin: defaultH, hMax: defaultH, dmOk: true, note: "", source: "default" };
    const baseH = Number(rm.height) || defaultH;
    if (Array.isArray(rm.zones) && rm.zones.length) {
      let sumA = 0, sumV = 0, zMin = 1e9, zMax = -1e9;
      for (const z of rm.zones) {
        const a = Number(z && z.area) || 0, h = Number(z && z.height) || 0;
        if (a > 0 && h > 0) { sumA += a; sumV += a * h; if (h < zMin) zMin = h; if (h > zMax) zMax = h; }
      }
      if (sumA > 0) {
        const hm = +(sumV / sumA).toFixed(2);
        const hMin = rm.hMin !== undefined ? +Number(rm.hMin).toFixed(2) : +zMin.toFixed(2);
        const hMax = rm.hMax !== undefined ? +Number(rm.hMax).toFixed(2) : +zMax.toFixed(2);
        const isAcc = isRoomAccessory(rm);
        const minReq = isAcc ? 2.40 : 2.70;
        const dmOk = hm >= minReq - 0.005 && hMin >= 1.50 - 0.005;
        const note = dmOk
          ? `Zone ponderate Hm=${hm.toFixed(2)}m (V=${sumV.toFixed(1)} m³, rif. D.M. 5/7/75 — da verificare)`
          : (hMin < 1.50 ? `⚠️ h_min=${hMin.toFixed(2)}m < 1,50m (da verificare)` : `⚠️ Hm=${hm.toFixed(2)}m < ${minReq.toFixed(2)}m (da verificare)`);
        return { hm, isAttic: true, hMin, hMax, zoneArea: +sumA.toFixed(2), zoneVolume: +sumV.toFixed(2), dmOk, note, source: "zones_weighted" };
      }
    }
    if (!rm.isAttic) return { hm: +baseH.toFixed(2), isAttic: false, hMin: baseH, hMax: baseH, dmOk: true, note: "", source: "uniform" };
    const hMin = Utils.clamp(Number(rm.hMin !== undefined ? rm.hMin : Math.max(1.50, baseH - 0.80)), 0.50, 6.00);
    const hMax = Utils.clamp(Number(rm.hMax !== undefined ? rm.hMax : baseH + 0.50), hMin, 8.00);
    const hm = +((hMin + hMax) / 2).toFixed(2);
    const isAcc = isRoomAccessory(rm);
    const minReq = isAcc ? 2.40 : 2.70;
    const dmOk = hm >= minReq - 0.005 && hMin >= 1.50 - 0.005;
    const note = dmOk
      ? `Mansarda (semisomma lineare) Hm=${hm.toFixed(2)}m — da verificare con regolamento locale`
      : (hMin < 1.50 ? `⚠️ h_min=${hMin.toFixed(2)}m < 1,50m (da verificare)` : `⚠️ Hm=${hm.toFixed(2)}m < ${minReq.toFixed(2)}m (da verificare)`);
    return { hm, isAttic: true, hMin: +hMin.toFixed(2), hMax: +hMax.toFixed(2), dmOk, note, source: "linear_endpoints" };
  }

  // PERMANENT ARCHITECTURAL RULE: Two parallel side-by-side walls (overlapping or face-to-face gap < gapTol) NEVER exist!
  function deduplicateParallelWalls(walls, openings = [], electrical = [], gapTol = 0.45, opts = {}) {
    if (!Array.isArray(walls) || walls.length < 2) return 0;
    const isCenterline = !!opts.isCenterline;
    let removed = 0;
    const getCenter = (w) => {
      const v = wallVec(w);
      if (isCenterline) return { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, v };
      const sh = getWallOffsets(w).dMid;
      return { x1: w.x1 + v.nx * sh, y1: w.y1 + v.ny * sh, x2: w.x2 + v.nx * sh, y2: w.y2 + v.ny * sh, v };
    };
    let changed = true, guard = 0;
    while (changed && guard++ < 16) {
      changed = false;
      for (let i = 0; i < walls.length; i++) {
        const wi = walls[i];
        if (!wi || wi.wallType === "parapet") continue;
        const ci = getCenter(wi), vi = ci.v;
        for (let j = i + 1; j < walls.length; j++) {
          const wj = walls[j];
          if (!wj || wj.wallType === "parapet") continue;
          const cj = getCenter(wj), vj = cj.v;
          const dot = vi.ux * vj.ux + vi.uy * vj.uy;
          if (Math.abs(dot) < 0.96) continue;
          const dPerp = Math.abs(((cj.x1 + cj.x2) * 0.5 - ci.x1) * vi.nx + ((cj.y1 + cj.y2) * 0.5 - ci.y1) * vi.ny);
          const halfSum = ((wi.thickness || 0.20) + (wj.thickness || 0.20)) * 0.5;
          const faceGap = dPerp - halfSum;
          const allowCavityMerge = !!opts.allowCavityMerge;
          const effMaxGap = allowCavityMerge ? gapTol : Math.min(gapTol, 0.18);
          if (faceGap >= effMaxGap) continue;
          if (!allowCavityMerge && faceGap >= 0.15) continue;
          const t1 = (cj.x1 - ci.x1) * vi.ux + (cj.y1 - ci.y1) * vi.uy;
          const t2 = (cj.x2 - ci.x1) * vi.ux + (cj.y2 - ci.y1) * vi.uy;
          const jMin = Math.min(t1, t2), jMax = Math.max(t1, t2);
          const ov = Math.min(vi.len, jMax) - Math.max(0, jMin);
          if (ov < 0.22) continue;

          const scoreI = vi.len + (wi.thickness || 0.2) * 1.5;
          const scoreJ = vj.len + (wj.thickness || 0.2) * 1.5;
          const keepIdx = scoreI >= scoreJ ? i : j;
          const dropIdx = keepIdx === i ? j : i;
          const wKeep = walls[keepIdx], wDrop = walls[dropIdx];
          const vK = wallVec(wKeep);

          if (dPerp <= halfSum + 0.18) {
            const p1 = (wDrop.x1 - wKeep.x1) * vK.ux + (wDrop.y1 - wKeep.y1) * vK.uy;
            const p2 = (wDrop.x2 - wKeep.x1) * vK.ux + (wDrop.y2 - wKeep.y1) * vK.uy;
            const extMin = Math.min(0, p1, p2), extMax = Math.max(vK.len, p1, p2);
            const origX1 = wKeep.x1, origY1 = wKeep.y1;
            if (extMin < -0.02) {
              wKeep.x1 = +(origX1 + vK.ux * extMin).toFixed(3);
              wKeep.y1 = +(origY1 + vK.uy * extMin).toFixed(3);
            }
            if (extMax > vK.len + 0.02) {
              wKeep.x2 = +(origX1 + vK.ux * extMax).toFixed(3);
              wKeep.y2 = +(origY1 + vK.uy * extMax).toFixed(3);
            }
          }
          const vKNew = wallVec(wKeep);
          for (const op of (openings || [])) {
            if (op.hostWallId === wDrop.id) {
              const vD = wallVec(wDrop), midA = op.distanceFromStart + op.width * 0.5;
              const mx = wDrop.x1 + vD.ux * midA, my = wDrop.y1 + vD.uy * midA;
              const pr = projectPointOnSegment(mx, my, wKeep.x1, wKeep.y1, wKeep.x2, wKeep.y2);
              op.hostWallId = wKeep.id;
              op.distanceFromStart = clamp(+(pr.t * vKNew.len - op.width * 0.5).toFixed(2), 0.05, Math.max(0.05, vKNew.len - op.width - 0.05));
            }
          }
          for (const el of (electrical || [])) {
            if (el.hostWallId === wDrop.id) {
              const vD = wallVec(wDrop);
              const mx = wDrop.x1 + vD.ux * (el.distanceFromStart || 0), my = wDrop.y1 + vD.uy * (el.distanceFromStart || 0);
              const pr = projectPointOnSegment(mx, my, wKeep.x1, wKeep.y1, wKeep.x2, wKeep.y2);
              el.hostWallId = wKeep.id;
              el.distanceFromStart = +(pr.t * vKNew.len).toFixed(2);
            }
          }
          walls.splice(dropIdx, 1);
          removed++;
          changed = true;
          break;
        }
        if (changed) break;
      }
    }
    return removed;
  }

  // PRECISION T-JUNCTION & L-CORNER FLUSH TRIMMER:
  // Trims every perpendicular partition/wall endpoint flush to the facing surface of the crossed wall (ZERO protrusion inside!)
  // and cleanly intersects L-corners of perimeter walls for crisp architectural joints.
  function trimWallIntersectionsFlush(walls, tol = 0.45) {
    if (!Array.isArray(walls) || walls.length < 2) return 0;
    let trimmed = 0;
    const order = walls.map((w, i) => i).sort((a, b) => ((walls[a].thickness || 0.2) - (walls[b].thickness || 0.2)) || (wallVec(walls[a]).len - wallVec(walls[b]).len));
    for (const wiIdx of order) {
      const w = walls[wiIdx];
      if (!w) continue;
      const wv = wallVec(w);
      if (wv.len < 0.25) continue;
      const wMidX = (w.x1 + w.x2) * 0.5, wMidY = (w.y1 + w.y2) * 0.5;
      for (const endIdx of [1, 2]) {
        const ex = endIdx === 1 ? w.x1 : w.x2, ey = endIdx === 1 ? w.y1 : w.y2;
        const ox = endIdx === 1 ? w.x2 : w.x1, oy = endIdx === 1 ? w.y2 : w.y1;
        let best = null;
        for (const o of walls) {
          if (o.id === w.id) continue;
          const ov = wallVec(o);
          if (Math.abs(wv.ux * ov.ux + wv.uy * ov.uy) > 0.25) continue;
          const {in1:inA,in2:inB,ext1:extA,ext2:extB}=getWallFaces(o);
          const prIn = projectPointOnSegment(ex, ey, inA.x, inA.y, inB.x, inB.y);
          const prExt = projectPointOnSegment(ex, ey, extA.x, extA.y, extB.x, extB.y);
          const minFaceD = Math.min(prIn.dist, prExt.dist);
          const sIn = (ex - inA.x) * ov.nx + (ey - inA.y) * ov.ny;
          const sExt = (ex - extA.x) * ov.nx + (ey - extA.y) * ov.ny;
          const insideBody = (sIn * sExt <= 0.0004) && prIn.t > -0.05 && prIn.t < 1.05;
          if (!insideBody && minFaceD > tol) continue;
          const alongO = (ex - inA.x) * ov.ux + (ey - inA.y) * ov.uy;
          if (alongO < -tol || alongO > ov.len + tol) continue;

          const nearOEnd = (alongO <= Math.max(0.35, o.thickness || 0.30)) || (alongO >= ov.len - Math.max(0.35, o.thickness || 0.30));
          const sameTier = Math.abs((w.thickness || 0.2) - (o.thickness || 0.2)) <= 0.12 && w.wallType === o.wallType;
          let targetLine;
          if (nearOEnd && sameTier) {
            targetLine = [{x:o.x1,y:o.y1},{x:o.x2,y:o.y2}];
          } else {
            const dMidIn = Math.abs((wMidX - inA.x) * ov.nx + (wMidY - inA.y) * ov.ny);
            const dMidExt = Math.abs((wMidX - extA.x) * ov.nx + (wMidY - extA.y) * ov.ny);
            targetLine = dMidIn <= dMidExt ? [inA, inB] : [extA, extB];
          }
          const hit = lineIntersect(w.x1, w.y1, w.x2, w.y2, targetLine[0].x, targetLine[0].y, targetLine[1].x, targetLine[1].y);
          if (!hit) continue;
          const moveD = Math.hypot(hit.x - ex, hit.y - ey);
          const newLen = Math.hypot(hit.x - ox, hit.y - oy);
          if (moveD <= Math.max(tol, (o.thickness || 0.30) + 0.25) && newLen >= 0.25) {
            const score = insideBody ? moveD * 0.5 : moveD;
            if (!best || score < best.score) best = { x: hit.x, y: hit.y, score };
          }
        }
        if (best) {
          if (endIdx === 1) { w.x1 = +best.x.toFixed(3); w.y1 = +best.y.toFixed(3); }
          else { w.x2 = +best.x.toFixed(3); w.y2 = +best.y.toFixed(3); }
          trimmed++;
        }
      }
    }
    // Pass 2: Close mutual open L-corners where two perpendicular wall endpoints both stop short of their virtual corner I (<= 0.65m)
    const cornerTol = Math.max(tol, 0.65);
    for (let i = 0; i < walls.length; i++) {
      const wi = walls[i], vi = wallVec(wi);
      if (vi.len < 0.25) continue;
      for (let j = i + 1; j < walls.length; j++) {
        const wj = walls[j], vj = wallVec(wj);
        if (vj.len < 0.25 || Math.abs(vi.ux * vj.ux + vi.uy * vj.uy) > 0.25) continue;
        const hit = lineIntersect(wi.x1, wi.y1, wi.x2, wi.y2, wj.x1, wj.y1, wj.x2, wj.y2);
        if (!hit) continue;
        const dI1 = Math.hypot(wi.x1 - hit.x, wi.y1 - hit.y), dI2 = Math.hypot(wi.x2 - hit.x, wi.y2 - hit.y);
        const dJ1 = Math.hypot(wj.x1 - hit.x, wj.y1 - hit.y), dJ2 = Math.hypot(wj.x2 - hit.x, wj.y2 - hit.y);
        const minI = Math.min(dI1, dI2), minJ = Math.min(dJ1, dJ2);
        if (minI > 0.03 && minI <= cornerTol && minJ > 0.03 && minJ <= cornerTol) {
          // Ensure neither endpoint is already tightly connected to another wall
          const isFree = (wSelf, ex, ey) => !walls.some(o => o.id !== wSelf.id && projectPointOnSegment(ex, ey, o.x1, o.y1, o.x2, o.y2).dist < 0.06);
          const eIx = dI1 <= dI2 ? wi.x1 : wi.x2, eIy = dI1 <= dI2 ? wi.y1 : wi.y2;
          const eJx = dJ1 <= dJ2 ? wj.x1 : wj.x2, eJy = dJ1 <= dJ2 ? wj.y1 : wj.y2;
          if (isFree(wi, eIx, eIy) && isFree(wj, eJx, eJy)) {
            const hx = +hit.x.toFixed(3), hy = +hit.y.toFixed(3);
            if (dI1 <= dI2) { wi.x1 = hx; wi.y1 = hy; } else { wi.x2 = hx; wi.y2 = hy; }
            if (dJ1 <= dJ2) { wj.x1 = hx; wj.y1 = hy; } else { wj.x2 = hx; wj.y2 = hy; }
            trimmed += 2;
          }
        }
      }
    }
    // Pass 3: Short-Step Jog Closer (Closes near-open stepped endpoints like 1.27 <-> 1.28 within 0.62 m!)
    const isEndFree = (wSelf, ex, ey) => !walls.some(o => o.id !== wSelf.id && projectPointOnSegment(ex, ey, o.x1, o.y1, o.x2, o.y2).dist < 0.07);
    const addedJogs = [];
    for (let i = 0; i < walls.length; i++) {
      const wi = walls[i], vi = wallVec(wi);
      if (vi.len < 0.20 || wi.wallType === "parapet") continue;
      for (const ei of [1, 2]) {
        const ix = ei === 1 ? wi.x1 : wi.x2, iy = ei === 1 ? wi.y1 : wi.y2;
        if (!isEndFree(wi, ix, iy)) continue;
        let best = null;
        for (let j = i + 1; j < walls.length; j++) {
          const wj = walls[j], vj = wallVec(wj);
          if (vj.len < 0.20 || wj.wallType === "parapet") continue;
          if (Math.abs(vi.ux * vj.ux + vi.uy * vj.uy) < 0.92) continue;
          for (const ej of [1, 2]) {
            const jx = ej === 1 ? wj.x1 : wj.x2, jy = ej === 1 ? wj.y1 : wj.y2;
            if (!isEndFree(wj, jx, jy)) continue;
            const d = Math.hypot(jx - ix, jy - iy);
            if (d > 0.06 && d <= 0.62) {
              const perpD = Math.abs((jx - ix) * vi.nx + (jy - iy) * vi.ny);
              const alongD = Math.abs((jx - ix) * vi.ux + (jy - iy) * vi.uy);
              if (perpD <= 0.52 && alongD <= 0.55 && (!best || d < best.d)) {
                best = { wj, ej, jx, jy, d, perpD, alongD };
              }
            }
          }
        }
        if (best) {
          if (best.perpD <= 0.14) {
            const mx = +((ix + best.jx) * 0.5).toFixed(3), my = +((iy + best.jy) * 0.5).toFixed(3);
            const sOff = (mx - wi.x1) * vi.nx + (my - wi.y1) * vi.ny;
            const fx = +(mx - vi.nx * sOff).toFixed(3), fy = +(my - vi.ny * sOff).toFixed(3);
            if (ei === 1) { wi.x1 = fx; wi.y1 = fy; } else { wi.x2 = fx; wi.y2 = fy; }
            if (best.ej === 1) { best.wj.x1 = fx; best.wj.y1 = fy; } else { best.wj.x2 = fx; best.wj.y2 = fy; }
            trimmed += 2;
          } else {
            const alongShift = (best.jx - ix) * vi.ux + (best.jy - iy) * vi.uy;
            const cx = +(ix + vi.ux * alongShift).toFixed(3), cy = +(iy + vi.uy * alongShift).toFixed(3);
            if (ei === 1) { wi.x1 = cx; wi.y1 = cy; } else { wi.x2 = cx; wi.y2 = cy; }
            const jLen = Math.hypot(best.jx - cx, best.jy - cy);
            if (jLen >= 0.14) {
              addedJogs.push({
                id: uid("w"), wallCode: `${wi.wallCode || "1"}j`, globalId: ifcGuid(), ifcClass: "IfcWall",
                x1: cx, y1: cy, x2: best.jx, y2: best.jy,
                thickness: Math.min(wi.thickness || 0.25, best.wj.thickness || 0.25),
                height: wi.height || 2.70, wallType: wi.wallType === "boundary" ? "boundary" : "external",
                thicknessKnown: wi.thicknessKnown !== false,
                stratigraphy: wi.stratigraphy || "Raccordo muratura", innerSide: wi.innerSide || 1
              });
            }
            trimmed += 2;
          }
        }
      }
    }
    if (addedJogs.length) walls.push(...addedJogs);
    return trimmed;
  }

  // AUTOMATIC INTERSECTION SPLITTER:
  // Splits crossing walls (X-junctions) and T-joined host walls cleanly at the intersection point,
  // transferring any hosted openings and electrical items to the correct sub-segment!
  function splitIntersectingWalls(walls, openings = [], electrical = [], tol = 0.14) {
    if (!Array.isArray(walls) || walls.length < 2) return 0;
    let totalSplits = 0;
    const splitSingle = (w, splitDist) => {
      const v = wallVec(w);
      if (splitDist <= 0.14 || splitDist >= v.len - 0.14) return null;
      const sx = +(w.x1 + v.ux * splitDist).toFixed(3);
      const sy = +(w.y1 + v.uy * splitDist).toFixed(3);
      const baseCode = (w.parentWallCode || (w.wallCode || "1.1")).replace(/(?:[a-z]+|-\d+)$/i, "");
      const usedCodes = new Set(walls.map(x=>String(x?.wallCode||"").toLowerCase()));
      let suffixIdx=0;
      const nextName=()=>{
        let code;
        do{const k=suffixIdx++;code=baseCode+(k<26?String.fromCharCode(97+k):"-"+(k+1))}
        while(usedCodes.has(code.toLowerCase()));
        usedCodes.add(code.toLowerCase());
        return code;
      };
      if (!w.parentWallCode && !/(?:[a-z]+|-\d+)$/i.test(w.wallCode || "")) w.wallCode=nextName();
      w.parentWallCode = baseCode;
      const nextCode=nextName();
      const w2 = {
        ...JSON.parse(JSON.stringify(w)),
        id: uid("w"), globalId: ifcGuid(),
        wallCode: nextCode, parentWallCode: baseCode,
        x1: sx, y1: sy, x2: w.x2, y2: w.y2
      };
      w.x2 = sx; w.y2 = sy;
      walls.push(w2);
      for (const op of (openings || [])) {
        if (op.hostWallId === w.id && (op.distanceFromStart + op.width * 0.5) > splitDist) {
          op.hostWallId = w2.id;
          op.distanceFromStart = clamp(+(op.distanceFromStart - splitDist).toFixed(3), 0.05, Math.max(0.05, wallVec(w2).len - op.width - 0.05));
        }
      }
      for (const el of (electrical || [])) {
        if (el.hostWallId === w.id && (el.distanceFromStart || 0) > splitDist) {
          el.hostWallId = w2.id;
          el.distanceFromStart = clamp(+(el.distanceFromStart - splitDist).toFixed(3), 0.05, Math.max(0.05, wallVec(w2).len - 0.05));
        }
      }
      return w2;
    };

    let changed = true, guard = 0;
    while (changed && guard++ < 28) {
      changed = false;
      for (let i = 0; i < walls.length; i++) {
        const wi = walls[i];
        if (!wi) continue;
        const vi = wallVec(wi);
        if (vi.len < 0.30) continue;
        for (let j = i + 1; j < walls.length; j++) {
          const wj = walls[j];
          if (!wj) continue;
          const vj = wallVec(wj);
          if (vj.len < 0.30) continue;
          if (Math.abs(vi.ux * vj.ux + vi.uy * vj.uy) > 0.38) continue;
          const hit = lineIntersect(wi.x1, wi.y1, wi.x2, wi.y2, wj.x1, wj.y1, wj.x2, wj.y2);
          if (!hit) continue;
          const di = (hit.x - wi.x1) * vi.ux + (hit.y - wi.y1) * vi.uy;
          const dj = (hit.x - wj.x1) * vj.ux + (hit.y - wj.y1) * vj.uy;
          const onI = di >= -tol && di <= vi.len + tol;
          const onJ = dj >= -tol && dj <= vj.len + tol;
          if (!onI || !onJ) continue;
          const intI = di > 0.16 && di < vi.len - 0.16;
          const intJ = dj > 0.16 && dj < vj.len - 0.16;
          // Split X-crossing (both strictly interior) OR T-junction (one endpoint touches interior of the other!)
          if (intI && intJ) {
            if (splitSingle(wi, di)) totalSplits++;
            if (splitSingle(wj, dj)) totalSplits++;
            changed = true; break;
          } else if (intI && !intJ) {
            const dEndJ = Math.min(Math.abs(dj), Math.abs(dj - vj.len));
            if (dEndJ <= tol + (wi.thickness || 0.25) * 0.65) {
              if (splitSingle(wi, di)) { totalSplits++; changed = true; break; }
            }
          } else if (intJ && !intI) {
            const dEndI = Math.min(Math.abs(di), Math.abs(di - vi.len));
            if (dEndI <= tol + (wj.thickness || 0.25) * 0.65) {
              if (splitSingle(wj, dj)) { totalSplits++; changed = true; break; }
            }
          }
        }
        if (changed) break;
      }
    }
    return totalSplits;
  }


  function getParapetSpec(railingType = "ringhiera") {
    const rt = ["muratura", "ringhiera", "vetro"].includes(railingType) ? railingType : "ringhiera";
    const thickness = rt === "muratura" ? 0.12 : 0.05;
    const label = rt === "muratura" ? "Muratura (12 cm)" : (rt === "vetro" ? "Vetro (5 cm)" : "Ringhiera (5 cm)");
    return { railingType: rt, thickness, height: 1.00, label, stratigraphy: `Parapetto ${label} H=1,00 m` };
  }

  function getWallThermalSemantic(w) {
    if (!w || w.wallType === "parapet") return { isExternal: true, gbSurfaceType: "Shade", exposedToSun: true, boundaryCondition: "exterior" };
    if (w.wallType === "partition") return { isExternal: false, gbSurfaceType: "InteriorWall", exposedToSun: false, boundaryCondition: "heated_adjacent" };
    if (w.wallType === "boundary") {
      const tb = w.thermalBoundary || "unknown";
      if (tb === "exterior") return { isExternal: true, gbSurfaceType: "ExteriorWall", exposedToSun: true, boundaryCondition: "exterior" };
      if (tb === "ground") return { isExternal: true, gbSurfaceType: "UndergroundWall", exposedToSun: false, boundaryCondition: "ground" };
      if (tb === "unheated_adjacent") return { isExternal: false, gbSurfaceType: "InteriorWall", exposedToSun: false, boundaryCondition: "unheated_adjacent" };
      if (tb === "heated_adjacent") return { isExternal: false, gbSurfaceType: "InteriorWall", exposedToSun: false, boundaryCondition: "heated_adjacent" };
      return { isExternal: false, gbSurfaceType: "InteriorWall", exposedToSun: false, boundaryCondition: "unknown" };
    }
    const tbE = w.thermalBoundary || "exterior";
    if (tbE === "ground") return { isExternal: true, gbSurfaceType: "UndergroundWall", exposedToSun: false, boundaryCondition: "ground" };
    return { isExternal: true, gbSurfaceType: "ExteriorWall", exposedToSun: true, boundaryCondition: "exterior" };
  }

  function polygonBoolean2D(subjectPoly, clipPolys = [], mode = "difference") {
    const signedArea = (pts) => {
      let a = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        a += p.x * q.y - q.x * p.y;
      }
      return a * 0.5;
    };
    const normCCW = (pts) => {
      if (!Array.isArray(pts) || pts.length < 3) return null;
      const clean = pts.map(p => ({ x: +Number(p.x).toFixed(4), y: +Number(p.y).toFixed(4) }));
      const a = signedArea(clean);
      if (Math.abs(a) < 1e-5) return null;
      return a >= 0 ? clean : clean.slice().reverse();
    };
    const subj = normCCW(subjectPoly);
    if (!subj) return [];
    const clips = (clipPolys || []).map(normCCW).filter(Boolean);
    if (!clips.length) return mode === "difference" ? [subj] : [];

    const pipStrict = (px, py, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
        if ((yi > py) !== (yj > py)) {
          const xInt = (xj - xi) * (py - yi) / (yj - yi) + xi;
          if (px < xInt) inside = !inside;
        }
      }
      return inside;
    };
    const segParams = (a, b, c, d) => {
      const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
      const denom = rx * sy - ry * sx;
      const qpx = c.x - a.x, qpy = c.y - a.y;
      if (Math.abs(denom) < 1e-10) {
        if (Math.abs(qpx * ry - qpy * rx) > 1e-7) return [];
        const r2 = rx * rx + ry * ry;
        if (r2 < 1e-12) return [];
        const t0 = (qpx * rx + qpy * ry) / r2;
        const t1 = ((d.x - a.x) * rx + (d.y - a.y) * ry) / r2;
        const res = [];
        if (t0 > 1e-6 && t0 < 1 - 1e-6) res.push(t0);
        if (t1 > 1e-6 && t1 < 1 - 1e-6) res.push(t1);
        return res;
      }
      const t = (qpx * sy - qpy * sx) / denom;
      const u = (qpx * ry - qpy * rx) / denom;
      if (t >= -1e-7 && t <= 1 + 1e-7 && u >= -1e-7 && u <= 1 + 1e-7 && t > 1e-6 && t < 1 - 1e-6) return [t];
      return [];
    };

    const rawSegs = [];
    const allPolys = [subj, ...clips];
    let minY = 1e9, maxY = -1e9;
    for (const p of subj) { if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y; }
    for (const poly of allPolys) {
      for (let i = 0; i < poly.length; i++) rawSegs.push([poly[i], poly[(i + 1) % poly.length]]);
    }
    const cutXs = new Set();
    for (const cp of clips) {
      for (const v of cp) {
        if (pipStrict(v.x, v.y, subj)) cutXs.add(+v.x.toFixed(4));
      }
    }
    for (const cx of cutXs) rawSegs.push([{ x: cx, y: minY - 1.0 }, { x: cx, y: maxY + 1.0 }]);

    const qPt = (x, y) => `${(+x.toFixed(4)).toFixed(4)},${(+y.toFixed(4)).toFixed(4)}`;
    const ptCache = new Map();
    const getKey = (x, y) => {
      const rx = +x.toFixed(4), ry = +y.toFixed(4);
      const k = qPt(rx, ry);
      if (!ptCache.has(k)) ptCache.set(k, { x: rx, y: ry });
      return k;
    };

    const edgeSet = new Set();
    for (let i = 0; i < rawSegs.length; i++) {
      const [a, b] = rawSegs[i];
      const ts = [0, 1];
      for (let j = 0; j < rawSegs.length; j++) {
        if (i === j) continue;
        const ps = segParams(a, b, rawSegs[j][0], rawSegs[j][1]);
        for (const t of ps) ts.push(t);
      }
      ts.sort((u, v) => u - v);
      const cleanTs = [ts[0]];
      for (let k = 1; k < ts.length; k++) if (ts[k] - cleanTs[cleanTs.length - 1] > 1e-6) cleanTs.push(ts[k]);
      for (let k = 0; k < cleanTs.length - 1; k++) {
        const t0 = cleanTs[k], t1 = cleanTs[k + 1];
        const k0 = getKey(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
        const k1 = getKey(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
        if (k0 !== k1) edgeSet.add(k0 < k1 ? `${k0}|${k1}` : `${k1}|${k0}`);
      }
    }

    const adj = new Map();
    for (const ek of edgeSet) {
      const [u, v] = ek.split("|");
      if (!adj.has(u)) adj.set(u, []);
      if (!adj.has(v)) adj.set(v, []);
      adj.get(u).push(v);
      adj.get(v).push(u);
    }
    for (const [u, nbrs] of adj.entries()) {
      const pu = ptCache.get(u);
      nbrs.sort((ka, kb) => {
        const pa = ptCache.get(ka), pb = ptCache.get(kb);
        return Math.atan2(pa.y - pu.y, pa.x - pu.x) - Math.atan2(pb.y - pu.y, pb.x - pu.x);
      });
    }

    const visited = new Set(), faces = [];
    for (const [u, nbrs] of adj.entries()) {
      for (const v of nbrs) {
        const startHE = `${u}>${v}`;
        if (visited.has(startHE)) continue;
        const cycle = [];
        let cu = u, cv = v, ok = true, guard = 0;
        while (guard++ < 5000) {
          const he = `${cu}>${cv}`;
          if (visited.has(he)) { ok = false; break; }
          visited.add(he);
          cycle.push(ptCache.get(cu));
          const vNbrs = adj.get(cv);
          const idx = vNbrs.indexOf(cu);
          const nxt = vNbrs[(idx - 1 + vNbrs.length) % vNbrs.length];
          cu = cv; cv = nxt;
          if (cu === u && cv === v) break;
        }
        if (ok && guard < 5000 && cycle.length >= 3 && signedArea(cycle) > 1e-4) faces.push(cycle);
      }
    }

    const interiorPoint = (poly) => {
      const ys = [...new Set(poly.map(p => p.y))].sort((a, b) => a - b);
      for (let k = 0; k < ys.length - 1; k++) {
        const ym = 0.5 * (ys[k] + ys[k + 1]);
        const xs = [];
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          if ((a.y > ym) !== (b.y > ym)) xs.push((b.x - a.x) * (ym - a.y) / (b.y - a.y) + a.x);
        }
        xs.sort((a, b) => a - b);
        if (xs.length >= 2) return { x: 0.5 * (xs[0] + xs[1]), y: ym };
      }
      return { x: poly.reduce((s, p) => s + p.x, 0) / poly.length, y: poly.reduce((s, p) => s + p.y, 0) / poly.length };
    };

    const result = [];
    for (const f of faces) {
      const ip = interiorPoint(f);
      if (!pipStrict(ip.x, ip.y, subj)) continue;
      const inClip = clips.some(cp => pipStrict(ip.x, ip.y, cp));
      if ((mode === "difference" && !inClip) || (mode === "intersection" && inClip)) {
        result.push(f.map(p => ({ x: +p.x.toFixed(3), y: +p.y.toFixed(3) })));
      }
    }
    return result;
  }

  const round5cm=value=>+(Math.round(value*20)/20).toFixed(2);
  return { wallConstruction,round5cm,thermalFootprint, liftStops, roomAnchor, roomDimensions, editableEdge, wallCardPosition, ifcGuid, uid, clamp, getParapetSpec, getWallThermalSemantic, polygonBoolean2D, deduplicateParallelWalls, trimWallIntersectionsFlush, splitIntersectingWalls, dist2D, wallVec, getWallOffsets, getWallFaces, projectPointOnSegment, lineIntersect, computeWallMiter, getWallClearSpan, getWallMountedOffset, pointInPoly, polygonMetrics, computeRoomNetArea, isRoomExternal, isRoomAccessory, openingMode, autoNumberDuplicateRooms, cardinalFromNormal, computeRoomRAI, estimateWallUValue, estimateOpeningUw, computeRoomHVAC, computeObjectWallDistances, validateOpeningRule, hasOpeningTWallClash, getRoomEffectiveHeight, getShowerWallSides, detectRoomPolygonAt, fmtDim, toast, showRotBadge, applyMagneticAngle, Mat4, rayOBB, rayPlaneY };
})();

/* ============================================================================
   MODULE 4: LAYERS & PROJECT STORE
   - Topology-aware Wall Length Resize (pulls connected perpendicular walls!)
   - Editable Red Floor Polyline per Vano (IfcSpace)
   - Strict Domain Constraints:
     * Furniture -> Grounded to floor (z = 0)
     * MEP wall devices (Clima, Quadri, Prese, Placche, Termosifoni, Caldaia) -> Forced on walls!
     * Ceiling lights -> Forced at ceiling (z = roomHeight)
   ============================================================================ */
