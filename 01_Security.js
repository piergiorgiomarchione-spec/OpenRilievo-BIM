const Security = (() => {
  const HTML_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
  const escHtml = (s) => String(s === undefined || s === null ? "" : s).replace(/[&<>"'`]/g, c => HTML_MAP[c]);
  const escAttr = escHtml;
  const escXml = (s) => String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;" }[c]));
  const safeId = (id, fb = "id") => {
    const s = String(id || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    return s || (fb + "_" + Math.random().toString(36).slice(2, 8));
  };
  const safeNum = (v, min, max, def = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
  };
  const safeStr = (s, maxLen = 140, def = "") => {
    if (s === undefined || s === null) return def;
    return String(s).replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, maxLen);
  };
  const sanitizeFileName = (name, fallback = "file") => {
    const clean = String(name || fallback).replace(/\.\./g, "_").replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "").slice(0, 96);
    return clean || fallback;
  };
  // CSV Formula Injection Protection (preserves valid numeric values like -2.50, neutralizes = + - @ \t \r strings!)
  const csvSafeCell = (val) => {
    let s = String(val === undefined || val === null ? "" : val);
    const isPureNumber = /^[+-]?\d+(?:[.,]\d+)?$/.test(s.trim());
    if (!isPureNumber && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[;"\r\n,]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  function stripProtoKeys(obj, depth = 0) {
    if (depth > 12 || obj === null || typeof obj !== "object") return obj;
    if (Array.isArray(obj)) return obj.map(x => stripProtoKeys(x, depth + 1));
    const clean = {};
    for (const k of Object.keys(obj)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      clean[k] = stripProtoKeys(obj[k], depth + 1);
    }
    return clean;
  }
  function validateAndSanitizeProjectJSON(rawText) {
    if (typeof rawText !== "string" || rawText.length === 0) throw new Error("File JSON vuoto");
    if (rawText.length > 16 * 1024 * 1024) throw new Error("File JSON superiore al limite di 16 MB");
    const parsed = stripProtoKeys(JSON.parse(rawText));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Struttura JSON non valida");
    const layers = {}, layerWeights = {};
    for (const l of LAYERS_DEF) {
      layers[l.id] = parsed.layers && typeof parsed.layers[l.id] === "boolean" ? parsed.layers[l.id] : true;
      layerWeights[l.id] = parsed.layerWeights ? safeNum(parsed.layerWeights[l.id], 0.05, 1.0, l.lineWidthMm) : l.lineWidthMm;
    }
    const walls = (Array.isArray(parsed.walls) ? parsed.walls : []).slice(0, 1500).map((w, i) => ({
      id: safeId(w.id, "w" + i), wallCode: safeStr(w.wallCode, 16, ""), globalId: safeId(w.globalId, "g"),
      ifcClass: w.wallType === "parapet" ? "IfcRailing" : "IfcWall",
      x1: safeNum(w.x1, -2000, 2000, 0), y1: safeNum(w.y1, -2000, 2000, 0),
      x2: safeNum(w.x2, -2000, 2000, 1), y2: safeNum(w.y2, -2000, 2000, 0),
      thickness: safeNum(w.thickness, 0.05, 1.5, 0.30), height: safeNum(w.height, 0.4, 8.0, 2.70),
      wallType: ["external", "partition", "parapet"].includes(w.wallType) ? w.wallType : "external",
      railingType: ["muratura", "ringhiera", "vetro"].includes(w.railingType) ? w.railingType : undefined,
      thicknessKnown: w.thicknessKnown !== false, stratigraphy: safeStr(w.stratigraphy, 120, ""),
      innerSide: w.innerSide === -1 ? -1 : 1
    }));
    const wallIdSet = new Set(walls.map(w => w.id));
    const rooms = (Array.isArray(parsed.rooms) ? parsed.rooms : []).slice(0, 400).map((rm, i) => ({
      id: safeId(rm.id, "rm" + i), globalId: safeId(rm.globalId, "g"), ifcClass: "IfcSpace",
      code: safeStr(rm.code, 32, `VANO ${String(i+1).padStart(2,"0")}`),
      use: safeStr(rm.use, 48, "Locale"),
      isExternal: typeof rm.isExternal === "boolean" ? rm.isExternal : undefined,
      floorMat: ["parquet","ceramica","gres","marmo","cotto","altro"].includes(rm.floorMat) ? rm.floorMat : "parquet",
      floorMatCustom: safeStr(rm.floorMatCustom, 48, ""),
      height: safeNum(rm.height, 1.5, 8.0, 2.70),
      isAttic: !!rm.isAttic,
      hMin: rm.hMin !== undefined ? safeNum(rm.hMin, 0.5, 6.0, 1.80) : undefined,
      hMax: rm.hMax !== undefined ? safeNum(rm.hMax, 1.5, 8.0, 3.20) : undefined,
      raiRatio: [0, 8, 10, 12].includes(Number(rm.raiRatio)) ? Number(rm.raiRatio) : 0,
      hasPhoto360: !!rm.hasPhoto360,
      isTrueInner: typeof rm.isTrueInner === "boolean" ? rm.isTrueInner : undefined,
      poly: (Array.isArray(rm.poly) ? rm.poly : []).slice(0, 64).map(pt => ({
        x: safeNum(pt.x, -2000, 2000, 0), y: safeNum(pt.y, -2000, 2000, 0),
        bind: (pt.bind && wallIdSet.has(safeId(pt.bind.wallId))) ? { wallId: safeId(pt.bind.wallId), endIdx: pt.bind.endIdx === 2 ? 2 : 1, face: pt.bind.face === "outer" ? "outer" : "inner" } : null
      })),
      edgeBinds: Array.isArray(rm.edgeBinds) ? rm.edgeBinds.slice(0, 64).map(eb => (eb && wallIdSet.has(safeId(eb.wallId))) ? { wallId: safeId(eb.wallId), face: eb.face === "outer" ? "outer" : "inner" } : null) : undefined
    }));
    const openings = (Array.isArray(parsed.openings) ? parsed.openings : []).slice(0, 1000).filter(o => o && wallIdSet.has(safeId(o.hostWallId))).map((o, i) => ({
      id: safeId(o.id, "op" + i), globalId: safeId(o.globalId, "g"),
      ifcClass: o.kind === "door" ? "IfcDoor" : (o.kind === "aperture" ? "IfcOpeningElement" : "IfcWindow"),
      kind: ["door","window","french_door","aperture"].includes(o.kind) ? o.kind : "window",
      code: safeStr(o.code, 16, "OP" + (i+1)), isEntrance: !!o.isEntrance,
      hostWallId: safeId(o.hostWallId), distanceFromStart: safeNum(o.distanceFromStart, 0, 500, 0.2),
      width: safeNum(o.width, 0.25, 10, 0.90), height: safeNum(o.height, 0.30, 5, 2.10),
      zElevation: safeNum(o.zElevation, 0, 5, 0), side: o.side === -1 ? -1 : 1,
      doorType: o.doorType === "scorrevole" ? "scorrevole" : "battente",
      openMode: o.openMode === "vasistas" ? "vasistas" : "battente",
      hasShutterBox: !!o.hasShutterBox, swingDir: o.swingDir === "DX" ? "DX" : "SX",
      swingSense: o.swingSense === "tirare" ? "tirare" : "spingere",
      leaves: o.leaves === 1 ? 1 : 2, archStyle: o.archStyle === "arch" ? "arch" : "rect"
    }));
    const electrical = (Array.isArray(parsed.electrical) ? parsed.electrical : []).slice(0, 2000).map((e, i) => ({
      id: safeId(e.id, "el" + i), globalId: safeId(e.globalId, "g"),
      ifcClass: safeStr(e.ifcClass, 48, "IfcDistributionElement").replace(/[^a-zA-Z0-9_]/g, ""),
      predefinedType: safeStr(e.predefinedType, 32, "").replace(/[^A-Z0-9_]/g, "") || undefined,
      family: safeStr(e.family, 32, "elec_base"), variant: safeStr(e.variant, 32, "switch"),
      kind: safeStr(e.kind, 32, "switch"), layer: LAYERS_DEF.some(l => l.id === e.layer) ? e.layer : "IMPIANTI_LUCE",
      label: safeStr(e.label, 64, "Elemento"),
      L: safeNum(e.L, 0.05, 4, 0.14), H: safeNum(e.H, 0.05, 3, 0.10),
      modules: e.modules ? safeNum(e.modules, 1, 72, 6) : undefined,
      mat: e.mat ? safeStr(e.mat, 32) : undefined,
      elements: e.elements ? safeNum(e.elements, 2, 30, 8) : undefined,
      install: e.install ? safeStr(e.install, 24) : undefined,
      liters: e.liters ? safeNum(e.liters, 10, 500, 80) : undefined,
      kw: e.kw !== undefined ? safeStr(e.kw, 16) : undefined,
      radius: e.radius ? safeNum(e.radius, 1, 50, 15) : undefined,
      extType: e.extType ? safeStr(e.extType, 24) : undefined,
      kg: e.kg ? safeNum(e.kg, 1, 50, 6) : undefined,
      flueCeiling: !!e.flueCeiling,
      boxType: e.boxType ? safeStr(e.boxType, 24) : undefined,
      ipRating: e.ipRating ? safeStr(e.ipRating, 16) : undefined,
      hostWallId: (e.hostWallId && wallIdSet.has(safeId(e.hostWallId))) ? safeId(e.hostWallId) : null,
      distanceFromStart: safeNum(e.distanceFromStart, 0, 500, 0.5),
      x: safeNum(e.x, -2000, 2000, 0), y: safeNum(e.y, -2000, 2000, 0),
      zElevation: safeNum(e.zElevation, 0, 6, 1.10), side: e.side === -1 ? -1 : 1
    }));
    const furniture = (Array.isArray(parsed.furniture) ? parsed.furniture : []).slice(0, 1000).map((f, i) => ({
      id: safeId(f.id, "fu" + i), globalId: safeId(f.globalId, "g"),
      ifcClass: safeStr(f.ifcClass, 48, "IfcFurnishingElement").replace(/[^a-zA-Z0-9_]/g, ""),
      predefinedType: f.predefinedType ? safeStr(f.predefinedType, 32).replace(/[^A-Z0-9_]/g, "") : undefined,
      family: safeStr(f.family, 32, "other_fu"), variant: safeStr(f.variant, 32, ""),
      kind: safeStr(f.kind, 32, "sofa"), label: safeStr(f.label, 64, "Arredo"),
      x: safeNum(f.x, -2000, 2000, 0), y: safeNum(f.y, -2000, 2000, 0), z: 0,
      L: safeNum(f.L, 0.15, 12, 1.0), P: safeNum(f.P, 0.15, 12, 0.8), H: safeNum(f.H, 0.01, 5, 0.8),
      rotDeg: safeNum(f.rotDeg, -360, 720, 0),
      hasChairs: !!f.hasChairs, chairCount: f.chairCount !== undefined ? safeNum(f.chairCount, 0, 4, 4) : undefined,
      hasChair: f.hasChair !== undefined ? !!f.hasChair : undefined,
      hasNotebook: f.hasNotebook !== undefined ? !!f.hasNotebook : undefined,
      tableware: !!f.tableware, mirrorX: !!f.mirrorX, doors: f.doors ? safeNum(f.doors, 1, 12, 2) : undefined,
      doorType: f.doorType === "scorrevole" ? "scorrevole" : "battente",
      wcType: f.wcType ? safeStr(f.wcType, 20) : undefined, bidetType: f.bidetType ? safeStr(f.bidetType, 20) : undefined,
      sinkShape: f.sinkShape ? safeStr(f.sinkShape, 20) : undefined, sinkPedestal: f.sinkPedestal ? safeStr(f.sinkPedestal, 20) : undefined,
      hasCabin: !!f.hasCabin, modStep: f.modStep ? safeNum(f.modStep, 0.15, 1.2, 0.60) : undefined, modTypes: Array.isArray(f.modTypes) ? f.modTypes.slice(0, 24).map(t => ["base60","base45","sink","hob","fridge","oven","dishwasher"].includes(t) ? t : "base60") : undefined, activeModIdx: f.activeModIdx !== undefined ? safeNum(f.activeModIdx, 0, 23, 0) : undefined
    }));
    const columns = (Array.isArray(parsed.columns) ? parsed.columns : []).slice(0, 400).map((c, i) => ({
      id: safeId(c.id, "col" + i), globalId: safeId(c.globalId, "g"), ifcClass: "IfcColumn",
      kind: c.kind === "column_round" ? "column_round" : "pillar", label: safeStr(c.label, 48, "Pilastro"),
      x: safeNum(c.x, -2000, 2000, 0), y: safeNum(c.y, -2000, 2000, 0), z: 0,
      L: safeNum(c.L, 0.15, 3, 0.30), P: safeNum(c.P, 0.15, 3, 0.30), H: safeNum(c.H, 0.5, 8, 2.70), rotDeg: safeNum(c.rotDeg, -360, 720, 0)
    }));
    const stairs = (Array.isArray(parsed.stairs) ? parsed.stairs : []).slice(0, 100).map((s, i) => ({
      id: safeId(s.id, "st" + i), globalId: safeId(s.globalId, "g"), ifcClass: "IfcStair", kind: "stair",
      config: ["1_rampa","2_rampe_u","2_rampe_l"].includes(s.config) ? s.config : "1_rampa",
      label: safeStr(s.label, 48, "Vano Scala"),
      x: safeNum(s.x, -2000, 2000, 0), y: safeNum(s.y, -2000, 2000, 0), z: 0,
      L: safeNum(s.L, 1.2, 12, 3.4), P: safeNum(s.P, 0.8, 8, 1.1), rampW: safeNum(s.rampW, 0.7, 3, 1.05),
      midLandingL: safeNum(s.midLandingL, 0, 4, 0), endLandingL: safeNum(s.endLandingL, 0, 4, 1.0),
      H: safeNum(s.H, 0.8, 6, 2.7), climbDir: s.climbDir === "DX" ? "DX" : "SX", rotDeg: safeNum(s.rotDeg, -360, 720, 0)
    }));
    const stSite = parsed.site && typeof parsed.site === "object" ? parsed.site : {};
    return {
      schemaVersion: "1.7.0",
      isDemo: !!parsed.isDemo,
      projectId: safeId(parsed.projectId, "proj"),
      name: safeStr(parsed.name, 80, "Rilievo Importato"),
      unit: parsed.unit === "cm" ? "cm" : "m",
      roomHeight: safeNum(parsed.roomHeight, 1.8, 6.0, 2.70),
      northDeg: safeNum(parsed.northDeg, 0, 360, 0) % 360,
      northConfirmed: !!parsed.northConfirmed,
      northPos: (parsed.northPos && typeof parsed.northPos === "object" && Number.isFinite(Number(parsed.northPos.x)) && Number.isFinite(Number(parsed.northPos.y)))
        ? { x: safeNum(parsed.northPos.x, -2000, 2000, 0), y: safeNum(parsed.northPos.y, -2000, 2000, 0) } : null,
      site: {
        comune: safeStr(stSite.comune, 64, "Milano"), prov: safeStr(stSite.prov, 6, "MI"),
        lat: safeNum(stSite.lat, -90, 90, 45.464), lon: safeNum(stSite.lon, -180, 180, 9.190),
        alt: safeNum(stSite.alt, 0, 4500, 122), zona: ["A","B","C","D","E","F"].includes(stSite.zona) ? stSite.zona : "E",
        gg: safeNum(stSite.gg, 0, 6500, 2404), tEst: safeNum(stSite.tEst, -30, 15, -5)
      },
      station360: {
        x: safeNum(parsed.station360 && parsed.station360.x, -2000, 2000, 2),
        y: safeNum(parsed.station360 && parsed.station360.y, -2000, 2000, 2),
        z: safeNum(parsed.station360 && parsed.station360.z, 0.5, 3, 1.5)
      },
      layers, layerWeights, walls, columns, stairs, rooms, openings, electrical, furniture,
      activeFloorId: safeId(parsed.activeFloorId, "fl_0"),
      floors: Array.isArray(parsed.floors) ? parsed.floors.slice(0, 12).map((fl, fi) => ({
        id: safeId(fl.id, "fl_" + fi),
        globalId: safeId(fl.globalId, "g"),
        code: safeStr(fl.code, 12, fi === 0 ? "PT" : `P${fi}`),
        name: safeStr(fl.name, 48, fi === 0 ? "Piano Terra" : `Piano ${fi}`),
        elevation: safeNum(fl.elevation, -30, 150, +(fi * 2.70).toFixed(2)),
        height: safeNum(fl.height, 1.8, 6.0, 2.70),
        walls: Array.isArray(fl.walls) ? fl.walls : [],
        columns: Array.isArray(fl.columns) ? fl.columns : [],
        stairs: Array.isArray(fl.stairs) ? fl.stairs : [],
        rooms: Array.isArray(fl.rooms) ? fl.rooms : [],
        openings: Array.isArray(fl.openings) ? fl.openings : [],
        electrical: Array.isArray(fl.electrical) ? fl.electrical : [],
        furniture: Array.isArray(fl.furniture) ? fl.furniture : []
      })) : undefined
    };
  }
  // Binary magic-bytes check for uploaded images/videos (prevents spoofed extensions/MIME)
  async function validateMagicBytes(file, allowVideo = false) {
    if (!file) return { ok: false, reason: "Nessun file selezionato" };
    const isVid = allowVideo && file.type && file.type.startsWith("video/");
    const maxBytes = isVid ? (80 * 1024 * 1024) : (35 * 1024 * 1024);
    if (file.size > maxBytes) return { ok: false, reason: `File troppo grande (max ${isVid ? 80 : 35} MB)` };
    try {
      const slice = file.slice(0, 16);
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
      if (isJpeg || isPng || isWebp || isGif || isBmp || isHeif) return { ok: true, kind: "image" };
      if (allowVideo && (isFtyp || isWebm)) return { ok: true, kind: "video" };
      return { ok: false, reason: "Firma binaria non valida: seleziona un'immagine reale (JPG, PNG, WebP, HEIC)" };
    } catch (_) {
      // Fallback on restricted Android content:// URIs: let native Image decoder validate it
      if (!file.type || file.type.startsWith("image/")) return { ok: true, kind: "image" };
      if (allowVideo && file.type.startsWith("video/")) return { ok: true, kind: "video" };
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
  return { escHtml, escAttr, escXml, safeId, safeNum, safeStr, sanitizeFileName, csvSafeCell, validateAndSanitizeProjectJSON, validateMagicBytes, stripExifToDataUrl, sha256Hex };
})();

