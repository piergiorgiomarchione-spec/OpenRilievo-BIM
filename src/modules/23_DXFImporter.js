const DXFImporter = (() => {
  let parsedDoc = null, lastAnalysis = null, selectedWallLayers = new Set(), fileName = "";

  const DWG_VERSIONS = {
    AC1012: "AutoCAD R13", AC1014: "AutoCAD R14", AC1015: "AutoCAD 2000",
    AC1018: "AutoCAD 2004", AC1021: "AutoCAD 2007", AC1024: "AutoCAD 2010",
    AC1027: "AutoCAD 2013", AC1032: "AutoCAD 2018–2026"
  };

  const INSUNITS_TO_M = {
    1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1.0, 14: 0.1
  };

  const IGNORE_WALL_LAYER_RE = /quote|dim|test|text|abach|cartigl|layout|foglio|squadr|cornic|timbro|viewport|hatch|retino|defpoint|nord|arred|furnit|sanit|impian|luce|fm|gas|idraul|antinc|sicur|infiss|port|door|finest|win|vani|local|spazi|pilastr|colonn|scal|stair|asse|axis|grigl|grid/i;
  const PREF_WALL_LAYER_RE = /mur|wall|tram|paret|partit|parapet|balcon|involuc|strut.*mur|a-wall|arch.*wall/i;

  function cleanMtext(raw) {
    return String(raw || "")
      .replace(/\\P/g, " ")
      .replace(/\{\\[^;]*;([^}]*)\}/g, "$1")
      .replace(/\\[A-Za-z][^;]*;/g, "")
      .replace(/[{}]/g, "")
      .replace(/%%[cCdDpP]/g, m => m.toLowerCase() === "%%c" ? "Ø" : (m.toLowerCase() === "%%d" ? "°" : "±"))
      .trim();
  }

  function parseDXF(text) {
    const rawLines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    const pairs = [];
    let cursor=0;
    while(cursor<rawLines.length){
      const token=rawLines[cursor++].trim();
      if(!/^-?\d+$/.test(token)||cursor>=rawLines.length)continue;
      const code=Number(token);
      // A blank string can be a valid DXF value. Skip whitespace before
      // codes and required numeric values, never drop an empty text field.
      if(code===0||(code>=10&&code<=99)||(code>=140&&code<=299)){
        while(cursor<rawLines.length&&!rawLines[cursor].trim())cursor++;
      }
      if(cursor<rawLines.length)pairs.push([code,rawLines[cursor++].trim()]);
    }
    const header = { insunits: 0, acadver: "" };
    const blocks = {};
    const entities = [];
    const paperSpaceOwners = new Set();
    let skippedLayoutCount = 0;
    let section = "", inBlock = null, curEnt = null, curPoly = null, headerVar = "";
    let curTableRec = null;

    const isPaperSpaceEntity = (e) => {
      if (!e) return false;
      if (e.paperSpace === 1) return true; // Group 67 = 1 (Paper Space / Layout)
      if (e.layout && e.layout.toUpperCase() !== "MODEL") return true; // Group 410 != "Model"
      if (e.owner && paperSpaceOwners.has(e.owner.toUpperCase())) return true; // Group 330 -> *Paper_Space*
      if (e.type === "INSERT" && /^\*(PAPER_SPACE|MODEL_SPACE|D\d+)/i.test(e.name || "")) return true;
      return false;
    };
    const pushEntity = (e) => {
      if (!e) return;
      if (inBlock) {
        if (!/^\*PAPER_SPACE/i.test(inBlock.name || "")) inBlock.entities.push(e);
      } else {
        if (isPaperSpaceEntity(e)) { skippedLayoutCount++; return; }
        entities.push(e);
      }
    };
    const flushEnt = () => {
      if (!curEnt) return;
      if (curEnt.type === "LWPOLYLINE" && curEnt._curPt) {
        curEnt.pts.push(curEnt._curPt);
        delete curEnt._curPt;
      }
      pushEntity(curEnt);
      curEnt = null;
    };
    const flushTableRec = () => {
      if (curTableRec && curTableRec.type === "BLOCK_RECORD" && /^\*PAPER_SPACE/i.test(curTableRec.name || "")) {
        if (curTableRec.handle) paperSpaceOwners.add(curTableRec.handle.toUpperCase());
      }
      curTableRec = null;
    };

    for (let idx = 0; idx < pairs.length; idx++) {
      const [c, v] = pairs[idx];
      if (c === 0) {
        if (v === "SECTION") { flushEnt(); flushTableRec(); section = ""; continue; }
        if (v === "ENDSEC") { flushEnt(); flushTableRec(); curPoly = null; inBlock = null; section = ""; continue; }
        if (v === "EOF") { flushEnt(); flushTableRec(); break; }
        if (section === "TABLES") {
          flushTableRec();
          if (v === "BLOCK_RECORD") curTableRec = { type: "BLOCK_RECORD", handle: "", name: "" };
          continue;
        }
        if (section === "BLOCKS") {
          if (v === "BLOCK") { flushEnt(); curPoly = null; inBlock = { name: "", handle: "", owner: "", bx: 0, by: 0, entities: [] }; continue; }
          if (v === "ENDBLK") {
            flushEnt(); curPoly = null;
            if (inBlock && inBlock.name) {
              const upName = inBlock.name.toUpperCase();
              if (upName.startsWith("*PAPER_SPACE")) {
                if (inBlock.owner) paperSpaceOwners.add(inBlock.owner.toUpperCase());
                if (inBlock.handle) paperSpaceOwners.add(inBlock.handle.toUpperCase());
              } else {
                blocks[upName] = inBlock;
              }
            }
            inBlock = null; continue;
          }
        }
        if (section === "ENTITIES" || (section === "BLOCKS" && inBlock)) {
          if (v === "VERTEX" && curPoly) {
            curPoly.pts.push({ x: 0, y: 0, _vtx: true });
            continue;
          }
          if (v === "SEQEND" && curPoly) {
            pushEntity(curPoly);
            curPoly = null;
            continue;
          }
          flushEnt();
          if (v === "POLYLINE") {
            curPoly = { type: "LWPOLYLINE", layer: "0", pts: [], closed: false, paperSpace: 0, layout: "", owner: "" };
            continue;
          }
          if (["LINE","LWPOLYLINE","ARC","CIRCLE","INSERT","TEXT","MTEXT"].includes(v)) {
            curEnt = { type: v, layer: "0", paperSpace: 0, layout: "", owner: "" };
            if (v === "LWPOLYLINE") { curEnt.pts = []; curEnt.closed = false; }
            if (v === "INSERT") { curEnt.sx = 1; curEnt.sy = 1; curEnt.rot = 0; curEnt.name = ""; }
            if (v === "TEXT" || v === "MTEXT") { curEnt.text = ""; }
          }
          continue;
        }
      }
      if (c === 2 && !section) { section = v.toUpperCase(); continue; }
      if (section === "HEADER") {
        if (c === 9) headerVar = v;
        else if (headerVar === "$INSUNITS" && c === 70) header.insunits = parseInt(v, 10) || 0;
        else if (headerVar === "$ACADVER" && c === 1) header.acadver = v;
        continue;
      }
      if (section === "TABLES" && curTableRec) {
        if (c === 5) curTableRec.handle = v;
        else if (c === 2) curTableRec.name = v;
        continue;
      }
      if (section === "BLOCKS" && inBlock && !curEnt && !curPoly) {
        if (c === 2) inBlock.name = v;
        else if (c === 5) inBlock.handle = v;
        else if (c === 330) inBlock.owner = v;
        else if (c === 10) inBlock.bx = parseFloat(v) || 0;
        else if (c === 20) inBlock.by = parseFloat(v) || 0;
        continue;
      }
      if (curPoly) {
        const last = curPoly.pts[curPoly.pts.length - 1];
        if (!last) {
          if (c === 8) curPoly.layer = v;
          else if (c === 67) curPoly.paperSpace = parseInt(v, 10) || 0;
          else if (c === 410) curPoly.layout = v;
          else if (c === 330) curPoly.owner = v;
          else if (c === 70) curPoly.closed = (parseInt(v, 10) & 1) !== 0;
        } else {
          if (c === 10) last.x = parseFloat(v) || 0;
          else if (c === 20) last.y = parseFloat(v) || 0;
        }
        continue;
      }
      if (!curEnt) continue;
      if (c === 8) curEnt.layer = v || "0";
      else if (c === 67) curEnt.paperSpace = parseInt(v, 10) || 0;
      else if (c === 410) curEnt.layout = v;
      else if (c === 330) curEnt.owner = v;
      else if (curEnt.type === "LINE") {
        if (c === 10) curEnt.x1 = parseFloat(v) || 0;
        else if (c === 20) curEnt.y1 = parseFloat(v) || 0;
        else if (c === 11) curEnt.x2 = parseFloat(v) || 0;
        else if (c === 21) curEnt.y2 = parseFloat(v) || 0;
      } else if (curEnt.type === "LWPOLYLINE") {
        if (c === 70) curEnt.closed = (parseInt(v, 10) & 1) !== 0;
        else if (c === 10) {
          if (curEnt._curPt) curEnt.pts.push(curEnt._curPt);
          curEnt._curPt = { x: parseFloat(v) || 0, y: 0 };
        } else if (c === 20 && curEnt._curPt) curEnt._curPt.y = parseFloat(v) || 0;
        else if(c===42 && curEnt._curPt)curEnt._curPt.bulge=Number(v)||0;
      } else if (curEnt.type === "ARC" || curEnt.type === "CIRCLE") {
        if (c === 10) curEnt.cx = parseFloat(v) || 0;
        else if (c === 20) curEnt.cy = parseFloat(v) || 0;
        else if (c === 40) curEnt.r = parseFloat(v) || 0;
        else if (c === 50) curEnt.a1 = parseFloat(v) || 0;
        else if (c === 51) curEnt.a2 = parseFloat(v) || 0;
      } else if (curEnt.type === "INSERT") {
        if (c === 2) curEnt.name = v;
        else if (c === 10) curEnt.x = parseFloat(v) || 0;
        else if (c === 20) curEnt.y = parseFloat(v) || 0;
        else if (c === 41) curEnt.sx = parseFloat(v) || 1;
        else if (c === 42) curEnt.sy = parseFloat(v) || 1;
        else if (c === 50) curEnt.rot = parseFloat(v) || 0;
      } else if (curEnt.type === "TEXT" || curEnt.type === "MTEXT") {
        if (c === 10) curEnt.x = parseFloat(v) || 0;
        else if (c === 20) curEnt.y = parseFloat(v) || 0;
        else if (c === 1 || c === 3) curEnt.text += v;
      }
    }
    flushEnt();

    // Compute local bounding boxes for every BLOCK definition
    for (const b of Object.values(blocks)) {
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, has = false;
      const addP = (x, y) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); has = true; };
      for (const e of b.entities) {
        if (e.type === "LINE") { addP(e.x1, e.y1); addP(e.x2, e.y2); }
        else if (e.type === "LWPOLYLINE") { for (const p of e.pts) addP(p.x, p.y); }
        else if (e.type === "CIRCLE" || e.type === "ARC") { addP(e.cx - e.r, e.cy - e.r); addP(e.cx + e.r, e.cy + e.r); }
      }
      b.anchorX=has?(minX+maxX)/2-(b.bx||0):0;
      b.anchorY=has?(minY+maxY)/2-(b.by||0):0;
      b.w = has ? Math.max(0.01, maxX - minX) : 1.0;
      b.h = has ? Math.max(0.01, maxY - minY) : 1.0;
    }

    // Gather layer counts & detect H = 2.70m hint from TEXT
    const layerStats = new Map();
    let heightHint = null;
    for (const e of entities) {
      const l = e.layer || "0";
      if (!layerStats.has(l)) layerStats.set(l, { lines: 0, arcs: 0, inserts: 0, texts: 0, total: 0 });
      const st = layerStats.get(l);
      st.total++;
      if (e.type === "LINE" || e.type === "LWPOLYLINE") st.lines++;
      else if (e.type === "ARC" || e.type === "CIRCLE") st.arcs++;
      else if (e.type === "INSERT") st.inserts++;
      else if (e.type === "TEXT" || e.type === "MTEXT") {
        st.texts++;
        const cl = cleanMtext(e.text);
        const hm = cl.match(/\bH\s*[=:]?\s*(\d[.,]\d{1,2})\s*m?\b/i);
        if (hm && !heightHint) {
          const hv = parseFloat(hm[1].replace(",", "."));
          if (hv >= 2.0 && hv <= 5.5) heightHint = hv;
        }
      }
    }

    // Guess unit scale factor if $INSUNITS is missing/0
    let autoScale = INSUNITS_TO_M[header.insunits] || 0;
    if (!autoScale) {
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (const e of entities) {
        if (e.type === "LINE") { minX=Math.min(minX,e.x1,e.x2); maxX=Math.max(maxX,e.x1,e.x2); minY=Math.min(minY,e.y1,e.y2); maxY=Math.max(maxY,e.y1,e.y2); }
        else if (e.type === "LWPOLYLINE") { for (const p of e.pts) { minX=Math.min(minX,p.x); maxX=Math.max(maxX,p.x); minY=Math.min(minY,p.y); maxY=Math.max(maxY,p.y); } }
      }
      const span = Math.max(maxX - minX, maxY - minY);
      if (span > 2500) autoScale = 0.001; // mm
      else if (span > 160) autoScale = 0.01; // cm
      else autoScale = 1.0; // m
    }

    return { header, blocks, entities, layerStats, autoScale, heightHint, skippedLayoutCount };
  }

  function autoPickWallLayers(doc) {
    const picked = new Set();
    const layers = [...doc.layerStats.entries()];
    // Priority 1: Explicit wall layers
    for (const [name, st] of layers) {
      if (st.lines > 0 && PREF_WALL_LAYER_RE.test(name)) picked.add(name);
    }
    // Priority 2: If none matched explicitly, take all layers with line geometry except known annotation/furniture/MEP layers
    if (!picked.size) {
      for (const [name, st] of layers) {
        if (st.lines > 0 && !IGNORE_WALL_LAYER_RE.test(name)) picked.add(name);
      }
    }
    // Fallback: layer "0" or any layer with lines
    if (!picked.size) {
      for (const [name, st] of layers) { if (st.lines > 0) picked.add(name); }
    }
    return picked;
  }

  function classifyInsert(ins, blk, scaleToM, wallObjs, roomH) {
    const tag = `${ins.name || ""} ${ins.layer || ""}`.toLowerCase();
    const rawL = Math.abs(ins.sx || 1) * (blk ? blk.w : 1) * scaleToM;
    const rawP = Math.abs(ins.sy || 1) * (blk ? blk.h : 1) * scaleToM;
    const L = +Utils.clamp(rawL, 0.14, 10.0).toFixed(2);
    const P = +Utils.clamp(rawP, 0.14, 10.0).toFixed(2);
    const rotDeg = Math.round((((ins.rot || 0) % 360) + 360) % 360);

    // 1. Structural columns
    if (/colonn|pilastr|column|pillar/.test(tag) || (ins.layer && /COLONNE_PILASTRI/i.test(ins.layer))) {
      const isRound = /circ|round|tond/.test(tag);
      return {
        bucket: "column",
        obj: { id: Utils.uid("col"), globalId: Utils.ifcGuid(), ifcClass: "IfcColumn", kind: isRound ? "column_round" : "pillar", label: isRound ? "Colonna" : "Pilastro", x: ins.x, y: ins.y, z: 0, L: Utils.clamp(L, 0.18, 1.5), P: Utils.clamp(P, 0.18, 1.5), H: roomH, rotDeg }
      };
    }
    // 2. Stairs
    if (/scal|stair/.test(tag)) {
      return {
        bucket: "stair",
        obj: { id: Utils.uid("st"), globalId: Utils.ifcGuid(), ifcClass: "IfcStair", kind: "stair", config: P >= 1.8 ? "2_rampe_u" : "1_rampa", label: "Vano Scala", x: ins.x, y: ins.y, z: 0, L: Utils.clamp(L, 1.8, 8.0), P: Utils.clamp(P, 0.9, 5.0), rampW: 1.05, midLandingL: P >= 1.8 ? 1.1 : 0, endLandingL: 1.0, H: roomH, climbDir: "SX", rotDeg }
      };
    }
    // 3. Openings (Doors / Windows as INSERT blocks)
    if (/portafin|porta_fin|\bpf\d|french/.test(tag)) return { bucket: "opening", kind: "french_door", w: Utils.clamp(Math.max(L, P), 0.75, 2.60), x: ins.x, y: ins.y };
    if (/finest|window|\bf\d/.test(tag)) return { bucket: "opening", kind: "window", w: Utils.clamp(Math.max(L, P), 0.55, 2.60), x: ins.x, y: ins.y };
    if (/porta|door|\bp\d/.test(tag) && !/portat|portic/.test(tag)) return { bucket: "opening", kind: "door", w: Utils.clamp(Math.max(L, P), 0.65, 1.50), x: ins.x, y: ins.y };

    // 4. Fire Safety & MEP devices
    const findHost = (px, py) => {
      let bestW = null, bestPr = null;
      for (const w of wallObjs) {
        const v=Utils.wallVec(w),off=Utils.getWallOffsets(w).dMid,dx=v.nx*off,dy=v.ny*off;
        const pr = Utils.projectPointOnSegment(px, py, w.x1+dx, w.y1+dy, w.x2+dx, w.y2+dy);
        if (pr.dist < 0.85 && (!bestPr || pr.dist < bestPr.dist)) { bestW = w; bestPr = pr; }
      }
      if (!bestW) return { hostWallId: null, distanceFromStart: 0.5, side: 1 };
      const v = Utils.wallVec(bestW);
      const side = ((px - bestPr.x) * v.nx + (py - bestPr.y) * v.ny) >= 0 ? 1 : -1;
      return { hostWallId: bestW.id, distanceFromStart: +(bestPr.t * v.len).toFixed(2), side };
    };
    const mkMep = (kind, ifcClass, predefinedType, layer, label, zEl, extra = {}) => {
      const isCeil = kind === "ceiling_light" || kind === "ril_fumo" || kind === "sprinkler";
      const hst = isCeil ? { hostWallId: null, distanceFromStart: 0, side: 1 } : findHost(ins.x, ins.y);
      return {
        bucket: "electrical",
        obj: { id: Utils.uid("el"), globalId: Utils.ifcGuid(), ifcClass, predefinedType, family: extra.family || "elec_base", variant: kind, kind, layer, label, L: extra.L || 0.20, H: extra.H || 0.20, ...hst, x: ins.x, y: ins.y, zElevation: isCeil ? roomH : zEl, ...extra }
      };
    };
    if (/estint|exting/.test(tag)) return mkMep("ext_polv", "IfcFireSuppressionTerminal", "USERDEFINED", "SICUREZZA_ANTINCENDIO", "Estintore Polvere 6 kg", 0.90, { family: "fire_ext", radius: 15, extType: "Polvere", kg: 6, L: 0.22, H: 0.58 });
    if (/idrant|hydrant/.test(tag)) return mkMep("idrante_45", "IfcFireSuppressionTerminal", "FIREHYDRANT", "SICUREZZA_ANTINCENDIO", "Idrante UNI 45", 1.10, { family: "fire_hydrant", radius: 20, L: 0.55, H: 0.65 });
    if (/naspo|hose/.test(tag)) return mkMep("naspo", "IfcFireSuppressionTerminal", "HOSEREEL", "SICUREZZA_ANTINCENDIO", "Naspo", 1.10, { family: "fire_hydrant", radius: 20, L: 0.60, H: 0.60 });
    if (/fumo|smoke/.test(tag)) return mkMep("ril_fumo", "IfcSensor", "SMOKESENSOR", "SICUREZZA_ANTINCENDIO", "Rilevatore Fumo", roomH, { family: "fire_sensor", L: 0.14, H: 0.06 });
    if (/sprinkl/.test(tag)) return mkMep("sprinkler", "IfcFireSuppressionTerminal", "SPRINKLER", "SICUREZZA_ANTINCENDIO", "Sprinkler", roomH, { family: "fire_sensor", L: 0.12, H: 0.08 });
    if (/siren|allarm|alarm/.test(tag)) return mkMep("sirena", "IfcAlarm", "SIREN", "SICUREZZA_ANTINCENDIO", "Sirena", 2.35, { family: "fire_alarm", L: 0.22, H: 0.16 });
    if (/exit|emerg|uscit/.test(tag)) return mkMep("luce_em", "IfcLightFixture", "SECURITYLIGHTING", "SICUREZZA_ANTINCENDIO", "Uscita Emergenza", 2.30, { family: "fire_sign", L: 0.32, H: 0.14 });
    if (/termo|radiat|calorif/.test(tag)) {
      const rL = Utils.clamp(Math.max(L, 0.50), 0.40, 2.20);
      return mkMep("radiator", "IfcSpaceHeater", "RADIATOR", "IMPIANTI_IDRAULICI", "Termosifone", 0.50, { family: "radiator", mat: "Alluminio", elements: Math.max(4, Math.round(rL / 0.10)), L: rL, H: 0.60 });
    }
    if (/split|clima|condiz|ac_/.test(tag)) return mkMep("ac_split", "IfcUnitaryEquipment", "SPLITSYSTEM", "IMPIANTI_IDRAULICI", "Clima Split", 2.30, { family: "hvac", kw: "3.5", L: 0.85, H: 0.28 });
    if (/fancoil/.test(tag)) return mkMep("fancoil", "IfcUnitaryEquipment", "SPLITSYSTEM", "IMPIANTI_IDRAULICI", "Fancoil", 0.35, { family: "hvac", kw: "2.5", L: 0.90, H: 0.52 });
    if (/caldai|boiler/.test(tag)) return mkMep("caldaia", "IfcBoiler", "WATER", "IMPIANTI_GAS", "Caldaia", 1.65, { family: "boiler", kw: "24", install: "Interna", L: 0.44, H: 0.74 });
    if (/scaldab|scaldaacq/.test(tag)) return mkMep("scaldabagno_el", "IfcBoiler", "WATER", "IMPIANTI_IDRAULICI", "Scaldabagno El.", 1.75, { family: "boiler", liters: 80, kw: "1.5", L: 0.45, H: 0.75 });
    if (/quadr|panel|\bqe\b/.test(tag)) return mkMep("panel", "IfcElectricDistributionBoard", "DISTRIBUTIONBOARD", "IMPIANTI_FM", "Quadro Elettrico", 1.50, { family: "panel", modules: 12, L: 0.30, H: 0.22 });
    if (/pres|outlet|503|504/.test(tag)) return mkMep("outlet", "IfcOutlet", "POWEROUTLET", "IMPIANTI_FM", "Presa 503", 0.30, { family: "outlets", L: 0.12, H: 0.08 });
    if (/interr|switch|placc/.test(tag)) return mkMep("switch", "IfcSwitchingDevice", "TOGGLESWITCH", "IMPIANTI_LUCE", "Interruttore", 1.10, { family: "elec_base", L: 0.12, H: 0.08 });
    if (/luce|lamp|plafon|spot|light/.test(tag)) return mkMep("ceiling_light", "IfcLightFixture", "POINTSOURCE", "IMPIANTI_LUCE", "Punto Luce Soffitto", roomH, { family: "elec_base", kw: "0.02", L: 0.20, H: 0.10 });
    if (/\bgas\b|valvol/.test(tag)) return mkMep("gas", "IfcBoiler", "WATER", "IMPIANTI_GAS", "Valvola Gas", 0.90, { family: "boiler", L: 0.14, H: 0.14 });

    // 5. Sanitary & Furniture (Catalog BIM!)
    const mkFu = (family, variant, kind, label, fL, fP, fH, extra = {}) => ({
      bucket: "furniture",
      obj: { id: Utils.uid("fu"), globalId: Utils.ifcGuid(), ifcClass: extra.ifcClass || "IfcFurnishingElement", family, variant, kind, label, x: ins.x, y: ins.y, z: 0, L: fL, P: fP, H: fH, rotDeg, ...extra }
    });
    if (/blk_wc|\bwc\b|water|toilet|vaso/.test(tag)) return mkFu("wc", "wc_filo", "wc", "W.C.", Utils.clamp(L, 0.34, 0.45), Utils.clamp(P, 0.48, 0.72), 0.42, { ifcClass: "IfcSanitaryTerminal", predefinedType: "TOILETPAN", wcType: "filo_muro" });
    if (/blk_bidet|bidet/.test(tag)) return mkFu("bidet", "bidet_filo", "bidet", "Bidet", Utils.clamp(L, 0.34, 0.45), Utils.clamp(P, 0.48, 0.65), 0.42, { ifcClass: "IfcSanitaryTerminal", predefinedType: "BIDET", bidetType: "filo_muro" });
    if (/blk_lavabo|lavab|sink|wash/.test(tag)) return mkFu("sink", "sink_rect", "sink", "Lavabo", Utils.clamp(L, 0.42, 1.20), Utils.clamp(P, 0.38, 0.65), 0.85, { ifcClass: "IfcSanitaryTerminal", predefinedType: "WASHHANDBASIN", sinkShape: "rect", sinkPedestal: "semicolonna" });
    if (/blk_doccia|docc|shower|piatto/.test(tag)) return mkFu("shower", "shower_box", "shower", "Doccia Box", Utils.clamp(L, 0.70, 1.60), Utils.clamp(P, 0.70, 1.40), 2.05, { ifcClass: "IfcSanitaryTerminal", predefinedType: "SHOWER", hasCabin: true });
    if (/divan|sofa|poltron/.test(tag)) return mkFu("sofa", L > 2.3 ? "isola" : (L > 1.85 ? "3p" : (L < 1.2 ? "1p" : "2p")), "sofa", "Divano", Utils.clamp(L, 0.85, 3.2), Utils.clamp(P, 0.80, 1.8), 0.82);
    if (/lett|bed/.test(tag)) return mkFu("bed", L >= 1.35 ? "double" : "single", "bed", L >= 1.35 ? "Letto Doppio" : "Letto Singolo", Utils.clamp(L, 0.85, 2.2), Utils.clamp(P, 1.85, 2.3), 0.55);
    if (/armad|wardrob|cabinet|guardarob/.test(tag)) return mkFu("wardrobe", L >= 1.6 ? "4a" : "2a", "wardrobe", "Armadio", Utils.clamp(L, 0.50, 4.5), Utils.clamp(P, 0.45, 0.80), 2.40, { doors: Math.max(1, Math.round(L / 0.55)), doorType: "battente" });
    if (/cucin|kitch|fornell|cottur/.test(tag)) return mkFu("other_fu", "kitchen_poly", "kitchen", "Cucina", Utils.clamp(L, 0.60, 5.0), Utils.clamp(P, 0.55, 0.80), 0.90, { modStep: 0.60 });
    if (/tavol|table|pranz|scrivan|desk/.test(tag)) {
      const isRd = /circ|round|tond/.test(tag) || (Math.abs(L - P) < 0.08 && /blk_unit_circ/.test(tag));
      return mkFu("table", isRd ? "round_110" : "rect_160", "table", isRd ? "Tavolo Circ." : "Tavolo", Utils.clamp(L, 0.70, 2.8), Utils.clamp(P, 0.70, 1.5), 0.75, { hasChairs: true, chairCount: isRd ? 3 : 4 });
    }
    if (/tv|telev/.test(tag)) return mkFu("other_fu", "tv_unit", "tv_unit", "Mobile TV", Utils.clamp(L, 0.90, 2.6), Utils.clamp(P, 0.35, 0.65), 1.25);
    if (/piant|plant|vaso_p/.test(tag)) return mkFu("other_fu", "plant", "plant", "Pianta", Utils.clamp(L, 0.35, 0.9), Utils.clamp(P, 0.35, 0.9), 1.38);
    if (/tappet|rug/.test(tag)) return mkFu("other_fu", "rug", "rug", "Tappeto", Utils.clamp(L, 1.0, 4.5), Utils.clamp(P, 0.8, 3.5), 0.02);

    // Generic OpenRilievo_BIM round-trip fallback by layer + dimensions
    if (/arred|furnit/i.test(ins.layer || "")) {
      if (/blk_unit_circ/i.test(ins.name || "")) {
        if (L <= 0.65) return mkFu("other_fu", "plant", "plant", "Pianta", L, L, 1.38);
        return mkFu("table", "round_110", "table", "Tavolo Circ.", L, L, 0.75, { hasChairs: true, chairCount: 3 });
      }
      if (L >= 1.4 && P >= 1.8) return mkFu("bed", "double", "bed", "Letto", L, P, 0.55);
      if (L >= 1.5 && P >= 0.75 && P <= 1.15) return mkFu("sofa", "3p", "sofa", "Divano", L, P, 0.82);
      if (P >= 0.45 && P <= 0.72 && L >= 1.0) return mkFu("wardrobe", "4a", "wardrobe", "Armadio", L, P, 2.40, { doors: Math.max(2, Math.round(L / 0.60)), doorType: "battente" });
      return mkFu("table", "rect_160", "table", `Arredo ${L}×${P}`, L, P, 0.75);
    }
    return null;
  }

  function analyzeDXF(doc, opts = {}) {
    const scaleToM = opts.scaleToM || doc.autoScale || 1.0;
    const wallLayers = opts.wallLayers || selectedWallLayers;
    const roomH = Utils.clamp(opts.roomH || doc.heightHint || ProjectStore.state.roomHeight || 2.70, 1.80, 6.00);
    const detectObjs = opts.detectObjs !== false;
    const doubleLinesOnly = opts.doubleLinesOnly !== false;

    // 1. Collect all segments from wall layers + ALL Model-Space lines for 2D ground sheet & window-sash hints
    const rawSegs = [];
    const allModelSegs = [];
    let omitted=0, complexRooms=0;
    function saveUnder(seg){if(allModelSegs.length<14000)allModelSegs.push(seg);else omitted++}
    const colPolys = [];
    const arcs = [];
    const inserts = [];
    const texts = [];
    const winLineHints = [];

    for (const e of doc.entities) {
      const lyr = e.layer || "0";
      const isWallLyr = wallLayers.has(lyr);
      const isWinLyr = /finest|infiss_fin|serram|vetr|win/i.test(lyr);
      const isColLyr = /colonn|pilastr|column|pillar/i.test(lyr);
      const isParLyr = /parapet|ringhier|balcon/i.test(lyr);

      if (e.type === "LINE") {
        const s = { x1: e.x1 * scaleToM, y1: e.y1 * scaleToM, x2: e.x2 * scaleToM, y2: e.y2 * scaleToM, layer: lyr, isPar: isParLyr };
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
        if (len < 0.03 || len > 300) continue;
        saveUnder(s);
        if (isWallLyr) rawSegs.push(s);
        if (isWinLyr || (len >= 0.40 && len <= 3.50)) winLineHints.push(s);
      } else if (e.type === "LWPOLYLINE" && e.pts.length >= 2) {
        const pts=[];
        for(let i=0;i<e.pts.length;i++){
          const a=e.pts[i],b=e.pts[(i+1)%e.pts.length],k=a.bulge;
          pts.push({x:a.x*scaleToM,y:a.y*scaleToM});
          if(!Number.isFinite(k)||Math.abs(k)<1e-6||(!e.closed&&i===e.pts.length-1))continue;
          const ang=4*Math.atan(k), f=(1-k*k)/(4*k);
          const cx=(a.x+b.x)/2-(b.y-a.y)*f,cy=(a.y+b.y)/2+(b.x-a.x)*f;
          const radius=Math.hypot(a.x-cx,a.y-cy),start=Math.atan2(a.y-cy,a.x-cx);
          const count=Math.max(1,Math.min(Math.ceil(Math.abs(ang)*18/Math.PI),Math.floor(radius*scaleToM*Math.abs(ang)/.06)));
          for(let j=1;j<count;j++){
            const t=start+ang*j/count;
            pts.push({x:(cx+radius*Math.cos(t))*scaleToM,y:(cy+radius*Math.sin(t))*scaleToM});
          }
        }
        const n = e.closed ? pts.length : pts.length - 1;
        for (let i = 0; i < n; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          if (len >= 0.03 && len <= 300) saveUnder({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        }
        if (e.closed && isColLyr && pts.length >= 4 && pts.length <= 6) {
          const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
          const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
          if (w >= 0.14 && w <= 1.2 && h >= 0.14 && h <= 1.2) {
            colPolys.push({ x: (Math.min(...xs)+Math.max(...xs))/2, y: (Math.min(...ys)+Math.max(...ys))/2, L: +w.toFixed(2), P: +h.toFixed(2), isRound: false });
            continue;
          }
        }
        if (isWallLyr) {
          for (let i = 0; i < n; i++) {
            const a = pts[i], b = pts[(i + 1) % pts.length];
            const len = Math.hypot(b.x - a.x, b.y - a.y);
            if (len >= 0.05 && len <= 300) rawSegs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, layer: lyr, isPar: isParLyr });
          }
        }
      } else if (e.type === "ARC") {
        const r = (e.r || 0) * scaleToM;
        if (r >= 0.50 && r <= 1.45) {
          let span = ((e.a2 - e.a1) % 360 + 360) % 360;
          if (span >= 55 && span <= 125) arcs.push({ cx: e.cx * scaleToM, cy: e.cy * scaleToM, r, a1: e.a1, a2: e.a2, layer: lyr });
        }
      } else if (e.type === "CIRCLE") {
        const r = (e.r || 0) * scaleToM;
        if (isColLyr && r >= 0.08 && r <= 0.80) colPolys.push({ x: e.cx * scaleToM, y: e.cy * scaleToM, L: +(r*2).toFixed(2), P: +(r*2).toFixed(2), isRound: true });
      } else if (e.type === "INSERT") {
        const blk=doc.blocks?.[(e.name||"").toUpperCase()], phi=(e.rot||0)*Math.PI/180;
        const dx=(blk?.anchorX||0)*(e.sx||1), dy=(blk?.anchorY||0)*(e.sy||1);
        inserts.push({...e,x:((e.x||0)+dx*Math.cos(phi)-dy*Math.sin(phi))*scaleToM,
          y:((e.y||0)+dx*Math.sin(phi)+dy*Math.cos(phi))*scaleToM});
      } else if (e.type === "TEXT" || e.type === "MTEXT") {
        const cl = cleanMtext(e.text);
        if (cl) texts.push({ x: (e.x || 0) * scaleToM, y: (e.y || 0) * scaleToM, text: cl, layer: lyr });
      }
    }

    if (!rawSegs.length) return { ok: false, err: "Nessuna linea muro trovata sui layer selezionati. Spunta almeno un layer con linee." };

    // 2. Shift everything cleanly to origin (0,0) (handles georeferenced coordinates!)
    let minX = 1e15, minY = 1e15, maxX = -1e15, maxY = -1e15;
    for (const s of rawSegs) { minX=Math.min(minX,s.x1,s.x2); maxX=Math.max(maxX,s.x1,s.x2); minY=Math.min(minY,s.y1,s.y2); maxY=Math.max(maxY,s.y1,s.y2); }
    const shiftX = minX, shiftY = minY;
    const shifted = new Set();
    const shiftSeg = (s) => { if (!shifted.has(s)) { shifted.add(s); s.x1 -= shiftX; s.y1 -= shiftY; s.x2 -= shiftX; s.y2 -= shiftY; } };
    for (const s of allModelSegs) shiftSeg(s);
    for (const s of rawSegs) shiftSeg(s);
    for (const s of winLineHints) shiftSeg(s);
    for (const a of arcs) { a.cx -= shiftX; a.cy -= shiftY; }
    for (const c of colPolys) { c.x -= shiftX; c.y -= shiftY; }
    for (const ins of inserts) { ins.x -= shiftX; ins.y -= shiftY; }
    for (const t of texts) { t.x -= shiftX; t.y -= shiftY; }

    const planW = Math.max(1, maxX - minX), planH = Math.max(1, maxY - minY);
    const cxPlan = planW / 2, cyPlan = planH / 2;

    // 3. Pair parallel opposing wall faces (double-line CAD walls 0.06m..0.55m apart) -> single parametric walls!
    const segMeta = rawSegs.map((s, idx) => {
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1, len = Math.hypot(dx, dy) || 1e-6;
      return { ...s, idx, len, ux: dx / len, uy: dy / len, nx: -dy / len, ny: dx / len, used: false };
    }).filter(s => s.len >= 0.06);

    // Filter out tiny end-cap lines (<= 0.45m) whose BOTH endpoints touch longer perpendicular wall lines
    for (const s of segMeta) {
      if (s.len > 0.46) continue;
      let t1 = false, t2 = false;
      for (const o of segMeta) {
        if (o.idx === s.idx || o.len < 0.48) continue;
        if (Math.abs(s.ux * o.ux + s.uy * o.uy) > 0.25) continue;
        if (!t1 && Utils.projectPointOnSegment(s.x1, s.y1, o.x1, o.y1, o.x2, o.y2).dist < 0.04) t1 = true;
        if (!t2 && Utils.projectPointOnSegment(s.x2, s.y2, o.x1, o.y1, o.x2, o.y2).dist < 0.04) t2 = true;
      }
      if (t1 && t2) s.used = true; // End-cap of a double-line wall — ignore!
    }

    // Suppress stair-tread clusters (>= 5 closely-spaced equal-length parallel lines 0.20..0.42m apart!)
    // so stairs drawn on a wall layer are NOT turned into dozens of mini-walls!
    const activeSegs = segMeta.filter(s => !s.used);
    for (const s of activeSegs) {
      if (s.used || s.len < 0.60 || s.len > 2.60) continue;
      const cluster = [s];
      for (const o of activeSegs) {
        if (o.used || o.idx === s.idx) continue;
        if (Math.abs(s.ux * o.ux + s.uy * o.uy) < 0.99) continue;
        if (Math.abs(o.len - s.len) > 0.22) continue;
        const perp = Math.abs((o.x1 - s.x1) * s.nx + (o.y1 - s.y1) * s.ny);
        if (perp > 0.18 && perp < 3.60) {
          const t1 = (o.x1 - s.x1) * s.ux + (o.y1 - s.y1) * s.uy;
          const t2 = (o.x2 - s.x1) * s.ux + (o.y2 - s.y1) * s.uy;
          const ov = Math.min(s.len, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2));
          if (ov >= s.len * 0.78) cluster.push(o);
        }
      }
      if (cluster.length >= 5) {
        const proj = cluster.map(c => ({ c, d: (c.x1 - s.x1) * s.nx + (c.y1 - s.y1) * s.ny })).sort((u, v) => u.d - v.d);
        let stepsOk = 0;
        for (let k = 1; k < proj.length; k++) {
          const gap = proj[k].d - proj[k - 1].d;
          if (gap >= 0.20 && gap <= 0.42) stepsOk++;
        }
        if (stepsOk >= 4) { for (const p of proj) p.c.used = true; }
      }
    }

    // Suppress crossing diagonal "X" symbols (montacarichi / ascensori / cavedi / vuoti)
    const isDiagonalX = (a, list) => {
      for (const b of list) {
        if (b.idx === a.idx || b.len < 0.40) continue;
        if (Math.abs(a.ux * b.ux + a.uy * b.uy) > 0.85) continue;
        const hit = Utils.lineIntersect(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1, b.x2, b.y2);
        if (!hit) continue;
        const ta = ((hit.x - a.x1) * a.ux + (hit.y - a.y1) * a.uy) / a.len;
        const tb = ((hit.x - b.x1) * b.ux + (hit.y - b.y1) * b.uy) / b.len;
        if (ta > 0.25 && ta < 0.75 && tb > 0.25 && tb < 0.75) return true;
      }
      return false;
    };

    const candidates = segMeta.filter(s => !s.used).sort((a, b) => b.len - a.len);
    const wallsRaw = [];

    for (const a of candidates) {
      if (a.used || a.len < 0.25) continue;
      // Search closest parallel partner within 0.06m .. 0.55m
      let bestB = null, bestScore = 1e9;
      for (const b of candidates) {
        if (b.used || b.idx === a.idx || b.len < 0.22) continue;
        const dot = Math.abs(a.ux * b.ux + a.uy * b.uy);
        if (dot < 0.985) continue;
        const perpSigned = (b.x1 - a.x1) * a.nx + (b.y1 - a.y1) * a.ny;
        const perp = Math.abs(perpSigned);
        if (perp < 0.06 || perp > 0.55) continue;
        const t1 = (b.x1 - a.x1) * a.ux + (b.y1 - a.y1) * a.uy;
        const t2 = (b.x2 - a.x1) * a.ux + (b.y2 - a.y1) * a.uy;
        const ovA = Math.max(0, Math.min(t1, t2)), ovB = Math.min(a.len, Math.max(t1, t2));
        if (ovB - ovA < Math.min(0.25, b.len * 0.6)) continue;
        const score = perp + Math.abs(a.len - b.len) * 0.25;
        if (score < bestScore) { bestScore = score; bestB = { b, perp, perpSigned, tMin: Math.min(0, t1, t2), tMax: Math.max(a.len, t1, t2) }; }
      }
      if (bestB) {
        a.used = true; bestB.b.used = true;
        // Choose inner face closer to building center, extruding thickness outward!
        const mx = (a.x1 + a.x2) / 2, my = (a.y1 + a.y2) / 2;
        const bmx = (bestB.b.x1 + bestB.b.x2) / 2, bmy = (bestB.b.y1 + bestB.b.y2) / 2;
        const dA = Math.hypot(mx - cxPlan, my - cyPlan), dB = Math.hypot(bmx - cxPlan, bmy - cyPlan);
        const ref = dA <= dB ? a : bestB.b;
        const oth = dA <= dB ? bestB.b : a;
        const rv = Utils.wallVec(ref);
        const sideToOth = ((oth.x1 - ref.x1) * rv.nx + (oth.y1 - ref.y1) * rv.ny) >= 0 ? -1 : 1;
        const th = +Utils.clamp(Math.round(bestB.perp * 100) / 100, 0.08, 0.60).toFixed(2);
        const isPart = /tramezz|intern|partit/i.test(ref.layer) || th <= 0.16;
        const isPar = ref.isPar || oth.isPar;
        wallsRaw.push({
          x1: +ref.x1.toFixed(3), y1: +ref.y1.toFixed(3), x2: +ref.x2.toFixed(3), y2: +ref.y2.toFixed(3),
          thickness: isPar ? 0.12 : th, height: isPar ? 1.00 : roomH,
          wallType: isPar ? "parapet" : (isPart ? "partition" : "external"),
          innerSide: sideToOth, layer: ref.layer
        });
      }
    }
    // Single-line centerline walls ONLY when explicitly enabled (or if ZERO double-line walls exist!) — always excluding X-cross voids!
    let ignoredSingleCount = 0;
    const allowSingle = !doubleLinesOnly || wallsRaw.length === 0;
    for (const a of candidates) {
      if (a.used || a.len < 0.45) continue;
      if (!allowSingle || isDiagonalX(a, candidates)) { ignoredSingleCount++; continue; }
      a.used = true;
      const mx = (a.x1 + a.x2) / 2, my = (a.y1 + a.y2) / 2;
      const toC = (cxPlan - mx) * a.nx + (cyPlan - my) * a.ny;
      const isPart = /tramezz|intern|partit/i.test(a.layer);
      const isPar = a.isPar;
      wallsRaw.push({
        x1: +a.x1.toFixed(3), y1: +a.y1.toFixed(3), x2: +a.x2.toFixed(3), y2: +a.y2.toFixed(3),
        thickness: isPar ? 0.12 : (isPart ? 0.10 : 0.30), height: isPar ? 1.00 : roomH,
        wallType: isPar ? "parapet" : (isPart ? "partition" : "external"),
        innerSide: toC >= 0 ? 1 : -1, layer: a.layer
      });
    }

    // 4. Stitch collinear wall segments separated by opening gaps (0.55m .. 2.40m) + merge touching collinear walls
    const wallObjs = [];
    const openObjs = [];
    const stitched = [];
    const usedW = new Uint8Array(wallsRaw.length);

    for (let i = 0; i < wallsRaw.length; i++) {
      if (usedW[i]) continue;
      const base = wallsRaw[i], bv = Utils.wallVec(base);
      const lineGroup = [{ w: base, idx: i, t1: 0, t2: bv.len }];
      usedW[i] = 1;
      for (let j = i + 1; j < wallsRaw.length; j++) {
        if (usedW[j]) continue;
        const o = wallsRaw[j], ov = Utils.wallVec(o);
        if (Math.abs(bv.ux * ov.ux + bv.uy * ov.uy) < 0.992) continue;
        const dPerp = Math.abs((o.x1 - base.x1) * bv.nx + (o.y1 - base.y1) * bv.ny);
        if (dPerp > 0.12) continue;
        const s1 = (o.x1 - base.x1) * bv.ux + (o.y1 - base.y1) * bv.uy;
        const s2 = (o.x2 - base.x1) * bv.ux + (o.y2 - base.y1) * bv.uy;
        lineGroup.push({ w: o, idx: j, t1: Math.min(s1, s2), t2: Math.max(s1, s2) });
        usedW[j] = 1;
      }
      lineGroup.sort((a, b) => a.t1 - b.t1);
      // Se entrambi gli estremi risvoltano sullo stesso lato, non inventare un varco.
      function turns(t){
        const x=base.x1+bv.ux*t,y=base.y1+bv.uy*t;
        let mask=0;
        for(const w of wallsRaw){
          const d1=Math.hypot(w.x1-x,w.y1-y),d2=Math.hypot(w.x2-x,w.y2-y);
          if(Math.min(d1,d2)>.12)continue;
          const side=((w.x2-w.x1)*bv.nx+(w.y2-w.y1)*bv.ny)*(d1<d2?1:-1);
          if(Math.abs(side)>.24)mask|=side>0?1:2;
        }
        return mask;
      }
      let cur = { t1: lineGroup[0].t1, t2: lineGroup[0].t2, ref: lineGroup[0].w, gaps: [] };
      for (let k = 1; k < lineGroup.length; k++) {
        const nxt = lineGroup[k];
        const gap = nxt.t1 - cur.t2;
        if (gap <= 0.18) {
          cur.t2 = Math.max(cur.t2, nxt.t2);
        } else if (gap >= 0.55 && gap <= 3.20 && cur.ref.wallType === nxt.w.wallType && !(turns(cur.t2)&turns(nxt.t1))) {
          cur.gaps.push({ g1: cur.t2, g2: nxt.t1 });
          cur.t2 = nxt.t2;
        } else {
          stitched.push({ ...cur, base, bv });
          cur = { t1: nxt.t1, t2: nxt.t2, ref: nxt.w, gaps: [] };
        }
      }
      stitched.push({ ...cur, base, bv });
    }

    for (const s of stitched) {
      const len = s.t2 - s.t1;
      if (len < 0.25) continue;
      const x1 = +(s.base.x1 + s.bv.ux * s.t1).toFixed(3), y1 = +(s.base.y1 + s.bv.uy * s.t1).toFixed(3);
      const x2 = +(s.base.x1 + s.bv.ux * s.t2).toFixed(3), y2 = +(s.base.y1 + s.bv.uy * s.t2).toFixed(3);
      const wId = Utils.uid("w");
      const wObj = {
        id: wId, wallCode: `1.${wallObjs.length + 1}`, globalId: Utils.ifcGuid(),
        ifcClass: s.ref.wallType === "parapet" ? "IfcRailing" : "IfcWall",
        x1, y1, x2, y2, thickness: s.ref.thickness, height: s.ref.height,
        wallType: s.ref.wallType, railingType: s.ref.wallType === "parapet" ? "muratura" : undefined,
        thicknessKnown: true,
        stratigraphy: s.ref.wallType === "partition" ? `Tramezzo DXF (${Math.round(s.ref.thickness*100)} cm)` : `Muratura DXF (${Math.round(s.ref.thickness*100)} cm)`,
        innerSide: s.ref.innerSide
      };
      wallObjs.push(wObj);
      for (const g of s.gaps) {
        const wOp = +(g.g2 - g.g1).toFixed(2);
        const dStart = +(g.g1 - s.t1).toFixed(2);
        const mx = x1 + s.bv.ux * (dStart + wOp / 2), my = y1 + s.bv.uy * (dStart + wOp / 2);
        const nearArc = arcs.find(a => Math.hypot(a.cx - mx, a.cy - my) <= wOp * 1.15);
        // Count parallel sash/sill lines sitting inside the gap (strong CAD signature of a Window!)
        let parSashLines = 0, explicitWinLyr = false;
        for (const wl of winLineHints) {
          const wlv = Utils.wallVec(wl);
          if (Math.abs(wlv.ux * s.bv.ux + wlv.uy * s.bv.uy) < 0.96) continue;
          const pr = Utils.projectPointOnSegment(mx, my, wl.x1, wl.y1, wl.x2, wl.y2);
          if (pr.dist < 0.38 && wlv.len >= wOp * 0.55 && wlv.len <= wOp * 1.35) {
            parSashLines++;
            if (/finest|infiss_fin|serram|vetr|win/i.test(wl.layer || "")) explicitWinLyr = true;
          }
        }
        let k = "aperture";
        if (nearArc) { k = "door"; nearArc._used = true; }
        else if (explicitWinLyr || parSashLines >= 2) { k = "window"; }
        else if (s.ref.wallType === "external") { k = wOp >= 1.65 ? "french_door" : "window"; }
        else if (wOp <= 1.25) { k = "door"; }
        const pref = k === "door" ? "P" : (k === "french_door" ? "PF" : "F");
        const cnt = openObjs.filter(o => o.kind === k).length + 1;
        openObjs.push({
          id: Utils.uid("op"), globalId: Utils.ifcGuid(), ifcClass: k === "door" ? "IfcDoor" : "IfcWindow",
          kind: k, code: `${pref}${cnt}`, isEntrance: false, hostWallId: wId,
          distanceFromStart: Utils.clamp(dStart, 0.05, Math.max(0.05, len - wOp - 0.05)),
          width: wOp, height: k === "window" ? 1.40 : (k === "french_door" ? 2.20 : 2.10),
          zElevation: k === "window" ? 1.00 : 0.0, side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere",
          leaves: wOp >= 1.15 ? 2 : 1
        });
      }
    }

    // 5. Snap wall endpoints cleanly to nearby perpendicular walls/corners (<= 0.20m)
    for (const w of wallObjs) {
      for (const endIdx of [1, 2]) {
        const ex = endIdx === 1 ? w.x1 : w.x2, ey = endIdx === 1 ? w.y1 : w.y2;
        let best = null;
        for (const o of wallObjs) {
          if (o.id === w.id) continue;
          const pr = Utils.projectPointOnSegment(ex, ey, o.x1, o.y1, o.x2, o.y2);
          if (pr.dist <= 0.20 && (!best || pr.dist < best.dist)) best = pr;
        }
        if (best) {
          if (endIdx === 1) { w.x1 = +best.x.toFixed(3); w.y1 = +best.y.toFixed(3); }
          else { w.x2 = +best.x.toFixed(3); w.y2 = +best.y.toFixed(3); }
        }
      }
    }

    // 6. Remaining Door ARCs snapped directly onto host walls
    for (const a of arcs) {
      if (a._used) continue;
      let bestW = null, bestPr = null;
      for (const w of wallObjs) {
        const pr = Utils.projectPointOnSegment(a.cx, a.cy, w.x1, w.y1, w.x2, w.y2);
        if (pr.dist <= 0.45 && (!bestPr || pr.dist < bestPr.dist)) { bestW = w; bestPr = pr; }
      }
      if (!bestW) continue;
      const v = Utils.wallVec(bestW), wOp = +(Math.round(a.r * 20) / 20).toFixed(2);
      const midA = ((a.a1 + (((a.a2 - a.a1) % 360 + 360) % 360) / 2) * Math.PI) / 180;
      const dirX = Math.cos(midA), dirY = Math.sin(midA);
      const alongSign = (dirX * v.ux + dirY * v.uy) >= 0 ? 1 : -1;
      const normSign = (dirX * v.nx + dirY * v.ny) * bestW.innerSide >= 0 ? "spingere" : "tirare";
      const hingeD = bestPr.t * v.len;
      const dStart = Utils.clamp(alongSign > 0 ? hingeD : (hingeD - wOp), 0.05, Math.max(0.05, v.len - wOp - 0.05));
      const dup = openObjs.some(o => o.hostWallId === bestW.id && Math.abs(o.distanceFromStart - dStart) < 0.45);
      if (dup) continue;
      const cnt = openObjs.filter(o => o.kind === "door").length + 1;
      openObjs.push({
        id: Utils.uid("op"), globalId: Utils.ifcGuid(), ifcClass: "IfcDoor", kind: "door", code: `P${cnt}`,
        isEntrance: false, hostWallId: bestW.id, distanceFromStart: +dStart.toFixed(2),
        width: Utils.clamp(wOp, 0.60, 1.40), height: 2.10, zElevation: 0.0, side: 1,
        doorType: "battente", swingDir: alongSign > 0 ? "SX" : "DX", swingSense: normSign, leaves: 1
      });
    }

    // 7. Catalog Objects from INSERT blocks + Structural Columns from closed polygons
    const furnObjs = [], elecObjs = [], colObjs = [], stairObjs = [];
    if (detectObjs) {
      for (const c of colPolys) {
        colObjs.push({ id: Utils.uid("col"), globalId: Utils.ifcGuid(), ifcClass: "IfcColumn", kind: c.isRound ? "column_round" : "pillar", label: c.isRound ? "Colonna" : "Pilastro", x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: 0, L: c.L, P: c.P, H: roomH, rotDeg: 0 });
      }
      for (const ins of inserts) {
        const blk = doc.blocks[(ins.name || "").toUpperCase()] || null;
        const cl = classifyInsert(ins, blk, scaleToM, wallObjs, roomH);
        if (!cl) continue;
        if (cl.bucket === "furniture") furnObjs.push(cl.obj);
        else if (cl.bucket === "electrical") elecObjs.push(cl.obj);
        else if (cl.bucket === "column") colObjs.push(cl.obj);
        else if (cl.bucket === "stair") stairObjs.push(cl.obj);
        else if (cl.bucket === "opening") {
          let bestW = null, bestPr = null;
          for (const w of wallObjs) {
            const pr = Utils.projectPointOnSegment(cl.x, cl.y, w.x1, w.y1, w.x2, w.y2);
            if (pr.dist < 0.65 && (!bestPr || pr.dist < bestPr.dist)) { bestW = w; bestPr = pr; }
          }
          if (bestW) {
            const v = Utils.wallVec(bestW), wOp = +cl.w.toFixed(2);
            const dStart = Utils.clamp(bestPr.t * v.len - wOp / 2, 0.05, Math.max(0.05, v.len - wOp - 0.05));
            if (!openObjs.some(o => o.hostWallId === bestW.id && Math.abs(o.distanceFromStart - dStart) < 0.45)) {
              const pref = cl.kind === "door" ? "P" : (cl.kind === "french_door" ? "PF" : "F");
              const cnt = openObjs.filter(o => o.kind === cl.kind).length + 1;
              openObjs.push({
                id: Utils.uid("op"), globalId: Utils.ifcGuid(), ifcClass: cl.kind === "door" ? "IfcDoor" : "IfcWindow",
                kind: cl.kind, code: `${pref}${cnt}`, isEntrance: false, hostWallId: bestW.id,
                distanceFromStart: +dStart.toFixed(2), width: wOp,
                height: cl.kind === "window" ? 1.40 : (cl.kind === "french_door" ? 2.20 : 2.10),
                zElevation: cl.kind === "window" ? 1.00 : 0.0, side: 1, doorType: "battente", swingDir: "SX", swingSense: "spingere",
                leaves: wOp >= 1.15 ? 2 : 1
              });
            }
          }
        }
      }
    }

    // 8. Adaptive Grid Flood-Fill for Rooms (IfcSpace) + TEXT Destination Matching!
    const roomsOut = [];
    const cell = Math.max(0.025, Math.max(planW, planH) / 480);
    const gw = Math.min(488, Math.max(10, Math.ceil(planW / cell) + 6));
    const gh = Math.min(488, Math.max(10, Math.ceil(planH / cell) + 6));
    const grid = new Uint32Array(gw * gh);
    for (const w of wallObjs) {
      const steps = Math.max(2, Math.ceil(Utils.wallVec(w).len / (cell * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const gx = Math.round((w.x1 + (w.x2 - w.x1) * t) / cell) + 2;
        const gy = Math.round((w.y1 + (w.y2 - w.y1) * t) / cell) + 2;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const nx = gx + ox, ny = gy + oy;
          if (nx >= 0 && nx < gw && ny >= 0 && ny < gh) grid[ny * gw + nx] = 1;
        }
      }
    }
    const flood = (sx, sy, mark) => {
      const q = [sx, sy]; grid[sy * gw + sx] = mark;
      for(let qi=0;qi<q.length;qi+=2){
        const x=q[qi],y=q[qi+1];
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < gw && ny >= 0 && ny < gh && grid[ny * gw + nx] === 0) {
            grid[ny * gw + nx] = mark; q.push(nx, ny);
          }
        }
      }
      return { cnt:q.length/2, q, mark };
    };
    // Bordo orientato della componente. Non riempire cavedi o isole non rappresentabili.
    function contour({q,mark}){
      const links=new Map(), pitch=gw+1;
      let ambiguous=false;
      function edge(a,b){if(links.has(a))ambiguous=true;links.set(a,b)}
      for(let i=0;i<q.length;i+=2){
        const x=q[i],y=q[i+1],a=x+y*pitch,g=x+y*gw;
        if(grid[g-gw]!==mark)edge(a,a+1);
        if(grid[g+1]!==mark)edge(a+1,a+1+pitch);
        if(grid[g+gw]!==mark)edge(a+pitch+1,a+pitch);
        if(grid[g-1]!==mark)edge(a+pitch,a);
      }
      if(ambiguous||!links.size)return null;
      const start=links.keys().next().value,ring=[];
      let cur=start,prev;
      do{
        const next=links.get(cur);
        if(next===undefined)return null;
        if(cur-prev!==next-cur)ring.push({x:(cur%pitch-2.5)*cell,y:(Math.floor(cur/pitch)-2.5)*cell});
        links.delete(cur);prev=cur;cur=next;
      }while(cur!==start);
      if(links.size||ring.length<3)return null;
      // Semplificazione delle scalettature oblique, poi aggancio dei tratti ortogonali.
      const close=ring.concat(ring[0]),keep=new Set([0]),todo=[[0,ring.length]];
      while(todo.length){
        const [i,j]=todo.pop(),a=close[i],b=close[j];
        let far=-1,dist=cell*1.05;
        for(let k=i+1;k<j;k++){
          const d=Utils.projectPointOnSegment(close[k].x,close[k].y,a.x,a.y,b.x,b.y).dist;
          if(d>dist){dist=d;far=k}
        }
        if(far>=0){keep.add(far);todo.push([i,far],[far,j])}
        if(keep.size>Security.MAX_ROOM_VERTICES)throw new Error("Contorno DXF oltre 256 vertici. Suddividerlo prima di importare.");
      }
      const raw=ring.filter((_,i)=>keep.has(i)),poly=raw.map(p=>({...p}));
      for(let i=0;i<raw.length;i++){
        const j=(i+1)%raw.length,a=raw[i],b=raw[j];
        const k=a.x===b.x?"x":a.y===b.y?"y":null;
        if(!k)continue;
        const t=k==="x"?"y":"x",mid=(a[t]+b[t])/2;
        let best=cell*2.15;
        for(const w of wallObjs){
          const u=w[k+"1"],v=w[k+"2"],lo=w[t+"1"],hi=w[t+"2"];
          if(Math.abs(u-v)>.001||mid<Math.min(lo,hi)-cell||mid>Math.max(lo,hi)+cell)continue;
          if(Math.abs(u-a[k])<best){best=Math.abs(u-a[k]);poly[i][k]=poly[j][k]=u}
        }
      }
      if(poly.length<3||poly.some((p,i)=>Utils.dist2D(p,poly[(i+1)%poly.length])<.001))return null;
      return poly.map(p=>({x:+p.x.toFixed(4),y:+p.y.toFixed(4)}));
    }
    flood(0, 0, 2);
    let rMark = 3;
    const ROOM_USE_RE = /(soggiorn|salott|pranzo|camer|letto|bagn|w\.?c\.?|cucin|angolo cott|disimpegn|corridoi|ingress|ripostigl|studio|uffic|balcon|terraz|loggi|lavander|box|garage|cantin|negoz|magazzin)/i;
    for (let gy = 2; gy < gh - 2; gy++) {
      for (let gx = 2; gx < gw - 2; gx++) {
        if (grid[gy * gw + gx] !== 0) continue;
        const comp = flood(gx, gy, rMark++);
        const area = comp.cnt * cell * cell;
        if (area >= 1.2 && area <= 8000) {
          const poly=contour(comp);
          if(!poly){complexRooms++;continue}
          // Match destination text inside this room
          let use = "Locale";
          for (const tx of texts) {
            if (Utils.pointInPoly(tx.x,tx.y,poly)) {
              const mUse = tx.text.match(ROOM_USE_RE);
              if (mUse) { use = tx.text.replace(/[()]/g, "").slice(0, 28); break; }
            }
          }
          const isExt = /balcon|terraz|loggi|patio|estern/i.test(use);
          const mat = isExt ? "cotto" : (/bagn|cucin|lavand|w\.?c/i.test(use) ? "ceramica" : "parquet");
          const rn = roomsOut.length + 1;
          roomsOut.push({ id: Utils.uid("rm"), globalId: Utils.ifcGuid(), ifcClass: "IfcSpace", code: `VANO ${String(rn).padStart(2, "0")}`, use, isExternal: isExt, floorMat: mat, height: roomH, poly });
        }
      }
    }

    const underlay = {
      segs: allModelSegs.map(s => [+s.x1.toFixed(3), +s.y1.toFixed(3), +s.x2.toFixed(3), +s.y2.toFixed(3)]),
      arcs: arcs.map(a => [+a.cx.toFixed(3), +a.cy.toFixed(3), +a.r.toFixed(3), +a.a1.toFixed(1), +a.a2.toFixed(1)]),
      texts: texts.slice(0, 600).map(t => [+t.x.toFixed(2), +t.y.toFixed(2), t.text.slice(0, 26)])
    };
    return { ok: true, walls: wallObjs, openings: openObjs, furniture: furnObjs, electrical: elecObjs, columns: colObjs, stairs: stairObjs, rooms: roomsOut, planW, planH, scaleToM, roomH, underlay, ignoredSingleCount, omitted, complexRooms };
  }

  function renderPreview() {
    const c = document.getElementById("dxfPreviewCanvas"), sumEl = document.getElementById("dxfSummary"), btn = document.getElementById("btnDxfCommit");
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, r = c.getBoundingClientRect();
    const W = Math.max(240, r.width || 440), H = Math.max(150, r.height || 185);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = "#070b12"; ctx.fillRect(0, 0, W, H);

    if (!parsedDoc) {
      if (btn) btn.disabled = true;
      return;
    }
    const unitVal = document.getElementById("dxfImpUnits").value;
    const scaleToM = unitVal === "auto" ? parsedDoc.autoScale : parseFloat(unitVal);
    const roomH = parseFloat(document.getElementById("dxfImpH").value) || 2.70;
    const detectObjs = document.getElementById("dxfImpDetectObjs").checked;
    const doubleLinesOnly = document.getElementById("dxfImpDoubleOnly").checked;
    try{ lastAnalysis = analyzeDXF(parsedDoc, { scaleToM, wallLayers: selectedWallLayers, roomH, detectObjs, doubleLinesOnly }); }catch(err){
      lastAnalysis=null;
      if(btn)btn.disabled=true;
      if(sumEl)sumEl.textContent='Anteprima DXF non disponibile. '+err.message;
      return;
    }

    if (!lastAnalysis.ok) {
      sumEl.className = "tri-status err"; sumEl.textContent = "⚠️ " + lastAnalysis.err;
      if (btn) btn.disabled = true;
      return;
    }
    const a = lastAnalysis;
    const nDoors = a.openings.filter(o => o.kind === "door").length;
    const nWins = a.openings.length - nDoors;
    const nObjs = a.furniture.length + a.electrical.length + a.columns.length + a.stairs.length;
    const uLbl = scaleToM === 1 ? "m" : (scaleToM === 0.01 ? "cm" : (scaleToM === 0.001 ? "mm" : `${scaleToM}m`));
    sumEl.className = "tri-status ok";
    const skipTxt = parsedDoc.skippedLayoutCount ? ` • -${parsedDoc.skippedLayoutCount} Layout` : "";
    const ignTxt = a.ignoredSingleCount ? ` • -${a.ignoredSingleCount} linee sing./X` : "";
    sumEl.textContent = `✅ ${a.walls.length} muri • ${nDoors} porte • ${nWins} fin./aperture • ${nObjs} ogg. • ${a.rooms.length} vani (${a.planW.toFixed(1)}×${a.planH.toFixed(1)}m • ${uLbl}${skipTxt}${ignTxt})`;
    if(a.omitted)sumEl.textContent+=" · Sfondo limitato a 14.000 segmenti. Esclusi "+a.omitted+".";
    if(a.complexRooms)sumEl.textContent+=" · Contorni complessi da tracciare manualmente — "+a.complexRooms;
    if(a.rooms.length)sumEl.textContent+=" · Verifica i contorni stimati prima di confermare.";
    if (btn) btn.disabled = a.walls.length === 0;

    // Draw mini preview
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const w of a.walls) { minX=Math.min(minX,w.x1,w.x2); maxX=Math.max(maxX,w.x1,w.x2); minY=Math.min(minY,w.y1,w.y2); maxY=Math.max(maxY,w.y1,w.y2); }
    const sc = Math.min((W - 28) / Math.max(1, maxX - minX), (H - 28) / Math.max(1, maxY - minY));
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const toS = (x, y) => ({ x: W/2 + (x - cx) * sc, y: H/2 - (y - cy) * sc });

    for (const rm of a.rooms) {
      ctx.fillStyle = "rgba(56, 189, 248, 0.10)";
      ctx.beginPath();
      rm.poly.forEach((p, i) => { const s = toS(p.x, p.y); i===0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y); });
      ctx.closePath(); ctx.fill();
    }
    for (const f of a.furniture) {
      const s = toS(f.x, f.y);
      ctx.fillStyle = "rgba(34, 197, 94, 0.55)";
      ctx.fillRect(s.x - Math.max(2, f.L*sc/2), s.y - Math.max(2, f.P*sc/2), Math.max(4, f.L*sc), Math.max(4, f.P*sc));
    }
    for (const w of a.walls) {
      const p1 = toS(w.x1, w.y1), p2 = toS(w.x2, w.y2);
      ctx.strokeStyle = w.wallType === "partition" ? "#94a3b8" : "#f8fafc";
      ctx.lineWidth = w.wallType === "partition" ? 1.6 : 3.0;
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
    for (const op of a.openings) {
      const w = a.walls.find(x => x.id === op.hostWallId); if (!w) continue;
      const v = Utils.wallVec(w);
      const p1 = toS(w.x1 + v.ux * op.distanceFromStart, w.y1 + v.uy * op.distanceFromStart);
      const p2 = toS(w.x1 + v.ux * (op.distanceFromStart + op.width), w.y1 + v.uy * (op.distanceFromStart + op.width));
      ctx.strokeStyle = op.kind === "door" ? "#f59e0b" : "#38bdf8";
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
    for (const el of a.electrical) {
      const s = toS(el.x, el.y);
      ctx.fillStyle = el.layer === "SICUREZZA_ANTINCENDIO" ? "#ef4444" : "#facc15";
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function renderLayerChips() {
    const box = document.getElementById("dxfLayersBox");
    if (!box || !parsedDoc) return;
    const E = Security.escHtml;
    const entries = [...parsedDoc.layerStats.entries()].filter(([, st]) => st.lines > 0).sort((a, b) => b[1].lines - a[1].lines);
    box.innerHTML = entries.map(([name, st]) => {
      const chk = selectedWallLayers.has(name) ? "checked" : "";
      return `<label class="dxf-layer-chip"><input type="checkbox" ${chk} data-dxf-lay="${Security.escAttr(name)}"><span>${E(name)} (${st.lines})</span></label>`;
    }).join("") || `<span style="font-size:10px;color:#94a3b8;">Nessun layer con linee rilevato.</span>`;
    box.querySelectorAll("input[data-dxf-lay]").forEach(cb => {
      cb.addEventListener("change", () => {
        const nm = cb.getAttribute("data-dxf-lay");
        if (cb.checked) selectedWallLayers.add(nm); else selectedWallLayers.delete(nm);
        renderPreview();
      });
    });
  }

  let pendingSource20=null;
  function loadDxfText(text, name = "Disegno.dxf") {
    pendingSource20=null;
    document.getElementById("dxfDwgAlert").style.display = "none";
    fileName = Security.safeStr(name, 48, "Disegno.dxf");
    parsedDoc = parseDXF(text);
    selectedWallLayers = autoPickWallLayers(parsedDoc);
    if (parsedDoc.heightHint) document.getElementById("dxfImpH").value = parsedDoc.heightHint.toFixed(2);
    document.getElementById("dxfImpUnits").value = "auto";
    renderLayerChips();
    requestAnimationFrame(renderPreview);
  }

  async function handleFile(file) {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return Utils.toast("⚠️ File troppo grande (max 25 MB)", 3200);
    const headBuf = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const headStr = String.fromCharCode(...headBuf.slice(0, 6));
    const alertEl = document.getElementById("dxfDwgAlert");
    if (/^AC10\d\d$/.test(headStr) || /\.dwg$/i.test(file.name || "")) {
      const ver = DWG_VERSIONS[headStr] || "AutoCAD DWG binario";
      parsedDoc = null; lastAnalysis = null;
      document.getElementById("btnDxfCommit").disabled = true;
      document.getElementById("dxfLayersBox").innerHTML = "";
      document.getElementById("dxfSummary").className = "tri-status err";
      document.getElementById("dxfSummary").textContent = `⚠️ File DWG binario (${headStr} — ${ver}): converti in .DXF per importarlo offline.`;
      alertEl.style.display = "block";
      alertEl.innerHTML = `<b>ℹ️ File DWG binario rilevato (${Security.escHtml(ver)}):</b> il formato proprietario binario <code>.dwg</code> non è apribile nativamente in un'app HTML offline leggera.<br><b>Soluzione in 10 secondi:</b> aprilo in AutoCAD / <a href="https://librecad.org/" target="_blank" rel="noopener" style="color:#38bdf8;">LibreCAD</a> / <a href="https://qcad.org/en/qcad-downloads-trial" target="_blank" rel="noopener" style="color:#38bdf8;">QCAD</a> (oppure con <a href="https://www.opendesign.com/guestfiles/oda_file_converter" target="_blank" rel="noopener" style="color:#38bdf8;">ODA File Converter</a> gratuito) → <b>Salva con nome → DXF (ASCII)</b> e ricaricalo qui!`;
      renderPreview();
      return;
    }
    const text = await file.text();
    if (!/\bSECTION\b/.test(text) || !/\bENTITIES\b/.test(text)) {
      return Utils.toast("⚠️ Il file non sembra un DXF ASCII valido (manca sezione ENTITIES).", 3400);
    }
    loadDxfText(text, file.name); pendingSource20=file;
    Utils.toast(`📐 DXF "${file.name}" analizzato!`);
  }

  function commitImport() {
    if (!lastAnalysis || !lastAnalysis.ok || !lastAnalysis.walls.length) return;
    const a = lastAnalysis, st = ProjectStore.state;
    const replaceAll = document.getElementById("dxfImpReplace").checked;
    ProjectStore.snapshot();
    if (replaceAll) {
      st.isDemo = false;
      st.name = `Rilievo da ${fileName.replace(/\.dxf$/i, "")}`;
      st.roomHeight = a.roomH;
      st.walls = a.walls;
      st.openings = a.openings;
      st.rooms = a.rooms;
      st.furniture = a.furniture;
      st.electrical = a.electrical;
      st.columns = a.columns;
      st.stairs = a.stairs;
    } else {
      st.isDemo = false;
      st.walls.push(...a.walls);
      st.openings.push(...a.openings);
      st.rooms.push(...a.rooms);
      st.furniture.push(...a.furniture);
      st.electrical.push(...a.electrical);
      st.columns.push(...a.columns);
      st.stairs.push(...a.stairs);
    }
    const keepSheet = document.getElementById("dxfImpKeep2DSheet").checked;
    ProjectStore.dxfUnderlay = keepSheet ? a.underlay : null;
    if(pendingSource20)ProjectStore.setSource20("dxf",pendingSource20);
    if (keepSheet) WebGL3D.setFloor2DSheet(true);

    ProjectStore.bindRoomVerticesToWalls(true);
    ProjectStore.emit("dxf_import");
    UI.closeModals();
    Plan2D.fitView();
    WebGL3D.resetCamera();
    const nObj = a.furniture.length + a.electrical.length + a.columns.length + a.stairs.length;
    if (document.getElementById("dxfImpReviewStep").checked && st.openings.length > 0) {
      OpeningReview.start(true);
      Utils.toast(`🔍 Verifica Aperture attiva (${st.openings.length} aperture): tocca un box colorato in 2D o 3D per cambiare tipo, oppure premi ✅ Accetta Tutto!`, 4400);
    } else {
      Utils.toast(`✅ DXF importato: ${a.walls.length} muri, ${a.openings.length} aperture, ${nObj} oggetti, ${a.rooms.length} vani! (↶ Annulla)`, 3800);
    }
  }

  function open() {
    document.getElementById("dxfImpH").value = (ProjectStore.state.roomHeight || 2.70).toFixed(2);
    document.getElementById("modalImportDXF").classList.add("open");
    requestAnimationFrame(renderPreview);
  }

  function init() {
    document.getElementById("btnImportDxfBar").addEventListener("click", open);
    document.getElementById("inputDxfFile").addEventListener("change", e => { handleFile(e.target.files[0]); e.target.value = ""; });
    document.getElementById("btnDxfRoundTripTest").addEventListener("click", () => {
      loadDxfText(Exporters.buildDXFString(), (ProjectStore.state.name || "Progetto") + ".dxf");
      Utils.toast("🔄 Anteprima round-trip dal DXF del rilievo corrente!");
    });
    ["dxfImpUnits","dxfImpH","dxfImpDetectObjs","dxfImpDoubleOnly"].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.addEventListener("change", renderPreview); el.addEventListener("input", renderPreview); }
    });
    document.getElementById("btnDxfLayAll").addEventListener("click", () => {
      if (!parsedDoc) return;
      selectedWallLayers = new Set([...parsedDoc.layerStats.entries()].filter(([,s]) => s.lines > 0).map(([n]) => n));
      renderLayerChips(); renderPreview();
    });
    document.getElementById("btnDxfLayAuto").addEventListener("click", () => {
      if (!parsedDoc) return;
      selectedWallLayers = autoPickWallLayers(parsedDoc);
      renderLayerChips(); renderPreview();
    });
    document.getElementById("btnDxfCommit").addEventListener("click", commitImport);
  }

  return { init, open, parseDXF, analyzeDXF, loadDxfText, handleFile, commitImport };
})();

/* ============================================================================
   MODULE 16: OPENING REVIEW (INTERMEDIATE DOOR / WINDOW / PF / APERTURE / CLOSE SWITCHER)
   ============================================================================ */
