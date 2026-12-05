const Utils = (() => {
  const IFC_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$";
  const ifcGuid = () => "0123"[Math.floor(Math.random() * 4)] + Array.from({ length: 21 }, () => IFC_CHARS[Math.floor(Math.random() * 64)]).join("");
  const uid = (p = "id") => p + "_" + Math.random().toString(36).slice(2, 9);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist2D = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  function wallVec(w) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy) || 1e-6;
    return { dx, dy, len, ux: dx / len, uy: dy / len, nx: -dy / len, ny: dx / len, angle: Math.atan2(dy, dx) };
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
  function computeWallMiter(w, allWalls) {
    const v = wallVec(w), ox = -v.nx * w.innerSide * w.thickness, oy = -v.ny * w.innerSide * w.thickness;
    const ex1B = w.x1 + ox, ey1B = w.y1 + oy, ex2B = w.x2 + ox, ey2B = w.y2 + oy;
    let ext1 = { x: ex1B, y: ey1B }, ext2 = { x: ex2B, y: ey2B }, joinedStart = false, joinedEnd = false;
    const eps = 0.08, maxMiter = Math.max(w.thickness, 0.35) * 3.2;
    const ordered = [...allWalls].sort((a, b) => (b.thickness || 0.1) - (a.thickness || 0.1));

    const resolveCorner = (cornerX, cornerY, vwx, vwy, o, ov, oox, ooy, oex1, oey1, oex2, oey2) => {
      // Unit vector along neighbor 'o' pointing AWAY from the shared corner
      const atO1 = Math.hypot(o.x1 - cornerX, o.y1 - cornerY) < eps;
      const vox = atO1 ? ov.ux : -ov.ux, voy = atO1 ? ov.uy : -ov.uy;
      // Check whether each wall extrudes INTO the corner (toward the other wall's body) or AWAY from it
      const wInward = (ox * vox + oy * voy) > 0.005;
      const oInward = (oox * vwx + ooy * vwy) > 0.005;
      if (wInward === oInward) {
        // Matched sides (both outward OR both inward): classic clean miter between outer edges
        const hit = lineIntersect(ex1B, ey1B, ex2B, ey2B, oex1, oey1, oex2, oey2);
        return (hit && Math.hypot(hit.x - cornerX, hit.y - cornerY) < maxMiter) ? hit : null;
      } else {
        // Mismatched sides (e.g. wall mirrored inward while neighbor extrudes outward):
        // Intersect w's offset edge with neighbor's REFERENCE (inner) line so it sits 100% flush with zero spikes/bevels!
        const hit = lineIntersect(ex1B, ey1B, ex2B, ey2B, o.x1, o.y1, o.x2, o.y2);
        return (hit && Math.hypot(hit.x - cornerX, hit.y - cornerY) < maxMiter) ? hit : null;
      }
    };

    for (const o of ordered) {
      if (o.id === w.id || (w.wallType !== "parapet" && o.wallType === "parapet")) continue;
      const ov = wallVec(o), oox = -ov.nx * o.innerSide * o.thickness, ooy = -ov.ny * o.innerSide * o.thickness;
      const oex1 = o.x1 + oox, oey1 = o.y1 + ooy, oex2 = o.x2 + oox, oey2 = o.y2 + ooy;
      const dot = Math.abs(v.ux * ov.ux + v.uy * ov.uy);
      // L-junction at Start (w.x1, w.y1)
      if (!joinedStart && (Math.hypot(o.x1-w.x1,o.y1-w.y1)<eps || Math.hypot(o.x2-w.x1,o.y2-w.y1)<eps)) {
        if (dot > 0.98) { joinedStart = true; }
        else {
          const hit = resolveCorner(w.x1, w.y1, v.ux, v.uy, o, ov, oox, ooy, oex1, oey1, oex2, oey2);
          if (hit) { ext1 = hit; joinedStart = true; }
        }
      }
      // L-junction at End (w.x2, w.y2)
      if (!joinedEnd && (Math.hypot(o.x1-w.x2,o.y1-w.y2)<eps || Math.hypot(o.x2-w.x2,o.y2-w.y2)<eps)) {
        if (dot > 0.98) { joinedEnd = true; }
        else {
          const hit = resolveCorner(w.x2, w.y2, -v.ux, -v.uy, o, ov, oox, ooy, oex1, oey1, oex2, oey2);
          if (hit) { ext2 = hit; joinedEnd = true; }
        }
      }
      // T-junction at Start
      if (!joinedStart && dot < 0.92) {
        const pr1 = projectPointOnSegment(w.x1, w.y1, o.x1, o.y1, o.x2, o.y2);
        if (pr1.dist < eps && pr1.t > 0.01 && pr1.t < 0.99) {
          const hit = lineIntersect(ex1B,ey1B,ex2B,ey2B, o.x1,o.y1,o.x2,o.y2);
          if (hit && Math.hypot(hit.x-w.x1,hit.y-w.y1)<maxMiter) { ext1 = hit; joinedStart = true; }
        }
      }
      // T-junction at End
      if (!joinedEnd && dot < 0.92) {
        const pr2 = projectPointOnSegment(w.x2, w.y2, o.x1, o.y1, o.x2, o.y2);
        if (pr2.dist < eps && pr2.t > 0.01 && pr2.t < 0.99) {
          const hit = lineIntersect(ex1B,ey1B,ex2B,ey2B, o.x1,o.y1,o.x2,o.y2);
          if (hit && Math.hypot(hit.x-w.x2,hit.y-w.y2)<maxMiter) { ext2 = hit; joinedEnd = true; }
        }
      }
    }
    // Sanity guard: prevent self-intersecting / inverted wall quad on extreme acute corners
    if ((ext2.x - ext1.x) * v.ux + (ext2.y - ext1.y) * v.uy < 0.02) {
      ext1 = { x: ex1B, y: ey1B };
      ext2 = { x: ex2B, y: ey2B };
    }
    return { v, ox, oy, in1: { x: w.x1, y: w.y1 }, in2: { x: w.x2, y: w.y2 }, ext1, ext2, joinedStart, joinedEnd };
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
  // AUTOMATIC ROOM RECOGNITION FROM INTERIOR CLICK (v2.3):
  // Casts rays from (px, py) to find nearest enclosing walls (Left, Right, Bottom, Top)
  // and intersects them to build the exact room polygon!
  function detectRoomPolygonAt(px, py, walls) {
    if (!walls || walls.length < 3) return null;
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
        // Test if the partition's thickness vector extrudes INSIDE this room polygon
        const wv = wallVec(w);
        const mx = (w.x1 + w.x2) / 2 - wv.nx * w.innerSide * (w.thickness * 0.5);
        const my = (w.y1 + w.y2) / 2 - wv.ny * w.innerSide * (w.thickness * 0.5);
        let extrudesInside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          if (((pts[i].y > my) !== (pts[j].y > my)) && (mx < (pts[j].x - pts[i].x) * (my - pts[i].y) / ((pts[j].y - pts[i].y) || 1e-9) + pts[i].x)) extrudesInside = !extrudesInside;
        }
        if (extrudesInside && !rm.isTrueInner) deduct += sharedEdgeLen * w.thickness;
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
    const netArea = Math.max(0.05, +(m.area - deduct).toFixed(2));
    return { grossArea: +m.area.toFixed(2), netArea, deductedArea: +deduct.toFixed(2), perim: m.perim, cx: m.cx, cy: m.cy };
  }
  // Computes clear internal wall-to-wall span (luce netta interna) trimming any perpendicular wall thickness encroaching on start/end
  function getWallClearSpan(w, allWalls) {
    const v = wallVec(w);
    let startTrim = 0, endTrim = 0;
    const eps = 0.08;
    for (const o of (allWalls || [])) {
      if (o.id === w.id) continue;
      const ov = wallVec(o);
      // Only consider roughly perpendicular walls
      if (Math.abs(v.ux * ov.ux + v.uy * ov.uy) > 0.35) continue;
      const oox = -ov.nx * o.innerSide * o.thickness;
      const ooy = -ov.ny * o.innerSide * o.thickness;
      const pr1 = projectPointOnSegment(w.x1, w.y1, o.x1, o.y1, o.x2, o.y2);
      if (pr1.dist < eps) {
        const enc = oox * v.ux + ooy * v.uy;
        if (enc > 0.01 && enc < v.len - 0.15) startTrim = Math.max(startTrim, enc);
      }
      const pr2 = projectPointOnSegment(w.x2, w.y2, o.x1, o.y1, o.x2, o.y2);
      if (pr2.dist < eps) {
        const enc = -(oox * v.ux + ooy * v.uy);
        if (enc > 0.01 && enc < v.len - 0.15) endTrim = Math.max(endTrim, enc);
      }
    }
    const clearLen = Math.max(0.05, v.len - startTrim - endTrim);
    return {
      startTrim, endTrim, clearLen,
      x1: w.x1 + v.ux * startTrim, y1: w.y1 + v.uy * startTrim,
      x2: w.x1 + v.ux * (v.len - endTrim), y2: w.y1 + v.uy * (v.len - endTrim)
    };
  }
  function getWallMountedOffset(wall, side = 1, margin = 0.08) {
    if (!wall) return 0;
    const s = (side || 1) < 0 ? -1 : 1;
    return (s < 0 ? -(wall.thickness + margin) : margin) * wall.innerSide;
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
  function computeRoomRAI(rm, walls, openings, rooms, globalRatio = 8, glassFactor = 1.0) {
    const m = computeRoomNetArea(rm, walls, []);
    const isExt = isRoomExternal(rm);
    const isAcc = !isExt && isRoomAccessory(rm);
    const ratio = (rm && rm.raiRatio && [8, 10, 12].includes(rm.raiRatio)) ? rm.raiRatio : (globalRatio || 8);
    if (isExt) return { status: "ext", label: "Esterno", glazedArea: 0, reqArea: 0, delta: 0, ratio, effDenom: 0, winCodes: [], minAreaNote: "" };
    // Associate windows & french doors on walls bordering this room (excluding openings separating 2 internal rooms)
    const winCodes = [];
    let glazedArea = 0;
    const pts = (rm && rm.poly) || [];
    for (const op of (openings || [])) {
      if (op.kind !== "window" && op.kind !== "french_door") continue;
      const w = (walls || []).find(x => x.id === op.hostWallId);
      if (!w) continue;
      const v = wallVec(w), midA = op.distanceFromStart + op.width / 2;
      const ox = w.x1 + v.ux * midA, oy = w.y1 + v.uy * midA;
      // Check if opening midpoint sits on any edge of this room polygon
      let touchesRm = false;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (projectPointOnSegment(ox, oy, a.x, a.y, b.x, b.y).dist < 0.14) { touchesRm = true; break; }
      }
      if (!touchesRm) continue;
      // Ensure the opposite side of the wall is NOT another internal room (must face exterior/balcony!)
      const pPlus = { x: ox + v.nx * 0.45, y: oy + v.ny * 0.45 };
      const pMinus = { x: ox - v.nx * 0.45, y: oy - v.ny * 0.45 };
      const inOtherIntPlus = (rooms || []).some(r => r.id !== rm.id && !isRoomExternal(r) && r.poly && pointInPoly(pPlus.x, pPlus.y, r.poly));
      const inOtherIntMinus = (rooms || []).some(r => r.id !== rm.id && !isRoomExternal(r) && r.poly && pointInPoly(pMinus.x, pMinus.y, r.poly));
      const inThisPlus = pointInPoly(pPlus.x, pPlus.y, pts);
      const inThisMinus = pointInPoly(pMinus.x, pMinus.y, pts);
      if ((inThisPlus && inOtherIntMinus) || (inThisMinus && inOtherIntPlus) || (inOtherIntPlus && inOtherIntMinus)) continue;
      glazedArea += op.width * op.height * (glassFactor || 1.0);
      winCodes.push(op.code);
    }
    const reqArea = m.netArea / ratio;
    const delta = +(glazedArea - reqArea).toFixed(2);
    const effDenom = glazedArea > 0.001 ? +(m.netArea / glazedArea).toFixed(1) : 0;
    const ok = glazedArea >= reqArea - 0.005;
    let minAreaNote = "";
    const uLow = (rm.use || "").toLowerCase();
    if (/camer|letto/.test(uLow)) minAreaNote = m.netArea >= 14 ? "Doppia OK (≥14 m²)" : (m.netArea >= 9 ? "Singola OK (≥9 m²)" : "Sotto soglia 9 m²");
    else if (/soggiorn|pranzo/.test(uLow)) minAreaNote = m.netArea >= 14 ? "Soggiorno OK (≥14 m²)" : "Sotto soglia 14 m²";
    return {
      status: isAcc ? "acc" : (ok ? "ok" : "ko"),
      label: isAcc ? "Accessorio (Art.7)" : (ok ? `OK (1/${effDenom})` : `NO (mancano ${Math.abs(delta).toFixed(2)} m²)`),
      glazedArea: +glazedArea.toFixed(2), reqArea: +reqArea.toFixed(2), delta, ratio, effDenom, winCodes, minAreaNote
    };
  }

  function estimateWallUValue(w) {
    if (!w) return { u: 1.15, note: "Stimata" };
    if (w.wallType === "parapet") return { u: 0.0, note: "Parapetto esterno" };
    const strat = String(w.stratigraphy || "").toLowerCase();
    const th = Math.max(0.06, Number(w.thickness) || 0.30);
    if (w.wallType === "partition") {
      if (/cartongess|lana|isolat/.test(strat)) return { u: 0.75, note: "Tramezzo isolato" };
      return { u: +(1 / (0.26 + th / 0.36)).toFixed(2), note: "Tramezzo interno" };
    }
    if (/cappott|xps|eps|lana|isolat|sugher|poliuret/.test(strat)) {
      const rIns = th >= 0.36 ? 3.2 : 2.3;
      return { u: +(1 / (0.17 + th / 0.45 + rIns)).toFixed(2), note: "Isolata / Cappotto" };
    }
    if (/poroton|termolater|blocchi/.test(strat)) return { u: +(1 / (0.17 + th / 0.24)).toFixed(2), note: "Laterizio termico" };
    if (/cassett|camera/.test(strat)) return { u: +(1 / (0.17 + 0.18 + th / 0.42)).toFixed(2), note: "A cassetta" };
    if (/pietra|tufo|cls|calcestruz/.test(strat)) return { u: +(1 / (0.17 + th / 1.40)).toFixed(2), note: "Pietra / Cls" };
    // Default external masonry (forati/mattoni)
    return { u: +(1 / (0.17 + th / 0.45)).toFixed(2), note: "Muratura standard" };
  }

  function estimateOpeningUw(op) {
    if (!op) return { uw: 0, thermalBridge: false, note: "" };
    if (op.kind === "aperture") return { uw: 0, thermalBridge: false, note: "Varco libero" };
    let base = op.kind === "door" ? (op.isEntrance ? 2.20 : 2.60) : (op.kind === "french_door" ? 1.85 : 1.75);
    const hasBox = !!op.hasShutterBox;
    if (hasBox) base = +(base + 0.35).toFixed(2);
    return {
      uw: +base.toFixed(2),
      thermalBridge: hasBox,
      note: hasBox ? "⚠️ Ponte termico cassonetto (+0,35)" : (op.kind === "door" ? (op.isEntrance ? "Ingresso cieco" : "Porta interna") : "Doppio vetro std")
    };
  }

  function validateOpeningRule(op, walls, rooms) {
    if (!op || !walls) return { ok: true, msg: "" };
    const w = walls.find(x => x.id === op.hostWallId);
    if (!w) return { ok: true, msg: "" };
    if (op.kind === "aperture") return { ok: true, msg: "Varco libero" };
    const v = wallVec(w), midA = op.distanceFromStart + op.width / 2;
    const mx = w.x1 + v.ux * midA, my = w.y1 + v.uy * midA;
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
      if (op.kind !== "door") return { ok: false, expected: "door", msg: `⚠️ ${op.code}: tra 2 vani interni è ammessa solo una Porta (P)` };
      return { ok: true, msg: "OK (Porta interna)" };
    }
    if ((s1 === "INT" && s2 === "EXT_BALC") || (s2 === "INT" && s1 === "EXT_BALC")) {
      if (op.kind !== "french_door") return { ok: false, expected: "french_door", msg: `⚠️ ${op.code}: tra interno e balcone/esterno usare Porta-Finestra (PF)` };
      return { ok: true, msg: "OK (Porta-Finestra su balcone)" };
    }
    if ((s1 === "INT" && s2 === "OUT") || (s2 === "INT" && s1 === "OUT")) {
      if (op.kind === "window" || (op.kind === "door" && op.isEntrance)) return { ok: true, msg: op.isEntrance ? "OK (Ingresso P0)" : "OK (Finestra su perimetrale)" };
      if (op.kind === "french_door") return { ok: false, expected: "window", msg: `⚠️ ${op.code}: PF su muro perimetrale senza balcone adiacente (usare F o aggiungere balcone)` };
      return { ok: false, expected: "window", msg: `⚠️ ${op.code}: su perimetrale esterno usare Finestra (F) o Porta Ingresso (P0)` };
    }
    return { ok: true, msg: "OK" };
  }

  function hasOpeningTWallClash(op, hostWall, allWalls) {
    if (!op || !hostWall || !allWalls) return null;
    const v = wallVec(hostWall);
    const s0 = op.distanceFromStart, s1 = op.distanceFromStart + op.width;
    const eps = 0.14;
    for (const o of allWalls) {
      if (o.id === hostWall.id) continue;
      const ov = wallVec(o);
      // Orthogonal / T-junction wall check (dot < 0.45)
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
    if (!rm) return { hm: defaultH, isAttic: false, hMin: defaultH, hMax: defaultH, dmOk: true, note: "" };
    const baseH = Number(rm.height) || defaultH;
    if (!rm.isAttic) return { hm: +baseH.toFixed(2), isAttic: false, hMin: baseH, hMax: baseH, dmOk: true, note: "" };
    const hMin = Utils.clamp(Number(rm.hMin !== undefined ? rm.hMin : Math.max(1.50, baseH - 0.80)), 0.50, 6.00);
    const hMax = Utils.clamp(Number(rm.hMax !== undefined ? rm.hMax : baseH + 0.50), hMin, 8.00);
    const hm = +((hMin + hMax) / 2).toFixed(2);
    const isAcc = isRoomAccessory(rm);
    const minReq = isAcc ? 2.40 : 2.70;
    const dmOk = hm >= minReq - 0.005 && hMin >= 1.50 - 0.005;
    const note = dmOk
      ? `Mansarda Hm=${hm.toFixed(2)}m OK (D.M. 5/7/75)`
      : (hMin < 1.50 ? `⚠️ h_min=${hMin.toFixed(2)}m < 1,50m` : `⚠️ Hm=${hm.toFixed(2)}m < ${minReq.toFixed(2)}m`);
    return { hm, isAttic: true, hMin: +hMin.toFixed(2), hMax: +hMax.toFixed(2), dmOk, note };
  }
  return { ifcGuid, uid, clamp, dist2D, wallVec, projectPointOnSegment, lineIntersect, computeWallMiter, getWallClearSpan, getWallMountedOffset, pointInPoly, polygonMetrics, computeRoomNetArea, isRoomExternal, isRoomAccessory, autoNumberDuplicateRooms, cardinalFromNormal, computeRoomRAI, estimateWallUValue, estimateOpeningUw, validateOpeningRule, hasOpeningTWallClash, getRoomEffectiveHeight, getShowerWallSides, detectRoomPolygonAt, fmtDim, toast, showRotBadge, applyMagneticAngle, Mat4, rayOBB, rayPlaneY };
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
