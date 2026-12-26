const Security = (() => {
  const HTML_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
  const escHtml = (s) => String(s === undefined || s === null ? "" : s).replace(/[&<>"'`]/g, c => HTML_MAP[c]);
  const escAttr = escHtml;
  const escXml = (s) => String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;" }[c]));
  const IFC_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$";
  const IFC_GUID_RE = /^[0-3][0-9A-Za-z_$]{21}$/;
  const isValidIfcGuid = (g) => typeof g === "string" && IFC_GUID_RE.test(g);
  function generateIfcGuid() {
    const bytes = new Uint8Array(22);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 22; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let out = IFC_CHARS[bytes[0] & 3];
    for (let i = 1; i < 22; i++) out += IFC_CHARS[bytes[i] & 63];
    return out;
  }
  function deterministicIfcGuid(seed) {
    const hex = sha256Hex(String(seed || "seed"));
    let out = IFC_CHARS[parseInt(hex.slice(0, 2), 16) & 3];
    for (let i = 1; i < 22; i++) {
      const b = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
      out += IFC_CHARS[b & 63];
    }
    return out;
  }
  function safeIfcGuid(raw, usedSet, migrationLog, context = "") {
    const s = typeof raw === "string" ? raw.trim() : "";
    if (isValidIfcGuid(s) && (!usedSet || !usedSet.has(s))) {
      if (usedSet) usedSet.add(s);
      return s;
    }
    let next = generateIfcGuid();
    while (usedSet && usedSet.has(next)) next = generateIfcGuid();
    if (usedSet) usedSet.add(next);
    if (Array.isArray(migrationLog) && s) {
      migrationLog.push({ from: s, to: next, reason: isValidIfcGuid(s) ? "duplicate_guid" : "invalid_guid_format", context });
    }
    return next;
  }
  const safeId = (id, fb = "id") => {
    const s = String(id || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    return s || (fb + "_" + Math.random().toString(36).slice(2, 8));
  };
  const safeNum = (v, min, max, def = 0, warnList = null, warnLabel = "") => {
    const n = Number(v);
    if (!Number.isFinite(n)) return def;
    const clamped = Math.max(min, Math.min(max, n));
    if (warnList && clamped !== n && warnLabel) warnList.push(`${warnLabel}: ${n} -> ${clamped}`);
    return clamped;
  };
  const safeStr = (s, maxLen = 140, def = "") => {
    if (s === undefined || s === null) return def;
    return String(s).replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, maxLen);
  };
  const sanitizeFileName = (name, fallback = "file") => {
    const clean = String(name || fallback).replace(/\.\./g, "_").replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "").slice(0, 96);
    return clean || fallback;
  };
  const csvSafeCell = (val) => {
    let s = String(val === undefined || val === null ? "" : val);
    const isPureNumber = /^[+-]?\d+(?:[.,]\d+)?$/.test(s.trim());
    if (!isPureNumber && /^(?:\s*[=+\-@]|[ \u00a0]*[\t\r\n])/.test(s)) s = "'" + s;
    if (/[;"\r\n,]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  function stripProtoKeys(obj, depth = 0) {
    if (depth > 14 || obj === null || typeof obj !== "object") return obj;
    if (Array.isArray(obj)) return obj.map(x => stripProtoKeys(x, depth + 1));
    const clean = {};
    for (const k of Object.keys(obj)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      clean[k] = stripProtoKeys(obj[k], depth + 1);
    }
    return clean;
  }
  function sanitizeFloorEntities(src, usedGuids, migrationLog, warnings, floorLabel = "root", geometryWarnings = null, floorHeightRef = null) {
    const s = (src && typeof src === "object") ? src : {};
    const walls = (Array.isArray(s.walls) ? s.walls : []).slice(0, 1500).map((w, i) => {
      const wid = safeId(w && w.id, "w" + i);
      const rawLayers = Array.isArray(w && w.layers) ? w.layers.map(ly => ({
        name: safeStr(ly && ly.name, 64, "Strato"),
        thickness: safeNum(ly && ly.thickness, 0.001, 1.5, 0.10),
        lambda: safeNum(ly && ly.lambda, 0.01, 5.0, 0.45),
        mu:ly?.mu!=null?safeNum(ly.mu,1,1000000,10):undefined,
        density:ly?.density!=null?safeNum(ly.density,1,10000,1000):undefined
      })) : undefined;
      return {
        id: wid,
        wallCode: safeStr(w && w.wallCode, 16, ""),
        layerSource:safeStr(w?.layerSource,96,""),
        thermalClimate:Array.isArray(w?.thermalClimate)&&w.thermalClimate.length===12&&w.thermalClimate.every(row=>Array.isArray(row)&&row.length===4)?w.thermalClimate.map(row=>row.map((v,k)=>safeNum(v,k%2?0:-65,k%2?100:75,k%2?60:15))):undefined,
        globalId: safeIfcGuid(w && w.globalId, usedGuids, migrationLog, `${floorLabel}.wall.${wid}`),
        ifcClass: (w && w.wallType === "parapet") ? "IfcRailing" : "IfcWall",
        x1: safeNum(w && w.x1, -2000, 2000, 0, warnings, `${floorLabel}.${wid}.x1`),
        y1: safeNum(w && w.y1, -2000, 2000, 0, warnings, `${floorLabel}.${wid}.y1`),
        x2: safeNum(w && w.x2, -2000, 2000, 1, warnings, `${floorLabel}.${wid}.x2`),
        y2: safeNum(w && w.y2, -2000, 2000, 0, warnings, `${floorLabel}.${wid}.y2`),
        thickness: (() => {
          const rawT = Number(w && w.thickness), minThickness=w?.wallType==="parapet"?0.02:0.05;
          if (w && w.thickness !== undefined && (!Number.isFinite(rawT) || rawT < minThickness || rawT > 1.5)) {
            if (Array.isArray(geometryWarnings)) geometryWarnings.push(`${floorLabel}.${wid}.thickness impossibile (${w.thickness}) -> normalizzato`);
          }
          return safeNum(w && w.thickness, minThickness, 1.5, 0.30, warnings, `${floorLabel}.${wid}.thickness`);
        })(),
        height: safeNum(w && w.height, 0.4, 8.0, 2.70, warnings, `${floorLabel}.${wid}.height`),
        wallType: ["external", "partition", "parapet", "boundary"].includes(w && w.wallType) ? w.wallType : "external",
        thermalBoundary: ["exterior", "ground", "heated_adjacent", "unheated_adjacent", "unknown"].includes(w && w.thermalBoundary)
          ? w.thermalBoundary
          : ((w && w.wallType === "boundary") ? "unknown" : ((w && w.wallType === "partition") ? "heated_adjacent" : "exterior")),
        railingType: ["muratura", "ringhiera", "vetro"].includes(w && w.railingType) ? w.railingType : undefined,
        thicknessKnown: !w ? false : (w.thicknessKnown === true ? true : (w.thicknessKnown === false ? false : (w.thicknessSource !== "assumed"))),
        thicknessSource: ["observed", "calculated", "assumed"].includes(w && w.thicknessSource) ? w.thicknessSource : ((!w || w.thicknessKnown === false || w.wallType === "boundary") ? "assumed" : "observed"),
        dimSource: ["observed", "calculated", "assumed"].includes(w && w.dimSource) ? w.dimSource : "observed",
        buildUp:["dry","brick5","brick8","brick10","brick12"].includes(w?.buildUp)?w.buildUp:"",
        plasterThickness: [.01,.015].includes(Number(w?.plasterThickness))?Number(w.plasterThickness):undefined,
        stratigraphy: safeStr(w && w.stratigraphy, 160, ""),
        layers: rawLayers,
        uDeclared: (w && w.uDeclared !== undefined && Number.isFinite(Number(w.uDeclared)) && Number(w.uDeclared) > 0) ? safeNum(w.uDeclared, 0.05, 8.0, 0) : undefined,
        innerSide: (w && w.innerSide === -1) ? -1 : 1,
        referenceLine: ["inner", "center", "outer"].includes(w && w.referenceLine) ? w.referenceLine : "inner",
        facadeReturn: w?.facadeReturn===true||undefined,
        returnHost: w?.facadeReturn&&w.returnHost ? safeId(w.returnHost,"w") : undefined,
        returnDivider: w?.facadeReturn&&w.returnDivider ? safeId(w.returnDivider,"w") : undefined,
        returnEnd: w?.facadeReturn&&[1,2].includes(w.returnEnd)?w.returnEnd:undefined,
        returnCode: w?.facadeReturn&&w.returnCode ? safeStr(w.returnCode,16,""):undefined,
        parentWallCode: (w && w.parentWallCode) ? safeStr(w.parentWallCode, 16, "") : undefined,
        arcGroupId: (w && w.arcGroupId) ? safeId(w.arcGroupId, "arc") : undefined,
        origin: ["manual", "voice_text", "catalog_default", "dxf", "cadastral", "photo", "demo"].includes(w && w.origin) ? w.origin : undefined,
        verifiedState: ["measured", "default", "to_verify", "demo"].includes(w && w.verifiedState) ? w.verifiedState : undefined,
        omissionNote: (w && w.omissionNote) ? safeStr(w.omissionNote, 160) : undefined
      };
    });
    const wallIdSet = new Set(walls.map(w => w.id));
    const rooms = (Array.isArray(s.rooms) ? s.rooms : []).slice(0, 400).map((rm, i) => {
      const rid = safeId(rm && rm.id, "rm" + i);
      const rawZones = Array.isArray(rm && rm.zones) ? rm.zones.slice(0, 24).filter(z => z && Number(z.area) > 0 && Number(z.height) > 0).map((z, zi) => ({
        label: safeStr(z.label, 32, `Zona ${zi + 1}`),
        area: safeNum(z.area, 0.05, 500, 1.0),
        height: safeNum(z.height, 0.4, 8.0, 2.40)
      })) : undefined;
      return {
        id: rid,
        globalId: safeIfcGuid(rm && rm.globalId, usedGuids, migrationLog, `${floorLabel}.room.${rid}`),
        slabGlobalId: (rm && rm.slabGlobalId) ? safeIfcGuid(rm.slabGlobalId, usedGuids, migrationLog, `${floorLabel}.room.${rid}.slab`) : undefined,
        roofGlobalId: (rm && rm.roofGlobalId) ? safeIfcGuid(rm.roofGlobalId, usedGuids, migrationLog, `${floorLabel}.room.${rid}.roof`) : undefined,
        ifcClass: "IfcSpace",
        code: safeStr(rm && rm.code, 32, `VANO ${String(i + 1).padStart(2, "0")}`),
        use: safeStr(rm && rm.use, 48, "Locale"),
        isExternal: typeof (rm && rm.isExternal) === "boolean" ? rm.isExternal : undefined,
        floorMat: ["parquet", "ceramica", "gres", "marmo", "cotto", "altro"].includes(rm && rm.floorMat) ? rm.floorMat : "parquet",
        floorManual: rm?.floorManual===true,
        floorMatCustom: safeStr(rm && rm.floorMatCustom, 48, ""),
        heatSurvey:["yes","no"].includes(rm?.heatSurvey)?rm.heatSurvey:"",
        ...(["tile","full"].includes(rm?.ceilingType)&&Number.isFinite(rm.hcs)&&rm.hcs>0&&rm.hcs<8?{ceilingType:rm.ceilingType,hcs:rm.hcs}:{}),
        height: safeNum(rm && rm.height, 1.5, 8.0, 2.70),
        isAttic: !!(rm && rm.isAttic),
        hMin: (rm && rm.hMin !== undefined) ? safeNum(rm.hMin, 0.5, 6.0, 1.80) : undefined,
        hMax: (rm && rm.hMax !== undefined) ? safeNum(rm.hMax, 1.5, 8.0, 3.20) : undefined,
        zones: rawZones && rawZones.length ? rawZones : undefined,
        raiRatio: [0, 8, 10, 12, 16].includes(Number(rm && rm.raiRatio)) ? Number(rm.raiRatio) : 0,
        raiNormRef: (rm && rm.raiNormRef) ? safeStr(rm.raiNormRef, 120) : undefined,
        derogaNote: (rm && rm.derogaNote) ? safeStr(rm.derogaNote, 160) : undefined,
        heightOverride: typeof (rm && rm.heightOverride) === "boolean" ? rm.heightOverride : undefined,
        heightOrigin: ["manual", "voice_text", "catalog_default", "dxf", "cadastral", "photo", "demo"].includes(rm && rm.heightOrigin) ? rm.heightOrigin : undefined,
        heightVerified: ["measured", "default", "to_verify", "demo"].includes(rm && rm.heightVerified) ? rm.heightVerified : undefined,
        origin: ["manual", "voice_text", "catalog_default", "dxf", "cadastral", "photo", "demo"].includes(rm && rm.origin) ? rm.origin : undefined,
        verifiedState: ["measured", "default", "to_verify", "demo"].includes(rm && rm.verifiedState) ? rm.verifiedState : undefined,
        omissionNote: (rm && rm.omissionNote) ? safeStr(rm.omissionNote, 160) : undefined,
        photoOmissionNote: (rm && rm.photoOmissionNote) ? safeStr(rm.photoOmissionNote, 160) : undefined,
        hasPhoto360: !!(rm && rm.hasPhoto360),
        isTrueInner: typeof (rm && rm.isTrueInner) === "boolean" ? rm.isTrueInner : undefined,
        poly: (Array.isArray(rm && rm.poly) ? rm.poly : []).map(pt => ({
          x: safeNum(pt && pt.x, -2000, 2000, 0),
          y: safeNum(pt && pt.y, -2000, 2000, 0),
          bind: (pt && pt.bind && wallIdSet.has(safeId(pt.bind.wallId))) ? { wallId: safeId(pt.bind.wallId), endIdx: pt.bind.endIdx === 2 ? 2 : 1, face: pt.bind.face === "outer" ? "outer" : "inner" } : null
        })),
        edgeBinds: Array.isArray(rm && rm.edgeBinds) ? rm.edgeBinds.map(eb => (eb && wallIdSet.has(safeId(eb.wallId))) ? { wallId: safeId(eb.wallId), face: eb.face === "outer" ? "outer" : "inner" } : null) : undefined
      };
    });
    const openings = (Array.isArray(s.openings) ? s.openings : []).slice(0, 1000).filter(o => o && wallIdSet.has(safeId(o.hostWallId))).map((o, i) => {
      const oid = safeId(o.id, "op" + i);
      return {
        id: oid,
        globalId: safeIfcGuid(o.globalId, usedGuids, migrationLog, `${floorLabel}.opening.${oid}`),
        voidGlobalId: o.voidGlobalId ? safeIfcGuid(o.voidGlobalId, usedGuids, migrationLog, `${floorLabel}.opening.${oid}.void`) : undefined,
        ifcClass: o.kind === "door" ? "IfcDoor" : (o.kind === "aperture" ? "IfcOpeningElement" : "IfcWindow"),
        kind:o.doorType==="basculante"?"door":["door", "window", "french_door", "aperture"].includes(o.kind) ? o.kind : "window",
        code: safeStr(o.code, 16, "OP" + (i + 1)), isEntrance: !!o.isEntrance,
        hostWallId: safeId(o.hostWallId), distanceFromStart: safeNum(o.distanceFromStart, 0, 500, 0.2),
        width: safeNum(o.width, 0.25, 10, 0.90), height: safeNum(o.height, 0.30, 5, 2.10),
        zElevation: safeNum(o.zElevation, 0, 5, 0), side: o.side === -1 ? -1 : 1,
        doorType: o.doorType==="basculante"?"basculante":o.doorType === "scorrevole" ? "scorrevole" : "battente",
        openMode: ["basculante","battente", "vasistas", "fisso", "scorrevole", "parziale", "non_specificato"].includes(o.openMode) ? o.openMode : (o.isFixed === true ? "fisso" : o.kind==="french_door" && ["battente","scorrevole"].includes(o.doorType) ? o.doorType : "non_specificato"),
        isFixed: typeof o.isFixed === "boolean" ? o.isFixed : (o.openMode === "fisso" ? true : undefined),
        openableRatio: (o.openableRatio !== undefined && o.openableRatio !== null && o.openableRatio !== "" && Number.isFinite(Number(o.openableRatio))) ? safeNum(o.openableRatio, 0, 1, 0) : undefined,
        glassFactor: (o.glassFactor !== undefined && o.glassFactor !== null && Number(o.glassFactor) > 0) ? safeNum(o.glassFactor, 0.2, 1.0, 1.0) : undefined,
        hasObstacle: typeof o.hasObstacle === "boolean" ? o.hasObstacle : undefined,
        deepLoggia: typeof o.deepLoggia === "boolean" ? o.deepLoggia : undefined,
        origin: ["manual", "voice_text", "catalog_default", "dxf", "cadastral", "photo", "demo"].includes(o.origin) ? o.origin : undefined,
        verifiedState: ["measured", "default", "to_verify", "demo"].includes(o.verifiedState) ? o.verifiedState : "to_verify",
        checkedOpening: typeof o.checkedOpening==="string" ? safeStr(o.checkedOpening,360) : undefined,
        measuredDimensions: Array.isArray(o.measuredDimensions) ? [...new Set(o.measuredDimensions.filter(x=>["width","height"].includes(x)))] : undefined,
        omissionNote: o.omissionNote ? safeStr(o.omissionNote, 160) : undefined,
        hasShutterBox: !!o.hasShutterBox,
        shutterBoxType: ["filo_muro", "sporgente"].includes(o.shutterBoxType) ? o.shutterBoxType : "sporgente",
        frameMat: ["pvc", "legno", "alluminio"].includes(o.frameMat) ? o.frameMat : undefined,
        glassType: ["singolo", "doppio", "triplo"].includes(o.glassType) ? o.glassType : new Map([["single","singolo"],["double","doppio"],["triple","triplo"]]).get(o.glassType),
        swingDir: o.swingDir === "DX" ? "DX" : "SX",
        swingSense: o.swingSense === "tirare" ? "tirare" : "spingere",
        leaves: Number.isInteger(Number(o.leaves)) && Number(o.leaves) >= 1 && Number(o.leaves) <= 6 ? Number(o.leaves) : (o.kind === "door" || o.openMode === "vasistas" || Number(o.width) < 1.15 ? 1 : 2), archStyle: o.archStyle === "arch" ? "arch" : "rect",
        uwDeclared: (o.uwDeclared !== undefined && Number(o.uwDeclared) > 0) ? safeNum(o.uwDeclared, 0.3, 8.0, 0) : undefined,
        ug: (o.ug !== undefined && Number(o.ug) > 0) ? safeNum(o.ug, 0.3, 8.0, 0) : undefined,
        uf: (o.uf !== undefined && Number(o.uf) > 0) ? safeNum(o.uf, 0.4, 8.0, 0) : undefined,
        ag: (o.ag !== undefined && Number(o.ag) > 0) ? safeNum(o.ag, 0.05, 50, 0) : undefined,
        af: (o.af !== undefined && Number(o.af) > 0) ? safeNum(o.af, 0.02, 50, 0) : undefined,
        lg: (o.lg !== undefined && Number(o.lg) > 0) ? safeNum(o.lg, 0.2, 60, 0) : undefined,
        psi: (o.psi !== undefined && Number(o.psi) >= 0) ? safeNum(o.psi, 0, 0.5, 0.06) : undefined,
        shutterBoxU: (o.shutterBoxU !== undefined && Number(o.shutterBoxU) > 0) ? safeNum(o.shutterBoxU, 0.3, 8.0, 0) : undefined,
        note: o.note ? safeStr(o.note, 140) : undefined
      };
    });
    const electrical = (Array.isArray(s.electrical) ? s.electrical : []).slice(0, 2000).map((e, i) => {
      const eid = safeId(e && e.id, "el" + i);
      return {
        id: eid,
        globalId: safeIfcGuid(e && e.globalId, usedGuids, migrationLog, `${floorLabel}.electrical.${eid}`),
        ifcClass: safeStr(e && e.ifcClass, 48, "IfcDistributionElement").replace(/[^a-zA-Z0-9_]/g, ""),
        predefinedType: safeStr(e && e.predefinedType, 32, "").replace(/[^A-Z0-9_]/g, "") || undefined,
        family: safeStr(e && e.family, 32, "elec_base"), variant: safeStr(e && e.variant, 32, "switch"),
        kind: safeStr(e && e.kind, 32, "switch"), layer: LAYERS_DEF.some(l => l.id === (e && e.layer)) ? e.layer : "IMPIANTI_LUCE",
        label: safeStr(e && e.label, 64, "Elemento"),
        L: safeNum(e && e.L, 0.05, 4, 0.14), H: safeNum(e && e.H, 0.05, 3, 0.10),
        modules: (e && e.modules) ? safeNum(e.modules, 1, 72, 6) : undefined,
        mat: (e && e.mat) ? safeStr(e.mat, 32) : undefined,
        elements: (e && e.elements) ? safeNum(e.elements, 2, 30, 8) : undefined,
        install: (e && e.install) ? safeStr(e.install, 24) : undefined,
        liters: (e && e.liters) ? safeNum(e.liters, 10, 500, 80) : undefined,
        kw: (e && e.kw !== undefined) ? safeStr(e.kw, 16) : undefined,
        btu: (e && e.btu !== undefined && Number(e.btu) > 0) ? safeNum(e.btu, 3000, 120000, 12000) : undefined,
        hvacMode: ["cool", "heat", "both"].includes(e && e.hvacMode) ? e.hvacMode : undefined,
        kwCool: (e && e.kwCool !== undefined && e.kwCool !== null && e.kwCool !== "" && Number.isFinite(Number(e.kwCool)) && Number(e.kwCool) >= 0) ? safeNum(e.kwCool, 0, 50, 0) : undefined,
        kwHeat: (e && e.kwHeat !== undefined && e.kwHeat !== null && e.kwHeat !== "" && Number.isFinite(Number(e.kwHeat)) && Number(e.kwHeat) >= 0) ? safeNum(e.kwHeat, 0, 50, 0) : undefined,
        availableKwCool: (e && e.availableKwCool !== undefined && e.availableKwCool !== null && e.availableKwCool !== "" && Number.isFinite(Number(e.availableKwCool)) && Number(e.availableKwCool) >= 0) ? safeNum(e.availableKwCool, 0, 50, 0) : undefined,
        availableKwHeat: (e && e.availableKwHeat !== undefined && e.availableKwHeat !== null && e.availableKwHeat !== "" && Number.isFinite(Number(e.availableKwHeat)) && Number(e.availableKwHeat) >= 0) ? safeNum(e.availableKwHeat, 0, 50, 0) : undefined,
        powerSource: ["measured", "datasheet", "catalog_default", "estimated", "missing"].includes(e && e.powerSource) ? e.powerSource : undefined,
        powerUncertaintyPct: (e && e.powerUncertaintyPct !== undefined && e.powerUncertaintyPct !== null && e.powerUncertaintyPct !== "" && Number.isFinite(Number(e.powerUncertaintyPct))) ? safeNum(e.powerUncertaintyPct, 0, 100, 0) : undefined,
        origin: ["manual", "voice_text", "catalog_default", "dxf", "cadastral", "photo", "demo"].includes(e && e.origin) ? e.origin : undefined,
        verifiedState: ["measured", "default", "to_verify", "demo"].includes(e && e.verifiedState) ? e.verifiedState : undefined,
        omissionNote: (e && e.omissionNote) ? safeStr(e.omissionNote, 160) : undefined,
        radius: (e && e.radius) ? safeNum(e.radius, 1, 50, 15) : undefined,
        extType: (e && e.extType) ? safeStr(e.extType, 24) : undefined,
        kg: (e && e.kg) ? safeNum(e.kg, 1, 50, 6) : undefined,
        flueCeiling: !!(e && e.flueCeiling),
        boardPhoto:e?.kind==="panel"&&typeof e.boardPhoto==="string"&&e.boardPhoto.length<3000000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(e.boardPhoto)?e.boardPhoto:undefined,
        frutti:e?.kind==="outlet"&&Array.isArray(e.frutti)?e.frutti.slice(0,5).map(k=>["S","B","C","-"].includes(k)?k:"C"):undefined,
        boxType: (e && e.boxType) ? safeStr(e.boxType, 24) : undefined,
        ipRating: (e && e.ipRating) ? safeStr(e.ipRating, 16) : undefined,
        hostWallId: (e && e.hostWallId && wallIdSet.has(safeId(e.hostWallId))) ? safeId(e.hostWallId) : null,
        distanceFromStart: safeNum(e && e.distanceFromStart, 0, 500, 0.5),
        x: safeNum(e && e.x, -2000, 2000, 0), y: safeNum(e && e.y, -2000, 2000, 0),
        zElevation: safeNum(e && e.zElevation, 0, 6, 1.10), side: (e && e.side === -1) ? -1 : 1
      };
    });
    const furniture = (Array.isArray(s.furniture) ? s.furniture : []).slice(0, 1000).map((f, i) => {
      const fid = safeId(f && f.id, "fu" + i);
      let modTypes = undefined, modWidths = undefined;
      if (Array.isArray(f && f.modTypes)) {
        const rawM = f.modTypes.slice(0, 24);
        const existingW = Array.isArray(f.modWidths) ? f.modWidths.slice(0, 24) : [];
        let hasCustomW = existingW.length > 0;
        modTypes = [];
        modWidths = [];
        rawM.forEach((t, mi) => {
          if (t === "dw45") {
            modTypes.push("dishwasher"); modWidths.push(0.45); hasCustomW = true;
            if (warnings) warnings.push(`${floorLabel}.${fid}.modTypes[${mi}]: migrato dw45 -> dishwasher (0.45 m)`);
          } else if (t === "dw60") {
            modTypes.push("dishwasher"); modWidths.push(0.60); hasCustomW = true;
            if (warnings) warnings.push(`${floorLabel}.${fid}.modTypes[${mi}]: migrato dw60 -> dishwasher (0.60 m)`);
          } else if (["base60", "base45", "sink", "hob", "fridge", "oven", "dishwasher"].includes(t)) {
            if((t==="hob"||t==="sink")&&modTypes.includes(t)){
              modTypes.push("base60");
              warnings?.push(floorLabel+"."+fid+" modulo "+(mi+1)+" duplicato convertito in base, larghezza invariata")
            }else modTypes.push(t);
            const wVal = existingW[mi];
            modWidths.push(Number.isFinite(Number(wVal)) && Number(wVal) >= 0.20 ? safeNum(wVal, 0.20, 1.50, 0.60) : null);
          } else {
            modTypes.push("base60"); modWidths.push(null);
          }
        });
        if (!hasCustomW) modWidths = undefined;
      }
      return {
        id: fid,
        globalId: safeIfcGuid(f && f.globalId, usedGuids, migrationLog, `${floorLabel}.furniture.${fid}`),
        cold:["SI","NO"].includes(f?.cold)?f.cold:"ND",hot:["SI","NO"].includes(f?.hot)?f.hot:"ND",drain:["SI","NO"].includes(f?.drain)?f.drain:"ND",
        ifcClass: safeStr(f && f.ifcClass, 48, "IfcFurnishingElement").replace(/[^a-zA-Z0-9_]/g, ""),
        predefinedType: (f && f.predefinedType) ? safeStr(f.predefinedType, 32).replace(/[^A-Z0-9_]/g, "") : undefined,
        family: safeStr(f && f.family, 32, "other_fu"), variant: safeStr(f && f.variant, 32, ""),
        kind: safeStr(f && f.kind, 32, "sofa"), label: safeStr(f && f.label, 64, "Arredo"),
        x: safeNum(f && f.x, -2000, 2000, 0), y: safeNum(f && f.y, -2000, 2000, 0), z: 0,
        L: safeNum(f && f.L, 0.15, 12, 1.0), P: safeNum(f && f.P, 0.15, 12, 0.8), H: safeNum(f && f.H, 0.01, 5, 0.8),
        rotDeg: safeNum(f && f.rotDeg, -360, 720, 0),
        hasChairs: !!(f && f.hasChairs), chairCount: (f && f.chairCount !== undefined) ? safeNum(f.chairCount, 0, 4, 4) : undefined,
        hasChair: (f && f.hasChair !== undefined) ? !!f.hasChair : undefined,
        hasNotebook: (f && f.hasNotebook !== undefined) ? !!f.hasNotebook : undefined,
        tableware: !!(f && f.tableware), nightstands:["sx","dx","both"].includes(f?.nightstands)?f.nightstands:"none", mirrorX: !!(f && f.mirrorX), doors: (f && f.doors) ? safeNum(f.doors, 1, 12, 2) : undefined,
        doorType: (f && f.doorType === "scorrevole") ? "scorrevole" : "battente",
        wcType: (f && f.wcType) ? safeStr(f.wcType, 20) : undefined, bidetType: (f && f.bidetType) ? safeStr(f.bidetType, 20) : undefined,
        sinkShape: (f && f.sinkShape) ? safeStr(f.sinkShape, 20) : undefined, sinkPedestal: (f && f.sinkPedestal) ? safeStr(f.sinkPedestal, 20) : undefined,
        hasCabin: !!(f && f.hasCabin), modStep: (f && f.modStep) ? safeNum(f.modStep, 0.15, 1.2, 0.60) : undefined,
        modTypes, modWidths, kitchenFiller: safeNum(f?.kitchenFiller,0,.29,0),
        wallCabinets: Array.isArray(f && f.wallCabinets) ? f.wallCabinets.slice(0, 24).map(Boolean) : undefined,
        doorWidths: Array.isArray(f && f.doorWidths) ? f.doorWidths.slice(0, 20).map(v => safeNum(v, 0.30, 1.20, 0.60)) : undefined,
        activeDoorIdx: (f && f.activeDoorIdx !== undefined) ? safeNum(f.activeDoorIdx, 0, 19, 0) : undefined,
        activeModIdx: (f && f.activeModIdx !== undefined) ? safeNum(f.activeModIdx, 0, 23, 0) : undefined
      };
    });
    const columns = (Array.isArray(s.columns) ? s.columns : []).slice(0, 400).map((c, i) => {
      const cid = safeId(c && c.id, "col" + i);
      return {
        id: cid, globalId: safeIfcGuid(c && c.globalId, usedGuids, migrationLog, `${floorLabel}.column.${cid}`), ifcClass: "IfcColumn",
        kind: (c && c.kind === "column_round") ? "column_round" : "pillar", label: safeStr(c && c.label, 48, "Pilastro"),
        x: safeNum(c && c.x, -2000, 2000, 0), y: safeNum(c && c.y, -2000, 2000, 0), z: 0,
        L: safeNum(c && c.L, 0.15, 3, 0.30), P: safeNum(c && c.P, 0.15, 3, 0.30), H: safeNum(c && c.H, 0.5, 8, 2.70), rotDeg: safeNum(c && c.rotDeg, -360, 720, 0)
      };
    });
    const stairs = (Array.isArray(s.stairs) ? s.stairs : []).slice(0, 100).map((st0, i) => {
      const sid = safeId(st0 && st0.id, "st" + i);
      const isElev = !!(st0 && st0.kind === "elevator");
      return {
        id: sid, globalId: safeIfcGuid(st0 && st0.globalId, usedGuids, migrationLog, `${floorLabel}.stair.${sid}`),
        ifcClass: isElev ? "IfcTransportElement" : "IfcStair",
        predefinedType: isElev ? "ELEVATOR" : undefined,
        kind: isElev ? "elevator" : "stair",rcSteps:st0?.rcSteps===true,
        config: isElev ? safeStr(st0 && st0.config, 24, "elev_4p") : (["1_rampa", "2_rampe_u", "2_rampe_l"].includes(st0 && st0.config) ? st0.config : "1_rampa"),
        label: safeStr(st0 && st0.label, 48, isElev ? "Ascensore" : "Vano Scala"),
        x: safeNum(st0 && st0.x, -2000, 2000, 0), y: safeNum(st0 && st0.y, -2000, 2000, 0), z: 0,
        L: safeNum(st0 && st0.L, isElev ? 0.80 : 1.2, isElev?12:30, isElev ? 1.40 : 3.4),
        P: safeNum(st0 && st0.P, isElev?.8:.7, isElev?8:20, isElev ? 1.50 : 1.1),
        rampW: safeNum(st0 && st0.rampW, 0.7, 3, 1.05),
        tread12:st0?.tread12?safeNum(st0.tread12,26,32,28):undefined,
        riseGoal12:st0?.riseGoal12?safeNum(st0.riseGoal12,10,17,17):undefined,
        gap12:Number.isFinite(st0?.gap12)?safeNum(st0.gap12,0,4,.1):undefined,
        midLandingL: safeNum(st0 && st0.midLandingL, 0, 4, 0), endLandingL: safeNum(st0 && st0.endLandingL, 0, 4, 1.0),
        H: safeNum(st0 && st0.H, 0.8, 6, 2.7), climbDir: (st0 && st0.climbDir === "DX") ? "DX" : "SX",
        autoFloors: isElev ? (st0.autoFloors !== false) : undefined,
        floorsCount: isElev ? safeNum(st0 && st0.floorsCount, 1, 20, 1) : undefined,
        liftGroup:isElev&&st0.liftGroup?safeId(st0.liftGroup,""):undefined,
        servedFloorIds: (isElev && Array.isArray(st0.servedFloorIds)) ? st0.servedFloorIds.slice(0, 20).map(x => safeId(x, "fl")) : undefined,
        shaftId: (isElev && st0.shaftId) ? safeId(st0.shaftId, "shaft") : undefined,
        capacityKg: isElev && Number.isFinite(st0?.capacityKg) ? safeNum(st0.capacityKg, 150, 5000, 480) : undefined,
        rotDeg: safeNum(st0 && st0.rotDeg, -360, 720, 0)
      };
    });
    if (Array.isArray(geometryWarnings)) {
      const wMap = new Map(walls.map(w => [w.id, w]));
      for (const w of walls) {
        const wLen = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
        if (wLen < 0.05) geometryWarnings.push(`${floorLabel}.${w.id}: lunghezza muro impossibile (${wLen.toFixed(3)} m < 0.05 m)`);
      }
      for (const op of openings) {
        const hw = wMap.get(op.hostWallId);
        if (hw) {
          const wLen = Math.hypot(hw.x2 - hw.x1, hw.y2 - hw.y1);
          if (op.width > wLen + 0.01) geometryWarnings.push(`${floorLabel}.${op.code}: larghezza apertura (${op.width} m) > parete ospite (${wLen.toFixed(2)} m)`);
        }
      }
      if (Number.isFinite(floorHeightRef)) {
        for (const rm of rooms) {
          if (Math.abs((rm.height || floorHeightRef) - floorHeightRef) > 0.01) {
            geometryWarnings.push(`${floorLabel}.${rm.code}: altezza vano (${rm.height} m) discordante da altezza piano (${floorHeightRef} m)`);
          }
        }
      }
    }
    return { walls, columns, stairs, rooms, openings, electrical, furniture };
  }
  const MAX_PROJECT_JSON_CHARS = 16 * 1024 * 1024;
  const MAX_PORTABLE_BACKUP_CHARS = 48 * 1024 * 1024;
  const MAX_ROOM_VERTICES = 256;
  function checkRoomLimits(project) {
    for(const level of [project,...(Array.isArray(project?.floors)?project.floors:[])]) {
      if(Array.isArray(level?.walls)&&level.walls.some(w=>Array.isArray(w?.layers)&&w.layers.length>12))
        throw new Error("Parete con più di 12 strati. Ridurre gli strati prima di importare.");
      if(!Array.isArray(level?.rooms))continue;
      for(const room of level.rooms){
        if([room?.poly,room?.edgeBinds].some(list=>Array.isArray(list)&&list.length>MAX_ROOM_VERTICES)){
          throw new Error("Vano oltre il limite di 256 vertici o lati. Suddividere il contorno. Nessun dato scritto.");
        }
      }
    }
  }
  function validateAndSanitizeProjectJSON(rawText, opts = {}) {
    if (typeof rawText !== "string" || rawText.length === 0) throw new Error("File JSON vuoto");
    const hasMediaMarker = rawText.includes('"mediaBundle"') || rawText.includes('"wallPhotosBundle"');
    const maxAllowed = (opts.allowPortableMedia || hasMediaMarker) ? MAX_PORTABLE_BACKUP_CHARS : MAX_PROJECT_JSON_CHARS;
    if (rawText.length > maxAllowed) {
      throw new Error(`File JSON superiore al limite di sicurezza (${Math.round(maxAllowed / (1024 * 1024))} MiB)`);
    }
    const rawObj = JSON.parse(rawText);
    checkRoomLimits(rawObj);
    if (rawObj && typeof rawObj === "object" && !Array.isArray(rawObj)) {
      if (rawObj.mediaBundle) delete rawObj.mediaBundle;
      if (rawObj.wallPhotosBundle) delete rawObj.wallPhotosBundle;
    }
    const parsed = stripProtoKeys(rawObj);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Struttura JSON non valida");
    const usedGuids = new Set(), migrationLog = [], warnings = [], geometryWarnings = [];
    const layers = {}, layerWeights = {};
    for (const l of LAYERS_DEF) {
      layers[l.id] = parsed.layers && typeof parsed.layers[l.id] === "boolean" ? parsed.layers[l.id] : l.defaultOn!==false;
      layerWeights[l.id] = parsed.layerWeights ? safeNum(parsed.layerWeights[l.id], 0.05, 1.0, l.lineWidthMm) : l.lineWidthMm;
    }
    const projectGuid = safeIfcGuid(parsed.projectGuid, usedGuids, migrationLog, "projectGuid");
    const siteGuid = safeIfcGuid(parsed.siteGuid, usedGuids, migrationLog, "siteGuid");
    const buildingGuid = safeIfcGuid(parsed.buildingGuid, usedGuids, migrationLog, "buildingGuid");
    const rootH = safeNum(parsed.roomHeight, 1.8, 6.0, 2.70);
    const rootEnt = sanitizeFloorEntities(parsed, usedGuids, migrationLog, warnings, "root", geometryWarnings, rootH);
    const activeFloorId = safeId(parsed.activeFloorId, "fl_0");
    let floors = undefined;
    if (Array.isArray(parsed.floors) && parsed.floors.length) {
      const floorGuids = usedGuids;
      floors = parsed.floors.slice(0, 12).map((fl, fi) => {
        const flId = safeId(fl && fl.id, "fl_" + fi);
        const isAct = flId === activeFloorId;
        const flUsed = isAct ? new Set() : usedGuids;
        const flHRef = safeNum(fl && fl.height, 1.8, 6.0, rootH);
        const flEnt = sanitizeFloorEntities(fl, flUsed, migrationLog, warnings, `floor[${fi}]`, geometryWarnings, flHRef);
        if (isAct) { for (const g of flUsed) usedGuids.add(g); }
        return {
          id: flId,
          globalId: safeIfcGuid(fl && fl.globalId, floorGuids, migrationLog, `floor[${fi}].globalId`),
          code: safeStr(fl && fl.code, 12, fi === 0 ? "PT" : `P${fi}`),
          name: safeStr(fl && fl.name, 48, fi === 0 ? "Piano Terra" : `Piano ${fi}`),
          elevation: safeNum(fl && fl.elevation, -30, 150, +(fi * 2.70).toFixed(2)),
          height: safeNum(fl && fl.height, 1.8, 6.0, 2.70),
          walls: flEnt.walls, columns: flEnt.columns, stairs: flEnt.stairs,
          rooms: flEnt.rooms, openings: flEnt.openings, electrical: flEnt.electrical, furniture: flEnt.furniture
        };
      });
    }
    const siteNumber = (x, min, max) => x == null || String(x).trim() === "" || !Number.isFinite(Number(x)) || Number(x)<min || Number(x)>max ? null : Number(x);
    const stSite = parsed.site && typeof parsed.site === "object" ? parsed.site : {};
    const prevMig = Array.isArray(parsed.guidMigrationMap) ? parsed.guidMigrationMap.slice(-100) : [];
    const mergedMig = [...prevMig, ...migrationLog].slice(-200);
    return {
      schemaVersion: "1.8.0",
      isDemo: !!parsed.isDemo,
      projectId: safeId(parsed.projectId, "proj"),
      projectGuid, siteGuid, buildingGuid,
      revision: safeNum(parsed.revision, 0, 1000000, 1),
      updatedAt: safeNum(parsed.updatedAt, 0, 9999999999999, Date.now()),
      name: safeStr(parsed.name, 80, "Rilievo Importato"),
      modelAuthor: safeStr(parsed.modelAuthor, 80, ""),
      modelOrg: safeStr(parsed.modelOrg, 100, ""),
      reviewer: safeStr(parsed.reviewer, 80, ""),
      buildingType: ["SingleFamily", "MultiFamily", "Office", "SchoolOrUniversity", "Retail", "Hospital", "Hotel", "Warehouse", "Unknown"].includes(parsed.buildingType) ? parsed.buildingType : "SingleFamily",
      unit: parsed.unit === "cm" ? "cm" : "m",
      roomHeight: rootH,
      northDeg: safeNum(parsed.northDeg, 0, 360, 0) % 360,
      northConfirmed: !!parsed.northConfirmed,
      northPos: (parsed.northPos && typeof parsed.northPos === "object" && Number.isFinite(Number(parsed.northPos.x)) && Number.isFinite(Number(parsed.northPos.y)))
        ? { x: safeNum(parsed.northPos.x, -2000, 2000, 0), y: safeNum(parsed.northPos.y, -2000, 2000, 0) } : null,
      practice: {owner:safeStr(parsed.practice?.owner,180,""), type:safeStr(parsed.practice?.type,50,""),address:safeStr(parsed.practice?.address,160,"")},
      site: {
        comune: safeStr(stSite.comune, 64, ""), prov: safeStr(stSite.prov, 6, ""), indirizzo: safeStr(stSite.indirizzo, 96, ""),
        cap: safeStr(stSite.cap, 12, ""), belfiore: safeStr(stSite.belfiore, 8, "").toUpperCase(),
        lat: siteNumber(stSite.lat, -90, 90), lon: siteNumber(stSite.lon, -180, 180),
        alt: siteNumber(stSite.alt, 0, 4500), zona: ["A", "B", "C", "D", "E", "F"].includes(stSite.zona) ? stSite.zona : "",
        climateNote:safeStr(stSite.climateNote,160,""), gg: siteNumber(stSite.gg, 0, 6500), tEst: siteNumber(stSite.tEst, -30, 15)
      },
      station360: {
        x: safeNum(parsed.station360 && parsed.station360.x, -2000, 2000, 2),
        y: safeNum(parsed.station360 && parsed.station360.y, -2000, 2000, 2),
        z: safeNum(parsed.station360 && parsed.station360.z, 0.5, 3, 1.5)
      },
      layers, layerWeights,
      walls: rootEnt.walls, columns: rootEnt.columns, stairs: rootEnt.stairs,
      rooms: rootEnt.rooms, openings: rootEnt.openings, electrical: rootEnt.electrical, furniture: rootEnt.furniture,
      activeFloorId, floors,
      guidMigrationMap: mergedMig.length ? mergedMig : undefined,
      lastImportReport: {
        warningsCount: warnings.length,
        geometryWarningsCount: geometryWarnings.length,
        guidMigrationsCount: migrationLog.length,
        warnings: warnings.slice(0, 50),
        geometryWarnings: geometryWarnings.slice(0, 50)
      }
    };
  }
  // Binary magic-bytes check for uploaded images/videos (prevents spoofed extensions/MIME)
  async function validateMagicBytes(file, allowVideo = false) {
    if (!file) return { ok: false, reason: "Nessun file selezionato" };
    const isVid = allowVideo && file.type && file.type.startsWith("video/");
    const maxBytes = isVid ? (80 * 1024 * 1024) : (35 * 1024 * 1024);
    if (file.size > maxBytes) return { ok: false, reason: `File troppo grande (max ${isVid ? 80 : 35} MB)` };
    try {
      const slice = file.slice(0, 1024*1024);
      const ab = slice.arrayBuffer ? await slice.arrayBuffer() : await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsArrayBuffer(slice); });
      const buf = new Uint8Array(ab);
      const isJpeg = buf[0]===0xFF && buf[1]===0xD8 && buf[2]===0xFF;
      const isPng  = buf[0]===0x89 && buf[1]===0x50 && buf[2]===0x4E && buf[3]===0x47;
      const isWebp = buf[0]===0x52 && buf[1]===0x49 && buf[2]===0x46 && buf[3]===0x46 && buf[8]===0x57 && buf[9]===0x45 && buf[10]===0x42 && buf[11]===0x50;
      const isGif  = buf[0]===0x47 && buf[1]===0x49 && buf[2]===0x46 && buf[3]===0x38;
      const isBmp  = buf[0]===0x42 && buf[1]===0x4D;
      const isFtyp = buf[4]===0x66 && buf[5]===0x74 && buf[6]===0x79 && buf[7]===0x70;
      const brand  = isFtyp ? String.fromCharCode(buf[8]||0, buf[9]||0, buf[10]||0, buf[11]||0).toLowerCase() : "";
      const isHeif = isFtyp && /^(heic|heix|hevc|mif1|msf1|avif|avis)$/.test(brand);
      const isWebm = buf[0]===0x1A && buf[1]===0x45 && buf[2]===0xDF && buf[3]===0xA3;
      if(isPng||isJpeg||isWebp||isBmp||isGif){
        const view=new DataView(ab);
        let width=0,height=0;
        if(isPng&&view.getUint32(4)===0x0d0a1a0a&&view.getUint32(12)===0x49484452){
          width=view.getUint32(16);height=view.getUint32(20);
        }else if(isJpeg){
          for(let k=2;k+4<=buf.length;){
            if(buf[k++]!==255)break;
            while(buf[k]===255)k++;
            const marker=buf[k++];
            if(marker===218||marker===217)break;
            const size=view.getUint16(k);if(size<2)break;
            if(marker>=192&&marker<=207&&![196,200,204].includes(marker)&&size>=8){
              width=view.getUint16(k+5);height=view.getUint16(k+3);break;
            }
            k+=size;
          }
        }else if(isWebp){
          const tag=view.getUint32(12),u24=i=>view.getUint16(i,true)+65536*buf[i+2];
          if(tag===0x56503858){width=u24(24)+1;height=u24(27)+1}
          if(tag===0x56503820){width=view.getUint16(26,true)&16383;height=view.getUint16(28,true)&16383}
          if(tag===0x5650384c){const n=view.getUint32(21,true);width=(n&16383)+1;height=((n>>>14)&16383)+1}
        }else if(isGif){width=view.getUint16(6,true);height=view.getUint16(8,true)}
        else if(isBmp){width=view.getInt32(18,true);height=Math.abs(view.getInt32(22,true))}
        if(!(width>0&&height>0&&width*height<=40000000))return {ok:false,reason:"Dimensioni non leggibili o superiori a 40 megapixel"};
      }
      if (isJpeg || isPng || isWebp || isGif || isBmp || isHeif) return { ok: true, kind: "image" };
      if (allowVideo && (isFtyp || isWebm)) return { ok: true, kind: "video" };
      return { ok: false, reason: "Firma binaria non valida: seleziona un'immagine reale (JPG, PNG, WebP, HEIC)" };
    } catch (_) {
      return { ok: false, reason: "Impossibile leggere il file selezionato" };
    }
  }
  // Strip EXIF & guard against decompression bombs (> 40 MP) by re-encoding via offscreen canvas
  function stripExifToDataUrl(img, maxSide = 2048) {
    const w = img.naturalWidth || img.width || 0, h = img.naturalHeight || img.height || 0;
    if (w <= 0 || h <= 0 || (w * h) > 40000000) throw new Error("Immagine non valida o risoluzione > 40 MP (decompression guard)");
    const sc = Math.min(1, maxSide / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.90);
  }
  // Pure-JS FIPS 180-4 SHA-256 (works synchronously offline on file:// & content://)
  const SHA_K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);
  function sha256Hex(input) {
    const bytes = (input instanceof Uint8Array) ? input : new TextEncoder().encode(String(input || ""));
    const bitLen = bytes.length * 8;
    const padLen = ((bytes.length + 9 + 63) & ~63);
    const buf = new Uint8Array(padLen);
    buf.set(bytes); buf[bytes.length] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(padLen - 4, bitLen >>> 0, false);
    let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
    const w = new Uint32Array(64);
    const rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < padLen; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rr(w[i-15],7)^rr(w[i-15],18)^(w[i-15]>>>3);
        const s1 = rr(w[i-2],17)^rr(w[i-2],19)^(w[i-2]>>>10);
        w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
      }
      let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rr(e,6)^rr(e,11)^rr(e,25), ch = (e&f)^((~e)&g), t1 = (h+S1+ch+SHA_K[i]+w[i])>>>0;
        const S0 = rr(a,2)^rr(a,13)^rr(a,22), maj = (a&b)^(a&c)^(b&c), t2 = (S0+maj)>>>0;
        h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
      }
      h0=(h0+a)>>>0; h1=(h1+b)>>>0; h2=(h2+c)>>>0; h3=(h3+d)>>>0;
      h4=(h4+e)>>>0; h5=(h5+f)>>>0; h6=(h6+g)>>>0; h7=(h7+h)>>>0;
    }
    return [h0,h1,h2,h3,h4,h5,h6,h7].map(v => v.toString(16).padStart(8,"0")).join("");
  }
  const b64Encode = (u8) => {
    let s = "";
    for (let i=0;i<u8.length;i+=16384) s+=String.fromCharCode(...u8.subarray(i,i+16384));
    return btoa(s);
  };
  const b64Decode = (b64) => {
    const bin = atob(String(b64 || "").trim());
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  };
  async function encryptProjectPayload(plainJsonText, passphrase) {
    if (!passphrase || String(passphrase).length < 6) throw new Error("Inserisci una passphrase di almeno 6 caratteri");
    if (typeof crypto === "undefined" || !crypto.subtle) throw new Error("WebCrypto AES-256-GCM richiede origine sicura (https:// o localhost)");
    const enc = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const iterations = 210000;
    const baseKey = await crypto.subtle.importKey("raw", enc.encode(String(passphrase)), "PBKDF2", false, ["deriveKey"]);
    const aesKey = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
      baseKey, { name: "AES-GCM", length: 256 }, false, ["encrypt"]
    );
    const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, enc.encode(String(plainJsonText)));
    return JSON.stringify({
      format: "openrilievo-aes256-gcm-v1",
      cipher: "AES-256-GCM",
      kdf: "PBKDF2-SHA256",
      iterations,
      salt: b64Encode(salt),
      iv: b64Encode(iv),
      ciphertext: b64Encode(new Uint8Array(cipherBuf)),
      createdAt: new Date().toISOString()
    }, null, 2);
  }
  async function decryptProjectPayload(envelopeText, passphrase) {
    if (!passphrase) throw new Error("Passphrase richiesta per decifrare il rilievo");
    if (typeof crypto === "undefined" || !crypto.subtle) throw new Error("WebCrypto AES-256-GCM non disponibile su questo contesto");
    const env = JSON.parse(String(envelopeText));
    if (!env || env.format !== "openrilievo-aes256-gcm-v1" || !env.salt || !env.iv || !env.ciphertext) {
      throw new Error("Formato archivio cifrato non riconosciuto");
    }
    const enc = new TextEncoder(), dec = new TextDecoder();
    const salt = b64Decode(env.salt), iv = b64Decode(env.iv), ct = b64Decode(env.ciphertext);
    const iterations = safeNum(env.iterations, 100000, 1000000, 210000);
    const baseKey = await crypto.subtle.importKey("raw", enc.encode(String(passphrase)), "PBKDF2", false, ["deriveKey"]);
    const aesKey = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
      baseKey, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
    );
    let plainBuf;
    try {
      plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aesKey, ct);
    } catch (_) {
      throw new Error("Passphrase errata o file cifrato corrotto");
    }
    const plainText = dec.decode(plainBuf);
    if (env.plainSha256 && sha256Hex(plainText) !== env.plainSha256) {
      throw new Error("Verifica integrità SHA-256 fallita dopo la decifratura");
    }
    return plainText;
  }
  return { checkRoomLimits, MAX_ROOM_VERTICES, escHtml, escAttr, escXml, safeId, isValidIfcGuid, generateIfcGuid, safeIfcGuid, deterministicIfcGuid, safeNum, safeStr, sanitizeFileName, csvSafeCell, validateAndSanitizeProjectJSON, validateMagicBytes, stripExifToDataUrl, sha256Hex, encryptProjectPayload, decryptProjectPayload };
})();

