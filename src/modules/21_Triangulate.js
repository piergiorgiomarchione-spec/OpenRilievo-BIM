const Triangulate = (() => {
  let mode = "quad";

  function solveQuad(L1, L2, L3, L4, D, diagType = "13") {
    const validTri = (a, b, c) => a > 0.05 && b > 0.05 && c > 0.05 && (a + b > c + 0.005) && (a + c > b + 0.005) && (b + c > a + 0.005);
    let pts;
    if (diagType === "24") {
      if (!validTri(L1, L4, D)) return { ok: false, err: `Triangolo (L1=${L1}, L4=${L4}, d24=${D}) geometricamente impossibile!` };
      if (!validTri(L2, L3, D)) return { ok: false, err: `Triangolo (L2=${L2}, L3=${L3}, d24=${D}) geometricamente impossibile!` };
      const p0 = { x: 0, y: 0 }, p1 = { x: L1, y: 0 };
      const cosA0 = Utils.clamp((L1*L1 + L4*L4 - D*D) / (2 * L1 * L4), -1, 1);
      const a0 = Math.acos(cosA0);
      const p3 = { x: L4 * Math.cos(a0), y: L4 * Math.sin(a0) };
      const vx = p3.x - p1.x, vy = p3.y - p1.y, ang13 = Math.atan2(vy, vx);
      const cosB = Utils.clamp((D*D + L2*L2 - L3*L3) / (2 * D * L2), -1, 1);
      const ang12 = ang13 - Math.acos(cosB);
      const p2 = { x: p1.x + L2 * Math.cos(ang12), y: p1.y + L2 * Math.sin(ang12) };
      pts = [p0, p1, p2, p3];
    } else {
      if (!validTri(L1, L2, D)) return { ok: false, err: `Triangolo (L1=${L1}, L2=${L2}, d13=${D}) geometricamente impossibile!` };
      if (!validTri(L3, L4, D)) return { ok: false, err: `Triangolo (L3=${L3}, L4=${L4}, d13=${D}) geometricamente impossibile!` };
      const p0 = { x: 0, y: 0 }, p1 = { x: L1, y: 0 };
      const cosT1 = Utils.clamp((L1*L1 + D*D - L2*L2) / (2 * L1 * D), -1, 1);
      const t1 = Math.acos(cosT1);
      const p2 = { x: D * Math.cos(t1), y: D * Math.sin(t1) };
      const cosPhi = Utils.clamp((D*D + L4*L4 - L3*L3) / (2 * D * L4), -1, 1);
      const phi = Math.acos(cosPhi);
      const p3 = { x: L4 * Math.cos(t1 + phi), y: L4 * Math.sin(t1 + phi) };
      pts = [p0, p1, p2, p3];
    }
    const angles = pts.map((p, i) => {
      const prev = pts[(i + 3) % 4], next = pts[(i + 1) % 4];
      const ux = prev.x - p.x, uy = prev.y - p.y, vx = next.x - p.x, vy = next.y - p.y;
      const dot = (ux*vx + uy*vy) / ((Math.hypot(ux, uy) * Math.hypot(vx, vy)) || 1);
      return +(Math.acos(Utils.clamp(dot, -1, 1)) * 180 / Math.PI).toFixed(1);
    });
    const m = Utils.polygonMetrics(pts);
    return { ok: true, pts: pts.map(p => ({ x: +p.x.toFixed(3), y: +p.y.toFixed(3) })), angles, area: +m.area.toFixed(2) };
  }

  function solveCorner(L1, L2, D) {
    if (!(L1 > 0.05 && L2 > 0.05 && D > 0.05 && L1 + L2 > D + 0.005 && L1 + D > L2 + 0.005 && L2 + D > L1 + 0.005)) {
      return { ok: false, err: `Triangolo (L1=${L1}, L2=${L2}, D=${D}) geometricamente impossibile!` };
    }
    const cosAng = Utils.clamp((L1*L1 + L2*L2 - D*D) / (2 * L1 * L2), -1, 1);
    const innerRad = Math.acos(cosAng);
    const deg = +(innerRad * 180 / Math.PI).toFixed(1);
    const p0 = { x: 0, y: 0 }, p1 = { x: L1, y: 0 };
    const p2 = { x: +(L1 - L2 * Math.cos(innerRad)).toFixed(3), y: +(L2 * Math.sin(innerRad)).toFixed(3) };
    return { ok: true, pts: [p0, p1, p2], angleDeg: deg };
  }

  function readInputs() {
    return {
      L1: Number(document.getElementById("triL1").value.trim().replace(",",".")) || 0,
      L2: Number(document.getElementById("triL2").value.trim().replace(",",".")) || 0,
      L3: Number(document.getElementById("triL3").value.trim().replace(",",".")) || 0,
      L4: Number(document.getElementById("triL4").value.trim().replace(",",".")) || 0,
      D:  Number(document.getElementById("triDiag").value.trim().replace(",",".")) || 0,
      diagType: document.getElementById("triDiagType").value || "13",
      H:  Utils.clamp(Number(document.getElementById("triH").value.trim().replace(",",".")) || ProjectStore.state.roomHeight, 1.8, 6.0),
      code: (document.getElementById("triCode").value || "").trim() || "VANO 01",
      use:  (document.getElementById("triUse").value || "").trim() || "Locale",
      anchor: document.getElementById("triAnchor").value || "auto"
    };
  }

  function renderPreview() {
    const c = document.getElementById("triPreviewCanvas"), stEl = document.getElementById("triStatus");
    const applyBtn = document.getElementById("btnTriApply");
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, r = c.getBoundingClientRect();
    const W = Math.max(240, r.width || 380), Hc = Math.max(150, r.height || 175);
    c.width = Math.round(W * dpr); c.height = Math.round(Hc * dpr);
    const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, Hc); ctx.fillStyle = "#070b12"; ctx.fillRect(0, 0, W, Hc);

    const v = readInputs();
    const res = mode === "quad" ? solveQuad(v.L1, v.L2, v.L3, v.L4, v.D, v.diagType) : solveCorner(v.L1, v.L2, v.D);
    if (!res.ok) {
      stEl.className = "tri-status err"; stEl.textContent = "⚠️ " + res.err;
      if (applyBtn) applyBtn.disabled = true;
      return;
    }
    if (applyBtn) applyBtn.disabled = false;
    stEl.className = "tri-status ok";
    stEl.textContent = mode === "quad"
      ? `✅ Area: ${res.area.toFixed(2)} m² • Angoli: ${res.angles.map((a,i)=>`P${i+1}=${a}°`).join(" | ")}`
      : `✅ Angolo interno esatto tra L1 e L2: ${res.angleDeg}°`;

    const pts = res.pts;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const p of pts) { minX=Math.min(minX,p.x); maxX=Math.max(maxX,p.x); minY=Math.min(minY,p.y); maxY=Math.max(maxY,p.y); }
    const sc = Math.min((W - 64) / Math.max(0.5, maxX - minX), (Hc - 48) / Math.max(0.5, maxY - minY));
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const toS = p => ({ x: W/2 + (p.x - cx) * sc, y: Hc/2 - (p.y - cy) * sc });
    const sp = pts.map(toS);

    if (mode === "quad") {
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.beginPath(); sp.forEach((p,i)=>i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.4; ctx.stroke();
      const [da, db] = v.diagType === "24" ? [sp[1], sp[3]] : [sp[0], sp[2]];
      ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 1.6; ctx.setLineDash([6,4]);
      ctx.beginPath(); ctx.moveTo(da.x, da.y); ctx.lineTo(db.x, db.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#fde68a"; ctx.font = "700 9.5px ui-monospace, monospace"; ctx.textAlign = "center";
      ctx.fillText(`d=${v.D.toFixed(2)}m`, (da.x+db.x)/2, (da.y+db.y)/2 - 5);
      const sideLens = [v.L1, v.L2, v.L3, v.L4];
      for (let i = 0; i < 4; i++) {
        const a = sp[i], b = sp[(i+1)%4];
        ctx.fillStyle = "#e2e8f0"; ctx.font = "700 9px ui-monospace, monospace";
        ctx.fillText(`L${i+1}=${sideLens[i].toFixed(2)}`, (a.x+b.x)/2, (a.y+b.y)/2 + (i===0?12:(i===2?-6:0)));
        ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#86efac"; ctx.font = "700 8.5px ui-monospace, monospace";
        ctx.fillText(`P${i+1}(${res.angles[i]}°)`, a.x + (i===1||i===2?18:-18), a.y + (i<2?11:-9));
      }
    } else {
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(sp[0].x, sp[0].y); ctx.lineTo(sp[1].x, sp[1].y); ctx.lineTo(sp[2].x, sp[2].y); ctx.stroke();
      ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 1.6; ctx.setLineDash([6,4]);
      ctx.beginPath(); ctx.moveTo(sp[0].x, sp[0].y); ctx.lineTo(sp[2].x, sp[2].y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#fde68a"; ctx.font = "700 9.5px ui-monospace, monospace"; ctx.textAlign = "center";
      ctx.fillText(`D=${v.D.toFixed(2)}m`, (sp[0].x+sp[2].x)/2, (sp[0].y+sp[2].y)/2 - 6);
      ctx.fillStyle = "#86efac"; ctx.font = "800 11px ui-monospace, monospace";
      ctx.fillText(`α = ${res.angleDeg}°`, sp[1].x - 12, sp[1].y - 12);
    }
  }

  function setMode(m) {
    mode = m;
    document.getElementById("btnTriModeQuad").classList.toggle("active", m === "quad");
    document.getElementById("btnTriModeCorner").classList.toggle("active", m === "corner");
    document.querySelectorAll(".tri-quad-only").forEach(el => { el.style.display = m === "quad" ? "flex" : "none"; });
    document.getElementById("lblTriDiag").textContent = m === "quad" ? "Diagonale d₁₃ / d₂₄ (m)" : "Diagonale D tra estremi (m)";
    renderPreview();
  }

  function open() {
    const st = ProjectStore.state;
    document.getElementById("triCode").value = `VANO ${String((st.rooms || []).length + 1).padStart(2, "0")}`;
    document.getElementById("triH").value = (st.roomHeight || 2.70).toFixed(2);
    document.getElementById("modalTriangulate").classList.add("open");
    requestAnimationFrame(renderPreview);
  }

  function transformToAnchor(pts, anchorMode) {
    const st = ProjectStore.state, sel = ProjectStore.selected;
    if (anchorMode === "wall" && sel && (sel.type === "wall" || sel.type === "wall_endpoint")) {
      const w = ProjectStore.getWallById(sel.id);
      if (w) {
        const wv=Utils.wallVec(w),off=Utils.getWallOffsets(w),sign=-off.sIn;
        const ux=sign*wv.ux,uy=sign*wv.uy,nx=-uy,ny=ux;
        const bx=(sign<0?w.x2:w.x1)+wv.nx*off.dOut,by=(sign<0?w.y2:w.y1)+wv.ny*off.dOut;
        return pts.map(p => ({ x: +(bx + ux * p.x + nx * p.y).toFixed(3), y: +(by + uy * p.x + ny * p.y).toFixed(3) }));
      }
    }
    let offX = 0;
    for (const w of st.walls) offX = Math.max(offX, w.x1, w.x2);
    if (st.walls.length) offX = +(offX + 0.60).toFixed(2);
    return pts.map(p => ({ x: +(p.x + offX).toFixed(3), y: +p.y.toFixed(3) }));
  }

  function apply() {
    const v = readInputs(), st = ProjectStore.state;
    if (mode === "quad") {
      const res = solveQuad(v.L1, v.L2, v.L3, v.L4, v.D, v.diagType);
      if (!res.ok) return Utils.toast("⚠️ " + res.err, 3000);
      const worldPts = transformToAnchor(res.pts, v.anchor);
      ProjectStore.snapshot(); st.isDemo = false;
      const rNum = (st.rooms || []).length + 1;
      ProjectStore.addRoomWithSharedWalls(worldPts, { rNum, code: v.code, use: v.use, mat: "parquet", H: v.H });
      UI.closeModals();
      ProjectStore.emit("tri_quad");
      Plan2D.fitView();
      Utils.toast(`✅ ${v.code} fuori squadro creato (${res.area.toFixed(2)} m² • angoli ${res.angles.join("°/")}°)!`, 3200);
    } else {
      const res = solveCorner(v.L1, v.L2, v.D);
      if (!res.ok) return Utils.toast("⚠️ " + res.err, 3000);
      const worldPts = transformToAnchor(res.pts, v.anchor);
      ProjectStore.snapshot(); st.isDemo = false;
      const pref = Math.max(1, (st.rooms || []).length || 1);
      for (let i = 0; i < 2; i++) {
        let idx = 1; while (st.walls.some(o => o.wallCode === `${pref}.${idx}`)) idx++;
        st.walls.push({
          id: Utils.uid("w"), wallCode: `${pref}.${idx}`, globalId: Utils.ifcGuid(), ifcClass: "IfcWall",
          x1: worldPts[i].x, y1: worldPts[i].y, x2: worldPts[i+1].x, y2: worldPts[i+1].y,
          thickness: 0.30, height: v.H, wallType: "external", thicknessKnown: true,
          stratigraphy: `Muratura fuori squadro (${res.angleDeg}°)`, innerSide: 1
        });
      }
      UI.closeModals();
      ProjectStore.emit("tri_corner");
      Plan2D.fitView();
      Utils.toast(`✅ Angolo fuori squadro ${res.angleDeg}° creato (${v.L1.toFixed(2)}m + ${v.L2.toFixed(2)}m)!`, 3000);
    }
  }

  function init() {
    document.getElementById("btnTriModeQuad").addEventListener("click", () => setMode("quad"));
    document.getElementById("btnTriModeCorner").addEventListener("click", () => setMode("corner"));
    ["triL1","triL2","triL3","triL4","triDiag","triDiagType"].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.addEventListener("input", renderPreview); el.addEventListener("change", renderPreview); }
    });
    document.getElementById("btnTriApply").addEventListener("click", apply);
  }
  return { init, open, setMode, solveQuad, solveCorner, renderPreview, apply };
})();

/* ============================================================================
   MODULE 14: CADASTRAL PDF DECODER (CCITT G4 / Flate / JPEG) & AUTO-VECTORIZER
   - 100% offline: decodifica PDF catastali italiani (CCITT Group 4
     1-bit, FlateDecode, DCTDecode JPEG) + estrae muri, porte, finestre e vani!
   ============================================================================ */
