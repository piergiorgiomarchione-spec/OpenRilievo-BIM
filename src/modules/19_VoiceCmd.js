const VoiceCmd = (() => {
  let recog = null, listening = false, cloudVoiceAllowed = false;
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  function toMeters(valStr, forceCmThreshold = 25, explicitUnit = "") {
    const n = parseFloat(String(valStr).replace(",", "."));
    if (isNaN(n)) return 0;
    if (explicitUnit === "cm") return +(n / 100).toFixed(3);
    if (explicitUnit === "m") return +n.toFixed(3);
    return n >= forceCmThreshold ? +(n / 100).toFixed(3) : +n.toFixed(3);
  }

  function findWallByCode(txt) {
    const st = ProjectStore.state;
    // Match explicit "parete 1.2", "muro 2,1", "su 1.3", "parete 1 2"
    const m = txt.match(/(?:parete|muro|su)\s+(\d+)\s*[\.,\s]\s*(\d+)/i) || txt.match(/\b(\d+)\s*[\.,]\s*(\d+)\b/);
    if (m) {
      const target = `${m[1]}.${m[2]}`;
      const found = st.walls.find(w => w.wallCode === target);
      if (found) return { wall: found, missingCode: null };
      // Do NOT silently attach to another room's wall! Report exact missing wall code!
      return { wall: null, missingCode: target };
    }
    const sel = ProjectStore.selected;
    if (sel && (sel.type === "wall" || sel.type === "wall_endpoint")) return { wall: ProjectStore.getWallById(sel.id), missingCode: null };
    return { wall: st.walls[0] || null, missingCode: null };
  }

  function getActiveRoomCenter() {
    const st = ProjectStore.state;
    if (st.rooms && st.rooms.length) {
      const rm = st.rooms[st.rooms.length - 1];
      const m = Utils.polygonMetrics(rm.poly);
      return { cx: m.cx, cy: m.cy, rm };
    }
    return { cx: st.station360.x, cy: st.station360.y, rm: null };
  }

  function normalizeSpokenItalian(raw) {
    let s = raw.toLowerCase().trim();
    const words = { "uno": "1", "una": "1", "un": "1", "due": "2", "tre": "3", "quattro": "4", "cinque": "5", "sei": "6", "sette": "7", "otto": "8", "nove": "9", "dieci": "10", "dodici": "12", "zero": "0" };
    s = s.replace(/\b(zero|uno|una|un|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|dodici)\b/g, m => words[m] || m);
    s = s.replace(/\bper\b/g, "x").replace(/×/g, "x");
    return s;
  }

  function run(rawText) {
    const input = document.getElementById("cmdInput");
    const txt = (rawText !== undefined ? rawText : (input ? input.value : "")).trim();
    if (!txt) return;
    if (input) input.value = txt;
    const s = normalizeSpokenItalian(txt);
    const st = ProjectStore.state;

    // 1. NAVIGATION & CONTROL COMMANDS
    if (/^(annulla|undo|indietro)\b/.test(s)) { ProjectStore.undo(); return; }
    if (/^(ripeti|redo)\b/.test(s)) { ProjectStore.redo(); return; }
    if (/(passa|vai|apri|vista).*(3d|studio)/.test(s)) { document.querySelector('[data-tab="view3d"]').click(); Utils.toast("Vista 3D Studio"); return; }
    if (/(passa|vai|apri|vista).*(2d|plan)/.test(s)) { document.querySelector('[data-tab="plan2d"]').click(); Utils.toast("Vista Plan 2D"); return; }
    if (/(passa|vai|apri|vista).*(abach|tabell)/.test(s)) { document.querySelector('[data-tab="schedules"]').click(); Utils.toast("Vista Abachi"); return; }
    if (/(nuovo rilievo|cancella tutto|azzera)/.test(s)) { ProjectStore.clearAllForNewSurvey(); return; }
    if (/(centra|inquadra)/.test(s)) { Plan2D.fitView(); return; }
    if (/(chiudi\s+(?:vano|stanza|muro|perimetro)|ricostruisci\s+muro)/.test(s)) { ProjectStore.previewCloseRoom(); return; }

    // 2a. DRAW SINGLE WALL: "Disegna muro 4,50" / "Disegna parete 3,20 nord" / "Disegna tramezzo 2,80"
    if (/(disegna|crea|aggiungi|traccia)\s+(?:un\s+|una\s+)?(muro|parete|tramezzo)/.test(s) && !/(porta|finestra|apertura|interruttor|pres|termosifon|quadr|caldai|clima|estintor|luce)/.test(s)) {
      const mLen = s.match(/(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const len = mLen ? WalkScanner.round5cm(toMeters(mLen[1], 25, mLen[2] || "")) : 3.00;
      const isInt = /tramezzo|intern/.test(s);
      let dx = 1, dy = 0, dirLbl = "Est";
      if (/nord|su|alto/.test(s)) { dx = 0; dy = 1; dirLbl = "Nord"; }
      else if (/sud|giu|basso/.test(s)) { dx = 0; dy = -1; dirLbl = "Sud"; }
      else if (/ovest|sinistra|sx/.test(s)) { dx = -1; dy = 0; dirLbl = "Ovest"; }
      ProjectStore.snapshot();
      if (st.isDemo) {
        st.isDemo = false; st.name = "Rilievo Vocale";
        st.walls = []; st.columns = []; st.rooms = []; st.openings = []; st.electrical = []; st.furniture = [];
      }
      let sx = 0, sy = 0;
      if (st.walls.length) { const lw = st.walls[st.walls.length - 1]; sx = lw.x2; sy = lw.y2; }
      const ex = +(sx + dx * len).toFixed(3), ey = +(sy + dy * len).toFixed(3);
      const pref = Math.max(1, (st.rooms || []).length || 1);
      let idx = 1; while (st.walls.some(o => o.wallCode === `${pref}.${idx}`)) idx++;
      const nw = {
        id: Utils.uid("w"), wallCode: `${pref}.${idx}`, globalId: Utils.ifcGuid(), ifcClass: "IfcWall",
        x1: sx, y1: sy, x2: ex, y2: ey,
        thickness: isInt ? 0.10 : 0.30, height: st.roomHeight,
        wallType: isInt ? "partition" : "external", thicknessKnown: true,
        stratigraphy: isInt ? "Tramezzo 10 cm (vocale)" : "Muratura 30 cm (vocale)",
        innerSide: 1, referenceLine: "inner"
      };
      st.walls.push(nw);
      ProjectStore.setSelected({ type: "wall", id: nw.id }, false);
      ProjectStore.emit("voice_wall");
      Plan2D.fitView();
      Utils.toast(`✅ ${isInt ? "Tramezzo" : "Parete"} ${nw.wallCode} (${len.toFixed(2)} m → ${dirLbl}) creata!`, 2600);
      return;
    }

    // 2. DRAW ROOM: "Disegna stanza 4x3,50" OR "Disegna stanza 1 3x5,50" (never mistake first dim "4" for room number!)
    if (/(disegna|crea|aggiungi|nuov[ao])\s+(?:un\s+|una\s+|1\s+)?(stanza|vano|camera|bagno|soggiorno|cucina|locale)/.test(s)) {
      const mDim = s.match(/(\d+(?:[\.,]\d+)?)\s*x\s*(\d+(?:[\.,]\d+)?)/);
      const sNoDim = mDim ? s.replace(mDim[0], " ") : s;
      const mRoomNum = sNoDim.match(/(?:stanza|vano)\s+(\d+)\b/);
      const rNum = mRoomNum ? parseInt(mRoomNum[1], 10) : (st.isDemo ? 1 : ((st.rooms || []).length + 1));
      const L = mDim ? WalkScanner.round5cm(toMeters(mDim[1], 50)) : 4.00;
      const P = mDim ? WalkScanner.round5cm(toMeters(mDim[2], 50)) : 3.50;
      const mH = s.match(/(?:alta|altezza|h)\s*=?\s*(\d+(?:[\.,]\d+)?)/);
      const H = mH ? WalkScanner.round5cm(toMeters(mH[1])) : st.roomHeight;
      const useMatch = s.match(/\b(soggiorno|camera|bagno|cucina|disimpegno|studio|balcone|ingresso)\b/);
      const use = useMatch ? (useMatch[1][0].toUpperCase() + useMatch[1].slice(1)) : `Stanza ${rNum}`;

      ProjectStore.snapshot();
      if (st.isDemo) {
        // Clear demo automatically on first voice room creation so numbering starts clean!
        st.isDemo = false; st.name = "Rilievo Vocale";
        st.walls = []; st.columns = []; st.rooms = []; st.openings = []; st.electrical = []; st.furniture = [];
      }
      const isAdj = /(adiacente|accanto|attaccato|su\s+parete|alla\s+parete|a\s+parete)/.test(s);
      const adjRes = isAdj ? findWallByCode(s) : { wall: null, missingCode: null };
      if (adjRes.missingCode) {
        const avail = st.walls.map(w => w.wallCode).filter(Boolean).join(", ") || "nessuna";
        Utils.toast(`⚠️ Parete ${adjRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3400);
        return;
      }
      const adjW = adjRes.wall;
      let polyNew;
      if (adjW) {
        const v = Utils.wallVec(adjW), outNx = -v.nx * adjW.innerSide, outNy = -v.ny * adjW.innerSide;
        const p0 = { x: adjW.x1, y: adjW.y1 };
        const p1 = { x: adjW.x1 + v.ux * L, y: adjW.y1 + v.uy * L };
        const p2 = { x: p1.x + outNx * P, y: p1.y + outNy * P };
        const p3 = { x: p0.x + outNx * P, y: p0.y + outNy * P };
        polyNew = [p0, p1, p2, p3];
      } else {
        let offX = 0, baseY = 0;
        if (st.walls.length) {
          offX = -1e9;
          for (const w of st.walls) offX = Math.max(offX, w.x1, w.x2);
          let minYAtMaxX = 1e9;
          for (const w of st.walls) {
            if (Math.abs(w.x1 - offX) < 0.08) minYAtMaxX = Math.min(minYAtMaxX, w.y1);
            if (Math.abs(w.x2 - offX) < 0.08) minYAtMaxX = Math.min(minYAtMaxX, w.y2);
          }
          baseY = minYAtMaxX < 1e8 ? minYAtMaxX : 0;
        }
        const x0 = +offX.toFixed(3), y0 = +baseY.toFixed(3), x1 = +(x0 + L).toFixed(3), y1 = +(y0 + P).toFixed(3);
        polyNew = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
      }
      ProjectStore.addRoomWithSharedWalls(polyNew, {
        rNum, code: `VANO ${String(rNum).padStart(2, "0")}`, use,
        mat: use === "Bagno" ? "ceramica" : "parquet", H
      });
      ProjectStore.setSelected(null);
      ProjectStore.emit("voice_room");
      Plan2D.fitView();
      Utils.toast(`✅ Stanza ${rNum} (${L.toFixed(2)}×${P.toFixed(2)}m) • Pareti ${rNum}.1 – ${rNum}.4`, 2600);
      return;
    }

    // 3. DOOR / WINDOW / FRENCH DOOR:
    //    "Aggiungi porta battente 80x210 su parete 1.1"
    //    "Aggiungi finestra su parete 1.2 alta 150 larga 100 a 1 battente"
    if (/(porta|finestra|apertura)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) {
        const avail = st.walls.map(x => x.wallCode).filter(Boolean).join(", ") || "nessuna";
        return Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3400);
      }
      const w = wRes.wall;
      if (!w) return Utils.toast("⚠️ Nessuna parete trovata! Crea prima una stanza.");
      const isPF = /porta[\s-]*finestra/.test(s);
      const isWin = !isPF && /finestra/.test(s);
      const isAp = /apertura/.test(s);
      const kind = isPF ? "french_door" : (isWin ? "window" : (isAp ? "aperture" : "door"));

      let width = kind === "door" ? 0.80 : 1.20;
      let height = kind === "window" ? 1.40 : (kind === "french_door" ? 2.20 : 2.10);
      let zElev = kind === "window" ? 1.00 : 0.0;

      const mPair = s.match(/(\d+(?:[\.,]\d+)?)\s*x\s*(\d+(?:[\.,]\d+)?)/);
      if (mPair) { width = toMeters(mPair[1]); height = toMeters(mPair[2]); }
      const mW = s.match(/(?:larga|larghezza|l)\s*=?\s*(\d+(?:[\.,]\d+)?)/);
      const mH = s.match(/(?:alta|altezza|h)\s*=?\s*(\d+(?:[\.,]\d+)?)/);
      const mS = s.match(/(?:parapetto|soglia|hp)\s*=?\s*(\d+(?:[\.,]\d+)?)/);
      if (mW) width = toMeters(mW[1]);
      if (mH) height = toMeters(mH[1]);
      if (mS) zElev = toMeters(mS[1]);

      const mLeaves = s.match(/(\d+)\s*(?:battent|ant)/);
      const leaves = mLeaves ? Utils.clamp(parseInt(mLeaves[1], 10), 1, 2) : (kind === "window" ? 2 : 1);
      const swingDir = /\b(destra|dx)\b/.test(s) ? "DX" : "SX";
      const vLen = Utils.wallVec(w).len;
      const codePrefix = kind === "door" ? "P" : (kind === "window" ? "F" : (kind === "aperture" ? "AP" : "PF"));
      const code = codePrefix + (st.openings.filter(o => o.kind === kind).length + 1);

      ProjectStore.snapshot();
      const op = {
        id: Utils.uid("op"), globalId: Utils.ifcGuid(),
        ifcClass: kind === "door" ? "IfcDoor" : (kind === "aperture" ? "IfcOpeningElement" : "IfcWindow"),
        kind, code, hostWallId: w.id,
        distanceFromStart: +Math.max(0.10, (vLen - width) / 2).toFixed(2),
        width: Utils.clamp(width, 0.40, Math.max(0.45, vLen - 0.15)),
        height: Utils.clamp(height, 0.40, w.height - 0.05),
        zElevation: zElev, side: 1, doorType: /scorrev/.test(s) ? "scorrevole" : "battente",
        swingDir, swingSense: /tirare/.test(s) ? "tirare" : "spingere", leaves
      };
      st.openings.push(op);
      ProjectStore.setSelected({ type: "opening", id: op.id }, false);
      ProjectStore.emit("voice_opening");
      Utils.toast(`✅ ${code} (${op.width.toFixed(2)}×${op.height.toFixed(2)}m) su parete ${w.wallCode}`, 2500);
      return;
    }

    // 4. CEILING LIGHTS:
    //    "Aggiungi punto luce centrale"
    //    "Aggiungi 2 punti luce distanti 50 cm tra di loro a soffitto"
    if (/(punto\s*luce|punti\s*luce|luce.*soffitto|lampada.*soffitto)/.test(s) && !/parete\s+\d/.test(s)) {
      const mQty = s.match(/(\d+)\s*(?:punti?\s*luce|luci|lampad)/);
      const qty = mQty ? Utils.clamp(parseInt(mQty[1], 10), 1, 6) : 1;
      const mDist = s.match(/(?:distanti|distanza|spaziati)\s*(?:di\s*)?(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      let dist = 1.00;
      if (mDist) {
        const rawD = parseFloat(mDist[1].replace(",", "."));
        dist = mDist[2] === "cm" || rawD > 10 ? rawD / 100 : rawD;
      }
      const { cx, cy } = getActiveRoomCenter();
      ProjectStore.snapshot();
      const startX = cx - ((qty - 1) * dist) / 2;
      for (let i = 0; i < qty; i++) {
        st.electrical.push({
          id: Utils.uid("el"), globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE",
          family: "elec_base", variant: "ceiling_light", kind: "ceiling_light", layer: "IMPIANTI_LUCE",
          label: qty > 1 ? `Luce Soffitto ${i + 1}` : "Punto Luce Centrale",
          hostWallId: null, x: +(startX + i * dist).toFixed(3), y: +cy.toFixed(3), zElevation: st.roomHeight
        });
      }
      ProjectStore.emit("voice_lights");
      Utils.toast(`✅ ${qty} punt${qty > 1 ? "i" : "o"} luce a soffitto` + (qty > 1 ? ` (passo ${Math.round(dist * 100)} cm)` : " (centrale)"), 2500);
      return;
    }

    // 5. WALL-HOSTED MEP & FIRE SAFETY:
    //    "Aggiungi 2 interruttori su parete 1.3"
    //    "Aggiungi 3 prese su parete 1.4"
    //    "Aggiungi termosifone 10 elementi alluminio su parete 1.2"
    //    "Aggiungi estintore su parete 1.1" / "Aggiungi quadro 12 moduli su parete 1.1"
    if (/(interruttor|placc|pres|termosifon|radiator|termoarred|quadr|caldai|clima|condizionator|estintor|idrant|nasp|pulsante|applique|luce)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) {
        const avail = st.walls.map(x => x.wallCode).filter(Boolean).join(", ") || "nessuna";
        return Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3400);
      }
      const w = wRes.wall;
      if (!w) return Utils.toast("⚠️ Specifica una parete valida (es. parete 1.1).");
      const vLen = Utils.wallVec(w).len;
      const mQty = s.match(/(?:aggiungi|inserisci|metti)\s+(\d+)\s+(?!element|modul)/);
      const qty = mQty ? Utils.clamp(parseInt(mQty[1], 10), 1, 8) : 1;

      ProjectStore.snapshot();
      let desc = "";
      for (let i = 0; i < qty; i++) {
        const along = +(vLen * (i + 1) / (qty + 1)).toFixed(2);
        let obj = null;
        if (/interruttor|placc/.test(s)) {
          obj = { ifcClass: "IfcSwitchingDevice", predefinedType: "TOGGLESWITCH", family: "elec_base", variant: "switch", kind: "switch", layer: "IMPIANTI_LUCE", label: "Placca Luce", L: 0.14, H: 0.10, zElevation: 1.10 };
          desc = `${qty} interrutt.`;
        } else if (/pres/.test(s)) {
          obj = { ifcClass: "IfcOutlet", predefinedType: "POWEROUTLET", family: "elec_base", variant: "outlet", kind: "outlet", layer: "IMPIANTI_FM", label: "Presa FM", L: 0.14, H: 0.10, zElevation: 0.30 };
          desc = `${qty} prese FM`;
        } else if (/termosifon|radiator|termoarred/.test(s)) {
          const mEl = s.match(/(\d+)\s*element/);
          const elements = mEl ? Utils.clamp(parseInt(mEl[1], 10), 2, 30) : 8;
          const mat = /ghisa/.test(s) ? "Ghisa" : (/acciaio/.test(s) ? "Acciaio" : (/termoarred/.test(s) ? "Termoarredo" : "Alluminio"));
          const L = +(elements * (mat === "Ghisa" ? 0.07 : 0.08)).toFixed(2);
          obj = { ifcClass: "IfcSpaceHeater", predefinedType: "RADIATOR", family: "radiator", variant: mat.toLowerCase(), kind: "radiator", layer: "IMPIANTI_IDRAULICI", label: `Termosifone ${mat} (${elements}el)`, mat, elements, L, H: mat === "Termoarredo" ? 1.20 : 0.60, zElevation: mat === "Termoarredo" ? 1.20 : 0.50 };
          desc = `Termosifone ${mat} ${elements}el`;
        } else if (/quadr/.test(s)) {
          const mMod = s.match(/(\d+)\s*modul/);
          const modules = mMod ? Utils.clamp(parseInt(mMod[1], 10), 2, 48) : 6;
          obj = { ifcClass: "IfcElectricDistributionBoard", predefinedType: "DISTRIBUTIONBOARD", family: "panel", variant: "q_mod", kind: "panel", layer: "IMPIANTI_FM", label: `Quadro ${modules}M`, modules, L: +(0.08 + modules * 0.022).toFixed(2), H: 0.18, zElevation: 1.50 };
          desc = `Quadro ${modules}M`;
        } else if (/estintor/.test(s)) {
          obj = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: "USERDEFINED", family: "fire_ext", variant: "ext_polv", kind: "ext_polv", layer: "SICUREZZA_ANTINCENDIO", label: "Estintore Polvere 6 kg", radius: 15, L: 0.22, H: 0.55, zElevation: 0.90 };
          desc = `Estintore`;
        } else if (/idrant|nasp/.test(s)) {
          const isN = /nasp/.test(s);
          obj = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: isN ? "HOSEREEL" : "FIREHYDRANT", family: "fire_hydrant", variant: isN ? "naspo" : "idrante_45", kind: isN ? "naspo" : "idrante_45", layer: "SICUREZZA_ANTINCENDIO", label: isN ? "Naspo Antincendio" : "Idrante UNI 45", radius: 20, L: 0.55, H: 0.65, zElevation: 1.10 };
          desc = isN ? "Naspo" : "Idrante UNI 45";
        } else if (/pulsante/.test(s)) {
          obj = { ifcClass: "IfcAlarm", predefinedType: "BREAKGLASSBUTTON", family: "fire_alarm", variant: "pulsante_em", kind: "pulsante_em", layer: "SICUREZZA_ANTINCENDIO", label: "Pulsante Emergenza", L: 0.14, H: 0.14, zElevation: 1.25 };
          desc = `${qty} puls. emergenza`;
        } else if (/clima|condizionator/.test(s)) {
          obj = { ifcClass: "IfcUnitaryEquipment", predefinedType: "SPLITSYSTEM", family: "hvac", variant: "ac_split", kind: "ac_split", layer: "IMPIANTI_IDRAULICI", label: "Clima Split", L: 0.85, H: 0.28, zElevation: 2.30 };
          desc = "Clima Split";
        } else if (/caldai/.test(s)) {
          const est = /estern/.test(s);
          obj = { ifcClass: "IfcBoiler", predefinedType: "WATER", family: "boiler", variant: est ? "caldaia_est" : "caldaia_int", kind: est ? "caldaia_est" : "caldaia_int", layer: "IMPIANTI_GAS", label: est ? "Caldaia Esterno" : "Caldaia Interno", install: est ? "Esterno" : "Interno", L: 0.44, H: 0.74, zElevation: 1.65 };
          desc = obj.label;
        } else {
          const isExtL = /estern|balcon|terraz|ip65/.test(s);
          obj = { ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: isExtL ? "wall_sconce_ext" : "wall_sconce", kind: isExtL ? "wall_sconce_ext" : "wall_sconce", layer: "IMPIANTI_LUCE", label: isExtL ? "Luce Esterna IP65" : "Luce Parete", ipRating: isExtL ? "IP65" : undefined, L: 0.14, H: 0.22, zElevation: isExtL ? 2.15 : 2.10, side: isExtL ? -1 : 1 };
          desc = isExtL ? `${qty} luci esterne IP65` : `${qty} luci parete`;
        }
        st.electrical.push({ id: Utils.uid("el"), globalId: Utils.ifcGuid(), hostWallId: w.id, distanceFromStart: along, side: 1, ...obj });
      }
      ProjectStore.emit("voice_mep");
      Utils.toast(`✅ ${desc} su parete ${w.wallCode}`, 2500);
      return;
    }

    Utils.toast("❓ Comando non riconosciuto. Prova: 'Disegna stanza 1 3x5,50' o 'Aggiungi porta 80x210 su parete 1.1'", 3200);
  }

  function toggleMic() {
    const btn = document.getElementById("btnMicToggle");
    if (!cloudVoiceAllowed) {
      document.getElementById("modalVoiceConsent").classList.add("open");
      return;
    }
    if (!SpeechRec) {
      Utils.toast("Usa il microfono 🎤 della tastiera nel campo testo (funziona anche offline!)", 3000);
      document.getElementById("cmdInput").focus();
      return;
    }
    if (listening && recog) { recog.stop(); return; }
    try {
      recog = new SpeechRec();
      recog.lang = "it-IT";
      recog.interimResults = true;
      recog.continuous = false;
      recog.onstart = () => { listening = true; btn.classList.add("listening"); const fm=document.getElementById("btnFloatMic"); if(fm) fm.classList.add("listening"); Utils.toast("🔴 In ascolto (IT)..."); };
      recog.onresult = e => {
        let tr = "";
        for (let i = e.resultIndex; i < e.results.length; i++) tr += e.results[i][0].transcript;
        document.getElementById("cmdInput").value = tr;
        if (e.results[e.results.length - 1].isFinal) run(tr);
      };
      recog.onerror = () => {
        Utils.toast("Microfono bloccato su file locale: usa il 🎤 della tastiera nel campo testo!", 3200);
        document.getElementById("cmdInput").focus();
      };
      recog.onend = () => { listening = false; btn.classList.remove("listening"); const fm=document.getElementById("btnFloatMic"); if(fm) fm.classList.remove("listening"); };
      recog.start();
    } catch (_) {
      Utils.toast("Usa il 🎤 della tastiera nel campo testo!", 2800);
      document.getElementById("cmdInput").focus();
    }
  }

  function toggleBar(forceOpen) {
    const bar = document.getElementById("cmdBar"), chips = document.getElementById("cmdChips"), topBtn = document.getElementById("btnVoiceBar");
    const open = forceOpen !== undefined ? forceOpen : !bar.classList.contains("open");
    bar.classList.toggle("open", open);
    chips.classList.toggle("open", open);
    topBtn.classList.toggle("active", open);
    Plan2D.render();
    if (open) document.getElementById("cmdInput").focus();
  }

  return { run, toggleMic, toggleBar, enableCloudVoice() { cloudVoiceAllowed = true; UI.closeModals(); toggleMic(); } };
})();


/* ============================================================================
   MODULE 12: WALL PHOTO RECTIFICATION (PROSPETTO 2D IN SCALA DA FOTO GRANDANGOLARE)
   ============================================================================ */
