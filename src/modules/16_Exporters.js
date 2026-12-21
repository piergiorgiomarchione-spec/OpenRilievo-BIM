const Exporters = (() => {
  const APP_VERSION_NUM = "__OR_VERSION__";
  const APP_VERSION_TAG = "v" + APP_VERSION_NUM;
  const ifcFileName = (name, variant) => Security.sanitizeFileName(name || "Rilievo", "Rilievo") + "_" + APP_VERSION_TAG + "_" + variant + ".ifc";
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();
  function crc32(buf) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  const save = (c, n, m = "text/plain") => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([c], { type: m })); a.download = n; document.body.appendChild(a); a.click(); a.remove(); };
  const ifcStr = (s) => {
    const str = String(s === undefined || s === null ? "" : s);
    let out = "";
    for (let i = 0; i < str.length; i++) {
      const cp = str.codePointAt(i);
      if (cp > 0xFFFF) i++;
      if (cp === 0x5C) out += "\\\\";
      else if (cp === 0x27) out += "''";
      else if (cp >= 0x20 && cp <= 0x7E) out += String.fromCharCode(cp);
      else if (cp === 0x09 || cp === 0x0A || cp === 0x0D) out += " ";
      else if (cp <= 0xFFFF) out += "\\X2\\" + cp.toString(16).toUpperCase().padStart(4, "0") + "\\X0\\";
      else out += "\\X4\\" + cp.toString(16).toUpperCase().padStart(8, "0") + "\\X0\\";
    }
    return "'" + out + "'";
  };
  const fNum = (n) => { const v = Number(n) || 0; const s = v.toFixed(4).replace(/0+$/, ""); return s.endsWith(".") ? s + "0" : s; };
  function latLonToUtmWgs84(latDeg, lonDeg) {
    const lat = Number.isFinite(Number(latDeg)) ? Number(latDeg) : 45.464;
    const lon = Number.isFinite(Number(lonDeg)) ? Number(lonDeg) : 9.190;
    const zone = Math.max(1, Math.min(60, Math.floor((lon + 180) / 6) + 1));
    const hemi = lat >= 0 ? "N" : "S";
    const epsg = (lat >= 0 ? 32600 : 32700) + zone;
    const a = 6378137.0, e2 = 0.00669437999014, k0 = 0.9996;
    const rad = Math.PI / 180, phi = lat * rad, lam = lon * rad;
    const lam0 = ((zone - 1) * 6 - 180 + 3) * rad;
    const sinP = Math.sin(phi), cosP = Math.cos(phi), tanP = Math.tan(phi);
    const ep2 = e2 / (1 - e2);
    const N = a / Math.sqrt(1 - e2 * sinP * sinP);
    const T = tanP * tanP, C = ep2 * cosP * cosP, A = cosP * (lam - lam0);
    const M = a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 * e2 * e2 / 256) * phi
      - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * e2 * e2 * e2 / 1024) * Math.sin(2 * phi)
      + (15 * e2 * e2 / 256 + 45 * e2 * e2 * e2 / 1024) * Math.sin(4 * phi)
      - (35 * e2 * e2 * e2 / 3072) * Math.sin(6 * phi));
    const easting = k0 * N * (A + (1 - T + C) * Math.pow(A, 3) / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * Math.pow(A, 5) / 120) + 500000.0;
    let northing = k0 * (M + N * tanP * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4) / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * Math.pow(A, 6) / 720));
    if (lat < 0) northing += 10000000.0;
    return { zone, hemi, epsg, easting: +easting.toFixed(3), northing: +northing.toFixed(3) };
  }


  // FULL IFC4X3_ADD2 GENERATOR WITH 3D EXTRUDED GEOMETRY, OPENINGS/VOIDS, MATERIALS & Qto_* BASE QUANTITIES!
  // Regole temporanee. I calcoli del progetto e le istantanee firmate non vengono modificati.
  function group10(o){
    if(o.kind==="window")return "window";
    if(o.kind==="door"&&!o.isEntrance&&o.doorType!=="basculante")return "door";
    return "";
  }
  function apply10(op,profiles){
    const group=group10(op),p=group&&profiles?.[group];
    if(!p)return op;
    const c={...op,uwDeclared:p.u,commonType10:p.label,source10:p.source};
    if(p.ref){
      const o=p.ref;
      if(group==="window")Object.assign(c,{frameMat:o.frameMat||"pvc",glassType:o.glassType||"doppio",hasShutterBox:!!o.hasShutterBox,shutterBoxType:o.hasShutterBox?o.shutterBoxType||"sporgente":undefined,openMode:o.openMode||"battente",leaves:o.leaves||2,isFixed:!!o.isFixed});
      else Object.assign(c,{doorType:o.doorType||"battente",leaves:o.leaves||1});
    }
    return c;
  }
  const sources10={};
  function configure10(){
    const floors=ProjectStore.getAllFloorsData();
    for(const group of ["window","door"]){
      const s=document.getElementById(group+"Type10"),field=document.getElementById(group+"U10");
      const list=sources10[group]=[];
      for(const f of floors)for(const o of f.openings||[]){
        if(group10(o)!==group)continue;
        const u=Utils.estimateOpeningUw(o).uw;
        const descr=group==="window"?[o.frameMat||"pvc",o.glassType||"doppio",o.hasShutterBox?"cassonetto":"senza cassonetto",o.openMode||"battente"].join(" · "):o.doorType||"battente";
        list.push({ref:o,label:[f.code||f.name,o.code,descr].filter(Boolean).join(" · "),u});
      }
      s.replaceChildren(new Option(list.length?"Individuali ("+list.length+")":"Nessun elemento",""),...list.map((p,i)=>new Option(p.label,String(i))));
      s.disabled=!list.length;field.disabled=!list.length;field.value="";
      s.onchange=()=>{field.value=list[s.value]?String(list[s.value].u).replace(".",","):""};
    }
  }
  function read10(){
    if(typeof document==="undefined"||!document.querySelector?.("#modalExport.open #ifcSet20:not([hidden])"))return null;
    const out={};
    for(const g of ["window","door"]){
      const r=sources10[g]?.[document.getElementById(g+"Type10").value],raw=document.getElementById(g+"U10").value.trim();
      if(!raw&&!r)continue;
      const n=raw?Number(raw.replace(",",".")):r.u;
      if((raw&&!/^\d*([.,]\d+)?$/.test(raw))||!Number.isFinite(n)||n<.01)throw Error("Inserisci una trasmittanza positiva in W/(m²K)");
      out[g]={ref:r?.ref,label:r?.label||"Solo trasmittanza",u:n,source:r&&n===r.u?"Valore del campione - "+Utils.estimateOpeningUw(r.ref).source:"Valore inserito per export"};
    }
    return Object.keys(out).length?out:null;
  }
  function commonSet10(op,key,fill,add,dGuid,owner){
    if(!op.commonType10)return;
    const props=[["Campione",op.commonType10],["OrigineU",op.source10],["Apertura",op.kind==="door"?op.doorType:op.openMode],["Ante",op.leaves],["Telaio",op.frameMat],["Vetro",op.glassType],["Cassonetto",op.hasShutterBox?op.shutterBoxType:null]].filter(x=>x[1]!=null).map(([k,v])=>add(`IFCPROPERTYSINGLEVALUE(${ifcStr(k)},$,IFCTEXT(${ifcStr(String(v))}),$)`));
    const ps=add(`IFCPROPERTYSET('${dGuid("pr10:"+key)}',${owner},${ifcStr("OpenRilievo_TipoComune")},$,(${props.join(",")}))`);
    add(`IFCRELDEFINESBYPROPERTIES('${dGuid("rp10:"+key)}',${owner},$,$,(${fill}),${ps})`);
  }
  let pending10=null;
  function buildIFC4X3String(extended=false,profiles10=null) {
    const st = ProjectStore.state;
    const allFloors = ProjectStore.getAllFloorsData ? ProjectStore.getAllFloorsData() : [{
      id: "fl_0", globalId: Security.deterministicIfcGuid("fl_0"), code: "PT", name: "Piano Terra", elevation: 0, height: st.roomHeight || 2.70,
      walls: st.walls, columns: st.columns || [], stairs: st.stairs || [], rooms: st.rooms || [], openings: st.openings || [], electrical: st.electrical || [], furniture: st.furniture || []
    }];
    let eid = 1;
    const lines = [], add = e => { const id = eid++; lines.push(`#${id}=${e};`); return `#${id}`; };
    const usedGuids = new Set();
    const projSeed = `${st.projectId || "proj"}:${st.projectGuid || "pg"}:v147`;
    let dSeq = 0;
    const dGuid = (key) => {
      let g = Security.deterministicIfcGuid(`${projSeed}:${key}`);
      while (usedGuids.has(g)) g = Security.deterministicIfcGuid(`${projSeed}:${key}:${++dSeq}`);
      usedGuids.add(g);
      return g;
    };
    const ensureGuid = (raw, key) => {
      if (Security.isValidIfcGuid(raw) && !usedGuids.has(raw)) { usedGuids.add(raw); return raw; }
      return dGuid(key);
    };
    const stampMs = Number(st.updatedAt) > 0 ? Number(st.updatedAt) : 1764892800000;
    const stampSec = Math.floor(stampMs / 1000);
    const stampIso = new Date(stampMs).toISOString().slice(0, 19);

    // Header & Context (EXPRESS IfcOwnerHistory.CorrectChangeAction compliant: .NOCHANGE. when LastModifiedDate is $)
    const modelAuthorRaw = (st.modelAuthor && st.modelAuthor.trim()) ? st.modelAuthor.trim() : "Tecnico Rilevatore (non specificato)";
    const modelOrgRaw = (st.modelOrg && st.modelOrg.trim()) ? st.modelOrg.trim() : "Organizzazione non specificata";
    const authorParts = modelAuthorRaw.split(/\s+/);
    const authorGiven = authorParts.length > 1 ? authorParts.slice(0, -1).join(" ") : "$";
    const authorFamily = authorParts[authorParts.length - 1] || modelAuthorRaw;
    const devOrg = add(`IFCORGANIZATION($,${ifcStr("OpenRilievo BIM (sviluppatore: P. Marchione - EUPL-1.2)")},$,$,$)`);
    const authorOrg = add(`IFCORGANIZATION($,${ifcStr(modelOrgRaw)},$,$,$)`);
    const person = add(`IFCPERSON($,${ifcStr(authorFamily)},${authorGiven === "$" ? "$" : ifcStr(authorGiven)},$,$,$,$,$)`);
    const pOrg = add(`IFCPERSONANDORGANIZATION(${person},${authorOrg},$)`);
    const app = add(`IFCAPPLICATION(${devOrg},${ifcStr(APP_VERSION_TAG)},${ifcStr("OpenRilievo BIM")},${ifcStr("ORBIM")})`);
    const owner = add(`IFCOWNERHISTORY(${pOrg},${app},$,.NOCHANGE.,$,$,$,${stampSec})`);

    const pt0 = add(`IFCCARTESIANPOINT((0.,0.,0.))`);
    const dirZ = add(`IFCDIRECTION((0.,0.,1.))`);
    const dirX = add(`IFCDIRECTION((1.,0.,0.))`);
    const axis0 = add(`IFCAXIS2PLACEMENT3D(${pt0},${dirZ},${dirX})`);
    const nRad = ((st.northDeg || 0) * Math.PI) / 180;
    const trueNorthDir = add(`IFCDIRECTION((${fNum(Math.sin(nRad))},${fNum(Math.cos(nRad))}))`);
    const ctx3D = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,${ifcStr("Model")},3,1.E-05,${axis0},${trueNorthDir})`);
    const subBody = add(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT(${ifcStr("Body")},${ifcStr("Model")},*,*,*,*,${ctx3D},$,.MODEL_VIEW.,$)`);

    const uLen = add(`IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)`);
    const uArea = add(`IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)`);
    const uVol = add(`IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)`);
    const uAng = add(`IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)`);
    const unitAssign = add(`IFCUNITASSIGNMENT((${uLen},${uArea},${uVol},${uAng}))`);
    const siteObj = st.site || {};
    const geoKnown = [siteObj.lat,siteObj.lon,siteObj.alt].every(Number.isFinite);
    if (geoKnown) {
    const utm = latLonToUtmWgs84(siteObj.lat, siteObj.lon);
    const projCrs = add(`IFCPROJECTEDCRS(${ifcStr("EPSG:" + utm.epsg)},${ifcStr("WGS 84 / UTM zone " + utm.zone + utm.hemi)},$,$,${ifcStr("Transverse Mercator")},${ifcStr(utm.zone + utm.hemi)},${uLen})`);
    add(`IFCMAPCONVERSION(${ctx3D},${projCrs},${fNum(utm.easting)},${fNum(utm.northing)},${fNum(siteObj.alt)},${fNum(Math.cos(-nRad))},${fNum(Math.sin(-nRad))},1.)`);
    }

    const proj = add(`IFCPROJECT('${ensureGuid(st.projectGuid, "project")}',${owner},${ifcStr(st.name)},$,$,$,$,(${ctx3D}),${unitAssign})`);

    // Complete Spatial Hierarchy: IfcProject -> IfcSite -> IfcBuilding -> [IfcBuildingStorey...]
    const sitePl = add(`IFCLOCALPLACEMENT($,${axis0})`);
    const toDMS = (deg) => { const sg = deg < 0 ? -1 : 1, a = Math.abs(deg); let d = Math.floor(a), m = Math.floor((a-d)*60), s = Math.round(((a-d)*60-m)*60); if (s >= 60) { s = 0; m++; } if (m >= 60) { m = 0; d++; } return `(${sg*d},${sg*m},${sg*s})`; };
    const site = add(`IFCSITE('${ensureGuid(st.siteGuid, "site")}',${owner},${ifcStr(siteObj.comune || "Sito Rilievo")},${ifcStr("Zona " + (siteObj.zona||"ND") + " - " + (siteObj.gg??"ND") + " GG")},$,${sitePl},$,$,.ELEMENT.,${geoKnown ? toDMS(siteObj.lat) : "$"},${geoKnown ? toDMS(siteObj.lon) : "$"},${geoKnown ? fNum(siteObj.alt) : "$"},$,$)`);
    const bldgPl = add(`IFCLOCALPLACEMENT(${sitePl},${axis0})`);
    const bldg = add(`IFCBUILDING('${ensureGuid(st.buildingGuid, "building")}',${owner},${ifcStr(st.name)},$,$,${bldgPl},$,$,.ELEMENT.,$,$,$)`);

    add(`IFCRELAGGREGATES('${dGuid("agg:proj:site")}',${owner},$,$,${proj},(${site}))`);
    add(`IFCRELAGGREGATES('${dGuid("agg:site:bldg")}',${owner},$,$,${site},(${bldg}))`);

    // Italian Technical Classification System (UNI 8290-1 — indicative reference codes, editable)
    const uniCls = add(`IFCCLASSIFICATION(${ifcStr("UNI")},${ifcStr("8290-1:1981")},$,${ifcStr("Classificazione Tecnologica UNI 8290-1 (riferimento indicativo)")},${ifcStr("Edilizia residenziale - Sistema tecnologico")},$,$)`);
    const clsRefCache = {}, clsGroups = {};
    const bindClassification = (code, title, elemRef) => {
      if (!clsRefCache[code]) {
        clsRefCache[code] = add(`IFCCLASSIFICATIONREFERENCE($,${ifcStr(code)},${ifcStr(title)},${uniCls},$,$)`);
      }
      if (!clsGroups[code]) clsGroups[code] = [];
      clsGroups[code].push(elemRef);
    };

    const makePlacement = (parentPl, x, y, z, ux = 1, uy = 0) => {
      const p = add(`IFCCARTESIANPOINT((${fNum(x)},${fNum(y)},${fNum(z)}))`);
      const d = add(`IFCDIRECTION((${fNum(ux)},${fNum(uy)},0.))`);
      const ax = add(`IFCAXIS2PLACEMENT3D(${p},${dirZ},${d})`);
      return add(`IFCLOCALPLACEMENT(${parentPl},${ax})`);
    };
    // Closed tessellated prism. Both end rings share vertices with the side faces.
    const prism=(ring,dz,z=0,asItem=false)=>{
      const n=ring.length;
      const area=ring.reduce((a,p,i)=>{const q=ring[(i+1)%n];return a+p.x*q.y-q.x*p.y},0);
      if(n<3||!Number.isFinite(area)||Math.abs(area)<1e-10||!(dz>0))throw Error("Prisma IFC degenere");
      if(area<0)ring=ring.slice().reverse();
      const points=[z,z+dz].flatMap(h=>ring.map(p=>"("+[p.x,p.y,h].map(v=>fNum(v)).join(",")+")"));
      const coords=add("IFCCARTESIANPOINTLIST3D(("+points.join(",")+"),$)");
      const face=ids=>add("IFCINDEXEDPOLYGONALFACE(("+ids.join(",")+"))");
      const ids=ring.map((_,i)=>i+1);
      const faces=[face([...ids].reverse()),face(ids.map(i=>i+n)),...ids.map(i=>{const j=i%n+1;return face([i,j,j+n,i+n]);})];
      const shell=add("IFCPOLYGONALFACESET("+coords+",.T.,("+faces.join(",")+"),$)");
      if(asItem)return shell;
      const body=add("IFCSHAPEREPRESENTATION("+subBody+",'Body','Tessellation',("+shell+"))");
      return add("IFCPRODUCTDEFINITIONSHAPE($,$,("+body+"))");
    };
    const makeRectExtrusion = (sx, sy, dz, cx = 0, cy = 0) => {
      if(!extended)return prism([[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>({x:cx+x*sx/2,y:cy+y*sy/2})),dz);
      const cp = add(`IFCCARTESIANPOINT((${fNum(cx)},${fNum(cy)}))`);
      const ax2d = add(`IFCAXIS2PLACEMENT2D(${cp},$)`);
      const prof = add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${ax2d},${fNum(sx)},${fNum(sy)})`);
      const solid = add(`IFCEXTRUDEDAREASOLID(${prof},${axis0},${dirZ},${fNum(dz)})`);
      const shape = add(`IFCSHAPEREPRESENTATION(${subBody},${ifcStr("Body")},${ifcStr("SweptSolid")},(${solid}))`);
      return add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${shape}))`);
    };
    const makePolyExtrusion = (polyPtsRaw, dz, zBase = 0) => {
      const dedup = [];
      for (const pt of polyPtsRaw) {
        if (!dedup.length || Math.hypot(pt.x - dedup[dedup.length - 1].x, pt.y - dedup[dedup.length - 1].y) > 1e-4) dedup.push(pt);
      }
      if (dedup.length > 1 && Math.hypot(dedup[0].x - dedup[dedup.length - 1].x, dedup[0].y - dedup[dedup.length - 1].y) <= 1e-4) dedup.pop();
      if(!extended)return prism(dedup,dz,zBase);
      const pts = dedup.map(pt => add(`IFCCARTESIANPOINT((${fNum(pt.x)},${fNum(pt.y)}))`));
      pts.push(pts[0]);
      const pline = add(`IFCPOLYLINE((${pts.join(",")}))`);
      const prof = add(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${pline})`);
      const baseAx = zBase !== 0 ? add(`IFCAXIS2PLACEMENT3D(${add(`IFCCARTESIANPOINT((0.,0.,${fNum(zBase)}))`)},${dirZ},${dirX})`) : axis0;
      const solid = add(`IFCEXTRUDEDAREASOLID(${prof},${baseAx},${dirZ},${fNum(dz)})`);
      const shape = add(`IFCSHAPEREPRESENTATION(${subBody},${ifcStr("Body")},${ifcStr("SweptSolid")},(${solid}))`);
      return add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${shape}))`);
    };
    const makeCircleExtrusion = (rad, dz) => {
      if(!extended)return prism(Array.from({length:64},(_,i)=>({x:rad*Math.cos(i*Math.PI/32),y:rad*Math.sin(i*Math.PI/32)})),dz);
      const ax2d = add(`IFCAXIS2PLACEMENT2D(${add(`IFCCARTESIANPOINT((0.,0.))`)},$)`);
      const prof = add(`IFCCIRCLEPROFILEDEF(.AREA.,$,${ax2d},${fNum(rad)})`);
      const solid = add(`IFCEXTRUDEDAREASOLID(${prof},${axis0},${dirZ},${fNum(dz)})`);
      const shape = add(`IFCSHAPEREPRESENTATION(${subBody},${ifcStr("Body")},${ifcStr("SweptSolid")},(${solid}))`);
      return add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${shape}))`);
    };
    const attachQto = (elemRef, qtoName, qList, keyPrefix) => {
      if (!qList.length) return;
      const qset = add(`IFCELEMENTQUANTITY('${dGuid("qto:" + keyPrefix + ":" + qtoName)}',${owner},${ifcStr(qtoName)},$,${ifcStr("BaseQuantities")},(${qList.join(",")}))`);
      add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relqto:" + keyPrefix + ":" + qtoName)}',${owner},$,$,(${elemRef}),${qset})`);
    };

    // Materials & Multi-Layer Stratigraphy (conventional reference packages explicitly labeled)
    const matCache = Object.create(null), matGroups = Object.create(null);
    const getMaterial = (label) => {
      if (!matCache[label]) matCache[label] = add(`IFCMATERIAL(${ifcStr(label)},$,$)`);
      return matCache[label];
    };
    const bindMaterial = (label, elemRef) => {
      if (!matGroups[label]) matGroups[label] = [];
      matGroups[label].push(elemRef);
    };
    const layerSetUsageCache = {}, layerSetGroups = {};
    const bindLayerSetUsage = (key, setName, layersSpec, axisDir, offsetRef, elemRef, sense=".POSITIVE.") => {
      if (!layerSetUsageCache[key]) {
        const lRefs = layersSpec.map(([mName, th, cat]) =>
          add(`IFCMATERIALLAYER(${getMaterial(mName)},${fNum(th)},.F.,${ifcStr(mName)},$,${ifcStr(cat)},$)`)
        );
        const lSet = add(`IFCMATERIALLAYERSET((${lRefs.join(",")}),${ifcStr(setName)},$)`);
        layerSetUsageCache[key] = !extended ? lSet : add(`IFCMATERIALLAYERSETUSAGE(${lSet},${axisDir},${sense},${fNum(offsetRef)},$)`);
      }
      if (!layerSetGroups[key]) layerSetGroups[key] = [];
      layerSetGroups[key].push(elemRef);
    };

    const polyOverlap2D = (polyA, polyB) => {
      if (!polyA || polyA.length < 3 || !polyB || polyB.length < 3) return false;
      const mA = Utils.polygonMetrics(polyA), mB = Utils.polygonMetrics(polyB);
      if (Utils.pointInPoly(mA.cx, mA.cy, polyB) || Utils.pointInPoly(mB.cx, mB.cy, polyA)) return true;
      for (const pt of polyA) { if (Utils.pointInPoly(pt.x, pt.y, polyB)) return true; }
      for (const pt of polyB) { if (Utils.pointInPoly(pt.x, pt.y, polyA)) return true; }
      return false;
    };

    const storeyRefs = [];
    const storeyMeta = [];
    const ALLOWED_MEP_CLASSES = new Set([
      "IFCSWITCHINGDEVICE","IFCDISTRIBUTIONBOARD","IFCSPACEHEATER","IFCUNITARYEQUIPMENT",
      "IFCBOILER","IFCLIGHTFIXTURE","IFCOUTLET","IFCFIRESUPPRESSIONTERMINAL","IFCALARM","IFCSENSOR"
    ]);

    let prevFloorSpaces = [];

    for (let flIdx = 0; flIdx < allFloors.length; flIdx++) {
      const fl = allFloors[flIdx];
      const isTopFloor = flIdx === allFloors.length - 1;
      const flElev = Number(fl.elevation) || 0;
      const flH = Number(fl.height) || st.roomHeight || 2.70;
      const storeyPl = makePlacement(bldgPl, 0, 0, flElev, 1, 0);
      const storey = add(`IFCBUILDINGSTOREY('${ensureGuid(fl.globalId, "storey:" + fl.id)}',${owner},${ifcStr(fl.name || "Piano Terra")},$,$,${storeyPl},$,$,.ELEMENT.,$)`);
      storeyRefs.push(storey);

      const flWalls = fl.walls || [];
      const flOps = fl.openings || [];
      const flCols = fl.columns || [];
      const flStairs = fl.stairs || [];
      const flElec = fl.electrical || [];
      const flFurn = fl.furniture || [];
      const flRooms = fl.rooms || [];
      const contained = [];
      const wallRefMap = new Map();
      const openingFillMap = new Map();
      storeyMeta.push({ storey, storeyPl, contained, fl, flElev, flH });

      // 1. WALLS & PARAPETS + OPENINGS/VOIDS + DOORS/WINDOWS
      flWalls.forEach((w, idx) => {
        const v = Utils.wallVec(w), wOff = Utils.getWallOffsets(w);
        const wPl = makePlacement(storeyPl, w.x1, w.y1, 0, v.ux, v.uy);
        const wRep = makeRectExtrusion(v.len, w.thickness, w.height, v.len / 2, wOff.dMid);
        const wName = w.wallCode ? `Parete ${w.wallCode}` : `Parete ${idx + 1}`;
        const uInfo = Utils.estimateWallUValue(w);
        const grossArea = v.len * w.height;
        const wallOps = flOps.filter(o => o.hostWallId === w.id);
        const dedArea = wallOps.reduce((s, o) => s + o.width * o.height, 0);
        const netArea = Math.max(0, grossArea - dedArea);
        const wKey = `fl${flIdx}:w:${w.id}`;

        if (w.wallType === "parapet") {
          const rRef = add(`IFCRAILING('${ensureGuid(w.globalId, wKey)}',${owner},${ifcStr(wName)},${ifcStr(w.stratigraphy || "Parapetto")},$,${wPl},${wRep},${ifcStr(w.id)},.BALUSTRADE.)`);
          bindMaterial("Parapetto / Ringhiera (convenzionale)", rRef);
          bindClassification("2.1.4", "Chiusure verticali - Parapetti", rRef);
          contained.push(rRef);
          return;
        }
        const isPart = w.wallType === "partition";
        const wSem = Utils.getWallThermalSemantic(w);
        const wTypeEnum = isPart ? ".PARTITIONING." : ".SOLIDWALL.";
        const wRef = add(`IFCWALL('${ensureGuid(w.globalId, wKey)}',${owner},${ifcStr(wName)},${ifcStr(w.stratigraphy || "")},$,${wPl},${wRep},${ifcStr(w.id)},${wTypeEnum})`);
        wallRefMap.set(w.id, { ref: wRef, wall: w });
        const pExt = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("IsExternal")},$,IFCBOOLEAN(${wSem.isExternal ? ".T." : ".F."}),$)`);
        const pU = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThermalTransmittance")},$,IFCTHERMALTRANSMITTANCEMEASURE(${fNum(uInfo.u)}),$)`);
        add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:" + wKey)}',${owner},$,$,(${wRef}),${add(`IFCPROPERTYSET('${dGuid("pset:" + wKey)}',${owner},${ifcStr("Pset_WallCommon")},$,(${pExt},${pU}))`)})`);
        if (w.wallType === "boundary" || w.thicknessKnown === false || w.thicknessSource === "assumed") {
          const bProps = [
            add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThermalBoundaryCondition")},$,IFCLABEL(${ifcStr(wSem.boundaryCondition.toUpperCase())}),$)`),
            add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThicknessKnown")},$,IFCBOOLEAN(${w.thicknessKnown === true ? ".T." : ".F."}),$)`),
            add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThicknessSource")},$,IFCLABEL(${ifcStr(w.thicknessSource || (w.thicknessKnown ? "observed" : "assumed"))}),$)`),
            add(`IFCPROPERTYSINGLEVALUE(${ifcStr("TransmittanceSource")},$,IFCLABEL(${ifcStr(uInfo.source || "assumed")}),$)`)
          ];
          add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:bnd:" + wKey)}',${owner},$,$,(${wRef}),${add(`IFCPROPERTYSET('${dGuid("pset:bnd:" + wKey)}',${owner},${ifcStr("OpenRilievo_Boundary")},$,(${bProps.join(",")}))`)})`);
        }
        contained.push(wRef);

        const thTotal = Math.max(0.06, Number(w.thickness) || (isPart ? 0.10 : 0.30));
        const thPlast = isPart ? 0.01 : 0.015;
        const thCore = Math.max(0.04, +(thTotal - thPlast * 2).toFixed(3));
        const lsKey = `${isPart ? "PART" : "EXT"}_${Math.round(thTotal * 100)}_${w.innerSide}_${wOff.ref}`;
        const lsName = isPart ? `Stratigrafia Convenzionale Tramezzo ${Math.round(thTotal*100)}cm` : `Stratigrafia Convenzionale Muratura ${Math.round(thTotal*100)}cm`;
        const coreMat = isPart ? "Laterizio forato tramezzo (conv.)" : "Muratura tamponamento (conv.)";
        if(w.layers?.length){
          const total=w.layers.reduce((n,x)=>n+Number(x.thickness),0);
          const spec=w.layers.map(x=>[x.name,Number(x.thickness),"Strato"]);
          bindLayerSetUsage("survey_"+wKey,"Interno verso esterno · "+(w.wallCode||w.id),spec,
            ".AXIS2.",wOff.dIn,wRef,wOff.sIn===1?".NEGATIVE.":".POSITIVE.");
          const values={Origine:w.layerSource||"Utente",OrigineU:uInfo.source||"ND",Geometria_mm:Math.round(w.thickness*1000),Strati_mm:Math.round(total*1000),Scarto_mm:Math.round((w.thickness-total)*1000)};
          w.layers.forEach((l,i)=>{values["Strato_"+(i+1)]=l.name+" | lambda "+l.lambda+" W/(m K) | mu "+(l.mu??"ND")+" | rho "+(l.density??"ND")+" kg/m3";});
          attachSurvey(wRef,wKey+":layers","OpenRilievo_Stratigrafia",values);
        } else bindLayerSetUsage(lsKey, lsName, [
          ["Intonaco interno (conv.)", thPlast, "Finish"],
          [coreMat, thCore, "Core"],
          [isPart ? "Intonaco interno (conv.)" : "Intonaco esterno (conv.)", thPlast, "Finish"]
        ], ".AXIS2.", wOff.dMid, wRef);
        bindClassification(isPart ? "3.1.1" : "2.1.1", isPart ? "Partizioni interne verticali" : "Chiusure verticali opache", wRef);

        attachQto(wRef, "Qto_WallBaseQuantities", [
          add(`IFCQUANTITYLENGTH(${ifcStr("Length")},$,$,${fNum(v.len)},$)`),
          add(`IFCQUANTITYLENGTH(${ifcStr("Width")},$,$,${fNum(w.thickness)},$)`),
          add(`IFCQUANTITYLENGTH(${ifcStr("Height")},$,$,${fNum(w.height)},$)`),
          add(`IFCQUANTITYAREA(${ifcStr("GrossFootPrintArea")},$,$,${fNum(v.len * w.thickness)},$)`),
          add(`IFCQUANTITYAREA(${ifcStr("GrossSideArea")},$,$,${fNum(grossArea)},$)`),
          add(`IFCQUANTITYAREA(${ifcStr("NetSideArea")},$,$,${fNum(netArea)},$)`),
          add(`IFCQUANTITYVOLUME(${ifcStr("GrossVolume")},$,$,${fNum(grossArea * w.thickness)},$)`),
          add(`IFCQUANTITYVOLUME(${ifcStr("NetVolume")},$,$,${fNum(netArea * w.thickness)},$)`)
        ], wKey);

        for (const original10 of wallOps) {
          const op=apply10(original10,profiles10);
          const opKey = `fl${flIdx}:op:${op.id}`;
          const opCenterLocalX = op.distanceFromStart + op.width / 2;
          const opCenterLocalY = wOff.dMid;
          const opPl = makePlacement(wPl, opCenterLocalX, opCenterLocalY, op.zElevation, 1, 0);
          const opRep = makeRectExtrusion(op.width, w.thickness + 0.04, op.height, 0, 0);
          const opVoid = add(`IFCOPENINGELEMENT('${ensureGuid(op.voidGlobalId, opKey + ":void")}',${owner},${ifcStr("Vano_" + op.code)},$,$,${opPl},${opRep},${ifcStr("OP_" + op.code)},.OPENING.)`);
          add(`IFCRELVOIDSELEMENT('${dGuid("voidrel:" + opKey)}',${owner},$,$,${wRef},${opVoid})`);

          if (op.kind !== "aperture") {
            const fillPl = makePlacement(opPl, 0, 0, 0, 1, 0);
            const leafTh = op.kind === "door" ? 0.045 : 0.06;
            const fillRep = makeRectExtrusion(op.width, leafTh, op.height, 0, 0);
            const uwInfo = Utils.estimateOpeningUw(op);
            let fillRef = null;
            if (op.kind === "door") {
              const opEnum = op.doorType==="basculante"?".NOTDEFINED.":op.doorType === "scorrevole" ? ".SLIDING_TO_LEFT." : (op.swingDir === "DX" ? ".SINGLE_SWING_RIGHT." : ".SINGLE_SWING_LEFT.");
              fillRef = add(`IFCDOOR('${ensureGuid(op.globalId, opKey)}',${owner},${ifcStr(op.code)},${ifcStr("Porta")},$,${fillPl},${fillRep},${ifcStr(op.code)},${fNum(op.height)},${fNum(op.width)},.DOOR.,${opEnum},$)`);
              const pUwD = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThermalTransmittance")},$,IFCTHERMALTRANSMITTANCEMEASURE(${fNum(uwInfo.uw)}),$)`);
              const pExtD = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("IsExternal")},$,IFCBOOLEAN(${isPart?".F.":".T."}),$)`);
              add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:" + opKey)}',${owner},$,$,(${fillRef}),${add(`IFCPROPERTYSET('${dGuid("pset:" + opKey)}',${owner},${ifcStr("Pset_DoorCommon")},$,(${pExtD},${pUwD}))`)})`);
              attachQto(fillRef, "Qto_DoorBaseQuantities", [
                add(`IFCQUANTITYLENGTH(${ifcStr("Width")},$,$,${fNum(op.width)},$)`),
                add(`IFCQUANTITYLENGTH(${ifcStr("Height")},$,$,${fNum(op.height)},$)`),
                add(`IFCQUANTITYAREA(${ifcStr("Area")},$,$,${fNum(op.width * op.height)},$)`)
              ], opKey);
              bindMaterial("Legno / Infisso Porta (conv.)", fillRef);
              bindClassification(isPart ? "3.1.2" : "2.1.2", isPart ? "Infissi interni - Porte" : "Chiusure verticali - Porte esterne", fillRef);
            } else {
              const winPart = op.leaves === 1 ? ".SINGLE_PANEL." : op.leaves === 2 ? ".DOUBLE_PANEL_VERTICAL." : ".NOTDEFINED.";
              fillRef = add(`IFCWINDOW('${ensureGuid(op.globalId, opKey)}',${owner},${ifcStr(op.code)},${ifcStr((op.kind==="french_door"?"Porta-Finestra":"Finestra") + (op.leaves ? " - Ante: " + op.leaves : ""))},$,${fillPl},${fillRep},${ifcStr(op.code)},${fNum(op.height)},${fNum(op.width)},.WINDOW.,${winPart},$)`);
              const pUw = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThermalTransmittance")},$,IFCTHERMALTRANSMITTANCEMEASURE(${fNum(uwInfo.uw)}),$)`);
              const pExtW = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("IsExternal")},$,IFCBOOLEAN(.T.),$)`);
              add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:" + opKey)}',${owner},$,$,(${fillRef}),${add(`IFCPROPERTYSET('${dGuid("pset:" + opKey)}',${owner},${ifcStr("Pset_WindowCommon")},$,(${pExtW},${pUw}))`)})`);
              const wCustomProps = [];
              if (op.frameMat) wCustomProps.push(add(`IFCPROPERTYSINGLEVALUE(${ifcStr("FrameMaterial")},$,IFCLABEL(${ifcStr(op.frameMat.toUpperCase())}),$)`));
              if (op.glassType) wCustomProps.push(add(`IFCPROPERTYSINGLEVALUE(${ifcStr("GlazingType")},$,IFCLABEL(${ifcStr(op.glassType)}),$)`));
              if (op.hasShutterBox) wCustomProps.push(add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ShutterBoxType")},$,IFCLABEL(${ifcStr(op.shutterBoxType || "sporgente")}),$)`));
              if (wCustomProps.length) {
                add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relpw:" + opKey)}',${owner},$,$,(${fillRef}),${add(`IFCPROPERTYSET('${dGuid("psetw:" + opKey)}',${owner},${ifcStr("OR_WindowThermalSpec")},$,(${wCustomProps.join(",")}))`)})`);
              }
              attachQto(fillRef, "Qto_WindowBaseQuantities", [
                add(`IFCQUANTITYLENGTH(${ifcStr("Width")},$,$,${fNum(op.width)},$)`),
                add(`IFCQUANTITYLENGTH(${ifcStr("Height")},$,$,${fNum(op.height)},$)`),
                add(`IFCQUANTITYAREA(${ifcStr("Area")},$,$,${fNum(op.width * op.height)},$)`)
              ], opKey);
              bindMaterial("Vetrocamera / Telaio Infisso (conv.)", fillRef);
              bindClassification("2.1.2", "Chiusure verticali - Infissi esterni trasparenti", fillRef);
            }
            add(`IFCRELFILLSELEMENT('${dGuid("fillrel:" + opKey)}',${owner},$,$,${opVoid},${fillRef})`);
            commonSet10(op,opKey,fillRef,add,dGuid,owner);
            openingFillMap.set(op.id, { ref: fillRef, op, wall: w });
            contained.push(fillRef);
          }
        }
      });

      // 2. COLUMNS & STAIRS
      for (const c of flCols) {
        const cKey = `fl${flIdx}:col:${c.id}`;
        const rad = (c.rotDeg || 0) * Math.PI / 180;
        const cPl = makePlacement(storeyPl, c.x, c.y, 0, Math.cos(rad), Math.sin(rad));
        const cRep = c.kind === "column_round" ? makeCircleExtrusion(c.L / 2, c.H) : makeRectExtrusion(c.L, c.P, c.H, 0, 0);
        const cRef = add(`IFCCOLUMN('${ensureGuid(c.globalId, cKey)}',${owner},${ifcStr(c.label)},${ifcStr(c.kind)},$,${cPl},${cRep},${ifcStr(c.id)},.COLUMN.)`);
        const areaSec = c.kind === "column_round" ? Math.PI * Math.pow(c.L / 2, 2) : c.L * c.P;
        attachQto(cRef, "Qto_ColumnBaseQuantities", [
          add(`IFCQUANTITYLENGTH(${ifcStr("Length")},$,$,${fNum(c.H)},$)`),
          add(`IFCQUANTITYAREA(${ifcStr("CrossSectionArea")},$,$,${fNum(areaSec)},$)`),
          add(`IFCQUANTITYVOLUME(${ifcStr("GrossVolume")},$,$,${fNum(areaSec * c.H)},$)`)
        ], cKey);
        bindMaterial("Calcestruzzo Armato (conv.)", cRef);
        bindClassification("1.2.1", "Strutture di elevazione verticali", cRef);
        contained.push(cRef);
      }
      for (const sr of flStairs) {
        const sKey = `fl${flIdx}:st:${sr.id}`;
        const rad = (sr.rotDeg || 0) * Math.PI / 180;
        const sPl = makePlacement(storeyPl, sr.x, sr.y, 0, Math.cos(rad), Math.sin(rad));
        const liftStops=sr.kind==="elevator"&&sr.liftGroup?allFloors.filter(f=>(f.stairs||[]).some(t=>t.liftGroup===sr.liftGroup&&Math.hypot(t.x-sr.x,t.y-sr.y)<.01)).sort((a,b)=>a.elevation-b.elevation):[];
        if(liftStops.length&&liftStops[0]!==fl)continue;
        let sRep;
        if(sr.kind==='stair'&&sr.config==='2_rampe_u'&&VillaTools.stairs(sr).ok){
          const {n,a,count,p1,p2}=VillaTools.stairs(sr),items=[],wide=sr.rampW,mid=sr.midLandingL||0,end=sr.endLandingL||0
          const box=(x,y,w,d,h,t)=>{
            const yy=sr.climbDir==='DX'?-y:y
            items.push(prism([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>({x:x+i*w/2,y:yy+j*d/2})),t,h-t,true))
          }
          for(let j=0;j<count;j++){
            box(-sr.L/2+(j+.5)*p1/100,(wide-sr.P)/2,p1/100,wide,(j+1)*a/100,a/100+.25*Math.hypot(1,a/p1))
            box(sr.L/2-mid-(j+.5)*p2/100,(sr.P-wide)/2,p2/100,wide,(n/2+j+1)*a/100,a/100+.25*Math.hypot(1,a/p2))
          }
          box((sr.L-mid)/2,0,mid,sr.P,sr.H/2,.25)
          if(end>0)box((end-sr.L)/2,(sr.P-wide)/2,end,wide,sr.H,.25)
          const shape=add("IFCSHAPEREPRESENTATION("+subBody+",'Body','Tessellation',("+items.join(',')+"))")
          sRep=add("IFCPRODUCTDEFINITIONSHAPE($,$,("+shape+"))")
        }else sRep=makeRectExtrusion(sr.L,sr.P,liftStops.length?liftStops.at(-1).elevation+liftStops.at(-1).height-flElev:sr.H||flH,0,0);

        if (sr.kind === "elevator") {
          const nPresent = allFloors.length;
          const servedIds = liftStops.length?liftStops.map(f=>f.id):(Array.isArray(sr.servedFloorIds) && sr.servedFloorIds.length)
            ? sr.servedFloorIds.filter(fid => allFloors.some(f => f.id === fid))
            : (sr.autoFloors !== false ? allFloors.map(f => f.id) : [fl.id]);
          const nServed = servedIds.length || Math.min(nPresent, sr.floorsCount || 1);
          const servedCodes = allFloors.filter(f => servedIds.includes(f.id)).map(f => f.code || f.name).join(",") || (fl.code || "PT");
          const eRef = add(`IFCTRANSPORTELEMENT('${ensureGuid(sr.globalId, sKey)}',${owner},${ifcStr(sr.label)},${ifcStr(`Ascensore ${nServed}/${nPresent} piani serviti`)},$,${sPl},${sRep},${ifcStr(sr.id)},.ELEVATOR.)`);
          const elProps = [
            add(`IFCPROPERTYSINGLEVALUE(${ifcStr("PresentStoreys")},$,IFCINTEGER(${nPresent}),$)`),
            add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ServedStoreys")},$,IFCINTEGER(${nServed}),$)`),
            add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ServedStoreyCodes")},$,IFCLABEL(${ifcStr(servedCodes)}),$)`),
            add(`IFCPROPERTYSINGLEVALUE(${ifcStr("AutoFloors")},$,IFCBOOLEAN(${sr.autoFloors !== false ? ".T." : ".F."}),$)`)
          ];
          add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:elev:" + sKey)}',${owner},$,$,(${eRef}),${add(`IFCPROPERTYSET('${dGuid("pset:elev:" + sKey)}',${owner},${ifcStr("OpenRilievo_Elevator")},$,(${elProps.join(",")}))`)})`);
          bindMaterial("Acciaio / Vano Ascensore", eRef);
          bindClassification("5.7", "Impianto di sollevamento - Ascensore", eRef);
          contained.push(eRef);
        } else {
          const stEnum = sr.config === "1_rampa" ? ".STRAIGHT_RUN_STAIR." : (sr.config === "2_rampe_u" ? ".HALF_TURN_STAIR." : ".QUARTER_TURN_STAIR.");
          const sRef = add(`IFCSTAIR('${ensureGuid(sr.globalId, sKey)}',${owner},${ifcStr(sr.label)},${ifcStr(sr.config)},$,${sPl},${sRep},${ifcStr(sr.id)},${stEnum})`);
          bindMaterial("Calcestruzzo / Scala (conv.)", sRef);
          bindClassification("3.2.2", "Partizioni interne inclinate - Scale", sRef);
          contained.push(sRef);
        }
      }

      // 3. MEP & FIRE SAFETY ELEMENTS (EXPRESS CorrectPredefinedType compliant: ObjectType populated when .USERDEFINED.)
      for (const el of flElec) {
        const eKey = `fl${flIdx}:el:${el.id}`;
        const hostW = el.hostWallId ? flWalls.find(x => x.id === el.hostWallId) : null;
        let ex = el.x || 0, ey = el.y || 0, ang = 0;
        if (hostW) {
          const wv = Utils.wallVec(hostW);
          const off = Utils.getWallMountedOffset(hostW, el.side, 0.06);
          ex = hostW.x1 + wv.ux * (el.distanceFromStart || 0) + wv.nx * off;
          ey = hostW.y1 + wv.uy * (el.distanceFromStart || 0) + wv.ny * off;
          ang = wv.angle;
        }
        const L = el.L || 0.14, H = el.H || 0.10, D = el.kind === "radiator" ? 0.10 : (el.kind === "caldaia" || el.kind === "caldaia_int" || el.kind === "caldaia_est" ? 0.30 : 0.08);
        const z0 = Math.max(0, (el.zElevation || 0) - H / 2);
        const ePl = makePlacement(storeyPl, ex, ey, z0, Math.cos(ang), Math.sin(ang));
        const eRep = makeRectExtrusion(L, D, H, 0, 0);
        const rawCls0 = (el.ifcClass || "IFCDISTRIBUTIONELEMENT").toUpperCase();
        const rawCls = rawCls0 === "IFCELECTRICDISTRIBUTIONBOARD" ? "IFCDISTRIBUTIONBOARD" : rawCls0;
        const isSubtype = ALLOWED_MEP_CLASSES.has(rawCls);
        const cls = isSubtype ? rawCls : "IFCDISTRIBUTIONELEMENT";
        const ptypeRaw = el.predefinedType ? el.predefinedType.toUpperCase() : "NOTDEFINED";
        const ptype = `.${ptypeRaw}.`;
        const objTypeExpr = ptypeRaw === "USERDEFINED"
          ? ifcStr(el.extType ? `FIRE_EXTINGUISHER_${el.extType.toUpperCase()}` : (el.label || el.variant || "CUSTOM_ELEMENT"))
          : "$";
        const eRef = isSubtype
          ? add(`${cls}('${ensureGuid(el.globalId, eKey)}',${owner},${ifcStr(el.label)},${ifcStr(el.variant || el.kind)},${objTypeExpr},${ePl},${eRep},${ifcStr(el.id)},${ptype})`)
          : add(`IFCDISTRIBUTIONELEMENT('${ensureGuid(el.globalId, eKey)}',${owner},${ifcStr(el.label)},${ifcStr(el.variant || el.kind)},${objTypeExpr},${ePl},${eRep},${ifcStr(el.id)})`);
        const props = [`IFCPROPERTYSINGLEVALUE(${ifcStr("Quota_H")},$,IFCREAL(${fNum(el.zElevation || 0)}),$)`];
        if(el.kind==="outlet" && /^50[345]$/.test(el.boxType))attachSurvey(eRef,eKey,"OpenRilievo_FM",{Placca:el.boxType,Frutti:el.frutti?.join(" ")||"ND"});
        if (el.modules) props.push(`IFCPROPERTYSINGLEVALUE(${ifcStr("NumeroModuli")},$,IFCINTEGER(${el.modules}),$)`);
        if (el.elements) props.push(`IFCPROPERTYSINGLEVALUE(${ifcStr("Elementi")},$,IFCINTEGER(${el.elements}),$)`, `IFCPROPERTYSINGLEVALUE(${ifcStr("Materiale")},$,IFCLABEL(${ifcStr(el.mat || "Alluminio")}),$)`);
        if (el.install) props.push(`IFCPROPERTYSINGLEVALUE(${ifcStr("Installazione")},$,IFCLABEL(${ifcStr(el.install)}),$)`);
        if (el.kw) props.push(`IFCPROPERTYSINGLEVALUE(${ifcStr("NominalCapacity_kW")},$,IFCLABEL(${ifcStr(el.kw)}),$)`);
        if (el.radius) props.push(`IFCPROPERTYSINGLEVALUE(${ifcStr("CoverageRadius_m")},$,IFCREAL(${fNum(el.radius)}),$)`);
        const pRefs = props.map(pr => add(pr));
        add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:" + eKey)}',${owner},$,$,(${eRef}),${add(`IFCPROPERTYSET('${dGuid("pset:" + eKey)}',${owner},${ifcStr("OpenRilievo_MEP_Fire")},$,(${pRefs.join(",")}))`)})`);
        const isFire = el.layer === "SICUREZZA_ANTINCENDIO";
        bindClassification(isFire ? "5.1.1" : "4.1.1", isFire ? "Impianti sicurezza antincendio" : "Impianti di fornitura servizi MEP", eRef);
        contained.push(eRef);
      }

      function attachSurvey(ref,key,name,values){
        const list=Object.entries(values).map(([k,v])=>add(`IFCPROPERTYSINGLEVALUE(${ifcStr(k)},$,IFCLABEL(${ifcStr(String(v))}),$)`));
        const set=add(`IFCPROPERTYSET('${dGuid("survey:"+key)}',${owner},${ifcStr(name)},$,(${list.join(",")}))`);
        add(`IFCRELDEFINESBYPROPERTIES('${dGuid("surveyrel:"+key)}',${owner},$,$,(${ref}),${set})`);
      }
      // 4. FURNITURE & SANITARY
      for (const f of flFurn) {
        const fKey = `fl${flIdx}:fu:${f.id}`;
        const rad = (f.rotDeg || 0) * Math.PI / 180;
        const fPl = makePlacement(storeyPl, f.x, f.y, 0, Math.cos(rad), Math.sin(rad));
        const fH = (f.kind === "kitchen" && Array.isArray(f.modTypes) && (f.modTypes.includes("fridge") || f.modTypes.includes("oven"))) ? 2.10 : f.H;
        const fRep = makeRectExtrusion(f.L, f.P, fH, 0, 0);
        const cls = (f.ifcClass || "IFCFURNITURE").toUpperCase();
        let fRef = null;
        if (cls === "IFCSANITARYTERMINAL") {
          const ptRaw = (f.predefinedType || "NOTDEFINED").toUpperCase();
          const objTypeExpr = ptRaw === "USERDEFINED" ? ifcStr(f.label || f.kind || "SANITARY") : "$";
          fRef = add(`IFCSANITARYTERMINAL('${ensureGuid(f.globalId, fKey)}',${owner},${ifcStr(f.label)},${ifcStr(f.variant || f.kind)},${objTypeExpr},${fPl},${fRep},${ifcStr(f.id)},.${ptRaw}.)`);
          attachSurvey(fRef,fKey,"OpenRilievo_MEP",{AcquaFredda:f.cold||"ND",AcquaCalda:f.hot||"ND",Scarico:f.drain||"ND"});
          bindMaterial("Ceramica Sanitaria (conv.)", fRef);
          bindClassification("4.2.1", "Impianti idrosanitari - Apparecchi", fRef);
        } else {
          fRef = add(`IFCFURNITURE('${ensureGuid(f.globalId, fKey)}',${owner},${ifcStr(f.label)},${ifcStr(f.variant || f.kind)},$,${fPl},${fRep},${ifcStr(f.id)},.NOTDEFINED.)`);
          bindClassification("6.1.1", "Attrezzature interne - Arredi", fRef);
        }
        contained.push(fRef);
      }

      // 5. SPACES + SHARED PHYSICAL SLABS (NO VERTICAL OVERLAP BETWEEN STOREYS!) + SPACE BOUNDARIES
      const spaceRefs = [];
      const curFloorSpaces = [];
      const groundSlabTh = 0.25, roofSlabTh = 0.25;
      const prevMeta = flIdx > 0 ? storeyMeta[flIdx - 1] : null;
      const interSlabTh = prevMeta ? Math.max(0.15, +(flElev - (prevMeta.flElev + prevMeta.flH)).toFixed(3)) : groundSlabTh;

      flRooms.forEach((rm) => {
        if (!rm.poly || rm.poly.length < 3) return;
        const rKey = `fl${flIdx}:rm:${rm.id}`;
        const m = Utils.computeRoomNetArea(rm, flWalls, flCols);
        const isExt = Utils.isRoomExternal(rm);
        const hInfo = Utils.getRoomEffectiveHeight(rm, flH);
        const h = hInfo.hm;
        const vol = isExt ? 0 : +(m.netArea * h).toFixed(2);
        const matLbl = (rm.floorMat === "altro" && rm.floorMatCustom) ? rm.floorMatCustom : Textures.getMaterial(rm.floorMat).label;

        const spRep = makePolyExtrusion(rm.poly, h, 0);
        const spRef = add(`IFCSPACE('${ensureGuid(rm.globalId, rKey)}',${owner},${ifcStr(rm.code)},${ifcStr(rm.use)},$,${storeyPl},${spRep},${ifcStr(rm.use)},.ELEMENT.,.SPACE.,$)`);
        attachSurvey(spRef,rKey,"OpenRilievo_Vano",{Controsoffitto:rm.ceilingType||"Assente",Hcs_m:rm.hcs||"ND",Riscaldato:Utils.isRoomExternal(rm)?"ND":VillaTools.heated(rm,fl)?"yes":"no"});
        const pSpExt = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("IsExternal")},$,IFCBOOLEAN(${isExt ? ".T." : ".F."}),$)`);
        add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:sp:" + rKey)}',${owner},$,$,(${spRef}),${add(`IFCPROPERTYSET('${dGuid("pset:sp:" + rKey)}',${owner},${ifcStr("Pset_SpaceCommon")},$,(${pSpExt}))`)})`);
        spaceRefs.push(spRef);
        attachQto(spRef, "Qto_SpaceBaseQuantities", [
          add(`IFCQUANTITYLENGTH(${ifcStr("Height")},$,$,${fNum(h)},$)`),
          add(`IFCQUANTITYLENGTH(${ifcStr("NetPerimeter")},$,$,${fNum(m.perim)},$)`),
          add(`IFCQUANTITYAREA(${ifcStr("GrossFloorArea")},$,$,${fNum(m.grossArea)},$)`),
          add(`IFCQUANTITYAREA(${ifcStr("NetFloorArea")},$,$,${fNum(m.netArea)},$)`),
          add(`IFCQUANTITYVOLUME(${ifcStr("NetVolume")},$,$,${fNum(vol)},$)`)
        ], rKey);

        // 5a. Physical Floor / Shared Inter-Storey Slab via exact 2D polygon boolean (union/intersection/difference)
        const slabTh = flIdx === 0 ? groundSlabTh : interSlabTh;
        const coreTh = Math.max(0.08, +(slabTh - 0.07).toFixed(3));
        const flLsKey = `SLAB_FL_${Math.round(slabTh*100)}_${matLbl.replace(/\W+/g,"_")}`;
        const emitFloorPiece = (piecePoly, pieceTag, isSharedPiece, linkedLowerSpaces) => {
          const pmP = Utils.polygonMetrics(piecePoly);
          if (pmP.area < 0.01) return;
          const pKey = `${rKey}:slab:${pieceTag}`;
          const floorRep = makePolyExtrusion(piecePoly, slabTh, -slabTh);
          const slabName = isSharedPiece ? `Solaio Interpiano Condiviso ${rm.code}${pieceTag !== "0" ? " (" + pieceTag + ")" : ""}` : `Solaio Pavimento ${rm.code}${pieceTag !== "0" ? " (" + pieceTag + ")" : ""}`;
          const slabDesc = isSharedPiece
            ? `Solaio fisico condiviso interpiano ${Math.round(slabTh*100)} cm (pacchetto convenzionale ${matLbl})`
            : `Pavimento ${matLbl} + Massetto + Solaio ${Math.round(slabTh*100)} cm (pacchetto convenzionale)`;
          const flSlabRef = add(`IFCSLAB('${pieceTag === "0" ? ensureGuid(rm.slabGlobalId, pKey) : dGuid(pKey)}',${owner},${ifcStr(slabName)},${ifcStr(slabDesc)},$,${storeyPl},${floorRep},${ifcStr("SLF_" + rm.id + (pieceTag !== "0" ? "_" + pieceTag : ""))},.FLOOR.)`);
          const isSlabExt = (flIdx === 0 || isExt || !isSharedPiece);
          const pSlabExtF = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("IsExternal")},$,IFCBOOLEAN(${isSlabExt?".T.":".F."}),$)`);
          const pSlabUF = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThermalTransmittance")},$,IFCTHERMALTRANSMITTANCEMEASURE(${fNum(flIdx===0?0.95:1.15)}),$)`);
          add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:" + pKey)}',${owner},$,$,(${flSlabRef}),${add(`IFCPROPERTYSET('${dGuid("pset:" + pKey)}',${owner},${ifcStr("Pset_SlabCommon")},$,(${pSlabExtF},${pSlabUF}))`)})`);
          attachQto(flSlabRef, "Qto_SlabBaseQuantities", [
            add(`IFCQUANTITYLENGTH(${ifcStr("Width")},$,$,${fNum(slabTh)},$)`),
            add(`IFCQUANTITYLENGTH(${ifcStr("Perimeter")},$,$,${fNum(pmP.perim)},$)`),
            add(`IFCQUANTITYAREA(${ifcStr("NetArea")},$,$,${fNum(pmP.area)},$)`),
            add(`IFCQUANTITYVOLUME(${ifcStr("NetVolume")},$,$,${fNum(pmP.area * slabTh)},$)`)
          ], pKey);
          bindLayerSetUsage(flLsKey, `Pacchetto Convenzionale Solaio ${Math.round(slabTh*100)}cm (${matLbl})`, [
            [`${matLbl} (conv.)`, 0.02, "Finish"],
            ["Massetto cementizio (conv.)", 0.05, "Substrate"],
            ["Solaio latero-cementizio (conv.)", coreTh, "Core"]
          ], ".AXIS3.", -slabTh, flSlabRef);
          bindClassification(isSharedPiece ? "3.2.1" : "2.2.1", isSharedPiece ? "Partizioni interne orizzontali - Solai condivisi" : "Chiusure orizzontali inferiori - Solai pavimento", flSlabRef);
          contained.push(flSlabRef);
          if(extended) add(`IFCRELSPACEBOUNDARY('${dGuid("sb:fl:" + pKey)}',${owner},${ifcStr("SB_Floor_" + rm.code)},$,${spRef},${flSlabRef},$,.PHYSICAL.,${isSlabExt?".EXTERNAL.":".INTERNAL."})`);
          for (const ls of linkedLowerSpaces) {
            if (Utils.polygonBoolean2D(piecePoly, [ls.rm.poly], "intersection").some(ip => Utils.polygonMetrics(ip).area >= 0.01)) {
              if(extended) add(`IFCRELSPACEBOUNDARY('${dGuid("sb:ceil:" + ls.rKey + ":to:" + pKey)}',${owner},${ifcStr("SB_SharedCeil_" + ls.rm.code + "_" + rm.code)},$,${ls.spRef},${flSlabRef},$,.PHYSICAL.,.INTERNAL.)`);
            }
          }
        };

        if (flIdx > 0 && prevFloorSpaces.length) {
          const lowerInternal = prevFloorSpaces.filter(ls => !ls.isExt && ls.rm && ls.rm.poly && ls.rm.poly.length >= 3);
          const lowerPolys = lowerInternal.map(ls => ls.rm.poly);
          const sharedPieces = Utils.polygonBoolean2D(rm.poly, lowerPolys, "intersection").filter(p => Utils.polygonMetrics(p).area >= 0.01);
          const overhangPieces = Utils.polygonBoolean2D(rm.poly, lowerPolys, "difference").filter(p => Utils.polygonMetrics(p).area >= 0.01);
          let pIdx = 0;
          for (const sp of sharedPieces) emitFloorPiece(sp, String(pIdx++), true, lowerInternal);
          for (const op of overhangPieces) emitFloorPiece(op, pIdx === 0 ? "0" : `ov${pIdx++}`, false, []);
        } else {
          emitFloorPiece(rm.poly, "0", false, []);
        }

        curFloorSpaces.push({ rm, spRef, rKey, m, h, isExt });

        const boundWalls = new Set();
        for (let i = 0; i < rm.poly.length; i++) {
          const a = rm.poly[i], b = rm.poly[(i + 1) % rm.poly.length];
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          for (const [wid, wInfo] of wallRefMap.entries()) {
            if (boundWalls.has(wid)) continue;
            const w = wInfo.wall;
            if (Utils.projectPointOnSegment(mx, my, w.x1, w.y1, w.x2, w.y2).dist < Math.max(0.20, w.thickness + 0.08)) {
              boundWalls.add(wid);
              const sbExt = Utils.getWallThermalSemantic(w).isExternal ? ".EXTERNAL." : ".INTERNAL.";
              if(extended) add(`IFCRELSPACEBOUNDARY('${dGuid("sb:w:" + rKey + ":" + wid)}',${owner},${ifcStr("SB_" + rm.code + "_" + (w.wallCode||"W"))},$,${spRef},${wInfo.ref},$,.PHYSICAL.,${sbExt})`);
              for (const [, opInfo] of openingFillMap.entries()) {
                if (opInfo.wall.id !== wid) continue;
                const wv = Utils.wallVec(w), midA = opInfo.op.distanceFromStart + opInfo.op.width / 2;
                const ox = w.x1 + wv.ux * midA, oy = w.y1 + wv.uy * midA;
                if (Utils.projectPointOnSegment(ox, oy, a.x, a.y, b.x, b.y).dist < Math.max(0.22, w.thickness + 0.08)) {
                  if(extended) add(`IFCRELSPACEBOUNDARY('${dGuid("sb:op:" + rKey + ":" + opInfo.op.id)}',${owner},${ifcStr("SB_" + rm.code + "_" + opInfo.op.code)},$,${spRef},${opInfo.ref},$,.PHYSICAL.,${sbExt})`);
                }
              }
            }
          }
        }
      });

      if (prevMeta && prevFloorSpaces.length) {
        const upperFootprints = curFloorSpaces.filter(cs => !cs.isExt && cs.rm && cs.rm.poly && cs.rm.poly.length >= 3).map(cs => cs.rm.poly);
        for (const ls of prevFloorSpaces) {
          if (ls.isExt || !ls.rm || !ls.rm.poly || ls.rm.poly.length < 3) continue;
          const residualRoofs = Utils.polygonBoolean2D(ls.rm.poly, upperFootprints, "difference").filter(p => Utils.polygonMetrics(p).area >= 0.01);
          residualRoofs.forEach((rPoly, ri) => {
            const rpm = Utils.polygonMetrics(rPoly);
            const rfKey = `${ls.rKey}:roof${ri > 0 ? ":" + ri : ""}`;
            const roofRep = makePolyExtrusion(rPoly, roofSlabTh, ls.h);
            const rfName = residualRoofs.length > 1 ? `Copertura Residua ${ls.rm.code} (${ri + 1})` : `Copertura ${ls.rm.code}`;
            const rfRef = add(`IFCSLAB('${ri === 0 ? ensureGuid(ls.rm.roofGlobalId, rfKey) : dGuid(rfKey)}',${owner},${ifcStr(rfName)},${ifcStr("Copertura residua 25 cm (pacchetto convenzionale)")},$,${prevMeta.storeyPl},${roofRep},${ifcStr("SLC_" + ls.rm.id + (ri > 0 ? "_" + ri : ""))},.ROOF.)`);
            const pExtR = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("IsExternal")},$,IFCBOOLEAN(.T.),$)`);
            const pUR = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThermalTransmittance")},$,IFCTHERMALTRANSMITTANCEMEASURE(${fNum(0.85)}),$)`);
            add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:" + rfKey)}',${owner},$,$,(${rfRef}),${add(`IFCPROPERTYSET('${dGuid("pset:" + rfKey)}',${owner},${ifcStr("Pset_SlabCommon")},$,(${pExtR},${pUR}))`)})`);
            attachQto(rfRef, "Qto_SlabBaseQuantities", [
              add(`IFCQUANTITYLENGTH(${ifcStr("Width")},$,$,${fNum(roofSlabTh)},$)`),
              add(`IFCQUANTITYLENGTH(${ifcStr("Perimeter")},$,$,${fNum(rpm.perim)},$)`),
              add(`IFCQUANTITYAREA(${ifcStr("NetArea")},$,$,${fNum(rpm.area)},$)`),
              add(`IFCQUANTITYVOLUME(${ifcStr("NetVolume")},$,$,${fNum(rpm.area * roofSlabTh)},$)`)
            ], rfKey);
            bindLayerSetUsage("SLAB_ROOF", "Pacchetto Convenzionale Copertura 25cm", [
              ["Intonaco soffitto (conv.)", 0.015, "Finish"],
              ["Solaio latero-cementizio (conv.)", 0.185, "Core"],
              ["Impermeabilizzazione / Massetto (conv.)", 0.05, "Finish"]
            ], ".AXIS3.", ls.h, rfRef);
            bindClassification("2.3.1", "Chiusure superiori - Coperture", rfRef);
            prevMeta.contained.push(rfRef);
            if(extended) add(`IFCRELSPACEBOUNDARY('${dGuid("sb:roof:" + rfKey)}',${owner},${ifcStr("SB_Roof_" + ls.rm.code + (ri > 0 ? "_" + ri : ""))},$,${ls.spRef},${rfRef},$,.PHYSICAL.,.EXTERNAL.)`);
          });
        }
      }

      // On the top floor, emit Roof slabs (.ROOF.) for all internal rooms
      if (isTopFloor) {
        for (const cs of curFloorSpaces) {
          if (cs.isExt) continue;
          const ceilRep = makePolyExtrusion(cs.rm.poly, roofSlabTh, cs.h);
          const clSlabRef = add(`IFCSLAB('${ensureGuid(cs.rm.roofGlobalId, cs.rKey + ":roof")}',${owner},${ifcStr("Copertura " + cs.rm.code)},${ifcStr("Copertura 25 cm (pacchetto convenzionale)")},$,${storeyPl},${ceilRep},${ifcStr("SLC_" + cs.rm.id)},.ROOF.)`);
          const pSlabExtC = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("IsExternal")},$,IFCBOOLEAN(.T.),$)`);
          const pSlabUC = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThermalTransmittance")},$,IFCTHERMALTRANSMITTANCEMEASURE(${fNum(0.85)}),$)`);
          add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:" + cs.rKey + ":roof")}',${owner},$,$,(${clSlabRef}),${add(`IFCPROPERTYSET('${dGuid("pset:" + cs.rKey + ":roof")}',${owner},${ifcStr("Pset_SlabCommon")},$,(${pSlabExtC},${pSlabUC}))`)})`);
          attachQto(clSlabRef, "Qto_SlabBaseQuantities", [
            add(`IFCQUANTITYLENGTH(${ifcStr("Width")},$,$,${fNum(roofSlabTh)},$)`),
            add(`IFCQUANTITYAREA(${ifcStr("NetArea")},$,$,${fNum(cs.m.netArea)},$)`),
            add(`IFCQUANTITYVOLUME(${ifcStr("NetVolume")},$,$,${fNum(cs.m.netArea * roofSlabTh)},$)`)
          ], cs.rKey + ":roof");
          bindLayerSetUsage("SLAB_ROOF", "Pacchetto Convenzionale Copertura 25cm", [
            ["Intonaco soffitto (conv.)", 0.015, "Finish"],
            ["Solaio latero-cementizio (conv.)", 0.185, "Core"],
            ["Impermeabilizzazione / Massetto (conv.)", 0.05, "Finish"]
          ], ".AXIS3.", cs.h, clSlabRef);
          bindClassification("2.3.1", "Chiusure superiori - Coperture", clSlabRef);
          contained.push(clSlabRef);
          if(extended) add(`IFCRELSPACEBOUNDARY('${dGuid("sb:roof:" + cs.rKey)}',${owner},${ifcStr("SB_Ceil_" + cs.rm.code)},$,${cs.spRef},${clSlabRef},$,.PHYSICAL.,.EXTERNAL.)`);
        }
      }

      if (spaceRefs.length) add(`IFCRELAGGREGATES('${dGuid("agg:fl:" + flIdx + ":spaces")}',${owner},$,$,${storey},(${spaceRefs.join(",")}))`);
      prevFloorSpaces = curFloorSpaces;
    }

    for (let flIdx = 0; flIdx < storeyMeta.length; flIdx++) {
      const sm = storeyMeta[flIdx];
      if (sm.contained.length) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${dGuid("cont:fl:" + flIdx)}',${owner},$,$,(${sm.contained.join(",")}),${sm.storey})`);
    }
    if (storeyRefs.length) add(`IFCRELAGGREGATES('${dGuid("agg:bldg:storeys")}',${owner},$,$,${bldg},(${storeyRefs.join(",")}))`);

    for (const [mLabel, refs] of Object.entries(matGroups)) {
      if (refs.length) add(`IFCRELASSOCIATESMATERIAL('${dGuid("mat:" + mLabel)}',${owner},$,$,(${refs.join(",")}),${getMaterial(mLabel)})`);
    }
    for (const [lsKey, refs] of Object.entries(layerSetGroups)) {
      if (refs.length && layerSetUsageCache[lsKey]) add(`IFCRELASSOCIATESMATERIAL('${dGuid("matls:" + lsKey)}',${owner},$,$,(${refs.join(",")}),${layerSetUsageCache[lsKey]})`);
    }
    for (const [cCode, refs] of Object.entries(clsGroups)) {
      if (refs.length && clsRefCache[cCode]) add(`IFCRELASSOCIATESCLASSIFICATION('${dGuid("cls:" + cCode)}',${owner},$,$,(${refs.join(",")}),${clsRefCache[cCode]})`);
    }

    return [
      "ISO-10303-21;",
      "HEADER;",
      extended ? "FILE_DESCRIPTION(('OpenRilievo Extended IFC4X3 - no MVD claim'),'2;1');" : "FILE_DESCRIPTION(('ViewDefinition [ReferenceView]'),'2;1');",
      `FILE_NAME(${ifcStr(ifcFileName(st.name,extended?"IFC4X3_Esteso":"IFC4X3"))},'${stampIso}',(${ifcStr(modelAuthorRaw)}),(${ifcStr(modelOrgRaw)}),'OpenRilievo BIM ${APP_VERSION_TAG}','OpenRilievo - OpenRilievo BIM - ${APP_VERSION_NUM.replace('-', ' ')}','EUPL-1.2');`,
      "FILE_SCHEMA(('IFC4X3_ADD2'));",
      "ENDSEC;",
      "DATA;",
      ...lines,
      "ENDSEC;",
      "END-ISO-10303-21;"
    ].join("\n");
  }

  function downloadExtended(){
    try{
      const data=buildIFC4X3String(true,read10());
      save(data,ifcFileName(ProjectStore.state.name,"IFC4X3_Esteso"),"application/x-step");
      UI.closeModals();
    }catch(e){Utils.toast("Export IFC esteso • "+e.message,5000)}
  }

  function downloadIFC4X3() {
    try {
      const cfg10=read10();
      if(cfg10){save(buildIFC4X3String(false,cfg10),ifcFileName(ProjectStore.state.name,"IFC4X3_Infissi"),"application/x-step");UI.closeModals();return}
      const snap = buildReleaseSnapshot();
      save(snap.files.ifc4x3.content, snap.files.ifc4x3.name, "application/x-step");
      UI.closeModals(); Utils.toast(`IFC4X3_ADD2 scaricato (SHA-256: ${snap.files.ifc4x3.sha256.slice(0, 12)}…)`);
    } catch (err) {
      Utils.toast(`❌ Errore export IFC4X3: ${err && err.message || err}`, 5000);
    }
  }

  // IFC4 THERMAL ENVELOPE EXPORTER (100% Deterministic GUIDs & Timestamp -> 8/8 SHA-256 coherence!)
  function buildIFC4ThermalString(profiles10=null) {
    const st = ProjectStore.state, siteObj = st.site || {};
    let eid = 1;
    const lines = [], add = e => { const id = eid++; lines.push(`#${id}=${e};`); return `#${id}`; };
    const usedGuids = new Set();
    const projSeed = `${st.projectId || "proj"}:${st.projectGuid || "pg"}:thermal:v155`;
    let dSeq = 0;
    const dGuid = (key) => {
      let g = Security.deterministicIfcGuid(`${projSeed}:${key}`);
      while (usedGuids.has(g)) g = Security.deterministicIfcGuid(`${projSeed}:${key}:${++dSeq}`);
      usedGuids.add(g);
      return g;
    };
    const ensureGuid = (raw, key) => {
      if (Security.isValidIfcGuid(raw) && !usedGuids.has(raw)) { usedGuids.add(raw); return raw; }
      return dGuid(key);
    };
    const stampMs = Number(st.updatedAt) > 0 ? Number(st.updatedAt) : 1764892800000;
    const stampSec = Math.floor(stampMs / 1000);
    const stampIso = new Date(stampMs).toISOString().slice(0, 19);
    const modelAuthorRaw = (st.modelAuthor && st.modelAuthor.trim()) ? st.modelAuthor.trim() : "Tecnico Rilevatore (non specificato)";
    const modelOrgRaw = (st.modelOrg && st.modelOrg.trim()) ? st.modelOrg.trim() : "Organizzazione non specificata";
    const authorParts = modelAuthorRaw.split(/\s+/);
    const authorGiven = authorParts.length > 1 ? authorParts.slice(0, -1).join(" ") : "$";
    const authorFamily = authorParts[authorParts.length - 1] || modelAuthorRaw;

    const devOrg = add(`IFCORGANIZATION($,${ifcStr("OpenRilievo BIM (sviluppatore: P. Marchione - EUPL-1.2)")},$,$,$)`);
    const authorOrg = add(`IFCORGANIZATION($,${ifcStr(modelOrgRaw)},$,$,$)`);
    const person = add(`IFCPERSON($,${ifcStr(authorFamily)},${authorGiven === "$" ? "$" : ifcStr(authorGiven)},$,$,$,$,$)`);
    const pOrg = add(`IFCPERSONANDORGANIZATION(${person},${authorOrg},$)`);
    const app = add(`IFCAPPLICATION(${devOrg},${ifcStr(APP_VERSION_TAG)},${ifcStr("OpenRilievo BIM Thermal")},${ifcStr("ORBIMT")})`);
    const owner = add(`IFCOWNERHISTORY(${pOrg},${app},$,.NOCHANGE.,$,$,$,${stampSec})`);
    const pt0 = add(`IFCCARTESIANPOINT((0.,0.,0.))`), dirZ = add(`IFCDIRECTION((0.,0.,1.))`), dirX = add(`IFCDIRECTION((1.,0.,0.))`);
    const axis0 = add(`IFCAXIS2PLACEMENT3D(${pt0},${dirZ},${dirX})`);
    const nRad = ((st.northDeg || 0) * Math.PI) / 180;
    const trueNorth = add(`IFCDIRECTION((${fNum(Math.sin(nRad))},${fNum(Math.cos(nRad))}))`);
    const ctx3D = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,${ifcStr("Model")},3,1.E-05,${axis0},${trueNorth})`);
    const subBody = add(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT(${ifcStr("Body")},${ifcStr("Model")},*,*,*,*,${ctx3D},$,.MODEL_VIEW.,$)`);
    const uLenT = add(`IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)`);
    const unitAssign = add(`IFCUNITASSIGNMENT((${uLenT},${add(`IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)`)},${add(`IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)`)},${add(`IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)`)}))`);
    const geoKnown = [siteObj.lat,siteObj.lon,siteObj.alt].every(Number.isFinite);
    if (geoKnown) {
    const utmT = latLonToUtmWgs84(siteObj.lat, siteObj.lon);
    const projCrsT = add(`IFCPROJECTEDCRS(${ifcStr("EPSG:" + utmT.epsg)},${ifcStr("WGS 84 / UTM zone " + utmT.zone + utmT.hemi)},$,$,${ifcStr("Transverse Mercator")},${ifcStr(utmT.zone + utmT.hemi)},${uLenT})`);
    add(`IFCMAPCONVERSION(${ctx3D},${projCrsT},${fNum(utmT.easting)},${fNum(utmT.northing)},${fNum(siteObj.alt)},${fNum(Math.cos(-nRad))},${fNum(Math.sin(-nRad))},1.)`);
    }
    const proj = add(`IFCPROJECT('${ensureGuid(st.projectGuid, "project")}',${owner},${ifcStr(st.name + " (Termico)")},$,$,$,$,(${ctx3D}),${unitAssign})`);
    const toDMS = (deg) => { const sg = deg < 0 ? -1 : 1, a = Math.abs(deg); let d = Math.floor(a), m = Math.floor((a-d)*60), s = Math.round(((a-d)*60-m)*60); if (s >= 60) { s = 0; m++; } if (m >= 60) { m = 0; d++; } return `(${sg*d},${sg*m},${sg*s})`; };
    const sitePl = add(`IFCLOCALPLACEMENT($,${axis0})`);
    const site = add(`IFCSITE('${ensureGuid(st.siteGuid, "site")}',${owner},${ifcStr(siteObj.comune||"Sito")},$,$,${sitePl},$,$,.ELEMENT.,${geoKnown ? toDMS(siteObj.lat) : "$"},${geoKnown ? toDMS(siteObj.lon) : "$"},${geoKnown ? fNum(siteObj.alt) : "$"},$,$)`);
    const bldgPl = add(`IFCLOCALPLACEMENT(${sitePl},${axis0})`);
    const bldg = add(`IFCBUILDING('${ensureGuid(st.buildingGuid, "building")}',${owner},${ifcStr(st.name)},$,$,${bldgPl},$,$,.ELEMENT.,$,$,$)`);
    add(`IFCRELAGGREGATES('${dGuid("agg:proj:site")}',${owner},$,$,${proj},(${site}))`);
    add(`IFCRELAGGREGATES('${dGuid("agg:site:bldg")}',${owner},$,$,${site},(${bldg}))`);
    const thermalLevels=ProjectStore.getAllFloorsData(), thermalRefs=[];
    const mkPl = (parent, x, y, z, ux=1, uy=0) => add(`IFCLOCALPLACEMENT(${parent},${add(`IFCAXIS2PLACEMENT3D(${add(`IFCCARTESIANPOINT((${fNum(x)},${fNum(y)},${fNum(z)}))`)},${dirZ},${add(`IFCDIRECTION((${fNum(ux)},${fNum(uy)},0.))`)})`)})`);
    const mkRect = (sx, sy, dz, cx=0, cy=0) => add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${add(`IFCSHAPEREPRESENTATION(${subBody},${ifcStr("Body")},${ifcStr("SweptSolid")},(${add(`IFCEXTRUDEDAREASOLID(${add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${add(`IFCAXIS2PLACEMENT2D(${add(`IFCCARTESIANPOINT((${fNum(cx)},${fNum(cy)}))`)},$)`)},${fNum(sx)},${fNum(sy)})`)},${axis0},${dirZ},${fNum(dz)})`)}))`)}))`);

    const project=st;
    for(const level of thermalLevels){
    const st={...project,...level,roomHeight:level.height||project.roomHeight};
    const sched=Schedules.computeData(st), elev=Number(level.elevation)||0;
    const storeyPl=mkPl(bldgPl,0,0,elev);
    const storey=add(`IFCBUILDINGSTOREY('${ensureGuid(level.globalId,"storey:"+level.id)}',${owner},${ifcStr(level.name||level.code||level.id)},$,$,${storeyPl},$,$,.ELEMENT.,${fNum(elev)})`);
    thermalRefs.push(storey);
    const contained = [];
    st.walls.forEach((w, idx) => {
      if (w.wallType === "parapet") return;
      const wKey = `fl:${level.id}:w:${w.id}`;
      const v = Utils.wallVec(w), wOffT = Utils.getWallOffsets(w), wPl = mkPl(storeyPl, w.x1, w.y1, 0, v.ux, v.uy);
      const wRep = mkRect(v.len, w.thickness, w.height, v.len/2, wOffT.dMid);
      const wSem = Utils.getWallThermalSemantic(w);
      const uInfo = Utils.estimateWallUValue(w);
      const wRef = add(`IFCWALL('${ensureGuid(w.globalId, wKey)}',${owner},${ifcStr(w.wallCode ? "Parete "+w.wallCode : "Parete "+(idx+1))},${ifcStr(w.stratigraphy||"")},$,${wPl},${wRep},${ifcStr(w.id)},${w.wallType==="partition"?".PARTITIONING.":".SOLIDWALL."})`);
      const pExt = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("IsExternal")},$,IFCBOOLEAN(${wSem.isExternal?".T.":".F."}),$)`);
      const pU = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThermalTransmittance")},$,IFCTHERMALTRANSMITTANCEMEASURE(${fNum(uInfo.u)}),$)`);
      add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relp:" + wKey)}',${owner},$,$,(${wRef}),${add(`IFCPROPERTYSET('${dGuid("pset:" + wKey)}',${owner},${ifcStr("Pset_WallCommon")},$,(${pExt},${pU}))`)})`);
      if(w.layers?.length){
        const layers=w.layers.map(layer=>{
          const material=add(`IFCMATERIAL(${ifcStr(layer.name)},$,$)`);
          return add(`IFCMATERIALLAYER(${material},${fNum(layer.thickness)},.F.,${ifcStr(layer.name)},$,$,$)`);
        });
        const set=add(`IFCMATERIALLAYERSET((${layers.join(",")}),${ifcStr("Interno verso esterno")},${ifcStr(w.layerSource||"Utente")})`);
        const usage=add(`IFCMATERIALLAYERSETUSAGE(${set},.AXIS2.,${wOffT.sIn===1?".NEGATIVE.":".POSITIVE."},${fNum(wOffT.dIn)},$)`);
        add(`IFCRELASSOCIATESMATERIAL('${dGuid("layers:"+wKey)}',${owner},$,$,(${wRef}),${usage})`);
      }
      contained.push(wRef);
      for (const raw10 of st.openings.filter(o => o.hostWallId === w.id)) {
        const op=raw10.kind==="window"?apply10(raw10,profiles10):raw10;
        const opKey = `op:${op.id}`;
        const opPl = mkPl(wPl, op.distanceFromStart + op.width/2, wOffT.dMid, op.zElevation, 1, 0);
        const opVoid = add(`IFCOPENINGELEMENT('${ensureGuid(op.voidGlobalId, opKey + ":void")}',${owner},${ifcStr("Foro_"+op.code)},$,$,${opPl},${mkRect(op.width, w.thickness+0.04, op.height)},${ifcStr(op.code)},.OPENING.)`);
        add(`IFCRELVOIDSELEMENT('${dGuid("voidrel:" + opKey)}',${owner},$,$,${wRef},${opVoid})`);
        if (op.kind === "window" || op.kind === "french_door") {
          const uwInfoT = Utils.estimateOpeningUw(op);
          const wDescT = [op.frameMat ? op.frameMat.toUpperCase() : "PVC", op.glassType || "doppio", op.hasShutterBox ? ("cassonetto_" + (op.shutterBoxType || "sporgente")) : ""].filter(Boolean).join(" / ");
          const fillRef = add(`IFCWINDOW('${ensureGuid(op.globalId, opKey)}',${owner},${ifcStr(op.code)},${ifcStr(wDescT + (op.leaves ? " - Ante: " + op.leaves : ""))},$,${mkPl(opPl,0,0,0,1,0)},${mkRect(op.width,0.06,op.height)},${ifcStr(op.code)},${fNum(op.height)},${fNum(op.width)},.WINDOW.,${op.leaves===1?".SINGLE_PANEL.":op.leaves===2?".DOUBLE_PANEL_VERTICAL.":".NOTDEFINED."},$)`);
          commonSet10(op,level.id+":"+opKey,fillRef,add,dGuid,owner);
          const pExtWT = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("IsExternal")},$,IFCBOOLEAN(.T.),$)`);
          const pUwWT = add(`IFCPROPERTYSINGLEVALUE(${ifcStr("ThermalTransmittance")},$,IFCTHERMALTRANSMITTANCEMEASURE(${fNum(uwInfoT.uw)}),$)`);
          add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relpw_t:" + opKey)}',${owner},$,$,(${fillRef}),${add(`IFCPROPERTYSET('${dGuid("psetw_t:" + opKey)}',${owner},${ifcStr("Pset_WindowCommon")},$,(${pExtWT},${pUwWT}))`)})`);
          add(`IFCRELFILLSELEMENT('${dGuid("fillrel:" + opKey)}',${owner},$,$,${opVoid},${fillRef})`);
          contained.push(fillRef);
        } else if (op.kind === "door" && wSem.isExternal) {
          const fillRef = add(`IFCDOOR('${ensureGuid(op.globalId, opKey)}',${owner},${ifcStr(op.code)},${ifcStr("Porta Esterna")},$,${mkPl(opPl,0,0,0,1,0)},${mkRect(op.width,0.05,op.height)},${ifcStr(op.code)},${fNum(op.height)},${fNum(op.width)},.DOOR.,${op.doorType==="basculante"?".NOTDEFINED.":".SINGLE_SWING_LEFT."},$)`);
          add(`IFCRELFILLSELEMENT('${dGuid("fillrel:" + opKey)}',${owner},$,$,${opVoid},${fillRef})`);
          contained.push(fillRef);
        }
      }
    });
    const spaceRefs = [];
    (st.rooms || []).forEach((rm, idx) => {
      if (!rm.poly || rm.poly.length < 3) return;
      const rKey = `fl:${level.id}:rm:${rm.id}`;
      const rS = sched.rooms[idx], isExt = Utils.isRoomExternal(rm), h = rS?.h || rm.height || st.roomHeight;
      const pts = rm.poly.map(pt => add(`IFCCARTESIANPOINT((${fNum(pt.x)},${fNum(pt.y)}))`)); pts.push(pts[0]);
      const rep = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${add(`IFCSHAPEREPRESENTATION(${subBody},${ifcStr("Body")},${ifcStr("SweptSolid")},(${add(`IFCEXTRUDEDAREASOLID(${add(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${add(`IFCPOLYLINE((${pts.join(",")}))`)})`)},${axis0},${dirZ},${fNum(h)})`)}))`)}))`);
      const spRef = add(`IFCSPACE('${ensureGuid(rm.globalId, rKey)}',${owner},${ifcStr(rm.code)},${ifcStr(rm.use)},$,${storeyPl},${rep},${ifcStr(rm.use)},.ELEMENT.,${isExt?".EXTERNAL.":".INTERNAL."},$)`);
      const qset = add(`IFCELEMENTQUANTITY('${dGuid("qto:" + rKey)}',${owner},${ifcStr("Qto_SpaceBaseQuantities")},$,${ifcStr("BaseQuantities")},(${add(`IFCQUANTITYAREA(${ifcStr("NetFloorArea")},$,$,${fNum(rS ? rS.floor : Utils.polygonMetrics(rm.poly).area)},$)`)},${add(`IFCQUANTITYVOLUME(${ifcStr("NetVolume")},$,$,${fNum(rS ? rS.vol : 0)},$)`)}))`);
      add(`IFCRELDEFINESBYPROPERTIES('${dGuid("relq:" + rKey)}',${owner},$,$,(${spRef}),${qset})`);
      const heat=add(`IFCPROPERTYSINGLEVALUE('Riscaldato',$,IFCLABEL(${ifcStr(isExt?"ND":VillaTools.heated(rm,st)?"yes":"no")}),$)`);
      const heatSet=add(`IFCPROPERTYSET('${dGuid("heating:"+rKey)}',${owner},'OpenRilievo_Vano',$,(${heat}))`);
      add(`IFCRELDEFINESBYPROPERTIES('${dGuid("heatRel:"+rKey)}',${owner},$,$,(${spRef}),${heatSet})`);
      spaceRefs.push(spRef);
    });
    if (spaceRefs.length) add(`IFCRELAGGREGATES('${dGuid("agg:spaces:"+level.id)}',${owner},$,$,${storey},(${spaceRefs.join(",")}))`);
    if (contained.length) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${dGuid("cont:storey:"+level.id)}',${owner},$,$,(${contained.join(",")}),${storey})`);
    }
    if(thermalRefs.length)add(`IFCRELAGGREGATES('${dGuid("agg:bldg:storeys")}',${owner},$,$,${bldg},(${thermalRefs.join(",")}))`);
    return [
      "ISO-10303-21;","HEADER;",
      "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');",
      `FILE_NAME(${ifcStr(ifcFileName(st.name, "IFC4_Termico"))},'${stampIso}',(${ifcStr(modelAuthorRaw)}),(${ifcStr(modelOrgRaw)}),'OpenRilievo BIM ${APP_VERSION_TAG}','OpenRilievo - OpenRilievo BIM - ${APP_VERSION_NUM.replace('-', ' ')}','EUPL-1.2');`,
      "FILE_SCHEMA(('IFC4'));","ENDSEC;","DATA;",...lines,"ENDSEC;","END-ISO-10303-21;"
    ].join("\n");
  }
  function downloadIFC4Thermal(resume10=false) {
    try {
      const st = ProjectStore.state;
      const cfg10=resume10?pending10:read10();pending10=null;
      if (!st.northConfirmed) { pending10=cfg10;UI.closeModals(); UI.openNorthAlert("ifc_thermal"); return; }
      if(cfg10?.window){save(buildIFC4ThermalString(cfg10),ifcFileName(st.name,"IFC4_Termico_Infissi"),"application/x-step");UI.closeModals();return}
      const snap = buildReleaseSnapshot();
      save(snap.files.ifc4Thermal.content, snap.files.ifc4Thermal.name, "application/x-step");
      UI.closeModals(); Utils.toast(`🌡️ IFC4 Termico scaricato (SHA-256: ${snap.files.ifc4Thermal.sha256.slice(0, 12)}…)`);
    } catch (err) {
      Utils.toast(`❌ Errore export IFC4 Termico: ${err && err.message || err}`, 5000);
    }
  }

  // gbXML 6.01 EXPORTER
  function buildGbXMLString(version="6.01") {
    const st = ProjectStore.state, sched = Schedules.computeData(), site = st.site || {}, E = Security.escXml;
    const bldgType = ["SingleFamily", "MultiFamily", "Office", "SchoolOrUniversity", "Retail", "Hospital", "Hotel", "Warehouse", "Unknown"].includes(st.buildingType) ? st.buildingType : "SingleFamily";
    const capVal = site.cap || "";
    const ptXml = (x, y, z) => `<CartesianPoint><Coordinate>${Number(x).toFixed(3)}</Coordinate><Coordinate>${Number(y).toFixed(3)}</Coordinate><Coordinate>${Number(z).toFixed(3)}</Coordinate></CartesianPoint>`;

    const levels=ProjectStore.getAllFloorsData().filter(f=>(f.rooms||[]).some(r=>!Utils.isRoomExternal(r)&&r.poly?.length>2)).sort((a,b)=>a.elevation-b.elevation)
    const internalRooms=[],round=x=>Math.round(x*1000)/1000,key=p=>round(p.x)+','+round(p.y)
    const order=(p,k)=>p[(k+p.length)%p.length]
    const rect=(a,b,c,d)=>[{x:a,y:b},{x:c,y:b},{x:c,y:d},{x:a,y:d}]
    for(const [i,f] of levels.entries()){
      const z=+f.elevation,top=i+1<levels.length?+levels[i+1].elevation:z+f.height
      if(!(top>z))throw Error('Livelli sovrapposti · '+f.code)
      const spaces=f.rooms.filter(r=>!Utils.isRoomExternal(r)&&r.poly?.length>=3)
      // Additional energy volumes only where a vertical circulation void is left clear.
      for(const s of [...(f.stairs||[]).filter(s=>s.kind==='elevator'),...(i?levels[i-1].stairs||[]:[]).filter(s=>s.kind==='stair')]){
        if(Math.abs(s.rotDeg||0)%90||spaces.some(r=>Utils.pointInPoly(s.x,s.y,r.poly)))continue
        const w=Math.abs(s.rotDeg||0)%180?s.P:s.L,h=w===s.L?s.P:s.L
        const poly=rect(s.x-w/2,s.y-h/2,s.x+w/2,s.y+h/2)
        if(spaces.some(r=>poly.some(p=>Utils.pointInPoly(.999*p.x+.001*s.x,.999*p.y+.001*s.y,r.poly))))continue
        spaces.push({code:f.code+'-V'+spaces.length,use:s.kind==='elevator'?'Vano ascensore':'Vuoto scala',poly,extra:true,height:f.height})
      }
      const floorRooms=[]
      for(const rm of spaces){
        const poly=rm.poly.map(p=>({x:round(p.x),y:round(p.y)}))
        if(poly.reduce((s,p,k)=>s+p.x*order(poly,k+1).y-p.y*order(poly,k+1).x,0)<0)poly.reverse()
        let r={rm,extra:rm.extra,i,z,top,poly,m:Utils.computeRoomNetArea(rm,f.walls||[],f.columns||[]),h:Utils.getRoomEffectiveHeight(rm,f.height).hm,spId:'sp_'+(internalRooms.length+1),boundaries:[]}
        internalRooms.push(r);floorRooms.push(r)
      }
      // Match opposite finished faces across an actual partition and move only the energy geometry to its middle.
      const es=floorRooms.flatMap(r=>r.poly.map((p,j)=>{
        const b=order(r.poly,j+1),k=p.x===b.x?'x':p.y===b.y?'y':'',d=k==='x'?'y':'x'
        return {r,p,b,k,d,n:p[k],l:Math.min(p[d],b[d]),u:Math.max(p[d],b[d]),dir:Math.sign(b[d]-p[d])*(k==='x'?1:-1)}
      })).filter(e=>e.k)
      for(const a of es){
        let cost=Infinity
        for(const b of es){
          if(a.r===b.r||a.k!==b.k||a.dir===b.dir||Math.min(a.u,b.u)-Math.max(a.l,b.l)<.02)continue
          const gap=(b.n-a.n)*a.dir
          if(gap<.001||gap>.65||gap>=cost)continue
          if(!f.walls.some(w=>{const v=Utils.wallVec(w),t=Utils.getWallOffsets(w)
            if(w.wallType==='parapet'||Math.abs(w.thickness-gap)>.008||Math.abs(w[a.k+1]-w[a.k+2])>.002)return false
            const m=w[a.k+1]+(a.k==='x'?v.nx:v.ny)*(t.dIn+t.dOut)/2
            return Math.abs(m-(b.n+a.n)/2)<.01&&Math.min(a.u,b.u,Math.max(w[a.d+1],w[a.d+2]))-Math.max(a.l,b.l,Math.min(w[a.d+1],w[a.d+2]))>.01
          }))continue
          a.p[a.k]=a.b[a.k]=round((a.n+b.n)/2);cost=gap
        }
      }
    }
    const constructions = new Map(), layersMap = new Map(), materialsMap = new Map(), windowTypes = new Map();
    const ensureConstruction = (key, name, desc, uVal, thicknessM) => {
      if (constructions.has(key)) return constructions.get(key).id;
      const cid = `cons_${constructions.size + 1}`;
      const lid = `lyr_${layersMap.size + 1}`;
      const mid = `mat_${materialsMap.size + 1}`;
      const uSafe = Math.max(0.08, Number(uVal) || 1.0);
      const rSafe = Math.max(0.05, +(1 / uSafe).toFixed(4));
      const thSafe = Math.max(0.02, Number(thicknessM) || 0.25);
      materialsMap.set(mid, { id: mid, name, rVal: rSafe, thickness: thSafe });
      layersMap.set(lid, { id: lid, name: `Strato ${name}`, matId: mid });
      constructions.set(key, { id: cid, name, desc, uVal: +uSafe.toFixed(3), layerId: lid });
      return cid;
    };
    const ensureWindowType = (key, name, desc, uwVal) => {
      if (windowTypes.has(key)) return windowTypes.get(key).id;
      const wid = `wt_${windowTypes.size + 1}`;
      windowTypes.set(wid, { id: wid, name, desc, uVal: Math.max(0.4, +(Number(uwVal) || 1.8).toFixed(3)) });
      return wid;
    };

    const surfaceBlocks=[],used=new Set()
    const loop=pts=>pts.map(p=>ptXml(...p)).join(''),geom=pts=>'<PlanarGeometry><PolyLoop>'+loop(pts)+'</PolyLoop></PlanarGeometry>'
    const emit=(type,rs,pts,id,name,ops='')=>{
      const k='sf_'+(surfaceBlocks.length+1)
      rs.forEach((r,j)=>r.boundaries.push({surfaceIdRef:k,polyLoop:loop(j?pts.slice().reverse():pts)}))
      const outside=['Roof','ExteriorWall'].includes(type)
      surfaceBlocks.push('<Surface id="'+k+'" surfaceType="'+type+'" constructionIdRef="'+id+'" exposedToSun="'+outside+'"><Name>'+E(name+' · '+k)+'</Name>'+rs.map(r=>'<AdjacentSpaceId spaceIdRef="'+r.spId+'"/>').join('')+geom(pts)+ops+'</Surface>')
    }
    function construction(w){
      if(!w?.layers?.length||w.layers.some(l=>!(l.lambda>0&&l.thickness>0))){
        const info=w?Utils.estimateWallUValue(w):{note:'Partizione analitica',u:1.6}
        return ensureConstruction('w'+info.u+'-'+(w?.wallType||'virtual'),w?.stratigraphy||'Parete',info.note||'Convenzionale',info.u,w?.thickness)
      }
      const key=JSON.stringify(w.layers)
      if(!constructions.has(key)){
        let R=.17
        const ids=w.layers.slice().reverse().map(l=>{
          const m='mat_'+(materialsMap.size+1),id='lyr_'+(layersMap.size+1)
          R+=l.thickness/l.lambda
          materialsMap.set(m,{id:m,name:l.name,l});layersMap.set(id,{id,name:l.name,matId:m});return id
        })
        constructions.set(key,{id:'cons_'+(constructions.size+1),name:w.stratigraphy||'Parete',desc:'Strati da esterno a interno · U indicativa',uVal:1/R,layers:ids})
      }
      return constructions.get(key).id
    }
    const rows=levels.map((f,i)=>internalRooms.filter(r=>r.i===i))
    const metric=(a,b)=>{
      const x=b.x-a.x,y=b.y-a.y,len=Math.hypot(x,y),u=x/len,v=y/len
      return {len,u,v,d:p=>(p.x-a.x)*u+(p.y-a.y)*v,h:p=>(p.y-a.y)*u-(p.x-a.x)*v,at:t=>({x:round(a.x+u*t),y:round(a.y+v*t)})}
    }
    for(const [i,f] of levels.entries()){
      const rooms=rows[i],pts=rooms.flatMap(r=>r.poly),segments=new Map()
      for(const r of rooms)r.poly.forEach((a,j)=>{
        const b=order(r.poly,j+1),e=metric(a,b)
        if(e.len<.001)return
        const cuts=[0,...pts.filter(p=>Math.abs(e.h(p))<.0004).map(e.d).filter(d=>d>.0005&&d<e.len-.0005),e.len].sort((a,b)=>a-b)
        for(let l=1;l<cuts.length;l++){
          if(cuts[l]-cuts[l-1]<.0005)continue
          const a=e.at(cuts[l-1]),b=e.at(cuts[l]),k=[key(a),key(b)].sort().join(';')
          if(!segments.has(k))segments.set(k,{a,b,rs:[]})
          const s=segments.get(k)
          if(s.rs.length>=2||s.rs.includes(r)||s.rs.length&&key(s.a)===key(a))throw Error('Perimetri sovrapposti '+r.rm.code)
          s.rs.push(r)
        }
      })
      for(const {a,b,rs} of segments.values()){
        const {z,top}=rs[0],edge=metric(a,b)
        const quad=(p,q,z,h)=>[[p.x,p.y,z],[q.x,q.y,z],[q.x,q.y,h],[p.x,p.y,h]]
        const candidates=[]
        for(const w of f.walls){
          const v=Utils.wallVec(w),p={x:w.x1,y:w.y1},q={x:w.x2,y:w.y2},m=Utils.getWallOffsets(w)
          if(w.wallType==='parapet'||Math.abs(v.ux*edge.v-v.uy*edge.u)>.002)continue
          const d=Math.abs(edge.h({x:w.x1+v.nx*m.dMid,y:w.y1+v.ny*m.dMid}))
          const overlap=Math.min(edge.len,Math.max(edge.d(p),edge.d(q)))-Math.max(0,Math.min(edge.d(p),edge.d(q)))
          if(overlap>.005&&d<=w.thickness/2+.011)candidates.push({w,v,score:overlap-d})
        }
        candidates.sort((a,b)=>b.score-a.score)
        const w=candidates[0]?.w
        let ops=''
        for(const {w,v} of candidates)for(const o of f.openings||[]){
          if(o.hostWallId!==w.id||o.kind==='aperture'||used.has(o))continue
          const mid=o.distanceFromStart+o.width/2,t=edge.d({x:w.x1+v.ux*mid,y:w.y1+v.uy*mid})
          if(t<0||t>=edge.len)continue
          const start=t-o.width/2,end=t+o.width/2,zz=z+(o.zElevation||0)
          if(start<-.001||end>edge.len+.001||zz+o.height>top+.001)throw Error('Controlla apertura '+o.code+' su '+f.code+' · supera una porzione di parete')
          used.add(o)
          const uw=Utils.estimateOpeningUw(o),door=o.kind==='door',type=door?(o.doorType==='scorrevole'?'SlidingDoor':'NonSlidingDoor'):o.isFixed?'FixedWindow':'OperableWindow'
          const ref=door?'constructionIdRef="'+ensureConstruction('door'+uw.uw,'Porta',uw.note,uw.uw,.05):'windowTypeIdRef="'+ensureWindowType('win'+uw.uw,'Serramento',uw.note,uw.uw)
          ops+='<Opening id="op_'+used.size+'" openingType="'+type+'" '+ref+'"><Name>'+E(f.code+' · '+o.code+' · '+used.size)+'</Name>'+geom(quad(edge.at(start),edge.at(end),zz,zz+o.height))+'</Opening>'
        }
        emit(rs.length===2?(w?'InteriorWall':'Air'):'ExteriorWall',rs,quad(a,b,z,top),construction(w),f.code+' '+(w?.wallCode||'limite analitico'),ops)
      }
    }
    const slab=ensureConstruction('floor','Solaio','Convenzionale',.95,.3),roof=ensureConstruction('roof','Copertura','Convenzionale',.85,.25)
    for(let i=0;i<=levels.length;i++){
      const lo=rows[i-1]||[],hi=rows[i]||[],pts=lo.concat(hi).flatMap(r=>r.poly)
      const z=lo[0]?.top??hi[0]?.z
      if(!i||!hi.length){
        for(const r of lo.concat(hi))emit(i?'Roof':'SlabOnGrade',[r],(i?r.poly:r.poly.slice().reverse()).map(p=>[p.x,p.y,z]),i?roof:slab,r.rm.code)
        continue
      }
      const axis=k=>[...new Set(pts.map(p=>p[k]))].sort((a,b)=>a-b),xs=axis('x'),ys=axis('y')
      if(xs.length*ys.length>80000||lo.concat(hi).some(r=>r.poly.some((p,j)=>{let b=order(r.poly,j+1);return p.x!==b.x&&p.y!==b.y})))throw Error('Intersezione solai multipiano disponibile per piante ortogonali di dimensioni contenute')
      function hit(row,x,y){
        const found=row.filter(r=>Utils.pointInPoly(x,y,r.poly))
        if(found.length>1)throw Error('Sovrapposizione vani '+found.map(r=>r.rm.code).join(', '))
        return found[0]
      }
      for(let j=1;j<ys.length;j++){
        const y=(ys[j-1]+ys[j])/2
        const cells=[]
        for(let k=1;k<xs.length;k++){
          const x=(xs[k-1]+xs[k])/2,a=hit(lo,x,y),b=hit(hi,x,y)
          if(!a&&!b)continue
          let c=cells.at(-1)
          if(c&&c.a===a&&c.b===b&&c.x2===xs[k-1])c.x2=xs[k]
          else cells.push({a,b,x1:xs[k-1],x2:xs[k]})
        }
        for(const {a,b,x1,x2} of cells){
          const ps=rect(x1,ys[j-1],x2,ys[j]).map(p=>[p.x,p.y,z])
          emit(a&&b?(b.extra?'Air':'InteriorFloor'):a?'Roof':'RaisedFloor',[b,a].filter(Boolean),b?ps.reverse():ps,b?slab:roof,(a||b).rm.code)
        }
      }
    }
    buildGbXMLString.lastOmitted=levels.flatMap(f=>f.openings.filter(o=>o.kind!=='aperture'&&!used.has(o)).map(o=>f.code+' '+o.code))

    if(buildGbXMLString.lastOmitted.length)throw Error('Aperture senza vano · '+buildGbXMLString.lastOmitted.slice(0,6).join(', '))
    if(!internalRooms.length)throw Error('Definisci prima i vani')
    const spacesXml = internalRooms.map(r => {
      const sbXml = r.boundaries.map(sb => `
        <SpaceBoundary isSecondLevelBoundary="false" surfaceIdRef="${sb.surfaceIdRef}">
          <PlanarGeometry><PolyLoop>${sb.polyLoop}</PolyLoop></PlanarGeometry>
        </SpaceBoundary>`).join("");
      return `
      <Space id="${r.spId}" buildingStoreyIdRef="lev_${r.i}" zoneIdRef="zone_${r.spId}">
        <Name>${E(r.rm.code + " - " + r.rm.use)}</Name>
        <Area>${(r.extra?0:r.m.netArea).toFixed(6)}</Area>
        <Volume>${(r.m.netArea * r.h).toFixed(2)}</Volume>${sbXml}
      </Space>`;
    }).join("");

    const consXml = [...constructions.values()].map(c => `
  <Construction id="${c.id}">
    <Name>${E(c.name)}</Name>
    <Description>${E(c.desc)}</Description>
    <U-value unit="WPerSquareMeterK">${c.uVal.toFixed(3)}</U-value>
    ${(c.layers||[c.layerId]).map(k=>'<LayerId layerIdRef="'+k+'"/>').join("")}
  </Construction>`).join("");
    const layersXml = [...layersMap.values()].map(l => `
  <Layer id="${l.id}">
    <Name>${E(l.name)}</Name>
    <MaterialId materialIdRef="${l.matId}"/>
  </Layer>`).join("");
    const matsXml = [...materialsMap.values()].map(m => `
  <Material id="${m.id}">
    <Name>${E(m.name)}</Name>
    ${m.l?'<Description>'+E(m.l.mu?'µ = '+m.l.mu:'µ non disponibile')+'</Description><Thickness unit="Meters">'+(+m.l.thickness).toFixed(5)+'</Thickness><Conductivity unit="WPerMeterK">'+(+m.l.lambda).toFixed(5)+'</Conductivity>'+(m.l.density?'<Density unit="KgPerCubicM">'+(+m.l.density).toFixed(2)+'</Density>':''):'<R-value unit="SquareMeterKPerW">'+m.rVal.toFixed(4)+'</R-value>'}
  </Material>`).join("");
    const wtXml = [...windowTypes.values()].map(w => `
  <WindowType id="${w.id}">
    <Name>${E(w.name)}</Name>
    <Description>${E(w.desc)}</Description>
    <U-value unit="WPerSquareMeterK">${w.uVal.toFixed(3)}</U-value>
  </WindowType>`).join("");

    return `<?xml version="1.0" encoding="UTF-8"?>
<!-- OpenRilievo BIM v__OR_VERSION__ — Scope: All measured storeys, thermal model with analytical junctions (beta/indicative conventional U/Uw values require professional verification) -->
<gbXML xmlns="http://www.gbxml.org/schema" temperatureUnit="C" lengthUnit="Meters" areaUnit="SquareMeters" volumeUnit="CubicMeters" useSIUnitsForResults="true" version="${version==="7.03"?"7.03":"6.01"}">
  <Campus id="campus_1">
    ${[site.lat,site.lon,site.alt].every(Number.isFinite) ? `<Location>
      <ZipcodeOrPostalCode>${E(capVal)}</ZipcodeOrPostalCode>
      <Name>${E((site.comune||"ND") + " (" + (site.prov||"ND") + ") — Zona " + (site.zona||"ND") + " " + (site.gg??"ND") + " GG")}</Name>
      <Latitude>${Number(site.lat).toFixed(4)}</Latitude>
      <Longitude>${Number(site.lon).toFixed(4)}</Longitude>
      <Elevation>${Number(site.alt).toFixed(1)}</Elevation>
      <CADModelAzimuth>${Math.round(st.northDeg||0)}</CADModelAzimuth>
    </Location>` : "<!-- Località non impostata -->"}
    <Building id="bldg_1" buildingType="${E(bldgType)}">
      <Name>${E(st.name)}</Name>
      <Area>${internalRooms.reduce((s,r)=>s+(r.extra?0:r.m.netArea),0).toFixed(6)}</Area>${spacesXml}${levels.map((f,i)=>'<BuildingStorey id="lev_'+i+'"><Name>'+E(f.code+' '+f.name)+'</Name><Level>'+f.elevation+'</Level></BuildingStorey>').join('')}
    </Building>${surfaceBlocks.join("")}
  </Campus>${consXml}${layersXml}${matsXml}${wtXml}
  ${internalRooms.map(r=>'<Zone id="zone_'+r.spId+'"><Name>'+E('Zona '+r.rm.code)+'</Name></Zone>').join('')}
</gbXML>`;
  }
  function downloadGbXML(version="6.01") {
    try {
      const st = ProjectStore.state;
      if (![st.site?.lat,st.site?.lon,st.site?.alt].every(Number.isFinite)) { UI.closeModals(); UI.openSiteClimateModal(); Utils.toast("Imposta la località prima di esportare il gbXML."); return; }
      if (!st.northConfirmed) { UI.closeModals(); UI.openNorthAlert("gbxml"); return; }
      const xml=buildGbXMLString(version),n=Security.sanitizeFileName(st.name||"Rilievo","Rilievo");
      save(xml,n+"_gbXML_"+version+".xml","application/xml;charset=utf-8");
      UI.closeModals();Utils.toast("gbXML "+version+" · "+Security.sha256Hex(xml).slice(0,12));
    } catch (err) {
      Utils.toast(`❌ Errore export gbXML: ${err && err.message || err}`, 5000);
    }
  }

  // COMPLETE AUTOCAD & LIBRECAD COMPLIANT DXF EXPORTER (AC1015)
  function buildDXFString(floor=null) {
    const active=ProjectStore.state;
    const st=floor ? {...active, activeFloorId:floor.id, roomHeight:floor.height || active.roomHeight,
        ...Object.fromEntries(['walls','columns','stairs','rooms','electrical','openings','furniture'].map(k=>[k,floor[k]||[]]))} : active;
    if(floor) {
      st.rooms=st.rooms.map(r=>({...r}));
      Utils.autoNumberDuplicateRooms(st.rooms);
    }
    const out = [], p = (c, v) => { out.push(String(c), String(v)); };
    let minX = 0, minY = 0, maxX = 10, maxY = 10;
    if (st.walls.length) {
      minX = 1e9; minY = 1e9; maxX = -1e9; maxY = -1e9;
      for (const w of st.walls) { minX = Math.min(minX, w.x1, w.x2); minY = Math.min(minY, w.y1, w.y2); maxX = Math.max(maxX, w.x1, w.x2); maxY = Math.max(maxY, w.y1, w.y2); }
    }
    let hCounter = 0x100;
    const nextH = () => (hCounter++).toString(16).toUpperCase();
    p(0,"SECTION"); p(2,"HEADER");
    p(9,"$ACADVER"); p(1,"AC1015");
    p(9,"$HANDSEED"); p(5,"FFFFF");
    const scEl = document.getElementById("dxfScaleSel");
    const dxfScale = parseFloat(scEl ? scEl.value : "100") || 100;
    const txtScale = dxfScale <= 1 ? 1.0 : (dxfScale / 50);
    p(9,"$INSUNITS"); p(70,6);
    p(9,"$MEASUREMENT"); p(70,1);
    p(9,"$DIMSCALE"); p(40, txtScale.toFixed(3));
    p(9,"$LTSCALE"); p(40, (0.5 * txtScale).toFixed(3));
    p(9,"$EXTMIN"); p(10,(minX-2).toFixed(4)); p(20,(minY-2).toFixed(4)); p(30,0);
    p(9,"$EXTMAX"); p(10,(maxX+7).toFixed(4)); p(20,(maxY+2).toFixed(4)); p(30,0);
    p(0,"ENDSEC");

    p(0,"SECTION"); p(2,"TABLES");
    const hLtypeTbl = nextH();
    p(0,"TABLE"); p(2,"LTYPE"); p(5,hLtypeTbl); p(330,"0"); p(100,"AcDbSymbolTable"); p(70,4);
    const addLtype = (nm, desc, pat) => {
      p(0,"LTYPE"); p(5,nextH()); p(330,hLtypeTbl); p(100,"AcDbSymbolTableRecord"); p(100,"AcDbLinetypeTableRecord");
      p(2,nm); p(70,0); p(3,desc); p(72,65); p(73,pat.length); p(40, pat.reduce((s,v)=>s+Math.abs(v),0).toFixed(4));
      for (const seg of pat) { p(49, seg.toFixed(4)); p(74, 0); }
    };
    addLtype("BYBLOCK", "", []);
    addLtype("BYLAYER", "", []);
    addLtype("CONTINUOUS", "Solid line", []);
    addLtype("DASHED", "Dashed __ __ __", [0.15, -0.10]);
    p(0,"ENDTAB");

    const hLayerTbl = nextH();
    const allDxfLayers = [{ id: "0", cadColor: 7, lw: 25 }, { id: "NORD_PROGETTO", cadColor: 1, lw: 25 }, ...LAYERS_DEF.map(l => ({ id: l.id, cadColor: l.cadColor, lw: Math.round(ProjectStore.getLayerWeightMm(l.id) * 100) }))];
    p(0,"TABLE"); p(2,"LAYER"); p(5,hLayerTbl); p(330,"0"); p(100,"AcDbSymbolTable"); p(70, allDxfLayers.length);
    for (const l of allDxfLayers) {
      p(0,"LAYER"); p(5,nextH()); p(330,hLayerTbl); p(100,"AcDbSymbolTableRecord"); p(100,"AcDbLayerTableRecord");
      p(2,l.id); p(70,0); p(62,l.cadColor); p(6,"CONTINUOUS"); p(290,1); p(370, l.lw);
    }
    p(0,"ENDTAB");

    const hStyleTbl = nextH();
    p(0,"TABLE"); p(2,"STYLE"); p(5,hStyleTbl); p(330,"0"); p(100,"AcDbSymbolTable"); p(70,1);
    p(0,"STYLE"); p(5,nextH()); p(330,hStyleTbl); p(100,"AcDbSymbolTableRecord"); p(100,"AcDbTextStyleTableRecord");
    p(2,"STANDARD"); p(70,0); p(40,0.0); p(41,1.0); p(50,0.0); p(71,0); p(42,0.20); p(3,"txt"); p(4,"");
    p(0,"ENDTAB");
    p(0,"ENDSEC");

    // BLOCKS SECTION (Reusable CAD Blocks for Furniture, Sanitary & MEP!)
    p(0,"SECTION"); p(2,"BLOCKS");
    const defBlk = (name, drawFn) => {
      p(0,"BLOCK"); p(8,"0"); p(2,name); p(70,0); p(10,0); p(20,0); p(30,0); p(3,name);
      drawFn();
      p(0,"ENDBLK"); p(8,"0");
    };
    const bln = (x1,y1,x2,y2) => { p(0,"LINE"); p(8,"0"); p(10,x1.toFixed(4)); p(20,y1.toFixed(4)); p(30,0); p(11,x2.toFixed(4)); p(21,y2.toFixed(4)); p(31,0); };
    const bcirc = (cx,cy,r) => { p(0,"CIRCLE"); p(8,"0"); p(10,cx.toFixed(4)); p(20,cy.toFixed(4)); p(30,0); p(40,r.toFixed(4)); };
    const furnitureBlocks=new Map();
    const rect=(a,b,c,d)=>{bln(a,b,c,b);bln(c,b,c,d);bln(c,d,a,d);bln(a,d,a,b)};
    for(const f of st.furniture){
      const name=("OR_"+[f.kind,f.variant||f.family||"STD",Math.round(f.L*1000),Math.round(f.P*1000)].join("_")).toUpperCase().replace(/[^A-Z0-9_]/g,"_").slice(0,200);
      if(furnitureBlocks.has(name))continue;
      furnitureBlocks.set(name,true);
      defBlk(name,()=>{
        rect(-.5,-.5,.5,.5);
        if(f.kind==="sofa"){rect(-.5,-.5,-.41,.5);rect(.41,-.5,.5,.5);bln(-.41,.29,.41,.29);bln(0,.29,0,-.5)}
        if(f.kind==="bed"){rect(-.43,.17,-.04,.43);rect(.04,.17,.43,.43);bln(-.5,.1,.5,.1)}
        if(f.kind==="wardrobe"||f.kind==="kitchen"){const n=Math.min(10,Math.max(1,f.doors||Math.round(f.L/.6)));for(let i=0;i<n;i++){let x=i/n-.5;rect(x,-.5,x+1/n,.5);bln(x,-.5,x+1/n,.5)}}
        if(f.kind==="table")for(let i of [-.42,.42])for(let j of [-.42,.42])bcirc(i,j,.035);
        if(f.kind==="chair")bln(-.5,.37,.5,.37);
      });
    }
    defBlk("BLK_UNIT_BOX", () => { bln(-0.5,-0.5,0.5,-0.5); bln(0.5,-0.5,0.5,0.5); bln(0.5,0.5,-0.5,0.5); bln(-0.5,0.5,-0.5,-0.5); });
    defBlk("BLK_UNIT_CIRC", () => { bcirc(0,0,0.5); });
    defBlk("BLK_WC", () => { bln(-0.45,-0.5,0.45,-0.5); bln(0.45,-0.5,0.45,0.1); bln(-0.45,-0.5,-0.45,0.1); bcirc(0,0.1,0.45); bcirc(0,0.1,0.26); });
    defBlk("BLK_BIDET", () => { bln(-0.45,-0.5,0.45,-0.5); bln(0.45,-0.5,0.45,0.1); bln(-0.45,-0.5,-0.45,0.1); bcirc(0,0.1,0.45); bcirc(0,-0.3,0.08); });
    defBlk("BLK_LAVABO", () => { bln(-0.5,-0.5,0.5,-0.5); bln(0.5,-0.5,0.5,0.5); bln(0.5,0.5,-0.5,0.5); bln(-0.5,0.5,-0.5,-0.5); bln(-0.38,-0.25,0.38,-0.25); bln(0.38,-0.25,0.38,0.38); bln(0.38,0.38,-0.38,0.38); bln(-0.38,0.38,-0.38,-0.25); bcirc(0,-0.35,0.05); });
    defBlk("BLK_DOCCIA", () => { bln(-0.5,-0.5,0.5,-0.5); bln(0.5,-0.5,0.5,0.5); bln(0.5,0.5,-0.5,0.5); bln(-0.5,0.5,-0.5,-0.5); bln(-0.45,-0.45,0.45,0.45); bln(0.45,-0.45,-0.45,0.45); bcirc(0,0,0.07); });
    defBlk("BLK_SCRIVANIA", () => { bln(-0.5,-0.5,0.5,-0.5); bln(0.5,-0.5,0.5,0.5); bln(0.5,0.5,-0.5,0.5); bln(-0.5,0.5,-0.5,-0.5); bln(0.24,-0.5,0.24,0.5); bln(-0.24,-0.16,0.08,-0.16); bln(0.08,-0.16,0.08,0.16); bln(0.08,0.16,-0.24,0.16); bln(-0.24,0.16,-0.24,-0.16); bln(-0.20,0.5,0.20,0.5); bln(0.20,0.5,0.20,0.95); bln(0.20,0.95,-0.20,0.95); bln(-0.20,0.95,-0.20,0.5); });
    p(0,"ENDSEC");

    p(0,"SECTION"); p(2,"ENTITIES");
    const insBlk = (lyr, name, x, y, sx, sy, deg = 0) => {
      p(0,"INSERT"); p(8,lyr); p(2,name);
      p(10,x.toFixed(4)); p(20,y.toFixed(4)); p(30,0);
      p(41,sx.toFixed(4)); p(42,sy.toFixed(4)); p(43,1);
      if (Math.abs(deg)>0.1) { p(50,deg.toFixed(2)); }
    };
    const ln = (lyr, x1, y1, x2, y2, ltype = null) => {
      p(0,"LINE"); p(8,lyr); if (ltype) { p(6,ltype); }
      p(10,x1.toFixed(4)); p(20,y1.toFixed(4)); p(30,0);
      p(11,x2.toFixed(4)); p(21,y2.toFixed(4)); p(31,0);
    };
    const circ = (lyr, cx, cy, r, ltype = null) => {
      p(0,"CIRCLE"); p(8,lyr); if (ltype) { p(6,ltype); }
      p(10,cx.toFixed(4)); p(20,cy.toFixed(4)); p(30,0); p(40,r.toFixed(4));
    };
    const arc = (lyr, cx, cy, r, a0Deg, a1Deg, ltype = null) => {
      p(0,"ARC"); p(8,lyr); if (ltype) { p(6,ltype); }
      p(10,cx.toFixed(4)); p(20,cy.toFixed(4)); p(30,0); p(40,r.toFixed(4));
      p(50,(((a0Deg%360)+360)%360).toFixed(2)); p(51,(((a1Deg%360)+360)%360).toFixed(2));
    };
    const txt = (lyr, x, y, h, s, rotDeg = 0) => {
      p(0,"TEXT"); p(8,lyr); p(10,x.toFixed(4)); p(20,y.toFixed(4)); p(30,0);
      p(40,(h * txtScale).toFixed(3)); p(1,String(s)); if (Math.abs(rotDeg)>0.1) { p(50,rotDeg.toFixed(2)); }
    };
    const box2D = (lyr, cx, cy, L, P, deg = 0, ltype = null) => {
      const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), hx = L/2, hy = P/2;
      const pts = [[-hx,-hy],[hx,-hy],[hx,hy],[-hx,hy]].map(([lx,ly]) => [cx + lx*c - ly*s, cy + lx*s + ly*c]);
      for (let i=0;i<4;i++) ln(lyr, pts[i][0], pts[i][1], pts[(i+1)%4][0], pts[(i+1)%4][1], ltype);
    };
    const dxfDim = (x1, y1, x2, y2, off, label) => {
      const dx=x2-x1, dy=y2-y1, len=Math.hypot(dx,dy); if (len<0.04) return;
      const nx=-dy/len, ny=dx/len;
      const ax=x1+nx*off, ay=y1+ny*off, bx=x2+nx*off, by=y2+ny*off;
      ln("QUOTE_UNI", x1, y1, ax, ay); ln("QUOTE_UNI", x2, y2, bx, by); ln("QUOTE_UNI", ax, ay, bx, by);
      const ang = Math.atan2(by-ay, bx-ax), tk = 0.05;
      for (const [px,py] of [[ax,ay],[bx,by]]) { const a=ang+Math.PI/4; ln("QUOTE_UNI", px-Math.cos(a)*tk, py-Math.sin(a)*tk, px+Math.cos(a)*tk, py+Math.sin(a)*tk); }
      let deg = ang * 180 / Math.PI; if (deg > 90) deg -= 180; if (deg <= -90) deg += 180;
      txt("QUOTE_UNI", (ax+bx)/2 + nx*0.04, (ay+by)/2 + ny*0.04, 0.09, label, deg);
    };

    // 1. WALLS (cleanly segmented at every opening!) + UNI DIMENSIONS
    for (const w of st.walls) {
      const m = Utils.computeWallMiter(w, st.walls), v = m.v, wOffD = m.off || Utils.getWallOffsets(w);
      const lyr = w.wallType === "external" ? "MURI_ESTERNI" : "MURI_INTERNI_TRAMEZZI";
      const ops = st.openings.filter(o => o.hostWallId === w.id).sort((a,b) => a.distanceFromStart - b.distanceFromStart);
      const segs = []; let cur = 0;
      for (const op of ops) { if (op.distanceFromStart > cur) segs.push([cur, op.distanceFromStart]); cur = op.distanceFromStart + op.width; }
      if (cur < v.len) segs.push([cur, v.len]);
      for (const [d0, d1] of segs) {
        const isF = d0 < 0.005, isL = d1 > v.len - 0.005;
        const i1 = isF ? m.in1 : { x: w.x1 + v.ux * d0 + v.nx * wOffD.dIn, y: w.y1 + v.uy * d0 + v.ny * wOffD.dIn };
        const i2 = isL ? m.in2 : { x: w.x1 + v.ux * d1 + v.nx * wOffD.dIn, y: w.y1 + v.uy * d1 + v.ny * wOffD.dIn };
        const e1 = isF ? m.ext1 : { x: i1.x + m.ox, y: i1.y + m.oy };
        const e2 = isL ? m.ext2 : { x: i2.x + m.ox, y: i2.y + m.oy };
        ln(lyr, i1.x, i1.y, i2.x, i2.y);
        ln(w.thicknessKnown ? lyr : "MURI_SPESSORE_IGNOTO", e1.x, e1.y, e2.x, e2.y, w.thicknessKnown ? null : "DASHED");
        ln(lyr, i1.x, i1.y, e1.x, e1.y);
        ln(lyr, i2.x, i2.y, e2.x, e2.y);
      }
      // UNI Dimensions
      const outSign = -wOffD.sIn, baseOff = wOffD.dOut + outSign * 0.52;
      if (ops.length) {
        let prev = 0;
        for (const op of ops) {
          if (op.distanceFromStart - prev > 0.05) dxfDim(w.x1+v.ux*prev, w.y1+v.uy*prev, w.x1+v.ux*op.distanceFromStart, w.y1+v.uy*op.distanceFromStart, baseOff, Utils.fmtDim(op.distanceFromStart-prev, st.unit));
          dxfDim(w.x1+v.ux*op.distanceFromStart, w.y1+v.uy*op.distanceFromStart, w.x1+v.ux*(op.distanceFromStart+op.width), w.y1+v.uy*(op.distanceFromStart+op.width), baseOff, Utils.fmtDim(op.width, st.unit));
          prev = op.distanceFromStart + op.width;
        }
        if (v.len - prev > 0.05) dxfDim(w.x1+v.ux*prev, w.y1+v.uy*prev, w.x2, w.y2, baseOff, Utils.fmtDim(v.len-prev, st.unit));
        dxfDim(w.x1, w.y1, w.x2, w.y2, wOffD.dOut + outSign*0.82, Utils.fmtDim(v.len, st.unit));
      } else {
        dxfDim(w.x1, w.y1, w.x2, w.y2, baseOff, Utils.fmtDim(v.len, st.unit));
      }
    }

    // 2. COLUMNS & STAIRS
    for (const c of (st.columns || [])) {
      if (c.kind === "column_round") circ("COLONNE_PILASTRI", c.x, c.y, c.L / 2);
      else box2D("COLONNE_PILASTRI", c.x, c.y, c.L, c.P, c.rotDeg || 0);
    }
    for (const sr of VillaTools.visibleSteps(st)) {
      box2D("COLONNE_PILASTRI", sr.x, sr.y, sr.L, sr.P, sr.rotDeg || 0);
      if (sr.kind === "elevator") {
        const nFl = sr.servedFloorIds?.length || (sr.autoFloors!==false?ProjectStore.getAllFloorsData().length:sr.floorsCount||1);
        const rad = (sr.rotDeg || 0) * Math.PI / 180, cR = Math.cos(rad), sR = Math.sin(rad);
        const pt = (lx, ly) => [sr.x + lx*cR - ly*sR, sr.y + lx*sR + ly*cR];
        const [a, b, c0, d0] = [pt(-sr.L/2,-sr.P/2), pt(sr.L/2,-sr.P/2), pt(sr.L/2,sr.P/2), pt(-sr.L/2,sr.P/2)];
        ln("COLONNE_PILASTRI", a[0], a[1], c0[0], c0[1]);
        ln("COLONNE_PILASTRI", b[0], b[1], d0[0], d0[1]);
        txt("COLONNE_PILASTRI", sr.x - 0.35, sr.y, 0.10, `ASCENSORE ${nFl}P`);
      } else {
        if(sr.config==='2_rampe_u'&&VillaTools.stairs(sr).ok){
          const {count,p1,p2}=VillaTools.stairs(sr),a=(sr.rotDeg||0)*Math.PI/180
          for(const j of [0,1])for(let k=0;k<=count;k++){
            const l=-sr.L/2+(j?(sr.endLandingL||0):0)+k*(j?p2:p1)/100
            const p=d=>{let v=(j?1:-1)*(sr.P/2-d)*(sr.climbDir==='DX'?-1:1);return [sr.x+l*Math.cos(a)-v*Math.sin(a),sr.y+l*Math.sin(a)+v*Math.cos(a)]}
            ln("COLONNE_PILASTRI",...p(0),...p(sr.rampW))
          }
        }
        txt("COLONNE_PILASTRI", sr.x - 0.35, sr.y, 0.10, `SCALA ${sr.L.toFixed(2)}x${sr.P.toFixed(2)}`);
      }
    }

    // 3. OPENINGS (Doors with swing arc / sliding leaf, Windows with glass centerline, Apertures)
    for (const op of st.openings) {
      const w = st.walls.find(w=>w.id===op.hostWallId); if (!w) continue;
      const v = Utils.wallVec(w), wOffOp = Utils.getWallOffsets(w), d0 = op.distanceFromStart, d1 = d0 + op.width;
      const ox = -v.nx * wOffOp.sIn * wOffOp.th, oy = -v.ny * wOffOp.sIn * wOffOp.th;
      const p0 = { x: w.x1 + v.ux*d0 + v.nx*wOffOp.dIn, y: w.y1 + v.uy*d0 + v.ny*wOffOp.dIn }, p1 = { x: w.x1 + v.ux*d1 + v.nx*wOffOp.dIn, y: w.y1 + v.uy*d1 + v.ny*wOffOp.dIn };
      const e0 = { x: p0.x + ox, y: p0.y + oy }, e1 = { x: p1.x + ox, y: p1.y + oy };
      if (op.kind === "aperture") {
        ln("INFISSI_APERTURE", p0.x, p0.y, p1.x, p1.y, "DASHED");
        ln("INFISSI_APERTURE", e0.x, e0.y, e1.x, e1.y, "DASHED");
      } else if (op.kind === "door") {
        if (op.doorType==="basculante"){
          ln("INFISSI_PORTE",p0.x,p0.y,p1.x,p1.y);
          const dx=v.nx*wOffOp.sIn*op.height,dy=v.ny*wOffOp.sIn*op.height;
          const q0={x:p0.x+dx,y:p0.y+dy},q1={x:p1.x+dx,y:p1.y+dy};
          for(const [a,b] of [[p0,q0],[q0,q1],[p1,q1],[p0,q1],[p1,q0]])ln("INFISSI_PORTE",a.x,a.y,b.x,b.y,"DASHED");
        }else if (op.doorType === "scorrevole") {
          const mx0=(p0.x+e0.x)/2, my0=(p0.y+e0.y)/2, mx1=(p1.x+e1.x)/2, my1=(p1.y+e1.y)/2;
          ln("INFISSI_PORTE", mx0, my0, mx1, my1, "DASHED");
          ln("INFISSI_PORTE", mx0 + (mx1-mx0)*0.25, my0 + (my1-my0)*0.25, mx1 + (mx1-mx0)*0.25, my1 + (my1-my0)*0.25);
        } else {
          const hStart = op.swingDir === "SX", oSign = (op.swingSense === "spingere" ? 1 : -1) * w.innerSide;
          const hx = hStart ? p0.x : p1.x, hy = hStart ? p0.y : p1.y;
          const lx = hx + v.nx * oSign * op.width, ly = hy + v.ny * oSign * op.width;
          ln("INFISSI_PORTE", hx, hy, lx, ly);
          const cPt = hStart ? p1 : p0;
          const aC = Math.atan2(cPt.y - hy, cPt.x - hx) * 180 / Math.PI;
          const aO = Math.atan2(ly - hy, lx - hx) * 180 / Math.PI;
          let diff = aO - aC; while (diff > 180) diff -= 360; while (diff < -180) diff += 360;
          arc("INFISSI_PORTE", hx, hy, op.width, diff >= 0 ? aC : aO, diff >= 0 ? aO : aC, "DASHED");
        }
        if (op.isEntrance) {
          const midA = d0 + op.width / 2, inX = v.nx * w.innerSide, inY = v.ny * w.innerSide;
          const bx = w.x1 + v.ux*midA - inX*(w.thickness + 0.44), by = w.y1 + v.uy*midA - inY*(w.thickness + 0.44);
          const tx = w.x1 + v.ux*midA - inX*(w.thickness + 0.04), ty = w.y1 + v.uy*midA - inY*(w.thickness + 0.04);
          ln("INFISSI_PORTE", bx, by, tx, ty);
          ln("INFISSI_PORTE", tx, ty, tx - inX*0.16 + v.ux*0.10, ty - inY*0.16 + v.uy*0.10);
          ln("INFISSI_PORTE", tx, ty, tx - inX*0.16 - v.ux*0.10, ty - inY*0.16 - v.uy*0.10);
        }
        txt("INFISSI_PORTE", (p0.x+p1.x)/2 + v.nx*w.innerSide*0.35, (p0.y+p1.y)/2 + v.ny*w.innerSide*0.35, 0.08, `${op.code} (${Utils.fmtDim(op.width,st.unit)}x${Utils.fmtDim(op.height,st.unit)})`);
      } else {
        ln("INFISSI_FINESTRE", p0.x, p0.y, p1.x, p1.y);
        ln("INFISSI_FINESTRE", e0.x, e0.y, e1.x, e1.y);
        ln("INFISSI_FINESTRE", (p0.x+e0.x)/2, (p0.y+e0.y)/2, (p1.x+e1.x)/2, (p1.y+e1.y)/2);
        txt("INFISSI_FINESTRE", (p0.x+p1.x)/2 + v.nx*w.innerSide*0.32, (p0.y+p1.y)/2 + v.ny*w.innerSide*0.32, 0.08, op.code);
        txt("INFISSI_FINESTRE", (p0.x+p1.x)/2 + ox - v.nx*w.innerSide*0.22, (p0.y+p1.y)/2 + oy - v.ny*w.innerSide*0.22, 0.08, `${Utils.fmtDim(op.width,st.unit)}x${Utils.fmtDim(op.height,st.unit)}`);
      }
    }

    // 4. FURNITURE & BATHROOM FIXTURES (Exported as named CAD BLOCK/INSERT!)
    for (const f of st.furniture) {
      const deg = f.rotDeg || 0;
      if (f.kind === "wc") insBlk("ARREDI", "BLK_WC", f.x, f.y, f.L, f.P, deg);
      else if (f.kind === "bidet") insBlk("ARREDI", "BLK_BIDET", f.x, f.y, f.L, f.P, deg);
      else if (f.kind === "sink") insBlk("ARREDI", f.sinkShape==="round" ? "BLK_UNIT_CIRC" : "BLK_LAVABO", f.x, f.y, f.L, f.P, deg);
      else if (f.kind === "shower") insBlk("ARREDI", "BLK_DOCCIA", f.x, f.y, f.L, f.P, deg);
      else if (f.kind === "desk") insBlk("ARREDI", "BLK_SCRIVANIA", f.x, f.y, f.L, f.P, deg);
      else if ((f.kind === "table" && (f.variant === "round_110" || f.variant === "coffee_80")) || f.kind === "plant") insBlk("ARREDI", "BLK_UNIT_CIRC", f.x, f.y, f.L, f.L, deg);
      else insBlk("ARREDI", ("OR_"+[f.kind,f.variant||f.family||"STD",Math.round(f.L*1000),Math.round(f.P*1000)].join("_")).toUpperCase().replace(/[^A-Z0-9_]/g,"_").slice(0,200), f.x, f.y, f.L, f.P, deg);
    }

    // 5. MEP & FIRE SAFETY SYMBOLS
    for (const el of st.electrical) {
      const lyr = el.layer || "IMPIANTI_LUCE";
      const p = ProjectStore.getHostedWorld(el,st.walls);
      const off = el.hostWallId ? Utils.getWallMountedOffset(p.wall, el.side, 0.10) : 0;
      const ex = p.x + p.nx * off, ey = p.y + p.ny * off;
      const symbolLength=el.kind==="radiator" && el.mat!=="Termoarredo" ?
        Utils.clamp(Math.round(el.elements||8),2,30)/10 : el.L;
      if (symbolLength && symbolLength > 0.25) box2D(lyr, ex, ey, symbolLength, 0.10, p.angle * 180 / Math.PI);
      else circ(lyr, ex, ey, 0.06);
    }

    // 6. ROOM POLYLINES & ROOM LABELS
    for (const rm of (st.rooms || [])) {
      if (!rm.poly || rm.poly.length < 3) continue;
      for (let i = 0; i < rm.poly.length; i++) {
        const a = rm.poly[i], b = rm.poly[(i + 1) % rm.poly.length];
        ln("VANI_LOCALI", a.x, a.y, b.x, b.y, "DASHED");
      }
      const m = Utils.computeRoomNetArea(rm, st.walls, st.columns);
      txt("VANI_LOCALI", m.cx - 0.35, m.cy + 0.12, 0.11, rm.code);
      txt("VANI_LOCALI", m.cx - 0.35, m.cy - 0.02, 0.09, `(${rm.use})`);
      txt("VANI_LOCALI", m.cx - 0.35, m.cy - 0.16, 0.09, Utils.isRoomExternal(rm) ? `S=${m.netArea.toFixed(2)} mq (Est.)` : `S=${m.netArea.toFixed(2)} mq  V=${(m.netArea*(rm.height||st.roomHeight)).toFixed(2)} mc`);
    }

    // 7. IN-DRAWING SCHEDULES
    if (ProjectStore.isLayerOn("ABACHI_2D") && st.walls.length) {
      const tbData = Schedules.buildInDrawingTables(st);
      let curY = tbData.yTop;
      const rowH = 0.28, titleH = 0.34, gapY = 0.40;
      for (const tbl of tbData.tables) {
        const totW = tbl.cols.reduce((a, b) => a + b, 0);
        const totH = titleH + rowH * (1 + tbl.rows.length);
        const x0 = tbData.x0, x1 = x0 + totW, y0 = curY, y1 = curY - totH;
        ln("ABACHI_2D", x0, y0, x1, y0); ln("ABACHI_2D", x1, y0, x1, y1);
        ln("ABACHI_2D", x1, y1, x0, y1); ln("ABACHI_2D", x0, y1, x0, y0);
        txt("ABACHI_2D", x0 + 0.06, y0 - titleH * 0.68, 0.12, tbl.title);
        const allRows = [tbl.headers, ...tbl.rows];
        for (let rIdx = 0; rIdx < allRows.length; rIdx++) {
          const ry = y0 - titleH - rIdx * rowH;
          ln("ABACHI_2D", x0, ry, x1, ry);
          let cx = x0;
          for (let cIdx = 0; cIdx < tbl.cols.length; cIdx++) {
            if (rIdx === 0 && cIdx > 0) ln("ABACHI_2D", cx, y0 - titleH, cx, y1);
            txt("ABACHI_2D", cx + 0.05, ry - rowH * 0.68, 0.10, allRows[rIdx][cIdx] || "");
            cx += tbl.cols[cIdx];
          }
        }
        curY -= (totH + gapY);
      }
    }

    // 7. NORTH COMPASS ARROW (NORD_PROGETTO)
    (() => {
      const nx0 = (st.northPos && Number.isFinite(st.northPos.x)) ? st.northPos.x : (maxX + 0.85);
      const ny0 = (st.northPos && Number.isFinite(st.northPos.y)) ? st.northPos.y : (maxY + 0.55);
      const rad = ((st.northDeg || 0) * Math.PI) / 180;
      const tipX = nx0 + Math.sin(rad) * 0.45, tipY = ny0 + Math.cos(rad) * 0.45;
      circ("NORD_PROGETTO", nx0, ny0, 0.35);
      ln("NORD_PROGETTO", nx0, ny0, tipX, tipY);
      txt("NORD_PROGETTO", tipX + 0.08, tipY + 0.08, 0.16, `N ${Math.round(st.northDeg || 0)}°`);
    })();

    p(0,"ENDSEC"); p(0,"EOF");
    return out.join("\n");
  }
  // A floor is passed to the renderer as a read-only view. No switchFloor,
  // focus change, underlay reset, history event or implicit save.
  function dxfName(st,floor,ordinal=''){
    const scale=document.getElementById('dxfScaleSel')?.value || '100';
    const name=Security.sanitizeFileName(st.name || 'Rilievo','Rilievo').slice(0,95);
    const code=Security.sanitizeFileName(floor?.code || 'PT','Piano').slice(0,26);
    return ordinal+name+'_'+code+'_1-'+scale+'_BLOCCHI.dxf';
  }
  function downloadDXF(){
    const st=ProjectStore.state;
    const floor=ProjectStore.getAllFloorsData().find(f=>f.id===st.activeFloorId);
    save(buildDXFString(),dxfName(st,floor),'application/dxf');
    UI.closeModals();Utils.toast('DXF · '+(floor?.code||'PT')+' · disegno in metri');
  }
  function downloadFloorsDXF(){
    const st=ProjectStore.state, floors=ProjectStore.getAllFloorsData();
    const files=floors.map((floor,i)=>({
      name:dxfName(st,floor,String(i+1).padStart(2,'0')+'_'),
      content:buildDXFString(floor)
    }));
    if(!files.length)return;
    const safe=Security.sanitizeFileName(st.name||'Rilievo','Rilievo').slice(0,95);
    save(buildPortableZipBlob(files),safe+'_DXF_tutti_i_piani.zip','application/zip');
    UI.closeModals();Utils.toast(files.length+' piani · un DXF per livello');
  }

  function buildAIHandoffInstructions() {
    const st = ProjectStore.state;
    return [
      "# OPENRILIEVO BIM — DOSSIER STORICO, ARCHITETTURA E SUPERPROMPT PER NUOVA CHAT",
      "",
      "## 1. SUPERPROMPT OPERATIVO PRONTO DA INCOLLARE NELLA NUOVA CHAT",
      "Copia e incolla questo blocco all'avvio della nuova chat allegando il repository completo e solo dati sintetici:",
      "",
      "```text",
      "Agisci come Senior Software Architect, Ingegnere BIM (IFC4X3 / CAD UNI-CEI) e WebGL/Canvas Graphics Engineer.",
      "Ti allego i sorgenti modulari di OpenRilievo BIM e il relativo Dossier di Continuita' storica e tecnica.",
      "",
      "CONTESTO E MISSIONE DEL PROGETTO:",
      "- OpenRilievo BIM (autore: P. Marchione) e' una web app open source single-file offline-first nata per colmare il divario tra il rilievo speditivo in cantiere/sopralluogo (su smartphone Android/iOS, tablet o PC senza rete) e la modellazione OpenBIM/CAD professionale (IFC4X3_ADD2, IFC4 Termico, gbXML, DXF AC1015, Tavole PDF, Abachi RAI 1/8 e CME), eliminando il lock-in proprietario e i costi di licenza.",
      "- Licenza: EUPL-1.2 (codice, conforme OSI e Linee Guida AgID art. 69 CAD, copyleft forte anche in SaaS) e CC BY-SA 4.0 (documentazione).",
      "",
      "PROTOCOLLO OBBLIGATORIO DI LAVORO (DA SEGUIRE A OGNI INTERVENTO):",
      "1. VERIFICA DELL'ESISTENTE: Ispeziona sempre il codice reale dei sorgenti allegati prima di scrivere patch. Non riscrivere sezioni alla cieca e NON inserire mai tag letterali di apertura/chiusura script dentro template string JS (troncano il parser HTML).",
      "2. VINCOLI ARCHITETTONICI INDEROGABILI:",
      "   - Architettura 100% single-file HTML5 + CSS3 + Vanilla JS + Canvas 2D + WebGL 1.0, zero dipendenze esterne/CDN, CSP attiva con `connect-src 'none'`, `object-src 'none'`, `base-uri 'none'`.",
      "   - Preserva integralmente tutti i moduli (00..38 in questa versione), i 17 layer CAD/BIM, gli esportatori (IFC4X3_ADD2, IFC4 Termico, gbXML, DXF AC1015, Tavola PDF, Manuale PDF, PNG, OBJ, JSON, PKZIP puro JS con SHA-256, Cartella Progetto), la barra comandi vocali/CAD in italiano e il salvataggio multi-slot IndexedDB.",
      "   - Zero output audio / sintesi vocale (non usare mai `speechSynthesis`) e zero dialoghi nativi browser (`alert`, `confirm`, `prompt`).",
      "   - Avvio con launcher bianco. Demo visibili e richiudibili, stanza guidata e tour separati dai progetti personali.",
      "   - Regola infissi: tra due vani interni solo Porte (`IfcDoor`); Porte-Finestre (`PF`) solo tra vano interno ed esterno/balcone; Finestre (`F`) sui muri perimetrali esterni.",
      "3. SCOVARE BUG E VULNERABILITA': Controlla attivamente bilanciamento parentesi/graffe/quadre, stringhe/commenti, ID DOM, sanitizzazione JSON (`Security.validateAndSanitizeProjectJSON`), anti-XSS (`escHtml`/`escXml`), anti-CSV-injection, magic-bytes media e decompression bomb.",
      "4. Modifica src/, ricostruisci con node scripts/build-singlefile.mjs. Verifica avvio reale, node tests/run-tests.mjs e node tests/playwright-e2e.mjs --smoke. Verifica salvataggio e ripristino in profilo pulito. Riporta errori e prove non eseguite. Conserva CNAME e workflow. Non pubblicare senza autorizzazione.",
      "5. SUGGERIMENTI ORDINATI PER SINGOLI OGGETTI / ELEMENTI: Quando proponi migliorie o sviluppi futuri, organizzali sempre per singolo elemento BIM (Muri & Parapetti, Infissi & Varchi, Vani & Polilinee, Cucina modulare & Arredi, Sanitari & Impianti MEP, Sicurezza Antincendio, Scale & Pilastri, Import PDF Catastale / DXF).",
      "",
      "Conferma di aver acquisito il dossier storico, l'architettura completa e le regole operative, poi proponi una breve checklist di verifica dell'esistente e attendi le mie indicazioni.",
      "```",
      "",
      "---",
      "",
      "## 2. GENESI, MOTIVAZIONI E PERCHE' E' NATO OPENRILIEVO BIM",
      "1. **Il problema reale sul campo:** Durante i sopralluoghi edilizi, le perizie, le pratiche catastali/energetiche e le ristrutturazioni, il tecnico rileva misure su carta o su app chiuse e poi deve ridisegnare tutto da capo in studio su CAD o software BIM costosi.",
      "2. **La visione progettuale (P. Marchione):** Creare uno strumento **libero, gratuito, leggero e autonomo** che giri direttamente nel browser di uno smartphone, tablet o PC **senza installazioni, senza abbonamenti e senza server esterni**, trasformando in tempo reale il rilievo speditivo in un modello **OpenBIM (IFC4X3)** e **CAD (DXF)** interoperabile.",
      "3. **Sovranità digitale e trasparenza PA (EUPL-1.2 & Offline-first):**",
      "   - Rilasciato con **Licenza Pubblica dell'Unione Europea v. 1.2 (EUPL-1.2)** per garantire che il software resti per sempre aperto e riutilizzabile da professionisti, studenti e Pubbliche Amministrazioni (art. 69 CAD).",
      "   - Progettato con **CSP `connect-src 'none'`** per il lavoro locale. La dettatura può usare servizi del browser. Le destinazioni di salvataggio dipendono dalle scelte dell’utente.",
      "4. **Evoluzione incrementale guidata dall'uso reale:**",
      "   - *Fase 1 — Motore 2D/3D sincronizzato:* passaggio istantaneo tra pianta 2D (CAD tecnico UNI/CEI e vista materiali) e modello 3D dollhouse, con snap magnetico, polar tracking F10, quote cliccabili e arrotondamento modulare a 5 cm.",
      "   - *Fase 2 — Interoperabilità OpenBIM, Termica ed Energetica:* esportazione `IFC4X3_ADD2` (per Bonsai/BlenderBIM, Revit, Archicad), `IFC4 Termico` (solo involucro ed esposizioni), `gbXML` (Edilclima/EnergyPlus), `DXF AC1015` con blocchi nominati, abachi live (superfici, volumi, verifica RAI 1/8, computo CME) e database climatico offline dei località rapide italiani.",
      "   - *Fase 3 — Rilievo assistito da Foto 360°, Foto Parete e Planimetrie Catastali:* raddrizzamento prospettico foto parete, visualizzatore equirettangolare 360° con ricostruzione vani/arredi, importazione DXF e vettorializzazione offline di PDF catastali (CCITT G4/Flate/JPEG).",
      "   - *Fase 4 — Usabilità mobile e arredi parametrici avanzati (`v1.34_26` → `v__OR_VERSION__`):* accesso esplicito alla planimetria `DEMO` (Soggiorno, Cucina, Corridoio centrale, Disimpegno, Bagno, Balcone, Camera, Studio), tour guidato interattivo *Prima volta qui?*, manuale PDF auto-aggiornabile e **cucina modulare a oggetto unico** con moduli centrali `60/45 cm`, testate auto-adattate, riordino singoli moduli e tasto `↔ Centra su parete`.",
      "",
      "---",
      "",
      "## 3. ARCHITETTURA COMPLETA DEI MODULI INTERNI (SINGLE-FILE HTML — MODULI 0..17)",
      "0. **`Security`**: Anti-XSS (`escHtml`, `escAttr`, `escXml`), sanitizzazione schema JSON (`validateAndSanitizeProjectJSON`), anti-Prototype Pollution, anti-CSV Injection (`csvSafeCell`), verifica magic-bytes media (`validateMagicBytes`), strip EXIF + decompression bomb guard (`stripExifToDataUrl`) e hash integrità `SHA-256` puro JS (`sha256Hex`).",
      "1. **`SiteClimate`**: Database offline completo di tutti i 7.894 Comuni italiani (ISTAT + D.P.R. 412/93, CAP e Codici Catastali Belfiore) + Mappa zero-librerie On-Demand (OSM/Satellite/Catasto AdE WMS) (coordinate, altitudine, Zona Climatica A–F, Gradi Giorno, T_est di progetto, periodo riscaldamento D.P.R. 74/2013) + localizzazione GPS offline.",
      "2. **`Textures`**: Generatore procedurale di texture 512x512 (`parquet`, `ceramica`, `marmo`, `cotto`, `altro`) per Canvas 2D e WebGL 3D.",
      "3. **`BIM_CATALOG`**: Catalogo gerarchico a 6 categorie (`arredi`, `impianti`, `antincendio`, `infissi`, `strutture`, `altro`) con anteprime SVG (`tileSVG`), toggle battente/scorrevole e mappatura classi `IFC4X3`.",
      "4. **`Utils`**: `ifcGuid()`, `computeWallMiter()`, `getWallClearSpan()`, `polygonMetrics()`, `computeRoomNetArea()`, `isRoomExternal()`, `computeRoomRAI()`, `cardinalFromNormal()`, `getShowerWallSides()`, `detectRoomPolygonAt()`, `Mat4`, `rayOBB()`, `rayPlaneY()`.",
      "5. **`LAYERS_DEF` & `ProjectStore`**: 17 layer CAD/BIM con spessori in mm e colori AutoCAD ACI; persistenza multi-slot IndexedDB + localStorage; Undo/Redo a 30 livelli; `enforceConstraints()` (ancoraggio z=0, clash detection dispositivi nel vuoto varchi, calcolo auto Int/Est caldaie); `addRoomWithSharedWalls()`; `setWallLengthTopology()`; `beginCornerDrag()`/`moveCornerTo()`; **Motore Cucina Modulare** (`getKitchenModules()`, `setKitchenModuleType()`, `swapKitchenModules()`, `fitKitchenToNearestWall()`).",
      "6. **`MediaStore` & `CV360`**: Gestione foto/video equirettangolari 360° per singola stanza su IndexedDB.",
      "7. **`SnapEngine` & `PointerController`**: Snap su origine, angoli, perpendicolari, mediane, tracking polare F10, passo 5 cm, allineamenti polari X/Y e controller multi-touch/mouse/pen unificato.",
      "8. **`Plan2D`**: Rendering 2D doppia modalità (`2D Geom.` / `Materiali`), sfondo catastale calibrabile 2Pt + ROI, underlay DXF non editabile, quote UNI 7895 cliccabili (`drawUNIDim`/`hitDimText`), etichette vani adattive, rendering moduli cucina singoli e abachi tabellari in disegno (`ABACHI_2D`).",
      "9. **`Viewer360`**: Visualizzatore sferico 360°, ricostruzione stanza da spigoli pavimento+soffitto, rilievo infissi e auto-arredo 360°.",
      "10. **`WebGL3D`**: Engine WebGL 1.0 dollhouse 3D, pavimento 2D a terra (`📄 2D Terra`), vista *IFC Spaziale* (`🧊 IFC`), verifica interattiva varchi (`🔍 Varchi`), quote e badge 3D cliccabili, ombre e selezione/trascinamento diretto 3D.",
      "11. **`Schedules`**: Calcolo live KPI, Tab. 1 Vani & RAI 1/8, Tab. 2 Pareti & Intonaci (regola Vuoto per pieno), Tab. 3 Impianti MEP & Sicurezza Antincendio, export CSV.",
      "12. **`Exporters`**: Esportatori `IFC4X3_ADD2`, `IFC4 Termico`, `gbXML`, `DXF AC1015` (blocchi nominati + scale 1:1/1:50/1:100/1:200), PNG HD, Tavola PDF cliente, Manuale PDF versione (`printManualPDF`), OBJ, JSON, esportazione app `.HTML`, salvataggio cartella `OpenRilievo/01_...` e archivio `.ZIP` puro JS con `MANIFEST_SHA256.json`.",
      "13. **`UI`**: Pillola contestuale semantica (`#miniMenu`), menu visivi a figure (`#parapetFigureMenu`, `#objStyleMenu` con selettore moduli cucina), flyout dock sinistra, ispettore parametrico, dialoghi compatti custom e gestione progetti.",
      "14. **`WallPhoto`**: Raddrizzamento omografico foto parete interna e rilevamento automatico infissi/oggetti censiti.",
      "15. **`WalkScanner` & `VoiceCmd`**: Simulatore rilievo Walk-Through AR/LiDAR e parser comandi vocali/testuali CAD in italiano.",
      "16. **`CadastralAI`, `Triangulate`, `DXFImporter`, `OpeningReview`, `FeedbackHub`, `GuidedTour`**: Decodifica PDF catastale (CCITT G4/Flate/JPEG) + vettorializzazione muri/aperture/vani; triangolazione fuori squadro con diagonali; importatore DXF ASCII (solo Spazio Modello); revisione varchi; feedback auditato; tour interattivo *Prima volta qui?*.",
      "",
      "---",
      "",
      "## 4. CHECKLIST DI VERIFICA E SUGGERIMENTI PER SINGOLI ELEMENTI BIM",
      "- **Muri & Parapetti:** verifica mitering su angoli acuti/ottusi, blocco muri (`🔒 Muri`), conversione `30↔10` e stili parapetto (`Muratura`, `Ringhiera`, `Vetro`).",
      "- **Infissi & Varchi:** verifica quote `SX`/`L`/`DX` cliccabili, porta ingresso `P0` con freccia esterna, vasistas, cassonetto e revisione rapida varchi.",
      "- **Vani & Polilinee:** verifica polilinee rosse vincolate ai muri, detrazione pilastri/tramezzi, calcolo RAI 1/8 e volumi netti riscaldati.",
      "- **Cucina Modulare & Arredi:** verifica moduli centrali `60/45 cm`, adattamento automatico delle testate (`*`), scambio diretto moduli (`Lavello`/`Cottura`/`Base`), `↔ Centra su parete`, tavolo con stoviglie e scrivania.",
      "- **Sanitari & Impianti MEP:** verifica box doccia dinamico (vetro solo sui lati liberi), WC filo muro/sospeso con cassetta incassata, termosifoni (elementi × 10 cm), auto-rilevamento caldaia Int/Est e clash detection nel vuoto varchi.",
      "- **Sicurezza Antincendio:** verifica raggio copertura 15m/20m su estintori, idranti UNI 45, naspi, rilevatori fumo/gas, sprinkler e uscite di emergenza.",
      "- **Scale & Pilastri:** verifica scale 1 rampa / 2 rampe U e L con calcolo alzate e pilastri rettangolari/circolari.",
      "- **Import PDF Catastale / DXF:** verifica calibrazione 2Pt, esclusione cartiglio/layout, riconoscimento muri doppia linea e rilevamento vani chiusi.",
      "",
      "---",
      "",
      "## 5. PROCEDURA PER INIZIARE LA NUOVA CHAT",
      "1. Scarica il repository completo della versione in uso e questo documento (`OpenRilievo_BIM_v__OR_VERSION___Specifiche_AI.md`).",
      "2. Apri una nuova chat con l'A.I., allega i sorgenti e questo dossier, senza dati personali e incolla il **Superprompt** della Sezione 1.",
      "3. Indica su quale singolo oggetto/elemento BIM vuoi intervenire per primo."
    ].join("\r\n");
  }

  function downloadAIInstructions() {
    save(buildAIHandoffInstructions(), "OpenRilievo_BIM_v__OR_VERSION___Specifiche_AI.md", "text/markdown;charset=utf-8");
    UI.closeModals();
    Utils.toast("📝 Specifiche Markdown (.MD) scaricate!");
  }

  function copyAIInstructions() {
    const txt = buildAIHandoffInstructions();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => {
        Utils.toast("📋 Prompt e Istruzioni AI copiati negli appunti!");
      }).catch(() => fallbackCopyText(txt));
    } else {
      fallbackCopyText(txt);
    }
  }

  function fallbackCopyText(txt) {
    const ta = document.createElement("textarea");
    ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.focus(); ta.select();
    try { document.execCommand("copy"); Utils.toast("📋 Prompt e Istruzioni AI copiati!"); }
    catch (_) { downloadAIInstructions(); }
    ta.remove();
  }

  let _frozenSnapCache = null;
  function buildReleaseSnapshot(forceRebuild = false) {
    if (typeof ProjectStore.getAllFloorsData === "function") ProjectStore.getAllFloorsData();
    const st = ProjectStore.state;
    const safeName = Security.sanitizeFileName(st.name || "Rilievo", "Rilievo");
    const rev = Number(st.revision) || 1;
    const jsonStr = JSON.stringify(st, null, 2);
    const cacheKey = `${st.projectId || "proj"}:${rev}:${Security.sha256Hex(jsonStr)}`;
    if (!forceRebuild && _frozenSnapCache && _frozenSnapCache.cacheKey === cacheKey) {
      return _frozenSnapCache.snapshot;
    }
    const ifc4x3Str = buildIFC4X3String();
    const ifcThermStr = buildIFC4ThermalString();
    let gbXmlStr="",gbFail="";
    try {gbXmlStr=buildGbXMLString()}catch(e){gbFail="gbXML non esportato. "+String(e.message||e)}
    const dxfStr = buildDXFString();
    const csvStr = Schedules.buildCSVString();
    const aiMdStr = buildAIHandoffInstructions();
    const cleanHtmlStr = getCleanSelfHTML();
    const enc = new TextEncoder();
    const mk = (name, content, scope) => ({
      name: Security.sanitizeFileName(name),
      scope,
      content,
      bytes: enc.encode(content).length,
      sha256: Security.sha256Hex(content)
    });
    const files = {
      json: mk(`${safeName}_progetto.json`, jsonStr, "Edificio completo (tutti i piani)"),
      ifc4x3: mk(ifcFileName(st.name, "IFC4X3"), ifc4x3Str, "Edificio completo (tutti i piani)"),
      ifc4Thermal: mk(ifcFileName(st.name, "IFC4_Termico"), ifcThermStr, "Involucro multipiano · beta"),
      gbxml:gbFail?mk("gbXML_non_esportato.txt",gbFail,"Geometria da controllare"):mk(`${safeName}_gbXML.xml`, gbXmlStr, "Involucro multipiano · beta"),
      dxf: mk(`${safeName}_COMPLETO.dxf`, dxfStr, "Piano attivo (CAD 2D)"),
      csv: mk(`${safeName}_abachi_RAI_CME.csv`, csvStr, "Tutti i piani (abachi metrici)"),
      aiMd: mk("ISTRUZIONI_NUOVA_CHAT_AI.md", aiMdStr, "Documentazione tecnica"),
      appHtml: cleanHtmlStr ? mk("OpenRilievo_BIM_v__OR_VERSION__.html", cleanHtmlStr, "Applicazione pulita (priva di dati locali)") : null
    };
    const list = [files.aiMd, files.ifc4x3, files.ifc4Thermal, files.gbxml, files.dxf, files.csv, files.json];
    if (files.appHtml) list.splice(1, 0, files.appHtml);
    const manifest = {
      format: "OpenRilievo_BIM_Package",
      title: "OpenRilievo BIM — Rilievo Speditivo e Modellazione OpenBIM IFC4X3",
      version: APP_VERSION_TAG,
      license: "EUPL-1.2",
      softwareDeveloper: "P. Marchione",
      modelAuthor: (st.modelAuthor && st.modelAuthor.trim()) ? st.modelAuthor.trim() : "Non specificato",
      modelOrg: (st.modelOrg && st.modelOrg.trim()) ? st.modelOrg.trim() : "Non specificata",
      reviewer: (st.reviewer && st.reviewer.trim()) ? st.reviewer.trim() : "",
      author: (st.modelAuthor && st.modelAuthor.trim()) ? st.modelAuthor.trim() : "Non specificato",
      schemaVersion: st.schemaVersion || "1.8.0",
      revision: rev,
      generatedAt: new Date(Number(st.updatedAt) || Date.now()).toISOString(),
      projectId: Security.safeId(st.projectId, "proj"),
      projectName: st.name || "Rilievo",
      files: list.map(f => ({ name: f.name, scope: f.scope, bytes: f.bytes, sha256: f.sha256 }))
    };
    const snapshot = { safeName, rev, files, list, manifest, cacheKey };
    _frozenSnapCache = { cacheKey, snapshot };
    return snapshot;
  }

  function downloadProjectZIP() {
    const snap = buildReleaseSnapshot();
    const entries = [{ name: "MANIFEST_SHA256.json", content: JSON.stringify(snap.manifest, null, 2) }, ...snap.list.map(f => ({ name: f.name, content: f.content }))];
    save(buildSimpleZipBlob(entries), `${snap.safeName}_BIM_Pacchetto.zip`, "application/zip");
    UI.closeModals(); if(snap.files.gbxml.name.endsWith(".txt"))return Utils.toast(snap.files.gbxml.content,6000); Utils.toast(`🗜️ Pacchetto ZIP scaricato (rev.${snap.rev}, impronte SHA-256 coerenti)!`);
  }

  function downloadPNG() {
    const c = UI.getActiveTab() === "view3d" ? WebGL3D.canvas : Plan2D.canvas;
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `${ProjectStore.state.name.replace(/\s+/g,"_")}_render.png`;
    document.body.appendChild(a); a.click(); a.remove(); UI.closeModals(); Utils.toast("Immagine HD PNG salvata!");
  }
  function printPDFSheet() {
    const img2d = Plan2D.canvas.toDataURL("image/png"), d = Schedules.computeData(), st = ProjectStore.state, site = st.site || {}, E = Security.escHtml;
    const win = window.open("", "_blank"); if (!win) return Utils.toast("Consenti i popup per generare il PDF");
    win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Tavola — ${E(st.name)}</title><style>body{font-family:sans-serif;margin:24px;color:#1e293b}h1{margin:0 0 4px;font-size:20px}img{max-width:100%;border:1px solid #cbd5e1;border-radius:8px;margin:14px 0}table{width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:16px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}th{background:#f1f5f9}.ok{color:#15803d;font-weight:700}.ko{color:#b91c1c;font-weight:700}</style></head><body>` +
      `<h1>${E(st.name)} — Tavola Rilievo BIM, RAI &amp; CME</h1>` +
      `<div style="color:#475569;font-size:11.5px">OpenRilievo BIM v__OR_VERSION__ • Località: <b>${E(site.comune||"")} (${E(site.prov||"")})</b> • Zona Climatica <b>${E(site.zona||"ND")}</b> (${E(site.gg??"ND")} GG, T<sub>est</sub>=${E(site.tEst??"ND")}°C) • Nord: ${Math.round(st.northDeg||0)}° • S/V=${d.svRatio.toFixed(2)} m⁻¹</div>` +
      `<img src="${img2d}">` +
      `<h3>Tab. 1 — Abaco Vani &amp; Verifica Aeroilluminante (D.M. 5/7/1975 • Soglia 1/${d.raiRatioGlobal}, ${d.glassFactor===1?'Foro 100%':'Vetro 85%'})</h3>` +
      `<table><tr><th>Vano</th><th>Destinazione</th><th>Pavimento</th><th>Netta (m²)</th><th>H (m)</th><th>Vol. (m³)</th><th>S_fin (m²)</th><th>Esito RAI</th></tr>` +
      d.rooms.map(r=>`<tr><td>${E(r.code)}</td><td>${E(r.use)}</td><td>${E(r.mat)}</td><td><b>${r.floor.toFixed(2)}</b></td><td>${r.isExt?'—':r.h.toFixed(2)}</td><td>${r.isExt?'0.00':r.vol.toFixed(2)}</td><td>${r.rai.glazedArea.toFixed(2)}</td><td class="${r.rai.status==='ok'?'ok':(r.rai.status==='ko'?'ko':'')}">${E(r.rai.label)}</td></tr>`).join("") +
      `</table><h3>Tab. 2 — Abaco Pareti &amp; Esposizioni (Vuoto per pieno &lt; ${d.cmeThreshold.toFixed(2)} m²)</h3>` +
      `<table><tr><th>Parete</th><th>Tipo</th><th>Esp.</th><th>L (m)</th><th>H (m)</th><th>Lorda (m²)</th><th>Detraz.</th><th>Sup. CME (m²)</th></tr>` +
      d.walls.map(w=>`<tr><td>${E(w.name)}</td><td>${E(w.type)}</td><td>${E(w.exp)}</td><td>${w.len.toFixed(2)}</td><td>${w.h.toFixed(2)}</td><td>${w.g.toFixed(2)}</td><td>-${w.d.toFixed(2)}</td><td><b>${w.netCME.toFixed(2)}</b></td></tr>`).join("") +
      `</table><div style="font-size:10px;color:#64748b">Nota tecnica: parametri indicativi di supporto al rilievo; verifica normativa a carico del professionista abilitato.</div></body></html>`);
    win.document.close(); setTimeout(() => win.print(), 350);
  }
  function downloadOBJ() {
    const st = ProjectStore.state, out = ["# OpenRilievo BIM v__OR_VERSION__ OBJ"]; let vOff=1;
    const box=(n,cx,cy,cz,sx,sy,sz,y)=>{ out.push(`o ${n}`); const hx=sx/2,hy=sy/2,hz=sz/2,c=Math.cos(y),s=Math.sin(y); for(const[lx,ly,lz] of [[-hx,-hy,-hz],[hx,-hy,-hz],[hx,hy,-hz],[-hx,hy,-hz],[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]]) out.push(`v ${(cx+lx*c-ly*s).toFixed(4)} ${(cz+lz).toFixed(4)} ${(-(cy+lx*s+ly*c)).toFixed(4)}`); for(const q of [[1,2,3,4],[5,8,7,6],[1,5,6,2],[2,6,7,3],[3,7,8,4],[4,8,5,1]]) out.push(`f ${q.map(i=>i+vOff-1).join(" ")}`); vOff+=8; };
    for (const w of st.walls) { const v=Utils.wallVec(w), o=Utils.getWallOffsets(w).dMid; box(w.id,(w.x1+w.x2)/2+v.nx*o,(w.y1+w.y2)/2+v.ny*o,w.height/2,v.len,w.thickness,w.height,v.angle); }
    for (const f of st.furniture) box(f.id,f.x,f.y,f.H/2,f.L,f.P,f.H,f.rotDeg*Math.PI/180);
    save(out.join("\n"), `${st.name.replace(/\s+/g,"_")}.obj`); UI.closeModals(); Utils.toast("OBJ scaricato!");
  }
  function buildEmergencyJSONPayload() {
    if (typeof ProjectStore.getAllFloorsData === "function") ProjectStore.getAllFloorsData();
    const st = ProjectStore.state;
    const safeName = Security.sanitizeFileName(st.name || "Rilievo", "Rilievo");
    const content = JSON.stringify(st, null, 2);
    return { name: `${safeName}_progetto.json`, content, sha256: Security.sha256Hex(content) };
  }
  const downloadEncryptedJSON = async () => {
    const pwd = await UI.askInput("🔐 Cifra Rilievo (AES-256-GCM)", "Passphrase locale (min. 6 caratteri)", "", "password");
    if (!pwd) return;
    if (String(pwd).length < 6) return Utils.toast("⚠️ Inserisci una passphrase di almeno 6 caratteri.", 3000);
    try {
      const p = buildEmergencyJSONPayload();
      const encText = await Security.encryptProjectPayload(p.content, pwd);
      const fname = Security.sanitizeFileName(`${ProjectStore.state.name || "rilievo"}_cifrato.orsec.json`, "rilievo_cifrato.orsec.json");
      save(encText, fname, "application/json");
      UI.closeModals();
      Utils.toast("🔐 Archivio cifrato AES-256-GCM scaricato (100% locale)!", 3200);
    } catch (err) {
      Utils.toast("⚠️ Errore cifratura: " + (err && err.message ? err.message : String(err)), 3600);
    }
  };
  const downloadJSON = () => {
    const p = buildEmergencyJSONPayload();
    save(p.content, p.name, "application/json");
    UI.closeModals(); Utils.toast(`📦 JSON di emergenza scaricato (SHA-256: ${p.sha256.slice(0, 12)}…)`);
  };
  async function saveWithPickerOrDownload(blobOrText, filename, mimeType) {
    const blob = (blobOrText instanceof Blob) ? blobOrText : new Blob([blobOrText], { type: mimeType || "application/octet-stream" });
    const isPa = (typeof UI !== "undefined" && UI.isPaMode && UI.isPaMode());
    if (typeof window !== "undefined" && typeof window.showSaveFilePicker === "function") {
      try {
        const ext = filename.includes(".") ? "." + filename.split(".").pop().toLowerCase() : ".json";
        const fh = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: isPa ? "Destinazione autorizzata dall'ente (Modalità PA)" : "Copia portabile OpenRilievo BIM", accept: { [mimeType || "application/octet-stream"]: [ext] } }]
        });
        const wr = await fh.createWritable();
        await wr.write(blob);
        await wr.close();
        const actual = await fh.getFile();
        if (actual.size !== blob.size || Security.sha256Hex(new Uint8Array(await actual.arrayBuffer())) !== Security.sha256Hex(new Uint8Array(await blob.arrayBuffer())))
          throw new Error("Verifica copia non riuscita");
        return { status: "saved_verified", method: "file_picker", bytes: blob.size, filename };
      } catch (err) {
        if (err && err.name === "AbortError") return { status: "cancelled", method: "file_picker", bytes: blob.size, filename };
      }
    }
    save(blob, filename, mimeType);
    return { status: "download_started", method: "download", bytes: blob.size, filename };
  }

  function dataUrlToUint8Array(dataUrl) {
    const comma = String(dataUrl || "").indexOf(",");
    if (comma < 0) return new Uint8Array(0);
    const bin = atob(dataUrl.slice(comma + 1));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function uint8ArrayToDataUrl(u8, mime = "image/jpeg") {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    return `data:${mime};base64,${btoa(bin)}`;
  }

  function buildPortableZipBlob(entries) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    for (const e of entries) {
      const nameB = enc.encode(e.name);
      const dataB = (e.bytes instanceof Uint8Array) ? e.bytes : enc.encode(String(e.content || ""));
      const crc = crc32(dataB);
      const lh = new Uint8Array(30 + nameB.length), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint32(14, crc, true);
      lv.setUint32(18, dataB.length, true); lv.setUint32(22, dataB.length, true);
      lv.setUint16(26, nameB.length, true); lh.set(nameB, 30);
      parts.push(lh, dataB);

      const ch = new Uint8Array(46 + nameB.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, dataB.length, true); cv.setUint32(24, dataB.length, true);
      cv.setUint16(28, nameB.length, true); cv.setUint32(42, offset, true); ch.set(nameB, 46);
      central.push(ch);
      offset += lh.length + dataB.length;
    }
    const cdSize = central.reduce((s, a) => s + a.length, 0);
    const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    return new Blob([...parts, ...central, eocd], { type: "application/zip" });
  }

  async function parsePortableZip(arrayBuffer) {
    const u8 = new Uint8Array(arrayBuffer);
    const MAX_ENTRIES = 120, MAX_TOTAL_BYTES = 64 * 1024 * 1024;
    if (u8.length < 22 || u8.length > MAX_TOTAL_BYTES) throw new Error("Archivio ZIP non valido o oltre il limite di sicurezza (64 MiB)");
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocdPos = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocdPos = i; break; }
    }
    if (eocdPos < 0) throw new Error("Firma ZIP EOCD non trovata");
    const totalEntries = dv.getUint16(eocdPos + 10, true);
    const cdOffset = dv.getUint32(eocdPos + 16, true);
    if (totalEntries > MAX_ENTRIES) throw new Error(`Troppi file nell'archivio ZIP (${totalEntries} > ${MAX_ENTRIES})`);
    const dec = new TextDecoder();
    const out = new Map();
    let ptr = cdOffset, totalUncomp = 0;
    for (let i = 0; i < totalEntries; i++) {
      if (ptr + 46 > u8.length || dv.getUint32(ptr, true) !== 0x02014b50) throw new Error("Intestazione ZIP centrale corrotta");
      const method = dv.getUint16(ptr + 10, true);
      const expectedCRC = dv.getUint32(ptr + 16, true);
      const compSize = dv.getUint32(ptr + 20, true);
      const uncompSize = dv.getUint32(ptr + 24, true);
      const nameLen = dv.getUint16(ptr + 28, true);
      const extraLen = dv.getUint16(ptr + 30, true);
      const commLen = dv.getUint16(ptr + 32, true);
      const localOff = dv.getUint32(ptr + 42, true);
      const rawName = dec.decode(u8.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + commLen;
      if (!rawName || rawName.includes("\0") || rawName.startsWith("/") || rawName.startsWith("\\") || rawName.includes("..") || /^[A-Za-z]:/.test(rawName)) {
        throw new Error(`Percorso ZIP non sicuro bloccato: ${rawName}`);
      }
      if (rawName.endsWith("/")) continue;
      totalUncomp += uncompSize;
      if (totalUncomp > MAX_TOTAL_BYTES) throw new Error("Dimensione decompressa ZIP oltre il limite di sicurezza (64 MiB)");
      if (localOff + 30 > u8.length || dv.getUint32(localOff, true) !== 0x04034b50) throw new Error(`Header locale ZIP corrotto per ${rawName}`);
      const lNameLen = dv.getUint16(localOff + 26, true);
      const lExtraLen = dv.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const compSlice = u8.subarray(dataStart, dataStart + compSize);
      let fileBytes;
      if (method === 0) {
        fileBytes = compSlice;
      } else if (method === 8 && typeof DecompressionStream !== "undefined") {
        const ds = new DecompressionStream("deflate-raw");
        const reader = new Blob([compSlice]).stream().pipeThrough(ds).getReader();
        fileBytes = new Uint8Array(uncompSize);
        let pos = 0;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if (pos + value.length > uncompSize) { await reader.cancel(); throw new Error("Dimensione ZIP incoerente"); }
          fileBytes.set(value,pos); pos += value.length;
        }
        if (pos !== uncompSize) throw new Error("Archivio ZIP incompleto");
      } else {
        throw new Error(`Metodo compressione ZIP non supportato (${method}) per ${rawName}`);
      }
      if (out.has(rawName) || fileBytes.length !== uncompSize || crc32(fileBytes) !== expectedCRC)
        throw new Error("Voce ZIP duplicata o danneggiata: " + rawName);
      out.set(rawName, fileBytes);
    }
    return out;
  }

  async function downloadPortableZipWithPhotos(options={}) {
    ProjectStore.getAllFloorsData();
    const st = ProjectStore.state;
    const safeName = Security.sanitizeFileName(st.name || "Rilievo", "Rilievo");
    const pid = ProjectStore.getActiveProjId ? ProjectStore.getActiveProjId() : (st.projectId || "proj");
    const rev = Number(st.revision || 1);
    const mediaBundle = (typeof MediaStore !== "undefined" && MediaStore.exportProjectMediaBundle)
      ? await MediaStore.exportProjectMediaBundle(pid)
      : { expectedCount: 0, includedCount: 0, excludedCount: 0, isPartial: false, items: [] };

    const projJson = JSON.stringify(st, null, 2);
    if(st!==ProjectStore.state || pid!==ProjectStore.getActiveProjId())throw Error("Progetto cambiato durante il salvataggio");
    const entries = [{ name: "progetto.json", content: projJson }];
    const mediaManifest = [];
    let pIdx = 0;
    for (const it of mediaBundle.items) {
      pIdx++;
      const isPng = it.dataUrl.startsWith("data:image/png");
      const ext = isPng ? "png" : "jpg";
      const mime = isPng ? "image/png" : "image/jpeg";
      const relPath = it.kind === "wall_photo"
        ? `foto/pareti/${Security.safeId(it.floorId,"fl")}_${Security.safeId(it.wallId,"w")}_${Security.safeId(it.photoId || ("p"+pIdx),"wp")}.${ext}`
        : `foto/360/${Security.safeId(it.floorId,"fl")}_${Security.safeId(it.roomId,"rm")}_${pIdx}.${ext}`;
      const bin = dataUrlToUint8Array(it.dataUrl);
      entries.push({ name: relPath, bytes: bin });
      const metaRow = {
        kind: it.kind, projectId: pid, floorId: it.floorId, roomId: it.roomId,
        wallId: it.wallId || null, photoId: it.photoId || null,
        linked360RoomId: it.linked360RoomId || null, label: it.label || "",
        annotations: it.annotations || undefined,
        path: relPath, mime, bytes: bin.length,
        dataUrlSha256: it.sha256, binarySha256: Security.sha256Hex(bin)
      };
      if (it.originalDataUrl) {
        const oBin = dataUrlToUint8Array(it.originalDataUrl);
        const oPath = `foto/originali/${Security.safeId(it.floorId,"fl")}_${Security.safeId(it.wallId,"w")}_${Security.safeId(it.photoId || ("p"+pIdx),"wp")}.jpg`;
        entries.push({ name: oPath, bytes: oBin });
        metaRow.originalPath = oPath;
        metaRow.originalBinarySha256 = Security.sha256Hex(oBin);
      }
      mediaManifest.push(metaRow);
    }

    const manifestObj = {
      format: "OpenRilievo_PortableZip_v1", appVersion: APP_VERSION_TAG,
      projectId: pid, projectName: st.name || "Rilievo", revision: rev,
      createdAt: new Date().toISOString(),
      projectJsonSha256: Security.sha256Hex(projJson),
      photosExpected: mediaBundle.expectedCount, photosIncluded: mediaBundle.includedCount,
      photosExcluded: mediaBundle.excludedCount, isPartial: mediaBundle.isPartial,
      media: mediaManifest
    };
    if(options.portable20)await Archive20.extend(entries,manifestObj,options,st);
    entries.unshift({ name: "manifest.json", content: JSON.stringify(manifestObj, null, 2) });

    if (entries.length > 120 || new Blob([projJson]).size > 16 * 1024 * 1024 ||
        new Blob([JSON.stringify({ ...st,mediaBundle })]).size > 48 * 1024 * 1024)
      return Utils.toast("Copia ZIP troppo grande. Prova il backup JSON con foto o riduci gli allegati.", 5500);
    let zipBlob = buildPortableZipBlob(entries);
    if(options.password)zipBlob=await Archive20.protect(zipBlob,options.password);
    if(zipBlob.size>64*1024*1024)throw Error("ZIP oltre il limite di riapertura di 64 MiB");
    const suffix=options.complete?"completo":"copia_portabile";
    const outName = options.password?"OpenRilievo_"+suffix+"_protetto.zip":`${safeName}_${APP_VERSION_TAG}_rev${String(rev).padStart(2,"0")}_${suffix}.zip`;
    const res = await saveWithPickerOrDownload(zipBlob, outName, "application/zip");
    const partLbl = mediaBundle.isPartial ? ` ⚠️ PARZIALE (${mediaBundle.excludedCount} escluse)` : " (copia completa)";
    if (res.status === "cancelled") { Utils.toast("ℹ️ Salvataggio annullato: nessun file scritto.", 3400); return { ok: false, ...res, manifest: manifestObj }; }
    UI.closeModals();
    const actMsg = res.status === "saved_verified" ? "✅ Salvataggio verificato" : "⬇ Download avviato";
    Utils.toast(`${actMsg}: ${outName} · ${(zipBlob.size / 1024).toFixed(0)} KB · Foto ${mediaBundle.includedCount}/${mediaBundle.expectedCount}${partLbl}`, 5200);
    return { ok: res.status !== "cancelled", ...res, manifest: manifestObj };
  }

  async function importPortableZip(arrayBuffer, opts = {}) {
    const files = await parsePortableZip(arrayBuffer);
    const dec = new TextDecoder();
    if (!files.has("progetto.json")) throw new Error("Archivio ZIP privo di progetto.json");
    const projTxt = dec.decode(files.get("progetto.json"));
    const manifest = files.has("manifest.json") ? JSON.parse(dec.decode(files.get("manifest.json"))) : null;
    if (manifest?.format !== "OpenRilievo_PortableZip_v1" || !Array.isArray(manifest.media) ||
        manifest.media.length !== manifest.photosIncluded || !manifest.projectJsonSha256)
      throw new Error("Manifest della copia portabile assente o incoerente");
    if (manifest && manifest.projectJsonSha256 && Security.sha256Hex(projTxt) !== manifest.projectJsonSha256) {
      throw new Error("Verifica SHA-256 di progetto.json fallita");
    }
    const items = [];
    let missingPhotos = 0;
    if (manifest && Array.isArray(manifest.media)) {
      for (const m of manifest.media) {
        const bin = files.get(m.path);
        if (!bin) throw new Error("Manca la foto " + m.path);
        if (m.binarySha256 && Security.sha256Hex(bin) !== m.binarySha256) {
          throw new Error(`Hash SHA-256 non valido per l'immagine ${m.path}`);
        }
        const dataUrl = uint8ArrayToDataUrl(bin, m.mime || "image/jpeg");
        let originalDataUrl = undefined;
        if (m.originalPath) {
          const ob = files.get(m.originalPath);
          if (!ob || (m.originalBinarySha256 && Security.sha256Hex(ob) !== m.originalBinarySha256)) throw new Error("Foto di partenza mancante o danneggiata");
          {
            originalDataUrl = uint8ArrayToDataUrl(ob, "image/jpeg");
          }
        }
        items.push({
          kind: m.kind || "photo360", floorId: m.floorId || "fl_0", roomId: m.roomId || "default",
          wallId: m.wallId || null, photoId: m.photoId || null, linked360RoomId: m.linked360RoomId || null,
          label: m.label || "", annotations: m.annotations,
          sha256: Security.sha256Hex(dataUrl), dataUrl, originalDataUrl
        });
      }
    }
    const sources20=manifest.extras ? Archive20.verify(files,manifest) : {};
    const projObj = JSON.parse(projTxt);
    if (items.length || manifest.isPartial) {
      projObj.mediaBundle = {
        format: "OpenRilievo_MediaBundle_v2",
        expectedCount: manifest ? (manifest.photosExpected || items.length) : items.length,
        includedCount: items.length, excludedCount: missingPhotos,
        isPartial: missingPhotos > 0 || !!(manifest && manifest.isPartial), items
      };
    }
    const res = await ProjectStore.importProjectJSON(JSON.stringify(projObj), { mode: opts.mode || "copy", strictMedia: true, sources20 });
    return { ...res, missingPhotos, manifest };
  }

  async function downloadPortableBackupWithPhotos() {
    const st = ProjectStore.state;
    const safeName = Security.sanitizeFileName(st.name || "Rilievo", "Rilievo");
    const pid = ProjectStore.getActiveProjId ? ProjectStore.getActiveProjId() : (st.projectId || "proj");
    const mediaBundle = (typeof MediaStore !== "undefined" && MediaStore.exportProjectMediaBundle)
      ? await MediaStore.exportProjectMediaBundle(pid)
      : { format: "OpenRilievo_MediaBundle_v2", projectId: pid, expectedCount: 0, includedCount: 0, excludedCount: 0, isPartial: false, count: 0, items: [] };
    const payload = { ...JSON.parse(JSON.stringify(st)), mediaBundle };
    const content = JSON.stringify(payload, null, 2);
    if (new Blob([content]).size > 48 * 1024 * 1024) return Utils.toast("Backup oltre 48 MiB. Riduci gli allegati.", 5000);
    const sha = Security.sha256Hex(content);
    const outName = `${safeName}_${APP_VERSION_TAG}_backup_portabile_foto.json`;
    const res = await saveWithPickerOrDownload(content, outName, "application/json");
    if (res.status === "cancelled") { Utils.toast("ℹ️ Salvataggio annullato: nessun file scritto.", 3400); return { ok: false, status: "cancelled", mediaCount: 0, expectedCount: mediaBundle.expectedCount, excludedCount: mediaBundle.excludedCount, isPartial: mediaBundle.isPartial, bytes: 0, sha256: sha }; }
    UI.closeModals();
    const statusLbl = res.status === "saved_verified" ? "✅ Salvataggio verificato" : "⬇ Download avviato";
    const partLbl = mediaBundle.isPartial ? ` ⚠️ PARZIALE (${mediaBundle.excludedCount} foto escluse)` : " (completo)";
    Utils.toast(`${statusLbl}: ${mediaBundle.includedCount}/${mediaBundle.expectedCount} foto${partLbl} · ${(content.length / 1024).toFixed(0)} KB · SHA-256 ${sha.slice(0, 10)}…`, 5000);
    return { ok: res.status !== "cancelled", mediaCount: mediaBundle.includedCount, expectedCount: mediaBundle.expectedCount, excludedCount: mediaBundle.excludedCount, isPartial: mediaBundle.isPartial, bytes: content.length, sha256: sha };
  }
  function getCleanSelfHTML() {
    if (typeof window !== "undefined" && typeof window.__OPENRILIEVO_CLEAN_HTML__ === "string" && window.__OPENRILIEVO_CLEAN_HTML__.includes("<!DOCTYPE html>")) {
      return window.__OPENRILIEVO_CLEAN_HTML__;
    }
    if (typeof document === "undefined" || !document.documentElement) return "";
    const clone = document.documentElement.cloneNode(true);
    if (clone.querySelectorAll) {
      clone.querySelectorAll("script[src], link[href]").forEach(el => {
        const attr = el.getAttribute("src") || el.getAttribute("href") || "";
        if (/kaspersky|me\.kis\.v2\.scr|extension|chrome-extension|moz-extension/i.test(attr) || (el.tagName === "SCRIPT" && el.hasAttribute("src") && !attr.startsWith("./") && !attr.startsWith("blob:"))) {
          el.remove();
        }
      });
      const cspEl = clone.querySelector('meta[http-equiv="Content-Security-Policy"]');
      if (cspEl) {
        cspEl.setAttribute("content", "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; manifest-src 'self'; worker-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none';");
      }
      const c2d = clone.querySelector("#canvas2D");
      if (c2d) { c2d.removeAttribute("width"); c2d.removeAttribute("height"); }
      ["overlay3DLabels", "projectsList", "recentProjectsBox", "recentPopoverList", "fbHistoryBox", "inspBody", "tblStoreys", "tblRooms", "tblWalls", "tblMEP", "tblRoomsControls", "tblWallsControls", "schedKPI", "dockFlyout", "selRoom360", "wpDetectedList", "dxfLayersBox", "mlStatusText"].forEach(id => {
        const el = clone.querySelector("#" + id);
        if (el) el.innerHTML = id === "overlay3DLabels" ? '<svg id="svg3DDims"></svg>' : "";
      });
      ["inputProjName", "fbText", "cmdInput", "scSearchCap"].forEach(id => {
        const el = clone.querySelector("#" + id);
        if (el) { el.removeAttribute("value"); if ("value" in el) el.value = ""; if (el.tagName === "TEXTAREA") el.textContent = ""; }
      });
      clone.querySelectorAll(".modal-backdrop, #inspector, #miniMenu, #wallPopover, #parapetFigureMenu, #objStyleMenu, #recentPopover, #cmdBar, #cmdChips, #hud360Bar, #kitchenDrawHud, #closeWallHud, #wallJoinHud, #openingReviewHud, #tourOverlay, #tourCard").forEach(el => el.classList.remove("open"));
      const t = clone.querySelector("#toast"); if (t) { t.classList.remove("show"); t.textContent = ""; }
    }
    return "<!DOCTYPE html>\n" + (clone.outerHTML || "");
  }
  const downloadSelfHTML = () => {
    UI.closeModals();
    const html = getCleanSelfHTML();
    if (!html) return Utils.toast("⚠️ Copia distribuibile pulita non disponibile");
    save(html, "OpenRilievo_BIM_v__OR_VERSION__.html", "text/html;charset=utf-8");
    Utils.toast("App pulita OpenRilievo_BIM_v__OR_VERSION__.html salvata in Download (priva di dati locali)!");
  };

  function buildSimpleZipBlob(entries) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    for (const f of entries) {
      const nameBytes = enc.encode(f.name), dataBytes = (f.content instanceof Uint8Array) ? f.content : enc.encode(String(f.content || "")), crc = crc32(dataBytes);
      const lh = new Uint8Array(30 + nameBytes.length), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, dataBytes.length, true); lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true); lh.set(nameBytes, 30);
      parts.push(lh, dataBytes);
      const ch = new Uint8Array(46 + nameBytes.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, dataBytes.length, true); cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true); cv.setUint32(42, offset, true); ch.set(nameBytes, 46);
      central.push(ch); offset += lh.length + dataBytes.length;
    }
    const cdSize = central.reduce((s, a) => s + a.length, 0);
    const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    return new Blob([...parts, ...central, eocd], { type: "application/zip" });
  }

  async function saveProjectFolder(exportAll = false) {
    ProjectStore.saveNow(false);
    await ProjectStore.refreshProjectList();
    const st = ProjectStore.state, safeName = Security.sanitizeFileName(st.name || "Rilievo", "Rilievo");
    const list = ProjectStore.getProjectList();
    const jsonStr = JSON.stringify(st, null, 2);
    const ifcContent = buildIFC4X3String();
    const dxfContent = buildDXFString();
    const csvStr = Schedules.buildCSVString();
    const pad2 = (n) => String(n).padStart(2, "0");
    const readmeStr = `ARCHIVIO OPENRILIEVO BIM (v__OR_VERSION__ — EUPL-1.2)\nProgetto: ${st.name}\nStruttura: OpenRilievo/01_..., 02_..., 03_...\nContiene: progetto.json, IFC4X3, DXF, abachi CSV, App HTML e Istruzioni AI.\n`;

    if (window.showDirectoryPicker) {
      try {
        const pickedRoot = await window.showDirectoryPicker({ mode: "readwrite" });
        const orDir = await pickedRoot.getDirectoryHandle("OpenRilievo", { create: true });
        const writeIn = async (dirH, fname, content) => {
          const fh = await dirH.getFileHandle(fname, { create: true });
          const wr = await fh.createWritable(); await wr.write(content); await wr.close();
        };
        if (exportAll && list.length) {
          const sorted = [...list].reverse();
          let idx = 1;
          for (const rec of sorted) {
            const pName = Security.sanitizeFileName((rec.data && rec.data.name) || "Rilievo", "Rilievo");
            const folderName = `${pad2(idx)}_${pName}`;
            const pDir = await orDir.getDirectoryHandle(folderName, { create: true });
            await writeIn(pDir, `${folderName}_progetto.json`, JSON.stringify(rec.data, null, 2));
            if (rec.id === ProjectStore.getActiveProjId()) {
              await writeIn(pDir, `${folderName}_${APP_VERSION_TAG}_IFC4X3.ifc`, ifcContent);
              await writeIn(pDir, `${folderName}.dxf`, dxfContent);
              await writeIn(pDir, `${folderName}_abachi.csv`, csvStr);
            }
            idx++;
          }
          await writeIn(orDir, "OpenRilievo_BIM_v__OR_VERSION__.html", getCleanSelfHTML());
          await writeIn(orDir, "LEGGIMI.txt", readmeStr);
          UI.closeModals();
          Utils.toast(`📁 Cartella "OpenRilievo" creata con ${sorted.length} progetti (01_..${pad2(sorted.length)}_)!`, 3200);
          return;
        } else {
          let maxN = 0;
          if (orDir.values) {
            for await (const entry of orDir.values()) {
              const m = /^(\d{2,})_/.exec(entry.name || "");
              if (m) maxN = Math.max(maxN, parseInt(m[1], 10));
            }
          }
          const nextNum = pad2(maxN + 1);
          const folderName = `${nextNum}_${safeName}`;
          const subDir = await orDir.getDirectoryHandle(folderName, { create: true });
          await writeIn(subDir, "ISTRUZIONI_NUOVA_CHAT_AI.md", buildAIHandoffInstructions());
          await writeIn(subDir, "OpenRilievo_BIM_v__OR_VERSION__.html", getCleanSelfHTML());
          await writeIn(subDir, `${folderName}_progetto.json`, jsonStr);
          await writeIn(subDir, `${folderName}_${APP_VERSION_TAG}_IFC4X3.ifc`, ifcContent);
          await writeIn(subDir, `${folderName}.dxf`, dxfContent);
          await writeIn(subDir, `${folderName}_abachi.csv`, csvStr);
          await writeIn(subDir, "LEGGIMI.txt", readmeStr);
          UI.closeModals();
          Utils.toast(`📁 Salvato in "OpenRilievo/${folderName}/"!`, 3000);
          return;
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    const entries = [];
    if (exportAll && list.length) {
      const sorted = [...list].reverse();
      sorted.forEach((rec, i) => {
        const pName = Security.sanitizeFileName((rec.data && rec.data.name) || "Rilievo", "Rilievo");
        const fn = `${pad2(i + 1)}_${pName}`;
        entries.push({ name: `OpenRilievo/${fn}/${fn}_progetto.json`, content: JSON.stringify(rec.data, null, 2) });
        if (rec.id === ProjectStore.getActiveProjId()) {
          entries.push({ name: `OpenRilievo/${fn}/${fn}_${APP_VERSION_TAG}_IFC4X3.ifc`, content: ifcContent });
          entries.push({ name: `OpenRilievo/${fn}/${fn}.dxf`, content: dxfContent });
          entries.push({ name: `OpenRilievo/${fn}/${fn}_abachi.csv`, content: csvStr });
        }
      });
      entries.push({ name: "OpenRilievo/LEGGIMI.txt", content: readmeStr });
      const blob = buildSimpleZipBlob(entries);
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "OpenRilievo_Archivio_Progetti.zip"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      UI.closeModals();
      Utils.toast(`📦 Scaricato OpenRilievo_Archivio_Progetti.zip (${sorted.length} progetti 01_..${pad2(sorted.length)}_)!`, 3200);
      return;
    }
    const seqKey = "openrilievo_folder_seq_v1_29";
    const nextIdx = (parseInt(localStorage.getItem(seqKey) || "0", 10) || 0) + 1;
    try { localStorage.setItem(seqKey, String(nextIdx)); } catch (_) {}
    const folderName = `${pad2(nextIdx)}_${safeName}`;
    entries.push(
      { name: `OpenRilievo/${folderName}/${folderName}_progetto.json`, content: jsonStr },
      { name: `OpenRilievo/${folderName}/${folderName}_${APP_VERSION_TAG}_IFC4X3.ifc`, content: ifcContent },
      { name: `OpenRilievo/${folderName}/${folderName}.dxf`, content: dxfContent },
      { name: `OpenRilievo/${folderName}/${folderName}_abachi.csv`, content: csvStr },
      { name: `OpenRilievo/${folderName}/LEGGIMI.txt`, content: readmeStr }
    );
    const blob = buildSimpleZipBlob(entries);
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `OpenRilievo_${folderName}.zip`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    UI.closeModals();
    Utils.toast(`📁 Salvato "OpenRilievo/${folderName}/" in Download!`, 3000);
  }
  function printManualPDF() {
    const win = window.open("", "_blank");
    if (!win) return Utils.toast("Consenti i popup per generare il Manuale PDF");
    const ver = APP_VERSION_TAG;
    const famCount = Object.values(BIM_CATALOG).reduce((s, arr) => s + arr.length, 0);
    win.document.write(`<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Manuale Utente OpenRilievo BIM ${ver}</title>
<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;margin:28px;color:#0f172a;line-height:1.45;font-size:12px}
h1{margin:0 0 4px;font-size:21px;color:#0369a1}h2{margin:18px 0 6px;font-size:14.5px;border-bottom:1.5px solid #cbd5e1;padding-bottom:3px;color:#0f172a}
.meta{color:#475569;font-size:11px;margin-bottom:14px}.box{background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:10px}
table{width:100%;border-collapse:collapse;font-size:11px;margin-top:6px}th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left}th{background:#f1f5f9}</style></head><body>
<h1>OpenRilievo BIM ${ver} — Manuale Utente &amp; Guida Rapida</h1>
<div class="meta">Autore: P. Marchione • Licenza Software: EUPL-1.2 • Documentazione: CC BY-SA 4.0 • Architettura 100% Offline (CSP connect-src 'none') • Generato automaticamente dalla versione ${ver}</div>
<div class="box"><b>1. Avvio e Vista DEMO:</b> All'apertura l'app carica la planimetria <b>DEMO</b> completa (Soggiorno, Studio, Camera, Cucina, Disimpegno, Bagno e Balcone). Usa i tab in alto per passare tra <b>📷 +Foto 360</b>, <b>📐 Plan 2D</b>, <b>🧊 3D</b> e <b>📊 Abachi</b>.</div>
<div class="box"><b>2. Rilievo da Zero o Vano Rapido:</b> Premi <b>🆕 Nuovo</b> per iniziare un rilievo vuoto dall'origine (0,0,0), <b>⚡ Vano Rapido</b> per generare una stanza da L×P×H, oppure <b>📐 Fuori Sq.</b> per triangolare pareti oblique con diagonale.</div>
<div class="box"><b>3. Ricalco da PDF Catastale / DXF:</b> Tocca <b>🗺️ PDF/Sfondo</b> (oppure <b>📐 +DXF</b>) per importare una planimetria. Toccando lo sfondo compare la barra rapida in 4 step: <b>📏 Calibra 2Pt</b> → <b>🧱 Genera Muri</b> → <b>🚪 Genera Aperture</b> → <b>🏷️ Rileva Vani</b>.</div>
<div class="box"><b>4. Modifica Rapida &amp; Collegamento Muri:</b> Seleziona un muro e tocca <b>🔗 Collega</b>, quindi tocca il secondo muro per intersecarli a L o a T. Toccando arredi, parapetti o infissi, usa <b>⊞ Stile</b> per cambiare variante al volo.</div>
<h2>5. Riepilogo Catalogo BIM Integrato (${famCount} famiglie parametriche IFC4X3)</h2>
<table><tr><th>Categoria</th><th>Elementi principali</th><th>Classe IFC4X3</th></tr>
<tr><td>Arredi &amp; Sanitari</td><td>Divani, Tavoli con stoviglie, Letti, Armadi, Cucine modulari, Scrivanie, WC, Bidet, Lavabi, Docce</td><td>IfcFurnishingElement / IfcSanitaryTerminal</td></tr>
<tr><td>Infissi &amp; Aperture</td><td>Porte (battente, scorrevole, ingresso, varco), Finestre (1/2 ante, vasistas), Porte-Finestre</td><td>IfcDoor / IfcWindow / IfcOpeningElement</td></tr>
<tr><td>Impianti MEP</td><td>Quadri elettrici, Termosifoni (Ghisa/Alluminio/Termoarredo), Split/Fancoil, Caldaie, Scaldabagni, Luci, Prese</td><td>IfcElectricDistributionBoard / IfcSpaceHeater / IfcBoiler</td></tr>
<tr><td>Sicurezza Antincendio</td><td>Estintori (raggio 15m), Idranti UNI 45, Naspi, Pulsanti allarme, Rilevatori fumo/gas, Sprinkler, Uscite</td><td>IfcFireSuppressionTerminal / IfcAlarm / IfcSensor</td></tr>
<tr><td>Strutture &amp; Scale</td><td>Pilastri, Colonne, Parapetti (Muratura/Ringhiera/Vetro), Vani Scala (1 rampa, 2 rampe U/L)</td><td>IfcColumn / IfcRailing / IfcStair</td></tr></table>
<h2>6. Formati di Esportazione Aperti</h2>
<div class="box"><b>IFC4X3_ADD2</b> (modello completo) • <b>IFC4 Termico</b> (solo involucro) • <b>gbXML</b> (analisi energetica) • <b>DXF</b> (blocchi nominati e layer UNI/CEI) • <b>Tavola PDF</b> • <b>CSV</b> • <b>OBJ</b> • <b>Pacchetto ZIP completo</b>.</div>
<scr` + `ipt>window.onload=()=>setTimeout(()=>window.print(),250);<\/scr` + `ipt></body></html>`);
    win.document.close();
  }
  function printFascicoloPA() {
    UI.closeModals();
    const st = ProjectStore.state, d = Schedules.computeData(), site = st.site || {};
    const E = Security.escHtml;
    const allFl = ProjectStore.getAllFloorsData ? ProjectStore.getAllFloorsData() : [];
    const snap = buildReleaseSnapshot();
    const nowIso = new Date(Number(st.updatedAt) || Date.now()).toISOString().replace("T", " ").slice(0, 19) + " UTC";
    const planImg = Plan2D.captureFloor();

    let totBldgInt = 0, totBldgExt = 0, totBldgVol = 0;
    const floorRowsHtml = allFl.map(fl => {
      let fi = 0, fe = 0, fv = 0;
      for (const rm of (fl.rooms || [])) {
        const m = Utils.computeRoomNetArea(rm, fl.walls || [], fl.columns || []);
        const ext = Utils.isRoomExternal(rm);
        const hEff = Utils.getRoomEffectiveHeight(rm, fl.height || st.roomHeight);
        if (ext) fe += m.netArea; else { fi += m.netArea; if(VillaTools.heated(rm,fl))fv += m.netArea * hEff.hm; }
      }
      totBldgInt += fi; totBldgExt += fe; totBldgVol += fv;
      return `<tr><td><b>${E(fl.code)}</b></td><td>${E(fl.name)}</td><td>${fl.elevation>=0?"+":""}${(fl.elevation||0).toFixed(2)} m</td><td>${(fl.height||2.7).toFixed(2)} m</td><td><b>${fi.toFixed(2)} m²</b></td><td>${fe.toFixed(2)} m²</td><td><b>${fv.toFixed(2)} m³</b></td></tr>`;
    }).join("");

    const opRowsHtml = (st.openings || []).map(op => {
      const w = (st.walls || []).find(x => x.id === op.hostWallId);
      const uw = Utils.estimateOpeningUw(op);
      const kindLbl = op.kind === "door" ? (op.isEntrance ? "Porta Ingresso" : "Porta Interna") : (op.kind === "french_door" ? "Porta-Finestra" : (op.kind === "window" ? "Finestra" : "Varco libero"));
      return `<tr><td><b>${E(op.code)}</b></td><td>${E(kindLbl)}</td><td>${E(w ? ("Parete " + (w.wallCode || w.id)) : "—")}</td><td>${Number(op.width).toFixed(2)}×${Number(op.height).toFixed(2)} m</td><td>${(op.width * op.height).toFixed(2)} m²</td><td>${uw.uw > 0 ? uw.uw.toFixed(2) : "—"}</td><td>${E(uw.note)}</td></tr>`;
    }).join("") || `<tr><td colspan="7">Nessun infisso censito sul piano attivo.</td></tr>`;

    const manifestRows = snap.manifest.files.map(f =>
      `<tr><td><code>${E(f.name)}</code></td><td>${E(f.scope)}</td><td>${f.bytes}</td><td><code>${E(f.sha256)}</code></td></tr>`
    ).join("");

    const win = window.open("", "_blank");
    if (!win) return Utils.toast("Consenti i popup per stampare il Fascicolo SUE / PA");
    win.document.write(`<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Fascicolo SUE / Patrimonio PA — ${E(st.name)}</title><style>
      body{font-family:Arial,Helvetica,sans-serif;margin:18px;color:#0f172a;font-size:11.5px;line-height:1.4;}
      .hdr{border:2px solid #0f172a;padding:10px 14px;border-radius:6px;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;background:#f8fafc;}
      h1{margin:0;font-size:16px;color:#0369a1;} h2{margin:14px 0 6px;font-size:12.5px;color:#0f172a;border-bottom:1.5px solid #cbd5e1;padding-bottom:3px;text-transform:uppercase;}
      table{width:100%;border-collapse:collapse;font-size:10.2px;margin-bottom:10px;} th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;}
      th{background:#f1f5f9;font-size:9.5px;text-transform:uppercase;}
      .hash-box{background:#f1f5f9;border:1.5px solid #0369a1;border-radius:6px;padding:8px 10px;font-family:ui-monospace,Consolas,monospace;font-size:9px;word-break:break-all;margin-top:8px;}
      .kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0;}
      .kpi div{border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px;background:#fff;}
      .kpi span{display:block;font-size:9px;color:#64748b;text-transform:uppercase;} .kpi b{font-size:13px;color:#0369a1;}
      .ok{color:#15803d;font-weight:700;} .ko{color:#b91c1c;font-weight:700;}
      img.plan{width:100%;max-height:300px;object-fit:contain;border:1px solid #cbd5e1;border-radius:6px;margin:6px 0;}
      @media print{body{margin:10mm;}}
    </style></head><body>
      <div class="hdr">
        <div>
          <h1>🏛️ FASCICOLO TECNICO SUE / PATRIMONIO PUBBLICO · v__OR_VERSION__</h1>
          <div><b>Intervento / Immobile:</b> ${E(st.name)} (rev.${snap.rev}) • <b>Autore modello:</b> ${E(st.modelAuthor||"Non specificato")} (${E(st.modelOrg||"Organizzazione n.d.")}) • <b>Comune:</b> ${E(site.comune||"")} (${E(site.prov||"")})</div>
          <div><b>Clima (D.P.R. 412/93):</b> Zona ${E(site.zona||"ND")} • ${E(site.gg??"ND")} GG • T<sub>est</sub>=${E(site.tEst??"ND")}°C • Nord: ${Math.round(st.northDeg||0)}°</div>
        </div>
        <div style="text-align:right;font-size:10px;color:#334155;">
          <b>OpenRilievo BIM v__OR_VERSION__</b><br>Licenza EUPL-1.2 (Art. 69 CAD)<br>Data revisione: ${E(nowIso)}<br>Modalità: 100% Offline (CSP strict)
        </div>
      </div>
      <div class="kpi">
        <div><span>Sup. Interna Edificio</span><b>${totBldgInt.toFixed(2)} m²</b></div>
        <div><span>Sup. Esterna / Balconi</span><b>${totBldgExt.toFixed(2)} m²</b></div>
        <div><span>Volume con terminali censiti</span><b>${totBldgVol.toFixed(2)} m³</b></div>
        <div><span>Piani (IfcBuildingStorey)</span><b>${allFl.length} • S/V piano ${d.svRatio.toFixed(2)}</b></div>
      </div>
      <h2>Tab. 1 — Riepilogo Piani Edificio (IfcBuildingStorey)</h2>
      <table><thead><tr><th>Codice</th><th>Piano</th><th>Quota</th><th>H</th><th>Int. Netto</th><th>Esterni</th><th>Vol. con terminali</th></tr></thead><tbody>${floorRowsHtml}</tbody></table>
      <h2>Tab. 2 — Planimetria Piano Attivo (${E((allFl.find(x=>x.id===st.activeFloorId)||{}).name||"Piano Terra")})</h2>
      <img class="plan" src="${planImg}" alt="Planimetria piano attivo">
      <h2>Tab. 3 — Verifica Vani, RAI 1/${d.raiRatioGlobal} e Mansarde H<sub>m</sub> (Piano Attivo — da verificare con regolamento locale)</h2>
      <table><thead><tr><th>Vano</th><th>Destinazione</th><th>Sup. Netta</th><th>H / H<sub>m</sub></th><th>Vol. netto</th><th>S<sub>fin</sub></th><th>Esito RAI</th></tr></thead><tbody>
        ${d.rooms.map(r=>`<tr><td><b>${E(r.code)}</b></td><td>${E(r.use)}${r.isAttic?" ("+E(r.atticNote)+")":""}</td><td>${r.floor.toFixed(2)} m²</td><td>${r.isExt?"—":(r.isAttic?"Hm ":"")+r.h.toFixed(2)+" m"}</td><td>${r.vol.toFixed(2)} m³</td><td>${r.rai.glazedArea.toFixed(2)} m²</td><td class="${r.rai.status==="ko"?"ko":r.rai.status==="ok"?"ok":""}">${E(r.rai.label)}</td></tr>`).join("")}
      </tbody></table>
      <h2>Tab. 4a — Involucro Opaco e Trasmittanze U (Piano Attivo)</h2>
      <table><thead><tr><th>Parete</th><th>Tipologia</th><th>Esp.</th><th>L (m)</th><th>H (m)</th><th>U (W/m²K)</th><th>Origine / Nota</th><th>Sup. CME (m²)</th></tr></thead><tbody>
        ${d.walls.map(w=>`<tr><td>${E(w.name)}</td><td>${E(w.type)}</td><td>${E(w.exp)}</td><td>${w.len.toFixed(2)}</td><td>${w.h.toFixed(2)}</td><td>${w.uVal>0?w.uVal.toFixed(2):"—"}</td><td>${E(w.uNote)}</td><td>${w.netCME.toFixed(2)}</td></tr>`).join("")}
      </tbody></table>
      <h2>Tab. 4b — Abaco Infissi e Trasmittanze U<sub>w</sub> (Piano Attivo)</h2>
      <table><thead><tr><th>Cod.</th><th>Tipologia</th><th>Parete</th><th>Dimensioni</th><th>Sup.</th><th>U<sub>w</sub> (W/m²K)</th><th>Origine / Cassonetto</th></tr></thead><tbody>${opRowsHtml}</tbody></table>
      <h2>Tab. 5 — Manifesto Integrità Digitale SHA-256 (Revisione ${snap.rev} — coerente con download singoli e ZIP)</h2>
      <table><thead><tr><th>File</th><th>Ambito</th><th>Byte</th><th>SHA-256</th></tr></thead><tbody>${manifestRows}</tbody></table>
      <div class="hash-box">
        <b>Nota verifica integrità:</b> Le impronte SHA-256 sopra riportate coincidono con i byte esportati dai comandi JSON, IFC4X3 e Pacchetto ZIP per la stessa revisione (${snap.rev}). L'impronta consente la verifica di integrità del file; firma digitale, attribuzione e protocollazione sono adempimenti distinti del tecnico/RUP. I valori indicati come «stima» o «convenzionale» richiedono verifica tecnica.
      </div>
      <div style="margin-top:16px;display:flex;justify-content:space-between;font-size:10.5px;">
        <div><b>Il Tecnico Rilevatore / RUP:</b> ______________________________</div>
        <div><b>Protocollo / Pratica SUE:</b> ________________________</div>
      </div>
      </body></html>`);
    win.addEventListener("load",()=>setTimeout(()=>win.print(),350),{once:true});
    win.document.close();
  }

  return { configure10, downloadExtended, buildIFC4X3String, buildIFC4ThermalString, buildGbXMLString, buildDXFString, buildReleaseSnapshot, getCleanSelfHTML, buildAIHandoffInstructions, downloadAIInstructions, copyAIInstructions, downloadIFC4X3, downloadIFC4Thermal, downloadGbXML, downloadDXF, downloadFloorsDXF, downloadProjectZIP, downloadPNG, printPDFSheet, printFascicoloPA, printManualPDF, downloadOBJ, buildEmergencyJSONPayload, downloadJSON, downloadEncryptedJSON, APP_VERSION_NUM, APP_VERSION_TAG, crc32, buildPortableZipBlob, downloadPortableBackupWithPhotos, downloadPortableZipWithPhotos, importPortableZip, parsePortableZip, downloadSelfHTML, saveProjectFolder };
})();

/* ============================================================================
   MODULE 9: SEMANTIC UI CONTROLLER
   ============================================================================ */
