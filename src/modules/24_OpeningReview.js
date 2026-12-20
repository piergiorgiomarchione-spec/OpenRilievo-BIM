const OpeningReview = (() => {
  let active=false, session=null;
  const draft=new Map();
  function view(op){return active && session===ProjectStore.state.openings ? draft.get(op.id)||op : op}
  function reset(){active=false;session=null;draft.clear();updateHud()}

  const CYCLE = ["door", "window", "french_door", "aperture", "none"];
  const STYLES = {
    door:        { short: "🟠 Porta",   fill2D: "rgba(249,115,22,0.44)",  stroke2D: "#f97316", badgeBg: "rgba(194,65,12,0.94)",  glCol: [0.98, 0.45, 0.09, 0.56], glEdge: [0.99, 0.58, 0.22, 1] },
    window:      { short: "🔵 Fin.",    fill2D: "rgba(14,165,233,0.44)",  stroke2D: "#0ea5e9", badgeBg: "rgba(3,105,161,0.94)",  glCol: [0.06, 0.65, 0.94, 0.56], glEdge: [0.35, 0.82, 1.00, 1] },
    french_door: { short: "🟣 PF",      fill2D: "rgba(168,85,247,0.44)",  stroke2D: "#a855f7", badgeBg: "rgba(126,34,206,0.94)", glCol: [0.66, 0.33, 0.97, 0.56], glEdge: [0.80, 0.52, 1.00, 1] },
    aperture:    { short: "🟢 Apertura",   fill2D: "rgba(34,197,94,0.40)",   stroke2D: "#22c55e", badgeBg: "rgba(21,128,61,0.94)",  glCol: [0.13, 0.78, 0.37, 0.46], glEdge: [0.32, 0.92, 0.52, 1] },
    none:        { short: "✖️ Muro",    fill2D: "rgba(239,68,68,0.42)",   stroke2D: "#ef4444", badgeBg: "rgba(153,27,27,0.94)",  glCol: [0.58, 0.16, 0.16, 0.52], glEdge: [0.96, 0.32, 0.32, 1] }
  };

  function getStateKey(op) { op=view(op);return op._revState || op.kind || "door"; }
  function styleOf(op) { return STYLES[getStateKey(op)] || STYLES.door; }

  function applyKindToOpening(op, key) {
    const original=session.find(o=>o.id===op.id);
    op={...original};
    draft.set(op.id,op);
    if(key===original.kind)return;
    if (key === "none") {
      op._revState = "none";
      return;
    }
    delete op._revState;
    op.kind = key;
    op.ifcClass = key === "door" ? "IfcDoor" : "IfcWindow";
    if (key === "door") { op.height = 2.10; op.zElevation = 0.0; op.leaves = 1; }
    else if (key === "window") { op.height = 1.40; op.zElevation = 1.00; op.leaves = op.width >= 1.15 ? 2 : 1; }
    else if (key === "french_door") { op.height = 2.20; op.zElevation = 0.0; op.leaves = op.width >= 1.15 ? 2 : 1; }
    else if (key === "aperture") { op.height = 2.20; op.zElevation = 0.0; op.archStyle = "rect"; }
  }

  function updateHud() {
    const hud = document.getElementById("openingReviewHud");
    const b3 = document.getElementById("btnReviewOpenings3D");
    if (hud) hud.classList.toggle("open", active);
    if (b3) b3.classList.toggle("active", active);
    if (!active) return;
    const ops = ProjectStore.state.openings || [];
    const cnt = { door: 0, window: 0, french_door: 0, aperture: 0, none: 0 };
    for (const op of ops) cnt[getStateKey(op)] = (cnt[getStateKey(op)] || 0) + 1;
    const box = document.getElementById("revCounts");
    if (box) {
      box.innerHTML =
        `<span class="rev-chip" style="background:rgba(249,115,22,0.22);border:1px solid #f97316;color:#fed7aa;">🟠 ${cnt.door}</span>` +
        `<span class="rev-chip" style="background:rgba(14,165,233,0.22);border:1px solid #0ea5e9;color:#bae6fd;">🔵 ${cnt.window}</span>` +
        `<span class="rev-chip" style="background:rgba(168,85,247,0.22);border:1px solid #a855f7;color:#e9d5ff;">🟣 ${cnt.french_door}</span>` +
        `<span class="rev-chip" style="background:rgba(34,197,94,0.22);border:1px solid #22c55e;color:#bbf7d0;">🟢 ${cnt.aperture}</span>` +
        (cnt.none ? `<span class="rev-chip" style="background:rgba(239,68,68,0.22);border:1px solid #ef4444;color:#fecaca;">✖️ ${cnt.none}</span>` : "");
    }
  }

  function start(fromImport = false) {
    const ops = ProjectStore.state.openings || [];
    if (!ops.length) return Utils.toast("Nessuna apertura da verificare nel rilievo.");
    session=ops;draft.clear();
    active = true;
    ProjectStore.setSelected(null, false);
    updateHud();
    Plan2D.render();
    WebGL3D.rebuildScene();
    if (!fromImport) Utils.toast("🔍 Verifica Aperture attiva! Clicca su qualsiasi box colorato in 2D o 3D per cambiare tipo.", 3200);
  }

  function cycleOpening(opId) {
    if (!active) return;
    const op = (ProjectStore.state.openings || []).find(o => o.id === opId);
    if(!op||op.doorType==="basculante")return;
    const cur = getStateKey(op);
    const nxt = CYCLE[(CYCLE.indexOf(cur) + 1) % CYCLE.length];
    applyKindToOpening(op, nxt);
    updateHud();
    Plan2D.render();
    WebGL3D.rebuildScene();
    Utils.toast(`${STYLES[nxt].short} (${op.width.toFixed(2)} m)`, 1200);
  }

  function bulkSet(targetWallType, newKind) {
    if (!active) return;
    let n = 0;
    const rooms = ProjectStore.state.rooms || [];
    for (const op of (ProjectStore.state.openings || [])) {
      const w = ProjectStore.getWallById(op.hostWallId);
      if(!w||op.doorType==="basculante"||view(op)._revState==="none")continue;
      let match = (w.wallType === targetWallType);
      if (targetWallType === "partition" || targetWallType === "external") {
        // Also treat any opening with internal rooms on BOTH sides (e.g. thick internal spine wall) as internal!
        const v = Utils.wallVec(w), midA = op.distanceFromStart + op.width / 2;
        const ox = w.x1 + v.ux * midA, oy = w.y1 + v.uy * midA;
        const {th,dMid}=Utils.getWallOffsets(w), probe=th/2+.06;
        const inA = rooms.some(rm => !Utils.isRoomExternal(rm) && rm.poly && Utils.pointInPoly(ox + v.nx * (dMid+probe), oy + v.ny * (dMid+probe), rm.poly));
        const inB = rooms.some(rm => !Utils.isRoomExternal(rm) && rm.poly && Utils.pointInPoly(ox + v.nx * (dMid-probe), oy + v.ny * (dMid-probe), rm.poly));
        if (inA && inB) match = targetWallType==="partition";
      }
      if (match) {
        applyKindToOpening(op, newKind);
        n++;
      }
    }
    updateHud();
    Plan2D.render();
    WebGL3D.rebuildScene();
    Utils.toast(`✅ Aggiornate ${n} aperture su muri ${targetWallType === "external" ? "esterni" : "interni"} → ${STYLES[newKind].short}`);
  }

  function acceptAll() {
    if (!active) return;
    ProjectStore.snapshot();
    const st = ProjectStore.state;
    const kept = (st.openings || []).map(view).filter(op => op._revState !== "none");
    const removed = (st.openings || []).length - kept.length;
    const codes=new Set(kept.filter(o=>!draft.has(o.id)||session.find(a=>a.id===o.id)?.kind===o.kind).map(o=>o.code));
    const counters = { door: 0, window: 0, french_door: 0, aperture: 0 };
    for (const op of kept) {
      delete op._revState;
      if(!draft.has(op.id)||session.find(a=>a.id===op.id)?.kind===op.kind)continue;
      const pref = op.kind === "door" ? "P" : (op.kind === "french_door" ? "PF" : (op.kind === "aperture" ? "A" : "F"));
      do { op.code=pref+(++counters[op.kind]); } while(codes.has(op.code));
      codes.add(op.code);
    }
    st.openings.splice(0,st.openings.length,...kept);
    reset();
    ProjectStore.emit("opening_review_accept");
    Utils.toast(`✅ Confermati ${kept.length} infissi/aperture${removed ? ` (${removed} chiusi come muro pieno)` : ""}!`, 3000);
  }

  function cancel() {
    if (!active) return;
    reset();
    Plan2D.render();
    WebGL3D.rebuildScene();
    Utils.toast("Verifica aperture chiusa");
  }

  function init() {
    ProjectStore.subscribe(()=>{if(active&&session!==ProjectStore.state.openings) reset()});
    document.getElementById("btnRevExtWin").addEventListener("click", () => bulkSet("external", "window"));
    document.getElementById("btnRevIntDoor").addEventListener("click", () => bulkSet("partition", "door"));
    document.getElementById("btnRevAcceptAll").addEventListener("click", acceptAll);
    document.getElementById("btnRevCancel").addEventListener("click", cancel);
  }

  return { get active() { return active; }, view, styleOf, start, cycleOpening, bulkSet, acceptAll, cancel, init };
})();

/* ============================================================================
   MODULE 17: COMMUNITY FEEDBACK, SCREENSHOT & AI 12H PIPELINE BRIDGE (OFFLINE-SAFE)
   ============================================================================ */
