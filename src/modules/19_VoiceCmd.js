const VoiceCmd = (() => {
  let recog = null, listening = false, cloudVoiceAllowed = false;
  const SpeechRec = (typeof window !== "undefined") ? (window.SpeechRecognition || window.webkitSpeechRecognition || null) : null;

  const IT_UNITS = {
    "zero": 0, "uno": 1, "due": 2, "tre": 3, "quattro": 4, "cinque": 5, "sei": 6, "sette": 7, "otto": 8, "nove": 9,
    "dieci": 10, "undici": 11, "dodici": 12, "tredici": 13, "quattordici": 14, "quindici": 15, "sedici": 16, "diciassette": 17, "diciotto": 18, "diciannove": 19,
    "venti": 20, "venticinque": 25, "trenta": 30, "trentadue": 32, "trentacinque": 35, "quaranta": 40, "quarantacinque": 45,
    "cinquanta": 50, "sessanta": 60, "settanta": 70, "settantacinque": 75, "ottanta": 80, "ottantacinque": 85, "novanta": 90, "novantacinque": 95,
    "cento": 100, "novemila": 9000, "dodicimila": 12000, "diciottomila": 18000
  };
  const IT_NUM_RE = new RegExp("\\b(" + Object.keys(IT_UNITS).sort((a, b) => b.length - a.length).join("|") + ")\\b", "g");

  function parseSpokenNumberToken(tok) {
    if (tok === undefined || tok === null) return NaN;
    const t = String(tok).trim().toLowerCase();
    if (Object.prototype.hasOwnProperty.call(IT_UNITS, t)) return IT_UNITS[t];
    return parseFloat(t.replace(",", "."));
  }

  function normalizeSpokenItalian(raw) {
    let s = String(raw || "").toLowerCase().trim();
    s = s.replace(/[’'`]/g, "'");
    s = s.replace(/\bvirgola\b/g, ",").replace(/\bpunto\b/g, ".");
    s = s.replace(/(\d)\s*,\s*(\d)/g, "$1,$2");
    s = s.replace(/\bun\s+(metr[io]|cm|centimetr[io])\b/g, "1 $1");
    s = s.replace(IT_NUM_RE, (m) => String(IT_UNITS[m]));
    s = s.replace(/(\d+)\s*(?:metr[io]|m)?\s+e\s+mezz[oa]\b/g, (_, a) => `${a}.50 m`);
    s = s.replace(/(\d+)\s*(?:metr[io]|m)\s+e\s+(\d{1,2})\b/g, (_, a, b) => `${a}.${b.padStart(2, "0")} m`);
    s = s.replace(/\bper\b/g, "x").replace(/×/g, "x");
    return s;
  }

  function toMeters(valStr, forceCmThreshold = 25, explicitUnit = "") {
    const n = parseSpokenNumberToken(valStr);
    if (!Number.isFinite(n)) return 0;
    if (explicitUnit === "cm") return +(n / 100).toFixed(3);
    if (explicitUnit === "m") return +n.toFixed(3);
    return n >= forceCmThreshold ? +(n / 100).toFixed(3) : +n.toFixed(3);
  }

  function isNegatedCommand(s) {
    return /^(?:non\s+|mai\s+|evita\s+di\s+|senza\s+|annulla\s+modifica\b)/.test(s) ||
           /\bnon\s+(?:modificare|cambiare|disegnare|creare|aggiungere|inserire|eliminare|cancellare|ruotare|spostare|impostare)\b/.test(s);
  }

  function findWallByCode(txt, allowDefault = true) {
    const st = ProjectStore.state;
    const m = txt.match(/(?:parete|muro|su)\s+(\d+)\s*[\.,]\s*(\d+)\b/i) || txt.match(/(?:parete|muro)\s+(\d+)\s+(\d+)\b/i);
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

  function findRoomByQuery(s, allowFallback = true) {
    const st = ProjectStore.state;
    const rooms = st.rooms || [];
    const mNum = s.match(/(?:vano|stanza|locale)\s+0*(\d+)\b/);
    if (mNum) {
      const n = parseInt(mNum[1], 10);
      const pad = `VANO ${String(n).padStart(2, "0")}`;
      const byCode = rooms.find(r => String(r.code || "").toUpperCase() === pad) || (n >= 1 && n <= rooms.length ? rooms[n - 1] : null);
      return { room: byCode || null, explicit: true, missingLabel: byCode ? null : `Vano ${n}` };
    }
    const useKeys = ["soggiorno", "cucina", "bagno", "camera", "studio", "disimpegno", "corridoio", "balcone", "ingresso", "ripostiglio", "terrazzo"];
    for (const uk of useKeys) {
      if (new RegExp(`\\b${uk}\\b`).test(s)) {
        const matches = rooms.filter(r => String(r.use || "").toLowerCase().includes(uk));
        if (matches.length === 1) return { room: matches[0], explicit: true, missingLabel: null };
        if (matches.length > 1) return { room: null, explicit: true, ambiguous: true, missingLabel: `Più vani "${uk}" presenti: indica il numero (es. Vano 1)` };
        return { room: null, explicit: true, missingLabel: `Vano "${uk}"` };
      }
    }
    if (!allowFallback) return { room: null, explicit: false, missingLabel: null };
    const sel = ProjectStore.selected;
    if (sel && sel.type === "room") return { room: rooms.find(r => r.id === sel.id) || null, explicit: false, missingLabel: null };
    return { room: rooms[rooms.length - 1] || null, explicit: false, missingLabel: null };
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

  function run(rawText) {
    const input = (typeof document !== "undefined") ? document.getElementById("cmdInput") : null;
    const txt = (rawText !== undefined ? rawText : (input ? input.value : "")).trim();
    if (!txt) return { ok: false, reason: "empty" };
    if (input) input.value = txt;
    const s = normalizeSpokenItalian(txt);
    const st = ProjectStore.state;

    if (isNegatedCommand(s)) {
      Utils.toast("ℹ️ Comando negato rilevato: nessuna modifica applicata al rilievo.", 2600);
      return { ok: false, reason: "negated" };
    }

    if (/^(annulla|undo|indietro)\b/.test(s)) { ProjectStore.undo(); return { ok: true, intent: "undo" }; }
    if (/^(ripeti|redo)\b/.test(s)) { ProjectStore.redo(); return { ok: true, intent: "redo" }; }
    if (/(passa|vai|apri|vista).*(3d|studio)/.test(s)) { const b = document.querySelector('[data-tab="view3d"]'); if (b) b.click(); Utils.toast("Vista 3D Studio"); return { ok: true, intent: "tab_3d" }; }
    if (/(passa|vai|apri|vista).*(2d|plan)/.test(s)) { const b = document.querySelector('[data-tab="plan2d"]'); if (b) b.click(); Utils.toast("Vista Plan 2D"); return { ok: true, intent: "tab_2d" }; }
    if (/(passa|vai|apri|vista).*(abach|tabell)/.test(s)) { const b = document.querySelector('[data-tab="schedules"]'); if (b) b.click(); Utils.toast("Vista Abachi"); return { ok: true, intent: "tab_sched" }; }
    if (/(nuovo rilievo|cancella tutto|azzera)/.test(s)) { ProjectStore.clearAllForNewSurvey(); return { ok: true, intent: "new" }; }
    if (/(centra|inquadra)/.test(s)) { if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView(); return { ok: true, intent: "fit" }; }
    if (/(chiudi\s+(?:vano|stanza|muro|perimetro)|ricostruisci\s+muro)/.test(s)) { ProjectStore.previewCloseRoom(); return { ok: true, intent: "close_room" }; }
    if (/(calcola\s+casa|calcola\s+pittura|misura\s+casa|controllo\s+e\s+gestione)/.test(s)) { if (typeof UI !== "undefined" && UI.openMisuraCasa) UI.openMisuraCasa(); return { ok: true, intent: "misura_casa" }; }
    if (/(controlla\s+sopralluogo|prima\s+di\s+lasciare)/.test(s)) { if (typeof ControlManage !== "undefined" && ControlManage.openSiteChecklist) ControlManage.openSiteChecklist(); return { ok: true, intent: "site_check" }; }
    if (/^(salva|salva rilievo|salva progetto)\b/.test(s)) { ProjectStore.saveNow(true); return { ok: true, intent: "save" }; }
    if (/(esporta|scarica).*(ifc\s*termic|termic)/.test(s)) { Exporters.downloadIFC4Thermal(); return { ok: true, intent: "exp_ifc4t" }; }
    if (/(esporta|scarica).*ifc/.test(s)) { Exporters.downloadIFC4X3(); return { ok: true, intent: "exp_ifc4x3" }; }
    if (/(esporta|scarica).*dxf/.test(s)) { Exporters.downloadDXF(); return { ok: true, intent: "exp_dxf" }; }
    if (/(esporta|scarica).*gbxml/.test(s)) { Exporters.downloadGbXML(); return { ok: true, intent: "exp_gbxml" }; }
    if (/(stampa|esporta).*(pdf|tavola)/.test(s)) { Exporters.printPDFSheet(); return { ok: true, intent: "print_pdf" }; }

    if (/(apri|mostra).*foto\s+parete/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) { Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`); return { ok: false, reason: "wall_missing" }; }
      if (!wRes.wall) { Utils.toast("⚠️ Seleziona o indica una parete (es. Apri foto parete 1.2)"); return { ok: false, reason: "wall_missing" }; }
      if (typeof WallPhoto !== "undefined") WallPhoto.open(wRes.wall.id);
      return { ok: true, intent: "wall_photo" };
    }

    if (/^(ruota|gira)\b/.test(s) && !/\bnord\b/.test(s)) {
      const mDeg = s.match(/(-?\d+)/);
      const deg = mDeg ? parseInt(mDeg[1], 10) : 90;
      ProjectStore.rotateSelectedBy(deg);
      return { ok: true, intent: "rotate" };
    }
    if (/^(specchia|ribalta|inverti)\b/.test(s)) {
      ProjectStore.mirrorSelected();
      return { ok: true, intent: "mirror" };
    }
    if (/^(elimina|cancella|rimuovi)\b/.test(s)) {
      const wRes = findWallByCode(s, false);
      if (wRes.explicit && wRes.wall) {
        ProjectStore.setSelected({ type: "wall", id: wRes.wall.id }, false);
        ProjectStore.deleteSelected();
        return { ok: true, intent: "delete_wall" };
      }
      if (ProjectStore.selected) { ProjectStore.deleteSelected(); return { ok: true, intent: "delete_sel" }; }
      Utils.toast("⚠️ Seleziona un elemento o indica una parete (es. Cancella parete 1.2)");
      return { ok: false, reason: "nothing_selected" };
    }

    if (/(imposta|cambia|seleziona)?\s*(comune|citta|città|localita|località)\s+([a-zàèéìòù'\s]{2,})/.test(s)) {
      const mC = s.match(/(?:comune|citta|città|localita|località)\s+(?:di\s+)?([a-zàèéìòù'\s]{2,})/);
      const q = mC ? mC[1].trim() : "";
      const hit = SiteClimate.CAPITALS.find(c => c[0].toLowerCase() === q) || SiteClimate.CAPITALS.find(c => c[0].toLowerCase().startsWith(q)) || SiteClimate.CAPITALS.find(c => c[0].toLowerCase().includes(q));
      if (!hit) { Utils.toast(`⚠️ Comune "${q}" non trovato nel database offline (107 province).`); return { ok: false, reason: "site_missing" }; }
      ProjectStore.snapshot();
      st.site = {
        comune: hit[0], prov: hit[1], cap: SiteClimate.getCapForProv(hit[1], ""),
        lat: hit[2], lon: hit[3], alt: hit[4], zona: hit[5], gg: hit[6], tEst: hit[7]
      };
      ProjectStore.emit("voice_site");
      Utils.toast(`📍 Comune impostato: ${hit[0]} (${hit[1]}) • Zona ${hit[5]} • ${hit[6]} GG`, 2800);
      return { ok: true, intent: "site" };
    }

    const isWallDrawIntent = /(disegna|crea|aggiungi|traccia)\s+(?:un\s+|una\s+|il\s+|la\s+)?(muro|parete|tramezzo)/.test(s);
    if (!isWallDrawIntent && /(?:(?:imposta|ruota|metti|orienta|porta)\s+(?:il\s+)?nord\b|^nord\s+(?:a\s+)?(?:\d|est|ovest|sud|alto|basso|destra|sinistra))/.test(s)) {
      let deg = null;
      const mD = s.match(/(\d+(?:[\.,]\d+)?)\s*(?:grad[io]?|°)?/);
      if (mD) deg = ((parseFloat(mD[1].replace(",", ".")) % 360) + 360) % 360;
      else if (/\b(destra|est)\b/.test(s)) deg = 90;
      else if (/\b(basso|giu|giù|sud)\b/.test(s)) deg = 180;
      else if (/\b(sinistra|ovest)\b/.test(s)) deg = 270;
      else if (/\b(alto|su)\b/.test(s)) deg = 0;
      if (deg !== null) {
        ProjectStore.snapshot();
        st.northDeg = Math.round(deg);
        st.northConfirmed = true;
        ProjectStore.emit("voice_north");
        Utils.toast(`🧭 Nord impostato a ${st.northDeg}° (confermato)`);
        return { ok: true, intent: "north", deg: st.northDeg };
      }
    }
    if (/(aggiungi|crea|nuovo)\s+piano(\s+superiore)?/.test(s)) {
      ProjectStore.addFloor();
      return { ok: true, intent: "add_floor" };
    }
    if (/(vai|passa|sposta).*\bpiano\b/.test(s)) {
      const fls = ProjectStore.getAllFloorsData();
      if (/terra|pt|\b0\b/.test(s) && fls[0]) { ProjectStore.switchFloor(fls[0].id); return { ok: true, intent: "switch_floor" }; }
      const mF = s.match(/piano\s+(\d+)/);
      if (mF) {
        const idx = parseInt(mF[1], 10);
        if (fls[idx]) { ProjectStore.switchFloor(fls[idx].id); return { ok: true, intent: "switch_floor" }; }
      }
    }

    if (/^(?:imposta\s+)?filo\s+(interno|int|asse|centrale|esterno|est)\b/.test(s)) {
      const ref = /asse|central/.test(s) ? "center" : (/estern|\best\b/.test(s) ? "outer" : "inner");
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
      return { ok: true, intent: "refline" };
    }

    if (/(?:imposta\s+|cambia\s+|porta\s+)?(?:l['’])?altezza\b/.test(s) && !/(porta|finestra|apertura|stanza\s+\d+\s+\d+x|disegna|crea)/.test(s)) {
      const isGlobal = /(appartamento|tutto|piano|soffitto|generale|default)/.test(s);
      const isRoomSpecific = !isGlobal && /(vano|stanza|locale|bagno|soggiorno|cucina|camera|studio|disimpegno|corridoio)/.test(s);
      const sCleanH = s.replace(/(?:vano|stanza|locale)\s+0*\d+\b/g, " ");
      const mH = sCleanH.match(/(\d+(?:[\.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?/);
      if (mH) {
        const unit = (mH[2] && mH[2].startsWith("c")) ? "cm" : (mH[2] ? "m" : "");
        const H = Utils.clamp(toMeters(mH[1], 10, unit), 1.80, 6.00);
        if (isRoomSpecific) {
          const rRes = findRoomByQuery(s, false);
          if (!rRes.room) {
            Utils.toast(`⚠️ ${rRes.missingLabel || "Vano non trovato"}: nessuna modifica applicata!`, 3200);
            return { ok: false, reason: "room_missing" };
          }
          ProjectStore.setApartmentHeight(H, rRes.room.id);
          rRes.room.heightOverride = true;
          rRes.room.heightOrigin = "voice_text";
          rRes.room.heightVerified = "measured";
          return { ok: true, intent: "room_height", H, roomId: rRes.room.id };
        }
        const forceAll = /(ovunque|tutti\s+i\s+vani|forza)/.test(s);
        const oldH = st.roomHeight;
        const overridden = (st.rooms || []).filter(r => r.heightOverride && !forceAll).map(r => ({ id: r.id, h: r.height }));
        ProjectStore.setApartmentHeight(H, null);
        let kept = 0;
        for (const ov of overridden) {
          const r = (st.rooms || []).find(x => x.id === ov.id);
          if (r) { r.height = ov.h; kept++; }
        }
        const changedCnt = Math.max(0, (st.rooms || []).length - kept);
        for (const r of (st.rooms || [])) {
          if (!r.heightOverride || forceAll) { r.heightOrigin = "voice_text"; r.heightVerified = "measured"; }
        }
        st.roomHeightOrigin = "voice_text";
        st.roomHeightVerified = "measured";
        if (kept) ProjectStore.emit("voice_height_preserve");
        Utils.toast(`↕ Altezza appartamento ${oldH.toFixed(2)} → ${H.toFixed(2)} m (${changedCnt} vani aggiornati${kept ? ", " + kept + " eccezioni locali preservate" : ""}) • ↶ Annulla`, 3200);
        return { ok: true, intent: "apt_height", H, changedRooms: changedCnt, keptOverrides: kept };
      }
    }

    if (/(cambia|modifica|allunga|accorcia|porta)\s+(?:la\s+)?(?:parete|muro)\s+\d+[\.,]\d+|(?:parete|muro)\s+\d+[\.,]\d+\s+(?:lunga|lunghezza|a)\s+\d/.test(s)) {
      const wRes = findWallByCode(s, false);
      if (wRes.missingCode) { Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`); return { ok: false, reason: "wall_missing" }; }
      if (wRes.wall) {
        const rest = s.replace(/(?:parete|muro)\s+\d+[\.,]\d+/, " ");
        const mL = rest.match(/(\d+(?:[\.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?/);
        if (mL) {
          const newLen = Utils.clamp(toMeters(mL[1], 25, (mL[2] && mL[2].startsWith("c")) ? "cm" : (mL[2] ? "m" : "")), 0.25, 60);
          ProjectStore.snapshot();
          ProjectStore.setWallLengthTopology(wRes.wall.id, newLen);
          wRes.wall.dimSource = "observed";
          wRes.wall.verifiedState = "measured";
          ProjectStore.emit("voice_wall_len");
          Utils.toast(`📏 Parete ${wRes.wall.wallCode} ridimensionata a ${newLen.toFixed(2)} m`);
          return { ok: true, intent: "wall_resize", len: newLen };
        }
      }
    }

    if (/spessore\s+(?:parete|muro)|(?:parete|muro)\s+\d+[\.,]\d+\s+(?:tramezzo|interna|esterna|confine)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) { Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata!`); return { ok: false, reason: "wall_missing" }; }
      if (wRes.wall) {
        const w = wRes.wall;
        const rest = s.replace(/(?:parete|muro)\s+\d+[\.,]\d+/, " ");
        const mT = rest.match(/(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
        ProjectStore.snapshot();
        if (/tramezzo|interna/.test(s)) { w.wallType = "partition"; w.thickness = mT ? Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2) : 0.10; }
        else if (/confine/.test(s)) { w.wallType = "boundary"; w.thickness = mT ? Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2) : 0.15; }
        else if (/esterna/.test(s)) { w.wallType = "external"; w.thickness = mT ? Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2) : 0.30; }
        else if (mT) { w.thickness = Utils.clamp(toMeters(mT[1], 2, mT[2] || "cm"), 0.05, 1.2); }
        w.thicknessKnown = true; w.thicknessSource = "observed";
        ProjectStore.syncRoomsFromWalls();
        ProjectStore.emit("voice_wall_thick");
        Utils.toast(`🧱 Parete ${w.wallCode}: spessore ${Math.round(w.thickness * 100)} cm (${w.wallType})`);
        return { ok: true, intent: "wall_thick" };
      }
    }

    if (/(rinomina|chiama)\s+(?:vano|stanza)\s+0*\d+\s+([a-zàèéìòù\s]+)|^vano\s+0*\d+\s+(soggiorno|cucina|bagno|camera|studio|disimpegno|corridoio|balcone|ingresso|ripostiglio|terrazzo)\b/.test(s)) {
      const rRes = findRoomByQuery(s, false);
      const mUse = s.match(/(?:rinomina|chiama)\s+(?:vano|stanza)\s+0*\d+\s+([a-zàèéìòù\s]{2,28})/) || s.match(/^vano\s+0*\d+\s+([a-zàèéìòù\s]{2,28})/);
      if (!rRes.room) { Utils.toast(`⚠️ ${rRes.missingLabel || "Vano non trovato"}`); return { ok: false, reason: "room_missing" }; }
      if (mUse) {
        const rawU = mUse[1].trim();
        const niceU = rawU[0].toUpperCase() + rawU.slice(1);
        ProjectStore.snapshot();
        rRes.room.use = niceU;
        rRes.room.isExternal = /balcon|terraz|loggi|estern/.test(rawU);
        ProjectStore.emit("voice_room_rename");
        Utils.toast(`🏷️ ${rRes.room.code} rinominato in "${rRes.room.use}"`);
        return { ok: true, intent: "room_rename" };
      }
    }
    if (/pavimento\b/.test(s)) {
      const rRes = findRoomByQuery(s, true);
      const mat = /ceram|gres|piastrell/.test(s) ? "ceramica" : (/marm/.test(s) ? "marmo" : (/cott|estern/.test(s) ? "cotto" : (/parquet|legno/.test(s) ? "parquet" : null)));
      if (rRes.explicit && !rRes.room) { Utils.toast(`⚠️ ${rRes.missingLabel || "Vano non trovato"}`); return { ok: false, reason: "room_missing" }; }
      if (rRes.room && mat) {
        ProjectStore.snapshot();
        rRes.room.floorMat = mat;
        ProjectStore.emit("voice_room_mat");
        Utils.toast(`🎨 Pavimento ${rRes.room.code} impostato su ${Textures.getMaterial(mat).label}`);
        return { ok: true, intent: "room_mat" };
      }
    }

    const mWinCode = s.match(/\b(pf|f)\s*(\d+)\b/i);
    if (mWinCode && /(cassonett|vetro|legno|pvc|allumini|filo\s*muro|sporgent|fisso|scorrev)/.test(s)) {
      const code = (mWinCode[1] + mWinCode[2]).toUpperCase();
      const op = (st.openings || []).find(o => String(o.code || "").toUpperCase() === code);
      if (!op) { Utils.toast(`⚠️ Infisso ${code} non trovato!`); return { ok: false, reason: "opening_missing" }; }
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
      if (/fisso/.test(s)) { op.isFixed = true; op.openMode = "fisso"; }
      else if (/scorrev/.test(s)) { op.isFixed = false; op.openMode = "scorrevole"; }
      op.verifiedState = "measured";
      const uw = Utils.estimateOpeningUw(op);
      ProjectStore.emit("voice_win_spec");
      Utils.toast(`🪟 ${op.code}: ${uw.note} (Uw≈${uw.uw.toFixed(2)} W/m²K)`, 2800);
      return { ok: true, intent: "win_spec" };
    }

    if (/(inserisci|aggiungi|metti|crea)\s+(?:un['’]?\s+|una\s+|il\s+|la\s+|lo\s+|1\s+)?(divano|poltrona|letto|tavolo|scrivania|mobile\s*tv|tappeto|pianta|doccia|wc|water|bidet|lavabo|cucina|armadio)\b/.test(s)) {
      const { cx, cy } = getActiveRoomCenter();
      ProjectStore.snapshot();
      let fu = null;
      if (/\bcucina\b/.test(s)) {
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
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "kitchen_fam", variant: "kitchen_poly_60", kind: "kitchen", label: `Cucina ${L.toFixed(2)}m`, modStep: 0.60, x: fx, y: fy, z: 0, L, P: 0.60, H: 0.90, rotDeg, origin: "voice_text" };
        ProjectStore.refreshKitchenLabel(fu);
      } else if (/\barmadio\b/.test(s)) {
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
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "wardrobe", variant: nAnt <= 1 ? "1a" : (nAnt === 2 ? "2a" : "4a"), kind: "wardrobe", label: `Armadio ${nAnt} Ante (${L.toFixed(2)}m)`, doors: nAnt, doorWidths: Array.from({ length: nAnt }, () => 0.60), doorType: /scorrev/.test(s) ? "scorrevole" : "battente", x: fx, y: fy, z: 0, L, P: 0.60, H: 2.40, rotDeg, origin: "voice_text" };
      } else if (/divano|poltrona/.test(s)) {
        const vId = /poltrona|1\s*post/.test(s) ? "1p" : (/penisol|angol|isol/.test(s) ? "isola" : (/2\s*post/.test(s) ? "2p" : "3p"));
        const fam = BIM_CATALOG.arredi.find(x => x.family === "sofa");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[1];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "sofa", variant: v.id, kind: "sofa", label: `Divano ${v.label}`, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0, origin: "voice_text" };
      } else if (/\bletto\b/.test(s)) {
        const vId = /singol/.test(s) ? "single" : (/castell/.test(s) ? "bunk" : "double");
        const fam = BIM_CATALOG.arredi.find(x => x.family === "bed");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[1];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "bed", variant: v.id, kind: "bed", label: `Letto ${v.label}`, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0, origin: "voice_text" };
      } else if (/\btavolo\b/.test(s)) {
        const vId = /tond|circ/.test(s) ? "round_110" : (/quad/.test(s) ? "sq_90" : (/oval/.test(s) ? "oval_180" : "rect_160"));
        const fam = BIM_CATALOG.arredi.find(x => x.family === "table");
        const v = fam.variants.find(x => x.id === vId) || fam.variants[3];
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "table", variant: v.id, kind: "table", label: `Tavolo ${v.label}`, hasChairs: true, chairCount: v.chairCount || 4, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: v.L, P: v.P, H: v.H, rotDeg: 0, origin: "voice_text" };
      } else if (/scrivania/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "desk", variant: "desk_140", kind: "desk", label: "Scrivania 140×70", hasChair: true, hasNotebook: true, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 1.40, P: 0.70, H: 0.75, rotDeg: 0, origin: "voice_text" };
      } else if (/mobile\s*tv/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "tv_unit", kind: "tv_unit", label: "Mobile TV", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 1.60, P: 0.45, H: 1.25, rotDeg: 0, origin: "voice_text" };
      } else if (/tappeto/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "rug", kind: "rug", label: "Tappeto", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 2.40, P: 1.60, H: 0.02, rotDeg: 0, origin: "voice_text" };
      } else if (/pianta/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcFurnishingElement", family: "other_fu", variant: "plant", kind: "plant", label: "Pianta", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.48, P: 0.48, H: 1.38, rotDeg: 0, origin: "voice_text" };
      } else if (/doccia/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "SHOWER", family: "shower", variant: "shower_box", kind: "shower", label: "Doccia Cabina Box", hasCabin: true, x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.90, P: 0.90, H: 2.05, rotDeg: 0, origin: "voice_text" };
      } else if (/\b(wc|water)\b/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "TOILETPAN", family: "wc", variant: "wc_filo", kind: "wc", label: "W.C. Filo muro", wcType: "filo_muro", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0, origin: "voice_text" };
      } else if (/bidet/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "BIDET", family: "bidet", variant: "bidet_filo", kind: "bidet", label: "Bidet Filo muro", bidetType: "filo_muro", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.37, P: 0.54, H: 0.42, rotDeg: 0, origin: "voice_text" };
      } else if (/lavabo/.test(s)) {
        fu = { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: "IfcSanitaryTerminal", predefinedType: "WASHHANDBASIN", family: "sink", variant: "sink_rect", kind: "sink", label: "Lavabo Rettang.", sinkShape: "rect", sinkPedestal: "semicolonna", x: +cx.toFixed(2), y: +cy.toFixed(2), z: 0, L: 0.65, P: 0.48, H: 0.85, rotDeg: 0, origin: "voice_text" };
      }
      if (fu) {
        st.furniture.push(fu);
        ProjectStore.setSelected({ type: "furniture", id: fu.id }, false);
        ProjectStore.emit("voice_furniture");
        Utils.toast(`🛋️ ${fu.label} inserito! • ↶ Annulla`);
        return { ok: true, intent: "furniture", kind: fu.kind };
      }
    }

    if (isWallDrawIntent && !/(porta|finestra|apertura|interruttor|pres|termosifon|quadr|caldai|clima|split|fancoil|estintor|luce)/.test(s)) {
      const mLen = s.match(/(\d+(?:[\.,]\d+)?)\s*(cm|centimetr[io]|metr[io]|m)?/);
      const explicitUnit = (mLen && mLen[2]) ? (mLen[2].startsWith("c") ? "cm" : "m") : "";
      const len = mLen ? Utils.clamp(toMeters(mLen[1], 25, explicitUnit), 0.10, 100.0) : 3.00;
      const isInt = /tramezzo|intern/.test(s);
      let dx = 1, dy = 0, dirLbl = "Est";
      if (/\b(sud|giu|giù|basso)\b/.test(s)) { dx = 0; dy = -1; dirLbl = "Sud"; }
      else if (/\b(nord|su|alto)\b/.test(s)) { dx = 0; dy = 1; dirLbl = "Nord"; }
      else if (/\b(ovest|sinistra|sx)\b/.test(s)) { dx = -1; dy = 0; dirLbl = "Ovest"; }
      else if (/\b(est|destra|dx)\b/.test(s)) { dx = 1; dy = 0; dirLbl = "Est"; }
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
        thicknessSource: "assumed", dimSource: mLen ? "observed" : "assumed",
        origin: "voice_text", verifiedState: mLen ? "measured" : "default",
        stratigraphy: isInt ? "Tramezzo 10 cm (vocale)" : "Muratura 30 cm (vocale)",
        innerSide: 1, referenceLine: "inner"
      };
      st.walls.push(nw);
      ProjectStore.setSelected({ type: "wall", id: nw.id }, false);
      ProjectStore.emit("voice_wall");
      if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView();
      Utils.toast(`✅ ${isInt ? "Tramezzo" : "Parete"} ${nw.wallCode} (${len.toFixed(2)} m → ${dirLbl}) creata! • ↶ Annulla`, 2800);
      return { ok: true, intent: "draw_wall", len, dir: dirLbl, dx, dy, wallId: nw.id };
    }

    if (/(disegna|crea|aggiungi|nuov[ao])\s+(?:un['’]?\s+|una\s+|il\s+|la\s+)?(stanza|vano|camera|bagno|soggiorno|cucina|locale)\b/.test(s)) {
      const mDim = s.match(/(\d+(?:[\.,]\d+)?)\s*(?:m|cm)?\s*x\s*(\d+(?:[\.,]\d+)?)\s*(m|cm)?/);
      const sNoDim = mDim ? s.replace(mDim[0], " ") : s;
      const mRoomNum = sNoDim.match(/(?:stanza|vano|locale)\s+0*(\d+)\b/);
      const rNum = mRoomNum ? parseInt(mRoomNum[1], 10) : (st.isDemo ? 1 : ((st.rooms || []).length + 1));
      const dimUnit = (mDim && mDim[3]) ? mDim[3] : "";
      const L = mDim ? Utils.clamp(toMeters(mDim[1], 50, dimUnit), 0.30, 100) : 4.00;
      const P = mDim ? Utils.clamp(toMeters(mDim[2], 50, dimUnit), 0.30, 100) : 3.50;
      const mH = sNoDim.match(/(?:alta|altezza|h)\s*=?\s*(\d+(?:[\.,]\d+)?)\s*(cm|metr[io]|m)?/);
      const H = mH ? Utils.clamp(toMeters(mH[1], 10, (mH[2] && mH[2].startsWith("c")) ? "cm" : (mH[2] ? "m" : "")), 1.80, 6.00) : st.roomHeight;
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
        Utils.toast(`⚠️ Parete ${adjRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3600);
        return { ok: false, reason: "wall_missing" };
      }
      let roomPoly;
      if (adjRes.wall) {
        const w = adjRes.wall, v = Utils.wallVec(w), outN = -w.innerSide;
        const p1 = { x: w.x1, y: w.y1 }, p2 = { x: w.x1 + v.ux * L, y: w.y1 + v.uy * L };
        const p3 = { x: p2.x + v.nx * outN * P, y: p2.y + v.ny * outN * P }, p4 = { x: p1.x + v.nx * outN * P, y: p1.y + v.ny * outN * P };
        roomPoly = [p1, p2, p3, p4];
      } else {
        let ox = 0;
        if (st.walls.length) ox = Math.max(...st.walls.map(w => Math.max(w.x1, w.x2))) + 0.60;
        roomPoly = [{ x: ox, y: 0 }, { x: ox + L, y: 0 }, { x: ox + L, y: P }, { x: ox, y: P }];
      }
      const resR = ProjectStore.addRoomWithSharedWalls(roomPoly, {
        rNum, code: `VANO ${String(rNum).padStart(2, "0")}`, use,
        mat: /bagno|cucina/.test(use.toLowerCase()) ? "ceramica" : "parquet", H
      });
      if (resR && resR.room) {
        resR.room.origin = "voice_text";
        resR.room.verifiedState = mDim ? "measured" : "default";
        resR.room.heightVerified = mH ? "measured" : "default";
      }
      ProjectStore.emit("voice_room");
      if (typeof Plan2D !== "undefined" && Plan2D.fitView) Plan2D.fitView();
      const shTxt = resR && resR.sharedCount ? " (muro condiviso → 10cm)" : "";
      Utils.toast(`✅ Vano ${rNum} (${use} ${L.toFixed(2)}×${P.toFixed(2)} m, ${(L*P).toFixed(2)} m²)${shTxt}!`, 2800);
      return { ok: true, intent: "draw_room", L, P, H };
    }

    if (/(porta|finestra|portafinestra|porta-finestra|apertura|varco)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) {
        const avail = st.walls.map(w => w.wallCode).filter(Boolean).join(", ") || "nessuna";
        Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3600);
        return { ok: false, reason: "wall_missing" };
      }
      const w = wRes.wall;
      if (!w) { Utils.toast("⚠️ Nessuna parete trovata! Crea prima una stanza."); return { ok: false, reason: "no_wall" }; }
      const isPF = /porta[\s-]*finestra/.test(s);
      const isWin = !isPF && /finestra/.test(s);
      const isAp = /apertura|varco/.test(s);
      const kind = isPF ? "french_door" : (isWin ? "window" : (isAp ? "aperture" : "door"));
      const isEntrance = kind === "door" && /ingresso|blindata|entrata/.test(s);
      const isSlide = /scorrevole/.test(s);
      const isVas = /vasistas|ribalta/.test(s);
      const isFixed = /fiss[oa]/.test(s);

      let width = kind === "door" ? (isEntrance ? 0.90 : 0.80) : (kind === "window" ? 1.20 : 1.20);
      let height = kind === "door" ? 2.10 : (kind === "window" ? 1.40 : 2.20);
      const mDim = s.match(/(\d+(?:[\.,]\d+)?)\s*x\s*(\d+(?:[\.,]\d+)?)/);
      const mW = s.match(/(?:larga|larghezza|l)\s*=?\s*(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const mH = s.match(/(?:alta|altezza|h)\s*=?\s*(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const explicitDim = !!(mDim || mW || mH);
      if (mDim) { width = toMeters(mDim[1], 15); height = toMeters(mDim[2], 15); }
      if (mW) width = toMeters(mW[1], 15, mW[2] || "");
      if (mH) height = toMeters(mH[1], 15, mH[2] || "");
      width = Utils.clamp(width, 0.40, Math.max(0.50, Utils.wallVec(w).len - 0.10));
      height = Utils.clamp(height, 0.40, w.height - 0.05);

      const mLeaves = s.match(/(\d+)\s*(?:battent|ant)/);
      const leaves = mLeaves ? (parseInt(mLeaves[1], 10) >= 2 ? 2 : 1) : (width >= 1.15 ? 2 : 1);
      const mHp = s.match(/(?:parapetto|hp|da terra|da pavimento)\s*=?\s*(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const zElev = kind === "window" ? (mHp ? toMeters(mHp[1], 15, mHp[2] || "") : (isVas ? 1.60 : 1.00)) : 0;

      ProjectStore.snapshot();
      const pref = kind === "door" ? "P" : (kind === "french_door" ? "PF" : (kind === "aperture" ? "A" : "F"));
      const cnt = st.openings.filter(o => o.kind === kind).length + 1;
      const dist = Math.max(0.08, +((Utils.wallVec(w).len - width) / 2).toFixed(2));
      const op = {
        id: Utils.uid("op"), globalId: Utils.ifcGuid(),
        ifcClass: kind === "door" ? "IfcDoor" : "IfcWindow",
        kind, code: isEntrance ? "P0" : `${pref}${cnt}`, isEntrance,
        hostWallId: w.id, distanceFromStart: dist, width, height, zElevation: zElev,
        side: 1, doorType: isSlide ? "scorrevole" : "battente",
        openMode: isFixed ? "fisso" : (isSlide ? "scorrevole" : (isVas ? "vasistas" : "battente")),
        isFixed, leaves, swingDir: /destra|dx/.test(s) ? "DX" : "SX", swingSense: "spingere",
        hasShutterBox: /cassonett/.test(s),
        origin: "voice_text", verifiedState: explicitDim ? "measured" : "default"
      };
      st.openings.push(op);
      ProjectStore.setSelected({ type: "opening", id: op.id }, false);
      ProjectStore.emit("voice_opening");
      Utils.toast(`✅ ${op.code} (${Math.round(width*100)}×${Math.round(height*100)} cm) aggiunta su parete ${w.wallCode}!`, 2600);
      return { ok: true, intent: "opening", code: op.code };
    }

    if (/(punt[oi]\s+luce|luc[ei]|lampad[ae]|plafonier[ae])/.test(s) && /soffitt/.test(s)) {
      const mCnt = s.match(/(?:aggiungi|inserisci|metti)?\s*(\d+)\s+(?:punt|luc|lamp|plafon)/);
      const count = Utils.clamp(mCnt ? parseInt(mCnt[1], 10) : 1, 1, 12);
      const mDist = s.match(/(?:distanti|distanza|spaziati)\s*(?:di\s*)?(\d+(?:[\.,]\d+)?)\s*(cm|m)?/);
      const spacing = mDist ? toMeters(mDist[1], 10, mDist[2] || "cm") : 1.00;
      const { cx, cy } = getActiveRoomCenter();

      ProjectStore.snapshot();
      const startX = cx - ((count - 1) * spacing) / 2;
      for (let i = 0; i < count; i++) {
        st.electrical.push({
          id: Utils.uid("el"), globalId: Utils.ifcGuid(), ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE",
          family: "elec_base", variant: "ceiling_light", kind: "ceiling_light",
          layer: "IMPIANTI_LUCE", label: count > 1 ? `Luce Soffitto ${i + 1}` : "Luce Soffitto",
          hostWallId: null, x: +(startX + i * spacing).toFixed(3), y: +cy.toFixed(3), zElevation: st.roomHeight,
          origin: "voice_text", verifiedState: "measured"
        });
      }
      ProjectStore.emit("voice_lights");
      Utils.toast(`💡 Aggiunti ${count} punti luce a soffitto (passo ${Math.round(spacing*100)} cm)!`, 2600);
      return { ok: true, intent: "ceiling_lights", count };
    }

    if (/(interruttor|placc|pres|termosifon|radiator|termoarred|quadr|caldai|clima|condizionator|split|fancoil|estintor|idrant|pulsant|luce\s+emerg|applique|punto\s+luce)/.test(s)) {
      const wRes = findWallByCode(s);
      if (wRes.missingCode) {
        const avail = st.walls.map(w => w.wallCode).filter(Boolean).join(", ") || "nessuna";
        Utils.toast(`⚠️ Parete ${wRes.missingCode} non trovata! Pareti disponibili: ${avail}`, 3600);
        return { ok: false, reason: "wall_missing" };
      }
      const w = wRes.wall;
      if (!w) { Utils.toast("⚠️ Nessuna parete trovata!"); return { ok: false, reason: "no_wall" }; }
      const mCnt = s.match(/(?:aggiungi|inserisci|metti)\s+(\d+)\s+/);
      const count = Utils.clamp(mCnt ? parseInt(mCnt[1], 10) : 1, 1, 8);
      const len = Utils.wallVec(w).len;
      const step = len / (count + 1);

      let tpl = { ifcClass: "IfcSwitchingDevice", family: "elec_base", variant: "switch", kind: "switch", layer: "IMPIANTI_LUCE", label: "Interruttore", z: 1.10, L: 0.12, H: 0.08 };
      if (/pres/.test(s)) {
        const bt = /505/.test(s) ? "505" : (/504/.test(s) ? "504" : (/circ/.test(s) ? "Circolare" : "503"));
        tpl = { ifcClass: "IfcOutlet", predefinedType: "POWEROUTLET", family: "outlets", variant: "outlet_" + bt.toLowerCase(), kind: "outlet", boxType: bt, layer: "IMPIANTI_FM", label: `Presa ${bt}`, z: 0.30, L: 0.12, H: 0.08 };
      } else if (/termosifon|radiator|termoarred/.test(s)) {
        const mEl = s.match(/(\d+)\s*element/);
        const els = mEl ? Utils.clamp(parseInt(mEl[1], 10), 2, 30) : 8;
        const mat = /ghis/.test(s) ? "Ghisa" : (/termoarred/.test(s) ? "Termoarredo" : "Alluminio");
        tpl = { ifcClass: "IfcSpaceHeater", predefinedType: "RADIATOR", family: "radiator", variant: mat.toLowerCase(), kind: "radiator", mat, elements: els, layer: "IMPIANTI_IDRAULICI", label: mat === "Termoarredo" ? "termoarr." : `term.${mat.slice(0,5).toLowerCase()}.`, z: mat === "Termoarredo" ? 1.25 : 0.50, L: mat === "Termoarredo" ? 0.50 : +(els * 0.10).toFixed(2), H: mat === "Termoarredo" ? 1.20 : 0.60 };
      } else if (/quadr/.test(s)) {
        const mM = s.match(/(\d+)\s*modul/);
        const mods = mM ? Utils.clamp(parseInt(mM[1], 10), 3, 48) : 9;
        tpl = { ifcClass: "IfcDistributionBoard", predefinedType: "DISTRIBUTIONBOARD", family: "panel", variant: "q_9", kind: "panel", modules: mods, layer: "IMPIANTI_FM", label: `Quadro ${mods}M`, z: 1.50, L: 0.28, H: 0.18 };
      } else if (/caldai/.test(s)) {
        tpl = { ifcClass: "IfcBoiler", predefinedType: "WATER", family: "boiler", variant: "caldaia", kind: "caldaia", install: /estern/.test(s) ? "Esterna" : "Interna", kw: "24", layer: "IMPIANTI_GAS", label: "Caldaia", z: 1.65, L: 0.44, H: 0.74 };
      } else if (/clima|condizionator|split|fancoil/.test(s)) {
        const isFc = /fancoil/.test(s);
        const mBtu = s.match(/(\d{4,5})\s*btu/);
        const mKw = s.match(/(\d+(?:[\.,]\d+)?)\s*kw/);
        const btu = mBtu ? parseInt(mBtu[1], 10) : (mKw ? Math.round(parseFloat(mKw[1].replace(",", ".")) * 3412) : null);
        const kwC = mKw ? +parseFloat(mKw[1].replace(",", ".")).toFixed(2) : (btu ? +(btu / 3412).toFixed(2) : null);
        const hvacMode = /solo\s*fredd|raffresc/.test(s) ? "cool" : (/solo\s*cald|riscald/.test(s) ? "heat" : "both");
        tpl = {
          ifcClass: "IfcUnitaryEquipment", predefinedType: isFc ? "FANCOIL" : "SPLITSYSTEM",
          family: "hvac", variant: isFc ? "fancoil" : "ac_split", kind: isFc ? "fancoil" : "ac_split",
          layer: "IMPIANTI_IDRAULICI",
          label: isFc ? (btu ? `Fancoil ${Math.round(btu/1000)}k BTU` : "Fancoil") : (btu ? `Split ${Math.round(btu/1000)}k BTU` : "Clima Split"),
          btu: btu || undefined, hvacMode, kwCool: kwC || undefined, kwHeat: (hvacMode !== "cool" && kwC) ? kwC : undefined, kw: kwC ? String(kwC) : "",
          z: isFc ? 0.35 : 2.30, L: isFc ? 0.90 : 0.85, H: isFc ? 0.55 : 0.28,
          powerSource: (mBtu || mKw) ? "measured" : "missing"
        };
      } else if (/estintor/.test(s)) {
        tpl = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: "USERDEFINED", family: "fire_ext", variant: "ext_polv", kind: "ext_polv", extType: "Polvere", kg: 6, radius: 15, layer: "SICUREZZA_ANTINCENDIO", label: "Estintore Polvere 6 kg", z: 0.90, L: 0.22, H: 0.58 };
      } else if (/idrant/.test(s)) {
        tpl = { ifcClass: "IfcFireSuppressionTerminal", predefinedType: "FIREHYDRANT", family: "fire_hydrant", variant: "idrante_45", kind: "idrante_45", radius: 20, layer: "SICUREZZA_ANTINCENDIO", label: "Idrante UNI 45", z: 1.10, L: 0.55, H: 0.65 };
      } else if (/applique|punto\s+luce/.test(s)) {
        tpl = { ifcClass: "IfcLightFixture", predefinedType: "POINTSOURCE", family: "elec_base", variant: "wall_sconce", kind: "wall_sconce", layer: "IMPIANTI_LUCE", label: "Punto Luce Parete", z: 2.10, L: 0.14, H: 0.20 };
      }

      ProjectStore.snapshot();
      for (let i = 0; i < count; i++) {
        const dPos = +Utils.clamp(step * (i + 1), 0.20, Math.max(0.20, len - 0.20)).toFixed(2);
        st.electrical.push({
          id: Utils.uid("el"), globalId: Utils.ifcGuid(), ...tpl,
          hostWallId: w.id, distanceFromStart: dPos, zElevation: tpl.z, side: 1,
          origin: "voice_text", verifiedState: "measured"
        });
      }
      ProjectStore.emit("voice_mep");
      Utils.toast(`✅ Aggiunt${count > 1 ? "i " + count : "o"} ${tpl.label} su parete ${w.wallCode}!`, 2600);
      return { ok: true, intent: "mep", count, kind: tpl.kind };
    }

    Utils.toast("❓ Comando non riconosciuto. Prova: 'Disegna una parete di 4 metri', 'Altezza appartamento 3 metri', 'Disegna stanza 1 4x3' o 'Inserisci un divano'", 3400);
    return { ok: false, reason: "unrecognized" };
  }

  function toggleMic() {
    const btn = document.getElementById("btnMicToggle");
    if (!cloudVoiceAllowed) {
      const m = document.getElementById("modalVoiceConsent");
      if (m) m.classList.add("open");
      return;
    }
    if (!SpeechRec) {
      Utils.toast("ℹ️ Microfono browser non disponibile: usa il 🎤 della tastiera o scrivi qui!", 3200);
      const ci = document.getElementById("cmdInput"); if (ci) ci.focus();
      return;
    }
    if (listening && recog) { recog.stop(); return; }
    try {
      recog = new SpeechRec();
      recog.lang = "it-IT";
      recog.interimResults = false;
      recog.maxAlternatives = 1;
      recog.onstart = () => { listening = true; if (btn) btn.classList.add("listening"); const fm = document.getElementById("btnFloatMic"); if (fm) fm.classList.add("listening"); Utils.toast("🎤 Ascolto (servizio voce del dispositivo/browser)...", 3000); };
      recog.onresult = (e) => {
        const tr = e.results[0][0].transcript;
        const ci = document.getElementById("cmdInput"); if (ci) ci.value = tr;
        run(tr);
      };
      recog.onerror = (e) => {
        Utils.toast(`🎤 Voce non attiva (${e.error || "permesso"}): usa il 🎤 della tastiera o scrivi!`, 3200);
        const ci = document.getElementById("cmdInput"); if (ci) ci.focus();
      };
      recog.onend = () => { listening = false; if (btn) btn.classList.remove("listening"); const fm = document.getElementById("btnFloatMic"); if (fm) fm.classList.remove("listening"); };
      recog.start();
    } catch (_) {
      Utils.toast("ℹ️ Usa il tasto 🎤 della tastiera del telefono o scrivi il comando!", 3000);
      const ci = document.getElementById("cmdInput"); if (ci) ci.focus();
    }
  }

  function toggleBar(forceOpen) {
    const bar = document.getElementById("cmdBar"), chips = document.getElementById("cmdChips"), topBtn = document.getElementById("btnVoiceBar");
    const open = forceOpen !== undefined ? forceOpen : !(bar && bar.classList.contains("open"));
    if (bar) bar.classList.toggle("open", open);
    if (chips) chips.classList.toggle("open", open);
    if (topBtn) topBtn.classList.toggle("active", open);
    if (typeof Plan2D !== "undefined" && Plan2D.render) Plan2D.render();
    if (open) { const ci = document.getElementById("cmdInput"); if (ci && typeof ci.focus === "function") ci.focus(); }
  }

  return { run, normalizeSpokenItalian, isNegatedCommand, toggleMic, toggleBar, enableCloudVoice() { cloudVoiceAllowed = true; if (typeof UI !== "undefined") UI.closeModals(); toggleMic(); } };
})();
