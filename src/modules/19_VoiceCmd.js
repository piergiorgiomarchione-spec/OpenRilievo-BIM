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

  function findWallByCode(txt, allowDefault = true) {
    const st = ProjectStore.state;
    const m = txt.match(/(?:parete|muro|su)\s+(\d+)\s*[\.,\s]\s*(\d+)/i) || txt.match(/\b(\d+)\s*[\.,]\s*(\d+)\b/);
    if (m) {
      const target = `${m[1]}.${m[2]}`;
      const found = st.walls.find(w => w.wallCode === target);
      if (found) return { wall: found, missingCode: null, explicit: true };
      return { wall: null, missingCode: target, explicit: true };
    }
    const sel = ProjectStore.selected;
    if (sel && (sel.type === "wall" || sel.type === "wall_endpoint")) return { wall: ProjectStore.getWallById(sel.id), missingCode: null, explicit: false };
    return { wall: allowDefault ? (st.walls[0] || null) : null, missingCode: null, explicit: false };
  }

  function findRoomByQuery(s) {
    const st = ProjectStore.state;
    const rooms = st.rooms || [];
    if (!rooms.length) return null;
    const mNum = s.match(/(?:vano|stanza|locale)\s+0*(\d+)\b/);
    if (mNum) {
      const n = parseInt(mNum[1], 10);
      const pad = `VANO ${String(n).padStart(2, "0")}`;
      const byCode = rooms.find(r => String(r.code || "").toUpperCase() === pad) || rooms[n - 1];
      if (byCode) return byCode;
    }
    const useKeys = ["soggiorno", "cucina", "bagno", "camera", "studio", "disimpegno", "corridoio", "balcone", "ingresso", "ripostiglio", "terrazzo"];
    for (const uk of useKeys) {
      if (new RegExp(`\\b${uk}\\b`).test(s)) {
        const found = rooms.find(r => String(r.use || "").toLowerCase().includes(uk));
        if (found) return found;
      }
    }
    const sel = ProjectStore.selected;
    if (sel && sel.type === "room") return rooms.find(r => r.id === sel.id) || null;
    return rooms[rooms.length - 1] || null;
  }

  function getActiveRoomCenter() {
    const st = ProjectStore.state;
    const sel = ProjectStore.selected;
    if (sel && sel.type === "room") {
      const sRm = (st.rooms || []).find(r => r.id === sel.id);
      if (sRm) { const m = Utils.polygonMetrics(sRm.poly); return { cx: m.cx, cy: m.cy, rm: sRm }; }
    }
    if (st.rooms && st.rooms.length) {
      const rm = st.rooms[st.rooms.length - 1];
      const m = Utils.polygonMetrics(rm.poly);
      return { cx: m.cx, cy: m.cy, rm };
    }
    return { cx: st.station360.x, cy: st.station360.y, rm: null };
  }

  function normalizeSpokenItalian(raw) {
    let s = raw.toLowerCase().trim();
    s = s.replace(/\bvirgola\b/g, ",").replace(/\bpunto\b/g, ".");
    s = s.replace(/(\d)\s*,\s*(\d)/g, "$1,$2");
    const words = {
      "zero": "0", "uno": "1", "una": "1", "un": "1", "due": "2", "tre": "3",
      "quattro": "4", "cinque": "5", "sei": "6", "sette": "7", "otto": "8",
      "nove": "9", "dieci": "10", "dodici": "12", "quindici": "15",
      "venti": "20", "trenta": "30", "quaranta": "40", "quarantacinque": "45",
      "cinquanta": "50", "sessanta": "60", "ottanta": "80", "novanta": "90",
      "cento": "100", "novemila": "9000", "dodicimila": "12000", "diciottomila": "18000"
    };
    s = s.replace(/\b(zero|uno|una|un|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|dodici|quindici|venti|trenta|quaranta|quarantacinque|cinquanta|sessanta|ottanta|novanta|cento|novemila|dodicimila|diciottomila)\b/g, m => words[m] || m);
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

    // 1. NAVIGATION, SAVE, EXPORT & EDIT CONTROLS
    if (/^(annulla|undo|indietro)\b/.test(s)) { ProjectStore.undo(); return; }
    if (/^(ripeti|redo)\b/.test(s)) { ProjectStore.redo(); return; }
    if (/(passa|vai|apri|vista).*(3d|studio)/.test(s)) { document.querySelector('[data-tab="view3d"]').click(); Utils.toast("Vista 3D Studio"); return; }
    if (/(passa|vai|apri|vista).*(2d|plan)/.test(s)) { document.querySelector('[data-tab="plan2d"]').click(); Utils.toast("Vista Plan 2D"); return; }
    if (/(passa|vai|apri|vista).*(abach|tabell)/.test(s)) { document.querySelector('[data-tab="schedules"]').click(); Utils.toast("Vista Abachi"); return; }
    if (/(nuovo rilievo|cancella tutto|azzera)/.test(s)) { ProjectStore.clearAllForNewSurvey(); return; }
    if (/(centra|inquadra)/.test(s)) { Plan2D.fitView(); return; }
    if (/(chiudi\s+(?:vano|stanza|muro|perimetro)|ricostruisci\s+muro)/.test(s)) { ProjectStore.previewCloseRoom(); return; }
    if (/(calcola\s+casa|calcola\s+pittura|misura\s+casa)/.test(s)) { UI.openMisuraCasa(); return; }
    if (/^(salva|salva rilievo|salva progetto)\b/.test(s)) { ProjectStore.saveNow(true); return; }
    if (/(esporta|scarica).*(ifc\s*termic|termic)/.test(s)) { Exporters.downloadIFC4Thermal(); return; }
    if (/(esporta|scarica).*ifc/.test(s)) { Exporters.downloadIFC4X3(); return; }
    if (/(esporta|scarica).*dxf/.test(s)) { Exporters.downloadDXF(); return; }
    if (/(esporta|scarica).*gbxml/.test(s)) { Exporters.downloadGbXML(); return; }
    if (/(stampa|esporta).*(pdf|tavola)/.test(s)) { Exporters.printPDFSheet(); return; }

    // 1b. OPEN WALL PHOTO: "Apri foto parete 1.2"
    if (/(apri|mostra).*foto\s+parete/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) return Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`);
      if (!wRes.wall) return Utils.toast("⚠️ Seleziona o indica una parete (es. Apri foto parete 1.2)");
      WallPhoto.open(wRes.wall.id);
      return;
    }

    // 1c. ROTATE / MIRROR / DELETE SELECTED OR SPECIFIC WALL
    if (/^(ruota|gira)\b/.test(s)) {
      const mDeg = s.match(/(-?\d+)/);
      const deg = mDeg ? parseInt(mDeg[1], 10) : 90;
      ProjectStore.rotateSelectedBy(deg);
      return;
    }
    if (/^(specchia|ribalta|inverti)\b/.test(s)) {
      ProjectStore.mirrorSelected();
      return;
    }
    if (/^(elimina|cancella|rimuovi)\b/.test(s)) {
      const wRes = findWallByCode(s, false);
      if (wRes.explicit && wRes.wall) {
        ProjectStore.setSelected({ type: "wall", id: wRes.wall.id }, false);
        ProjectStore.deleteSelected();
        return;
      }
      if (ProjectStore.selected) { ProjectStore.deleteSelected(); return; }
      Utils.toast("⚠️ Seleziona un elemento o indica una parete (es. Cancella parete 1.2)");
      return;
    }

    // 1d. SITE / COMUNE & NORTH & FLOORS
    if (/(imposta|cambia|seleziona)?\s*(comune|citta|città|localita|località)\s+([a-zàèéìòù'\s]{2,})/.test(s)) {
      const mC = s.match(/(?:comune|citta|città|localita|località)\s+(?:di\s+)?([a-zàèéìòù'\s]{2,})/);
      const q = mC ? mC[1].trim() : "";
      const hit = SiteClimate.CAPITALS.find(c => c[0].toLowerCase() === q) || SiteClimate.CAPITALS.find(c => c[0].toLowerCase().startsWith(q)) || SiteClimate.CAPITALS.find(c => c[0].toLowerCase().includes(q));
      if (!hit) return Utils.toast(`⚠️ Comune "${q}" non trovato nel database offline (107 province).`);
      ProjectStore.snapshot();
      st.site = {
        comune: hit[0], prov: hit[1], cap: SiteClimate.getCapForProv(hit[1], ""),
        lat: hit[2], lon: hit[3], alt: hit[4], zona: hit[5], gg: hit[6], tEst: hit[7]
      };
      ProjectStore.emit("voice_site");
      Utils.toast(`📍 Comune impostato: ${hit[0]} (${hit[1]}) • Zona ${hit[5]} • ${hit[6]} GG`, 2800);
      return;
    }
    if (/(imposta|ruota|metti)?\s*\bnord\b/.test(s)) {
      let deg = null;
      const mD = s.match(/(\d+(?:[\.,]\d+)?)\s*(?:grad|°)?/);
      if (mD) deg = ((parseFloat(mD[1].replace(",", ".")) % 360) + 360) % 360;
      else if (/destr|est/.test(s)) deg = 90;
      else if (/bass|giu|giù|sud/.test(s)) deg = 180;
      else if (/sinistr|ovest/.test(s)) deg = 270;
      else if (/alt|su/.test(s)) deg = 0;
      if (deg !== null) {
        ProjectStore.snapshot();
        st.northDeg = Math.round(deg);
        st.northConfirmed = true;
        ProjectStore.emit("voice_north");
        Utils.toast(`🧭 Nord impostato a ${st.northDeg}° (confermato)`);
        return;
      }
    }
    if (/(aggiungi|crea|nuovo)\s+piano(\s+superiore)?/.test(s)) {
      ProjectStore.addFloor();
      return;
    }
    if (/(vai|passa|sposta).*\bpiano\b/.test(s)) {
      const fls = ProjectStore.getAllFloorsData();
      if (/terra|pt|0/.test(s) && fls[0]) { ProjectStore.switchFloor(fls[0].id); return; }
      const mF = s.match(/piano\s+(\d+)/);
      if (mF) {
        const idx = parseInt(mF[1], 10);
        if (fls[idx]) { ProjectStore.switchFloor(fls[idx].id); return; }
      }
    }

    // 1e. FIXED-LINE (FILO FISSO): "Filo interno" / "Filo asse" / "Filo esterno"
    if (/^(?:imposta\s+)?filo\s+(interno|int|asse|centrale|esterno|est)\b/.test(s)) {
      const ref = /asse|central/.test(s) ? "center" : (/estern|est\b/.test(s) ? "outer" : "inner");
      const lbl = { inner: "Filo Interno", center: "Asse Centrale", outer: "Filo Esterno" }[ref];
      const wRes = findWallByCode(s, false);
      if (wRes.wall) {
        ProjectStore.snapshot();
        ProjectStore.setWallReferenceLine(wRes.wall.id, ref, true);
        ProjectStore.emit("voice_refline");
        Utils.toast(`📏 ${lbl} applicato a parete ${wRes.wall.wallCode || ""}`);
      } else {
        const pill = document.querySelector(`#wpRefPills [data-wref="${ref}"]`);
        if (pill) pill.click();
        Utils.toast(`📏 ${lbl} impostato per i prossimi muri`);
      }
      return;
    }

    // 1f. HEIGHT COMMANDS: "Altezza appartamento 3 metri" / "Altezza vano 1 2,40" / "Altezza bagno 2,40"
    if (/(?:imposta\s+|cambia\s+)?altezza\b/.test(s) && !/(porta|finestra|apertura|stanza\s+\d+\s+\d+x|disegna|crea)/.test(s)) {
      const isRoomSpecific = /(vano|stanza|bagno|soggiorno|cucina|camera|studio|disimpegno|corridoio)/.test(s) && !/(appartamento|tutto|piano|soffitto)/.test(s);
      const sCleanH = s.replace(/(?:vano|stanza|locale)\s+0*\d+\b/g, " ");
      const mH = sCleanH.match(/(\d+(?:[\.,]\d+)?)\s*(cm|metr[io]|m)?/);
      if (mH) {
        const unit = mH[2] === "cm" ? "cm" : (mH[2] ? "m" : "");
        const H = Utils.clamp(toMeters(mH[1], 10, unit), 1.80, 6.00);
        if (isRoomSpecific) {
          const rm = findRoomByQuery(s);
          if (rm) { ProjectStore.setApartmentHeight(H, rm.id); return; }
        }
        ProjectStore.setApartmentHeight(H, null);
        return;
      }
    }

    // 1g. RESIZE EXISTING WALL LENGTH: "Cambia parete 1.3 a 5,20" / "Parete 1.3 lunga 5,20"
    if (/(cambia|modifica|allunga|accorcia|porta)\s+(?:la\s+)?(?:parete|muro)\s+\d+[\.,]\d+|(?:parete|muro)\s+\d+[\.,]\d+\s+(?:lunga|lunghezza|a)\s+\d/.test(s)) {
      const wRes = findWallByCode(s, false);
      if (wRes.missingCode) return Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`);
      if (wRes.wall) {
        const rest = s.replace(/(?:parete|muro)\s+\d+[\.,]\d+/, " ");
        const mL = rest.match(/(\d+(?:[\.,]\d+)?)\s*(cm|metr[io]|m)?/);
        if (mL) {
          const newLen = Utils.clamp(toMeters(mL[1], 25, mL[2] === "cm" ? "cm" : (mL[2] ? "m" : "")), 0.25, 60);
          ProjectStore.snapshot();
          ProjectStore.setWallLengthTopology(wRes.wall.id, newLen);
          ProjectStore.emit("voice_wall_len");
          Utils.toast(`📏 Parete ${wRes.wall.wallCode} ridimensionata a ${newLen.toFixed(2)} m`);
          return;
        }
      }
    }

    // 1h. WALL THICKNESS / TYPE: "Spessore parete 1.2 10 cm" / "Parete 1.2 tramezzo"
    if (/spessore\s+(?:parete|muro)|(?:parete|muro)\s+\d+[\.,]\d+\s+(?:tramezzo|interna|esterna|confine)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) return Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`);
      if (wRes.wall) {
        const w = wRes.wall;
        const rest = s.replace(/(?:parete|muro)\s+\d+[\.,]\d+/, " ");
        const mT = rest.match(/(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
        ProjectStore.snapshot();
        if (/tramezzo|interna/.test(s)) { w.wallType = "partition"; w.thickness = mT ? Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2) : 0.10; }
        else if (/confine/.test(s)) { w.wallType = "boundary"; w.thickness = mT ? Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2) : 0.15; }
        else if (/esterna/.test(s)) { w.wallType = "external"; w.thickness = mT ? Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2) : 0.30; }
        else if (mT) { w.thickness = Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2); }
        w.thicknessKnown = true;
        ProjectStore.syncRoomsFromWalls();
        ProjectStore.emit("voice_wall_thick");
        Utils.toast(`🧱 Parete ${w.wallCode}: spessore ${Math.round(w.thickness * 100)} cm (${w.wallType})`);
        return;
      }
    }

    // 1i. RENAME ROOM & CHANGE ROOM FLOOR MATERIAL: "Rinomina vano 1 soggiorno" / "Pavimento vano 1 parquet"
    if (/(rinomina|chiama)\s+(?:vano|stanza)\s+0*\d+\s+([a-zàèéìòù\s]+)|^vano\s+0*\d+\s+(soggiorno|cucina|bagno|camera|studio|disimpegno|corridoio|balcone|ingresso|ripostiglio|terrazzo)\b/.test(s)) {
      const rm = findRoomByQuery(s);
      const mUse = s.match(/(?:rinomina|chiama)\s+(?:vano|stanza)\s+0*\d+\s+([a-zàèéìòù\s]{2,28})/) || s.match(/^vano\s+0*\d+\s+([a-zàèéìòù\s]{2,28})/);
      if (rm && mUse) {
        const rawU = mUse[1].trim();
        const niceU = rawU[0].toUpperCase() + rawU.slice(1);
        ProjectStore.snapshot();
        rm.use = niceU;
        rm.isExternal = /balcon|terraz|loggi|estern/.test(rawU);
        ProjectStore.emit("voice_room_rename");
        Utils.toast(`🏷️ ${rm.code} rinominato in "${rm.use}"`);
        return;
      }
    }
    if (/pavimento\b/.test(s)) {
      const rm = findRoomByQuery(s);
      const mat = /ceram|gres|piastrell/.test(s) ? "ceramica" : (/marm/.test(s) ? "marmo" : (/cott|estern/.test(s) ? "cotto" : (/parquet|legno/.test(s) ? "parquet" : null)));
      if (rm && mat) {
        ProjectStore.snapshot();
        rm.floorMat = mat;
        ProjectStore.emit("voice_room_mat");
        Utils.toast(`🎨 Pavimento ${rm.code} impostato su ${Textures.getMaterial(mat).label}`);
        return;
      }
    }

    // 1j. UPDATE EXISTING WINDOW (SHUTTER BOX / FRAME / GLAZING): "Aggiungi cassonetto a F1" / "F1 vetro triplo legno"
    const mWinCode = s.match(/\b(pf|f)\s*(\d+)\b/i);
    if (mWinCode && /(cassonett|vetro|legno|pvc|allumini|filo\s*muro|sporgent)/.test(s)) {
      const code = (mWinCode[1] + mWinCode[2]).toUpperCase();
      const op = (st.openings || []).find(o => String(o.code || "").toUpperCase() === code);
      if (!op) return Utils.toast(`⚠️ Infisso ${code} non trovato!`);
      ProjectStore.snapshot();
      if (/cassonett/.test(s)) {
        op.hasShutterBox = !/rimuovi|togli|senza/.test(s);
        if (/filo\s*muro|incass/.test(s)) op.shutterBoxType = "filo_muro";
        else if (/sporg/.test(s)) op.shutterBoxType = "sporgente";
      }
      if (/legno/.test(s)) op.frameMat = "legno";
      else if (/allumini/.test(s)) op.frameMat = "alluminio";
      else if (/pvc/.test(s)) op.frameMat = "pvc";
      if (/tripl/.test(s)) op.glassType = "triplo";
      else if (/singol/.test(s)) op.glassType = "singolo";
      else if (/doppi/.test(s)) op.glassType = "doppio";
      const uw = Utils.estimateOpeningUw(op);
      ProjectStore.emit("voice_win_spec");
      Utils.toast(`🪟 ${op.code}: ${uw.note} (Uw≈${uw.uw.toFixed(2)} W/m²K)`, 2800);
      return;
    }

    // 1k. QUICK FURNITURE & WALL-ALIGNED KITCHEN / WARDROBE:
    //     "Inserisci divano 3 posti" / "Inserisci cucina su parete 1.2" / "Inserisci armadio 4 ante su parete 1.4"
    if (/(inserisci|aggiungi|metti|crea)\s+(?:un\s+|una\s+|il\s+|la\s+)?(divano|poltrona|letto|tavolo|scrivania|mobile\s*tv|tappeto|pianta|doccia|wc|water|bidet|lavabo|cucina|armadio)/.test(s)) {
      const { cx, cy } = getActiveRoomCenter();
      ProjectStore.snapshot();
      let fu = null;
      if (/cucina/.test(s)) {
        const wRes = findWallByCode(s);
        const w = wRes.wall;
        const mLen = s.replace(/(?:parete|muro)\s+\d+[\.,]\d+/, " ").match(/(\d+(?:[\.,]\d+)?)\s*(cm|metr[io]|m)?/);
        const L = mLen ? Utils.clamp(toMeters(mLen[1], 25, mLen[2] === "cm" ? "cm" : (mLen[2] ? "m" : "")), 1.20, 6.00) : 2.40;
        let fx = cx, fy = cy, rotDeg = 0;
        if (w) {
          const wv = Utils.wallVec(w), off = Utils.getWallOffsets(w);
          const midX = (w.x1 + w.x2) / 2, midY = (w.y1 + w.y2) / 2;
          const distIn = off.dIn + off.sIn * 0.31;
          fx = +(midX + wv.nx * distIn).toFixed(3); fy = +(midY + wv.ny * distIn).toFixed(3);
          let deg = ((Math.atan2(-wv.ny * off.sIn, -wv.nx * off.sIn) * 180 / Math.PI) - 90 + 360) % 360;
          rotDeg = Math.round(deg / 90) * 90 % 360;
        }
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "kitchen_fam", variant: "kitchen_poly_60", kind: "kitchen", label: `Cucina ${L.toFixed(2)}m`, modStep: 0.60, x: fx, y: fy, z: 0, L, P: 0.60, H: 0.90, rotDeg };
        ProjectStore.refreshKitchenLabel(fu);
      } else if (/armadio/.test(s)) {
        const wRes = findWallByCode(s, false);
        const w = wRes.wall;
        const mAnt = s.match(/(\d+)\s*ant/);
        const nAnt = mAnt ? Utils.clamp(parseInt(mAnt[1], 10), 1, 8) : 4;
        const L = +(nAnt * 0.60).toFixed(2);
        let fx = cx, fy = cy, rotDeg = 0;
        if (w) {
          const wv = Utils.wallVec(w), off = Utils.getWallOffsets(w);
          const midX = (w.x1 + w.x2) / 2, midY = (w.y1 + w.y2) / 2;
          const distIn = off.dIn + off.sIn * 0.31;
          fx = +(midX + wv.nx * distIn).toFixed(3); fy = +(midY + wv.ny * distIn).toFixed(3);
          let deg = ((Math.atan2(-wv.ny * off.sIn, -wv.nx * off.sIn) * 180 / Math.PI) - 90 + 360) % 360;
          rotDeg = Math.round(deg / 90) * 90 % 360;
        }
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "wardrobe", variant: nAnt <= 1 ? "1a" : (nAnt === 2 ? "2a" : "4a"), kind: "wardrobe", label: `Armadio ${nAnt} Ante (${L.toFixed(2)}m)`, doors: nAnt, doorWidths: Array.from({ length: nAnt }, () => 0.60), doorType: /scorrev/.test(s) ? "scorrevole" : "battente", x: fx, y: fy, z: 0, L, P: 0.60, H: 2.40, rotDeg };
      } else if (/divano|poltrona/.test(s)) {
        const vId = /poltrona|1\s*post/.test(s) ? "1p" : (/penisol|angol|isol/.test(s) ? "isola" : (/2\s*post/.test(s) ? "2p" : "3p"));
        const fam = BIM_CATALOG.arredi.find(x => x.family === "sofa");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[1];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "sofa", variant: v.id, kind: "sofa", label: `Divano ${v.label}`, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0 };
      } else if (/letto/.test(s)) {
        const vId = /singol/.test(s) ? "single" : (/castell/.test(s) ? "bunk" : "double");
        const fam = BIM_CATALOG.arredi.find(x => x.family === "bed");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[1];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "bed", variant: v.id, kind: "bed", label: `Letto ${v.label}`, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0 };
      } else if (/tavolo/.test(s)) {
        const vId = /tond|circ/.test(s) ? "round_110" : (/quad/.test(s) ? "sq_90" : (/oval/.test(s) ? "oval_180" : "rect_160"));
        const fam = BIM_CATALOG.arredi.find(x => x.family === "table");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[3];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "table", variant: v.id, kind: "table", label: `Tavolo ${v.label}`, hasChairs: true, chairCount: v.chairCount || 4, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0 };
      } else if (/scrivania/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "desk", variant: "desk_140", kind: "desk", label: "Scrivania 140×70", hasChair: true, hasNotebook: true, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 1.40, P: 0.70, H: 0.75, rotDeg: 0 };
      } else if (/mobile\s*tv/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "tv_unit", kind: "tv_unit", label: "Mobile TV", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 1.60, P: 0.45, H: 1.25, rotDeg: 0 };
      } else if (/tappeto/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "rug", kind: "rug", label: "Tappeto", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 2.40, P: 1.60, H: 0.02, rotDeg: 0 };
      } else if (/pianta/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "plant", kind: "plant", label: "Pianta", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.48, P: 0.48, H: 1.38, rotDeg: 0 };
      } else if (/doccia/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "SHOWER", family: "shower", variant: "shower_box", kind: "shower", label: "Doccia Cabina Box", hasCabin: true, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.90, P: 0.90, H: 2.05, rotDeg: 0 };
      } else if (/wc|water/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "TOILETPAN", family: "wc", variant: "wc_filo", kind: "wc", label: "W.C. Filo muro", wcType: "filo_muro", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0 };
      } else if (/bidet/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "BIDET", family: "bidet", variant: "bidet_filo", kind: "bidet", label: "Bidet Filo muro", bidetType: "filo_muro", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0 };
      } else if (/lavabo/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "WASHHANDBASIN", family: "sink", variant: "sink_rect", kind: "sink", label: "Lavabo Rettang.", sinkShape: "rect", sinkPedestal: "semicolonna", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.65, P: 0.48, H: 0.85, rotDeg: 0 };
      }
      if (fu) {
        st.furniture.push(fu);
        ProjectStore.setSelected({ type: "furniture", id: fu.id }, false);
        ProjectStore.emit("voice_furniture");
        Utils.toast(`🛋️ ${fu.label} inserito!`);
        return;
      }
    }

    // 2a. DRAW SINGLE WALL: "Disegna muro 4,50 est" / "Disegna tramezzo 3,20 nord"
    if (/(disegna|crea|aggiungi|traccia)\s+(?:un\s+|una\s+|1\s+)?(muro|parete|tramezzo)/.test(s) && !/(porta|finestra|apertura|interruttor|pres|termosifon|quadr|caldai|clima|split|fancoil|estintor|luce)/.test(s)) {
      const mLen = s.match(/(\d+(?:[\.,]\d+)?)\s*(cm|metr[io]|m)?/);
      const len = mLen ? WalkScanner.round5cm(toMeters(mLen[1], 25, mLen[2] === "cm" ? "cm" : (mLen[2] ? "m" : ""))) : 3.00;
      const isInt = /tramezzo|intern/.test(s);
      let dx = 1, dy = 0, dirLbl = "Est";
      if (/nord|su|alto/.test(s)) { dx = 0; dy = 1; dirLbl = "Nord"; }
      else if (/sud|giu|giù|basso/.test(s)) { dx = 0; dy = -1; dirLbl = "Sud"; }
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

    // 2. DRAW ROOM: "Disegna stanza 4x3,50" OR "Disegna stanza 1 3x5,50"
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

    // 3. DOOR / WINDOW / FRENCH DOOR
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
        hasShutterBox: /cassonett/.test(s),
        shutterBoxType: /filo\s*muro/.test(s) ? "filo_muro" : "sporgente",
        frameMat: /legno/.test(s) ? "legno" : (/allumini/.test(s) ? "alluminio" : (/pvc/.test(s) ? "pvc" : undefined)),
        glassType: /tripl/.test(s) ? "triplo" : (/singol/.test(s) ? "singolo" : (/doppi/.test(s) ? "doppio" : undefined)),
        swingDir, swingSense: /tirare/.test(s) ? "tirare" : "spingere", leaves
      };
      st.openings.push(op);
      ProjectStore.setSelected({ type: "opening", id: op.id }, false);
      ProjectStore.emit("voice_opening");
      Utils.toast(`✅ ${code} (${op.width.toFixed(2)}×${op.height.toFixed(2)}m) su parete ${w.wallCode}`, 2500);
      return;
    }

    // 4. CEILING LIGHTS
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

    // 5. WALL-HOSTED MEP, HVAC (BTU + MODE) & FIRE SAFETY
    if (/(interruttor|placc|pres|termosifon|radiator|termoarred|quadr|caldai|clima|condizionator|split|fancoil|estintor|idrant|nasp|pulsante|applique|luce)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) {
        const avail = st.walls.map(x => x.wallCode).filter(Boolean).join(", ") || "nessuna";
        return Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3400);
      }
      const w = wRes.wall;
      if (!w) return Utils.toast("⚠️ Specifica una parete valida (es. parete 1.1).");
      const vLen = Utils.wallVec(w).len;
      const mQty = s.match(/(?:aggiungi|inserisci|metti)\s+(\d+)\s+(?!element|modul|btu)/);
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
          const L = +(elements * 0.10).toFixed(2);
          obj = { ifcClass: "IfcSpaceHeater", predefinedType: "RADIATOR", family: "radiator", variant: mat.toLowerCase(), kind: "radiator", layer: "IMPIANTI_IDRAULICI", label: `Termosifone ${mat} (${elements}el)`, mat, elements, L, H: mat === "Termoarredo" ? 1.20 : 0.60, zElevation: mat === "Termoarredo" ? 1.20 : 0.50 };
          desc = `Termosifone ${mat} ${elements}el`;
        } else if (/quadr/.test(s)) {
          const mMod = s.match(/(\d+)\s*modul/);
          const modules = mMod ? Utils.clamp(parseInt(mMod[1], 10), 2, 48) : 6;
          obj = { ifcClass: "IfcDistributionBoard", predefinedType: "DISTRIBUTIONBOARD", family: "panel", variant: "q_mod", kind: "panel", layer: "IMPIANTI_FM", label: `Quadro ${modules}M`, modules, L: +(0.08 + modules * 0.022).toFixed(2), H: 0.18, zElevation: 1.50 };
          desc = `Quadro ${modules}M`;
        } else if (/estintor/.test(s)) {
          obj = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: "USERDEFINED", family: "fire_ext", variant: "ext_polv", kind: "ext_polv", layer: "SICUREZZA_ANTINCENDIO", label: "Estintore Polvere 6 kg", radius: 15, L: 0.22, H: 0.58, zElevation: 0.90 };
          desc = `Estintore`;
        } else if (/idrant|nasp/.test(s)) {
          const isN = /nasp/.test(s);
          obj = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: isN ? "HOSEREEL" : "FIREHYDRANT", family: "fire_hydrant", variant: isN ? "naspo" : "idrante_45", kind: isN ? "naspo" : "idrante_45", layer: "SICUREZZA_ANTINCENDIO", label: isN ? "Naspo Antincendio" : "Idrante UNI 45", radius: 20, L: 0.55, H: 0.65, zElevation: 1.10 };
          desc = isN ? "Naspo" : "Idrante UNI 45";
        } else if (/pulsante/.test(s)) {
          obj = { ifcClass: "IfcAlarm", predefinedType: "BREAKGLASSBUTTON", family: "fire_alarm", variant: "pulsante_em", kind: "pulsante_em", layer: "SICUREZZA_ANTINCENDIO", label: "Pulsante Emergenza", L: 0.14, H: 0.14, zElevation: 1.25 };
          desc = `${qty} puls. emergenza`;
        } else if (/clima|condizionator|split|fancoil/.test(s)) {
          const isFc = /fancoil/.test(s);
          const mBtu = s.match(/(\d{4,5})\s*(?:btu)?/);
          const btu = mBtu ? Utils.clamp(parseInt(mBtu[1], 10), 7000, 36000) : (isFc ? 9000 : 12000);
          const hvacMode = /solo\s+fredd/.test(s) ? "cool" : (/solo\s+cald/.test(s) ? "heat" : "both");
          const kwCool = +(btu / 3412).toFixed(2);
          const kwHeat = +(kwCool * 1.08).toFixed(2);
          obj = { ifcClass: "IfcUnitaryEquipment", predefinedType: "SPLITSYSTEM", family: "hvac", variant: isFc ? "fancoil" : "ac_split", kind: isFc ? "fancoil" : "ac_split", layer: "IMPIANTI_IDRAULICI", label: `${isFc ? "Fancoil" : "Split"} ${btu} BTU`, L: isFc ? 0.90 : 0.85, H: isFc ? 0.52 : 0.28, zElevation: isFc ? 0.35 : 2.30, btu, hvacMode, kwCool, kwHeat, kw: String(kwCool) };
          desc = `${isFc ? "Fancoil" : "Split"} ${btu} BTU`;
        } else if (/caldai/.test(s)) {
          const est = /estern/.test(s);
          obj = { ifcClass: "IfcBoiler", predefinedType: "WATER", family: "boiler", variant: est ? "caldaia_est" : "caldaia_int", kind: est ? "caldaia_est" : "caldaia_int", layer: "IMPIANTI_GAS", label: est ? "Caldaia Est." : "Caldaia Int.", install: est ? "Esterna" : "Interna", L: 0.50, H: 0.76, zElevation: 1.65, kw: "24" };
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

    Utils.toast("❓ Comando non riconosciuto. Prova: 'Altezza appartamento 3 metri', 'Disegna stanza 1 4x3', 'Imposta comune Roma' o 'Inserisci divano 3 posti'", 3400);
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
