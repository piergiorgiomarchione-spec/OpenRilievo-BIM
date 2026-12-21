const WalkScanner = (() => {
  const round5cm = v => +(Math.round(v * 20) / 20).toFixed(2);
  let stream = null, running = false, raf = null, stepIdx = 0;
  let scanned = { walls: [], openings: [], furniture: [], L: 0, P: 0, H: 2.70 };

  const STEPS = [
    { type: "wall", desc: "Parete Sud rilevata (L raw 4.62m -> 4.60m, H 2.71m -> 2.70m)", apply: () => { scanned.L = round5cm(4.62); scanned.H = round5cm(2.71); } },
    { type: "window", desc: "Finestra F1 su Parete Sud (L 1.38m -> 1.40m, H 1.42m -> 1.40m, Hp 0.98m -> 1.00m)", apply: () => { scanned.openings.push({ kind: "window", code: "F1", wallIdx: 0, width: round5cm(1.38), height: round5cm(1.42), zElevation: round5cm(0.98) }); } },
    { type: "wall", desc: "Parete Est rilevata (P raw 3.84m -> 3.85m, angolo 90°)", apply: () => { scanned.P = round5cm(3.84); } },
    { type: "door", desc: "Porta P1 su Parete Nord (L 0.81m -> 0.80m, H 2.09m -> 2.10m)", apply: () => { scanned.openings.push({ kind: "door", code: "P1", wallIdx: 2, width: round5cm(0.81), height: round5cm(2.09), zElevation: 0 }); } },
    { type: "furniture", desc: "Oggetto riconosciuto: Divano 3P (2.14m -> 2.15m × 0.91m -> 0.90m)", apply: () => { scanned.furniture.push({ kind: "sofa", family: "sofa", variant: "3p", label: "Divano 3P (Scan)", L: round5cm(2.14), P: round5cm(0.91), H: round5cm(0.82) }); } },
    { type: "furniture", desc: "Oggetto riconosciuto: Tavolo (1.42m -> 1.40m × 0.86m -> 0.85m)", apply: () => { scanned.furniture.push({ kind: "table", family: "table", variant: "rect_140", label: "Tavolo (Scan)", seats: 4, L: round5cm(1.42), P: round5cm(0.86), H: round5cm(0.75) }); } }
  ];

  function log(msg) {
    const el = document.getElementById("scanLog");
    if (el) { const d = document.createElement("div"); d.textContent = "• " + msg; el.appendChild(d); el.scrollTop = el.scrollHeight; }
  }
  function drawHUD() {
    const c = document.getElementById("scanCanvas"); if (!c) return;
    const r = c.getBoundingClientRect(); if (!r.width || !r.height) return;
    c.width = r.width; c.height = r.height;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    // LiDAR depth mesh scanlines
    ctx.strokeStyle = "rgba(56, 189, 248, 0.22)"; ctx.lineWidth = 1;
    const t = (Date.now() * 0.05) % 40;
    for (let x = t; x < c.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, c.height); ctx.stroke(); }
    for (let y = t; y < c.height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.width, y); ctx.stroke(); }
    // Crosshair & LiDAR Floor Plane Preview
    const cx = c.width / 2, cy = c.height / 2;
    ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 26, cy); ctx.lineTo(cx + 26, cy); ctx.moveTo(cx, cy - 26); ctx.lineTo(cx, cy + 26); ctx.stroke();
    if (scanned.L > 0) {
      const bw = Math.min(c.width * 0.55, scanned.L * 32), bh = Math.min(c.height * 0.45, (scanned.P || 3.0) * 28);
      ctx.strokeStyle = "#38bdf8"; ctx.fillStyle = "rgba(56,189,248,0.14)"; ctx.lineWidth = 2;
      ctx.fillRect(cx - bw/2, cy - bh/2, bw, bh); ctx.strokeRect(cx - bw/2, cy - bh/2, bw, bh);
      ctx.fillStyle = "#ffffff"; ctx.font = "700 11px ui-monospace, monospace"; ctx.textAlign = "center";
      ctx.fillText(`L=${scanned.L.toFixed(2)}m × P=${(scanned.P||0).toFixed(2)}m (H=${scanned.H.toFixed(2)}m)`, cx, cy - bh/2 - 8);
    }
    if (running) raf = requestAnimationFrame(drawHUD);
  }
  async function start() {
    running = true; stepIdx = 0; scanned = { walls: [], openings: [], furniture: [], L: 0, P: 0, H: 2.70 };
    document.getElementById("scanLog").innerHTML = "";
    const hasXR = !!(navigator.xr);
    document.getElementById("scanStatus").textContent = hasXR ? "Attivo • WebXR LiDAR + Camera" : "Attivo • Camera / Walk-Through";
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        document.getElementById("scanVideo").srcObject = stream;
        log("Fotocamera posteriore avviata. Cammina e premi '➕ Rileva Parete / Oggetto' sui target.");
      } catch (_) {
        log("Fotocamera non disponibile: modalità Walk-Through guidata attiva.");
      }
    } else {
      log("Modalità Walk-Through guidata attiva (arrotondamento automatico ,0 / ,5 cm).");
    }
    document.getElementById("btnScanDetectStep").disabled = false;
    document.getElementById("btnScanImport").disabled = true;
    drawHUD();
  }
  function detectStep() {
    if (stepIdx >= STEPS.length) return Utils.toast("Scansione stanza completata! Premi Importa.");
    const stp = STEPS[stepIdx++];
    stp.apply();
    log("✅ " + stp.desc);
    if (scanned.L > 0 && scanned.P > 0) document.getElementById("btnScanImport").disabled = false;
  }
  function reset() {
    stepIdx = 0; scanned = { walls: [], openings: [], furniture: [], L: 0, P: 0, H: 2.70 };
    document.getElementById("scanLog").innerHTML = "Scansione azzerata. Premi '➕ Rileva Parete / Oggetto' mentre cammini.";
    document.getElementById("btnScanImport").disabled = true;
  }
  async function importToProject() {
    const L = round5cm(scanned.L || 4.50), P = round5cm(scanned.P || 3.80), H = round5cm(scanned.H || 2.70);
    const st = ProjectStore.state;
    if (!st.isDemo && st.walls.length > 0 && !(await UI.askConfirm("📱 Demo AR / LiDAR", "Sostituire il rilievo attuale con la scansione demo? (Puoi usare Annulla ↶)", "Importa"))) return;
    ProjectStore.snapshot();
    const layers = {}; for (const l of LAYERS_DEF) layers[l.id] = l.defaultOn!==false;
    const wIds = [Utils.uid("w"), Utils.uid("w"), Utils.uid("w"), Utils.uid("w")];
    ProjectStore.state = {
      isDemo: false, name: "Rilievo LiDAR/AR", unit: "m", roomHeight: H,
      station360: { x: L/2, y: P/2, z: 1.50 }, layers,
      walls: [
        { id: wIds[0], globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 0, y1: 0, x2: L, y2: 0, thickness: 0.30, height: H, wallType: "external", thicknessKnown: true, stratigraphy: "Rilevata LiDAR", innerSide: 1 },
        { id: wIds[1], globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: L, y1: 0, x2: L, y2: P, thickness: 0.30, height: H, wallType: "external", thicknessKnown: true, stratigraphy: "Rilevata LiDAR", innerSide: 1 },
        { id: wIds[2], globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: L, y1: P, x2: 0, y2: P, thickness: 0.10, height: H, wallType: "partition", thicknessKnown: true, stratigraphy: "Rilevata LiDAR", innerSide: 1 },
        { id: wIds[3], globalId: Utils.ifcGuid(), ifcClass: "IfcWall", x1: 0, y1: P, x2: 0, y2: 0, thickness: 0.10, height: H, wallType: "partition", thicknessKnown: true, stratigraphy: "Rilevata LiDAR", innerSide: 1 }
      ],
      columns: [],
      rooms: [{ id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: "VANO 01", use: "Rilievo LiDAR", floorMat: "parquet", height: H, poly: [{x:0,y:0},{x:L,y:0},{x:L,y:P},{x:0,y:P}] }],
      openings: scanned.openings.map(o => ({
        id: Utils.uid("op"), globalId: Utils.ifcGuid(), ifcClass: o.kind==="door"?"IfcDoor":"IfcWindow",
        kind: o.kind, code: o.code, hostWallId: wIds[o.wallIdx], distanceFromStart: round5cm(((o.wallIdx%2===0?L:P)-o.width)/2),
        width: o.width, height: o.height, zElevation: o.zElevation, side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere", leaves: 2
      })),
      electrical: [],
      furniture: scanned.furniture.map((f, i) => ({
        id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement",
        family: f.family, variant: f.variant, kind: f.kind, label: f.label, seats: f.seats,
        x: round5cm(L * (i===0 ? 0.45 : 0.72)), y: round5cm(P * (i===0 ? 0.78 : 0.35)), z: 0,
        L: f.L, P: f.P, H: f.H, rotDeg: 0
      }))
    };
    close(); ProjectStore.setSelected(null); ProjectStore.emit("lidar_import"); Plan2D.fitView();
    Utils.toast(`Rilievo LiDAR importato (${L.toFixed(2)}×${P.toFixed(2)}m, snap 5 cm)!`);
  }
  function close() {
    running = false; if (raf) cancelAnimationFrame(raf);
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    UI.closeModals();
  }
  return { start, detectStep, reset, importToProject, close, round5cm };
})();


/* ============================================================================
   MODULE 11: VOICE & CAD COMMAND LINE ENGINE (v1.4 — Zero Audio Output)
   - Web Speech API nativa (it-IT) + Input testo/dettatura tastiera Android offline
   - Parser italiano deterministico:
     * "Disegna stanza 1 3x5,50" (crea 4 muri numerati 1.1..1.4 + Vano)
     * "Aggiungi porta battente 80x210 su parete 1.1"
     * "Aggiungi finestra su parete 1.2 alta 150 larga 100 a 1 battente"
     * "Aggiungi 2 interruttori su parete 1.3" / "Aggiungi 3 prese su parete 1.4"
     * "Aggiungi termosifone 10 elementi alluminio su parete 1.2"
     * "Aggiungi punto luce centrale" / "Aggiungi 2 punti luce distanti 50 cm a soffitto"
     * "Annulla" / "Ripeti" / "Passa al 3D" / "Passa al 2D" / "Nuovo rilievo"
   ============================================================================ */
