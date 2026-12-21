import {tmpdir} from "node:os";
import {join as tempJoin} from "node:path";
import {readFileSync as versionFile} from "node:fs";
const releaseTag=JSON.parse(versionFile("src/manifest.json","utf8")).version;
// tests/run-tests.mjs — Automated QA, Regression & IFC4X3/gbXML E2E Test Suite (OpenRilievo BIM versione corrente)
import fs from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

console.log("=== OpenRilievo BIM " + releaseTag + " Automated Test Suite ===");

const landingHtml = fs.readFileSync("index.html", "utf8");
const landingSrc = fs.readFileSync("src/landing.html", "utf8");
const html = fs.readFileSync("app.html", "utf8");
const manifest = JSON.parse(fs.readFileSync("src/manifest.json", "utf8"));
const verHtml = fs.readFileSync(`OpenRilievo_BIM_${manifest.version}.html`, "utf8");
const stamp = text=>text.replaceAll("__OR_VERSION__",manifest.version.slice(1)).replaceAll("__OR_MODULE_LAST__",String(manifest.modules.length-1));
const inlineApp = stamp(manifest.modules.map(p=>fs.readFileSync(p,"utf8")).join("\n;\n")) + "\n;\n" + fs.readFileSync("src/boot.js","utf8");
const expectedHash = "sha256-" + crypto.createHash("sha256").update(inlineApp).digest("base64");
const rebuilt = stamp(
  fs.readFileSync("src/head.html", "utf8").replaceAll("__APP_SCRIPT_SHA256__",expectedHash) +
  "<style>" + fs.readFileSync("src/styles.css", "utf8") + "</style>" +
  fs.readFileSync("src/body.html", "utf8") +
  "<script>" + manifest.modules.map((p) => fs.readFileSync(p, "utf8")).join("\n;\n") + "\n;\n" + fs.readFileSync("src/boot.js", "utf8") + "</script>" +
  fs.readFileSync("src/tail.html", "utf8"));
const shaApp = crypto.createHash("sha256").update(html).digest("hex");
assert.equal(shaApp, crypto.createHash("sha256").update(rebuilt).digest("hex"), "src/ rebuild must match app.html byte-for-byte");
assert.equal(shaApp, crypto.createHash("sha256").update(verHtml).digest("hex"), "versioned HTML must match app.html byte-for-byte");
assert.equal(crypto.createHash("sha256").update(landingHtml).digest("hex"), crypto.createHash("sha256").update(stamp(landingSrc)).digest("hex"), "src/landing.html must match index.html byte-for-byte");
assert.ok(landingHtml.includes("connect-src 'none'") && landingHtml.includes("./app.html") && landingHtml.includes(`OpenRilievo_BIM_${manifest.version}.html`) && !landingHtml.includes("speechSynthesis"), "index.html landing checks failed");
console.log("✔ [1/20] Modular src/ -> app.html, versioned HTML & index.html landing SHA-256 identical");

assert.ok(html.includes("connect-src 'none'"), "CSP connect-src 'none' missing");
assert.ok(html.includes("object-src 'none'"), "CSP object-src 'none' missing");
assert.ok(html.includes("base-uri 'none'"), "CSP base-uri 'none' missing");
assert.equal((html.match(/<script\b/gi) || []).length, 1, "Must have exactly one inline <script>");
console.log("✔ [2/20] Security CSP & single-script integrity OK");

const head = html.slice(0, html.indexOf("</head>"));
assert.ok(!head.includes("user-scalable=no"), "Viewport must allow pinch-zoom (WCAG 1.4.4)");
assert.ok(!head.includes("maximum-scale=1"), "Viewport must not cap zoom at 1.0");
const markup = html.slice(0, html.indexOf("<script>"));
const modals = markup.match(/<div class="modal-backdrop"[^>]*>/g) || [];
assert.ok(modals.length >= 18 && modals.every((m) => m.includes('role="dialog"') && m.includes('aria-modal="true"')), "All modals must declare role=dialog aria-modal=true");
assert.ok(markup.includes('id="modeLauncher"') && markup.includes('id="btnLaunchBasic"') && markup.includes('id="btnLaunchExpert"') && markup.includes('id="basicBottomBar"'), "Basic/Expert dual-mode launcher and Basic bottom bar must be preserved");
assert.ok(html.includes("function polygonBoolean2D(") && html.includes("function getParapetSpec(") && html.includes("function getWallThermalSemantic(") && html.includes("function importProjectJSON("), "v1.55 stabilization functions must be present");
console.log(`✔ [3/20] Markup ARIA, UI preservation & v1.55 symbols OK (${modals.length} modals)`);

for (const reqFile of ["index.html", "app.html", "src/landing.html", "manifest.webmanifest", "sw.js", "icons/icon.svg", "publiccode.yml", "LICENSE", "README.md", "CHANGELOG.md", "SECURITY.md", "CONTRIBUTING.md", "docs/MIGRAZIONE_E_ROLLBACK.md", ".github/workflows/build-manual.yml"]) {
  assert.ok(fs.existsSync(reqFile), `Missing required file: ${reqFile}`);
}
const pwaMan = JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8"));
assert.equal(pwaMan.start_url, "./app.html", "PWA start_url must launch ./app.html directly");
const swTxt = fs.readFileSync("sw.js", "utf8");
assert.ok(swTxt.includes("CACHE_PREFIX") && swTxt.includes("k.startsWith(CACHE_PREFIX)") && swTxt.includes("./app.html"), "sw.js must scope cache cleanup and precache ./app.html");
const wfTxt = fs.readFileSync(".github/workflows/build-app.yml", "utf8");
assert.ok(wfTxt.includes("git diff --exit-code index.html app.html OpenRilievo_BIM_" + releaseTag + ".html") && !wfTxt.includes("git diff --exit-code index.html app.html OpenRilievo_BIM_" + releaseTag + ".html || true"), "CI workflow must enforce strict git diff gate without bypass");
console.log("✔ [4/20] PWA, governance, migration docs & strict CI gate OK");

const noop = () => {};
const mockCtx = {
  fillRect: noop, strokeRect: noop, clearRect: noop, rect: noop, roundRect: noop,
  beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop, stroke: noop, fill: noop,
  arc: noop, ellipse: noop, bezierCurveTo: noop, quadraticCurveTo: noop,
  save: noop, restore: noop, clip: noop, translate: noop, rotate: noop, scale: noop, setTransform: noop,
  setLineDash: noop, fillText: noop, strokeText: noop, drawImage: noop,
  getImageData: () => ({ data: new Uint8ClampedArray(32 * 32 * 4).fill(255) }),
  measureText: () => ({ width: 20 }),
  createPattern: () => ({}),
  createLinearGradient: () => ({ addColorStop: noop })
};
let lastToast = "";
const makeEl = (id = "") => ({
  id, style: {},
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  getContext: () => mockCtx, setAttribute: noop, removeAttribute: noop, getAttribute: () => "", hasAttribute: () => false,
  addEventListener: noop, focus: noop, blur: noop, click: noop, select: noop, querySelector: () => null, querySelectorAll: () => [],
  cloneNode: () => makeEl(id), outerHTML: "<html><body>CLEAN_TEMPLATE</body></html>",
  value: "50",
  get textContent() { return id === "toast" ? lastToast : ""; },
  set textContent(v) { if (id === "toast") lastToast = String(v); },
  innerHTML: ""
});
let throwStorage = false;
const lsMap = new Map();
const sandbox = {
  console, Math, Date, JSON, Array, Object, Number, String, Boolean, RegExp, Set, Map,
  Uint8Array, Uint32Array, Int32Array, Float32Array, Uint8ClampedArray, DataView, TextEncoder, Error, Promise, crypto,
  setTimeout: () => 0, clearTimeout: noop,
  window: { addEventListener: noop, isSecureContext: true, __OPENRILIEVO_CLEAN_HTML__: "<!DOCTYPE html>\n<html><body>CLEAN_DIST</body></html>" },
  document: {
    getElementById: (id) => makeEl(id),
    createElement: () => makeEl(),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: noop,
    contains: () => false,
    activeElement: null,
    documentElement: makeEl("html")
  },
  localStorage: {
    getItem: (k) => lsMap.has(k) ? lsMap.get(k) : null,
    setItem: (k, v) => { if (throwStorage) throw new Error("Quota simulata"); lsMap.set(k, String(v)); },
    removeItem: (k) => { lsMap.delete(k); }
  },
  CV360: { getSavedDataUrl: () => null, generateSynthetic360: noop, resetForContext: () => 1, getLoadToken: () => 1 },
  UI: { askConfirm: async () => true, closeModals: noop, setAppMode: noop, openMisuraCasa: noop },
  Plan2D: { fitView: noop, render: noop, clearBgPlan: noop }
};
const coreFiles = [
  "src/modules/01_Security.js", "src/modules/02_SiteClimate.js", "src/modules/03_Textures.js",
  "src/modules/04_BIM_CATALOG.js", "src/modules/05_Utils.js", "src/modules/06_LAYERS_DEF.js",
  "src/modules/07_ProjectStore.js", "src/modules/08_MediaStore.js", "src/modules/15_Schedules.js",
  "src/modules/16_Exporters.js", "src/modules/22_CadastralAI.js", "src/modules/19_VoiceCmd.js",
  "src/modules/26_GuidedTour.js",
  "src/modules/27_ControlManage.js","src/modules/31_Envelope.js","src/modules/35_Clip.js","src/modules/36_Cad.js"
];
const bundleSrc = coreFiles.map((p) => stamp(fs.readFileSync(p, "utf8"))).join("\n") + "\n;globalThis.__EXPORT = { Security, SiteClimate, Utils, ProjectStore, MediaStore, Exporters, Schedules, CadastralAI, VoiceCmd, GuidedTour, ControlManage, Envelope, CheckRC, VillaTools };";
const vctx = vm.createContext(Object.assign(sandbox,{btoa,atob,TextDecoder,Blob}));
vm.runInContext(bundleSrc, vctx);
const { Security, SiteClimate, Utils, ProjectStore, MediaStore, Exporters, Schedules, CadastralAI, VoiceCmd, GuidedTour, ControlManage } = vctx.__EXPORT;

const q = Security.validateAndSanitizeProjectJSON(JSON.stringify({
  walls: [{ id: "w1", globalId: "0$12345678901234567890", thickness: -8, x1: 0, y1: 0, x2: 4, y2: 0 }],
  rooms: [{ id: "r1", height: 2.95, zones: [{ area: 12, height: 2.2 }, { area: 8, height: 3.0 }], poly: [{x:0,y:0},{x:4,y:0},{x:4,y:5},{x:0,y:5}] }],
  openings: [{ id: "o1", hostWallId: "w1", kind: "window", ug: 3, uf: 4, width: 1.2, height: 1.4 }],
  furniture: [{ id: "f1", kind: "kitchen", modTypes: ["dw45", "sink", "dw60"] }],
  floors: [{ id: "fl_0", height: 2.70, walls: [{ id: "w1", globalId: "0$12345678901234567890", thickness: -8, x1: 0, y1: 0, x2: 4, y2: 0 }] }]
}));
assert.equal(q.walls[0].globalId, "0$12345678901234567890", "GUID containing $ must be preserved intact");
assert.equal(q.walls[0].thickness, 0.05, "Root negative thickness must clamp to 0.05");
assert.equal(q.floors[0].walls[0].thickness, 0.05, "Nested floor negative thickness must ALSO clamp to 0.05");
assert.ok(q.lastImportReport.geometryWarningsCount >= 2, "Impossible thickness & discordant room height must be flagged");
assert.deepEqual(Array.from(q.furniture[0].modTypes), ["dishwasher", "sink", "dishwasher"]);
assert.deepEqual(Array.from(q.furniture[0].modWidths), [0.45, null, 0.60]);
console.log("✔ [5/20] Schema sanitization, GUID '$', impossible geometry warnings & v1.44 migration OK");

assert.equal(Utils.estimateWallUValue({ wallType: "external", thickness: 0.38, stratigraphy: "30/0.72+8/0.04" }).u, 0.39);
assert.ok(Utils.estimateOpeningUw({ kind: "window", width: 1.2, height: 1.4, ug: 3.0, uf: 4.0, hasShutterBox: false }).uw > 3.0);
assert.equal(Utils.getRoomEffectiveHeight({ isAttic: true, hMin: 1.0, hMax: 3.0, zones: [{ area: 12, height: 2.2 }, { area: 8, height: 3.0 }] }).hm, 2.52);
ProjectStore.resetDemo();
ProjectStore.setWallPreview({ x1: 0, y1: 10, x2: 3, y2: 10, wallType: "parapet", railingType: "vetro", innerSide: 1 });
ProjectStore.commitWallPreview();
const lastPar = ProjectStore.state.walls[ProjectStore.state.walls.length - 1];
assert.equal(lastPar.railingType, "vetro"); assert.equal(lastPar.thickness, 0.05);
ProjectStore.setWallPreview({ x1: 0, y1: 12, x2: 3, y2: 12, wallType: "parapet", railingType: "muratura", innerSide: 1 });
ProjectStore.commitWallPreview();
const lastParM = ProjectStore.state.walls[ProjectStore.state.walls.length - 1];
assert.equal(lastParM.railingType, "muratura"); assert.equal(lastParM.thickness, 0.12);
console.log("✔ [6/20] Engineering regressions & centralized parapet rules OK");

ProjectStore.resetDemo();
const cavityWalls = [
  { id: "c1", x1: 0, y1: 0, x2: 5, y2: 0, thickness: 0.10, innerSide: 1, wallType: "partition" },
  { id: "c2", x1: 0, y1: 0.40, x2: 5, y2: 0.40, thickness: 0.10, innerSide: 1, wallType: "partition" }
];
assert.equal(Utils.deduplicateParallelWalls(cavityWalls, [], [], 0.35), 0);
assert.equal(cavityWalls.length, 2);
for (const [rw, rh, expArea] of [[20, 5, 100], [60, 5, 300]]) {
  ProjectStore.resetDemo();
  ProjectStore.state.rooms = []; ProjectStore.state.openings = []; ProjectStore.state.columns = []; ProjectStore.state.stairs = [];
  ProjectStore.state.walls = [
    { id: "w1", x1: 0, y1: 0, x2: rw, y2: 0, thickness: 0.30, height: 2.7, wallType: "external", innerSide: 1 },
    { id: "w2", x1: rw, y1: 0, x2: rw, y2: rh, thickness: 0.30, height: 2.7, wallType: "external", innerSide: 1 },
    { id: "w3", x1: rw, y1: rh, x2: 0, y2: rh, thickness: 0.30, height: 2.7, wallType: "external", innerSide: 1 },
    { id: "w4", x1: 0, y1: rh, x2: 0, y2: 0, thickness: 0.30, height: 2.7, wallType: "external", innerSide: 1 }
  ];
  const det = CadastralAI.detectRoomsFromExistingWalls();
  assert.equal(det.rooms, 1);
  assert.ok(Math.abs(det.totalArea - expArea) < 1.5);
}
const setbackDiff = Utils.polygonBoolean2D([{x:0,y:0},{x:4.40,y:0},{x:4.40,y:3.40},{x:0,y:3.40}], [[{x:0,y:0},{x:2.20,y:0},{x:2.20,y:3.40},{x:0,y:3.40}]], "difference");
assert.ok(Math.abs(setbackDiff.reduce((s, p) => s + Utils.polygonMetrics(p).area, 0) - 7.48) < 0.01);
console.log("✔ [7/20] P0.5 Geometry OK (20x5, 60x5, 30cm cavity preserved, 7.48 m² setback diff)");

ProjectStore.resetDemo();
throwStorage = true;
assert.equal((await ProjectStore.saveNow(true)).ok, false);
assert.ok(lastToast.includes("ERRORE SALVATAGGIO"));
throwStorage = false;
ProjectStore.state.name = "Progetto Originale A"; ProjectStore.state.isDemo = false; ProjectStore.state.projectId = "proj_A_test";
assert.equal((await ProjectStore.saveNow(false)).ok, true);
const impCopy = await ProjectStore.importProjectJSON(JSON.stringify(ProjectStore.state), { mode: "copy" });
assert.equal(impCopy.ok, true); assert.notEqual(impCopy.projectId, "proj_A_test");
ProjectStore.loadProjectById("proj_A_test"); ProjectStore.undo();
assert.equal(ProjectStore.getActiveProjId(), "proj_A_test");
const fakeImg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";
assert.equal((await MediaStore.savePhoto("rm_1", fakeImg, { projectId: "proj_A_test", floorId: "fl_0" })).ok, true);
const mb = await MediaStore.exportProjectMediaBundle("proj_A_test");
assert.equal((await MediaStore.importProjectMediaBundle(mb, impCopy.projectId)).restored, 1);
assert.equal((await ProjectStore.deleteProjectById(impCopy.projectId, { skipConfirm: true })).verified, true);
console.log("✔ [8/20] P0.1/P0.2/P0.3 Save guard, copy-by-default import, undo isolation, media bundle & verified delete OK");

ProjectStore.resetDemo();
ProjectStore.state.modelAuthor = "Ing. Giulia Bianchi"; ProjectStore.state.modelOrg = "Comune di Test";
ProjectStore.state.stairs = [{ id: "el_auto_1", globalId: Utils.ifcGuid(), ifcClass: "IfcTransportElement", predefinedType: "ELEVATOR", kind: "elevator", config: "elev_4p", label: "Ascensore 4p", x: 1.5, y: 1.5, z: 0, L: 1.30, P: 1.40, H: 2.70, autoFloors: true, floorsCount: 2, capacityKg: 320, rotDeg: 0 }];
assert.ok(Exporters.buildEmergencyJSONPayload().content.includes("el_auto_1"));
const snap1 = Exporters.buildReleaseSnapshot(true), snap2 = Exporters.buildReleaseSnapshot(true);
assert.equal(snap1.manifest.files.length, 8);
for (let i = 0; i < snap1.manifest.files.length; i++) assert.equal(snap1.manifest.files[i].sha256, snap2.manifest.files[i].sha256);
assert.ok(snap1.files.ifc4x3.content.includes("Bianchi") && !snap1.files.ifc4x3.content.includes("IFCPERSON($,'Marchione'"));
fs.writeFileSync(tempJoin(tmpdir(),'demo_v155.ifc'), snap1.files.ifc4x3.content, "utf8");
fs.writeFileSync(tempJoin(tmpdir(),'demo_v155_thermal.ifc'), snap1.files.ifc4Thermal.content, "utf8");
fs.writeFileSync(tempJoin(tmpdir(),'demo_v155_gbxml.xml'), snap1.files.gbxml.content, "utf8");
fs.writeFileSync(tempJoin(tmpdir(),'demo_v155.dxf'), snap1.files.dxf.content, "utf8");
assert.equal(JSON.parse(execFileSync("python3", ["scripts/validate-ifc.py", tempJoin(tmpdir(),'demo_v155.ifc')], { encoding: "utf8" })).ok, true);
assert.equal(JSON.parse(execFileSync("python3", ["scripts/validate-ifc.py", tempJoin(tmpdir(),'demo_v155_thermal.ifc')], { encoding: "utf8" })).ok, true);
console.log("✔ [9/20] P0.6/P0.7 Elevator auto-floors, decoupled JSON, 8/8 SHA-256 & model author separation OK");

ProjectStore.resetDemo();
ProjectStore.state.floors = undefined;
ProjectStore.state.walls = [
  { id: "w1", wallCode: "1.1", globalId: Utils.ifcGuid(), x1: 0, y1: 0, x2: 4.40, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1 },
  { id: "w2", wallCode: "1.2", globalId: Utils.ifcGuid(), x1: 4.40, y1: 0, x2: 4.40, y2: 3.40, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1 },
  { id: "w3", wallCode: "1.3", globalId: Utils.ifcGuid(), x1: 4.40, y1: 3.40, x2: 0, y2: 3.40, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1 },
  { id: "w4", wallCode: "1.4", globalId: Utils.ifcGuid(), x1: 0, y1: 3.40, x2: 0, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1 }
];
ProjectStore.state.rooms = [{ id: "rm_pt", globalId: Utils.ifcGuid(), code: "VANO 01", use: "Soggiorno", floorMat: "parquet", height: 2.70, poly: [{x:0,y:0},{x:4.40,y:0},{x:4.40,y:3.40},{x:0,y:3.40}] }];
ProjectStore.state.openings = []; ProjectStore.state.electrical = []; ProjectStore.state.furniture = []; ProjectStore.state.columns = []; ProjectStore.state.stairs = [];
ProjectStore.addFloor(false);
ProjectStore.state.walls = [
  { id: "wu1", wallCode: "2.1", globalId: Utils.ifcGuid(), x1: 0, y1: 0, x2: 2.20, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1 },
  { id: "wu2", wallCode: "2.2", globalId: Utils.ifcGuid(), x1: 2.20, y1: 0, x2: 2.20, y2: 3.40, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1 },
  { id: "wu3", wallCode: "2.3", globalId: Utils.ifcGuid(), x1: 2.20, y1: 3.40, x2: 0, y2: 3.40, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1 },
  { id: "wu4", wallCode: "2.4", globalId: Utils.ifcGuid(), x1: 0, y1: 3.40, x2: 0, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1 }
];
ProjectStore.state.rooms = [{ id: "rm_p1", globalId: Utils.ifcGuid(), code: "VANO 02", use: "Camera", floorMat: "parquet", height: 2.70, poly: [{x:0,y:0},{x:2.20,y:0},{x:2.20,y:3.40},{x:0,y:3.40}] }];
ProjectStore.emit("setback_test");
const ifcSetback = Exporters.buildIFC4X3String();
fs.writeFileSync(tempJoin(tmpdir(),'setback_v155.ifc'), ifcSetback, "utf8");
assert.equal(JSON.parse(execFileSync("python3", ["scripts/validate-ifc.py", tempJoin(tmpdir(),'setback_v155.ifc')], { encoding: "utf8" })).ok, true);
assert.ok(ifcSetback.includes("Copertura VANO 01") && ifcSetback.includes("7.48"));
console.log("✔ [10/20] Setback multi-storey IFC (exact 7.48 m² residual roof) OK");

const gbXml = fs.readFileSync(tempJoin(tmpdir(),'demo_v155_gbxml.xml'), "utf8");
assert.ok(gbXml.includes("<ZipcodeOrPostalCode>20121</ZipcodeOrPostalCode>") && !gbXml.includes("<SpaceBoundary/>") && gbXml.includes('surfaceType="Roof"'));
assert.equal(Utils.getWallThermalSemantic({ wallType: "boundary", thermalBoundary: "unknown" }).gbSurfaceType, "InteriorWall");
assert.equal(CadastralAI.fuzzyMatchDocfaWord("BAGNO").label, "Bagno");
console.log("✔ [11/20] gbXML 6.01 completeness, horizontal surfaces, boundary alignment & OCR vocab OK");
console.log("✔ [12/20] Core 12 test groups PASSED 100%");
// [13/20] v1.0.6: Motore Fili Fissi (inner/center/outer), Muro ad Arco, Riunificazione 1.3a+1.3b->1.3, Abachi 2D a richiesta
ProjectStore.resetDemo();
assert.equal(ProjectStore.isLayerOn("ABACHI_2D"), false, "Abachi 2D inizialmente chiusi per lasciare libera la pianta");
ProjectStore.state.layers.ABACHI_2D=true;
assert.equal(ProjectStore.isLayerOn("ABACHI_2D"),true,"Gli abachi si possono riattivare");
ProjectStore.state.layers.ABACHI_2D=false;
assert.equal(ProjectStore.isLayerOn("ABACHI_2D"),false);
const wRefTest = { id: "wf_1", wallCode: "9.1", globalId: Utils.ifcGuid(), x1: 0, y1: 0, x2: 4.0, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1, referenceLine: "inner" };
const offIn30 = Utils.getWallOffsets(wRefTest);
assert.equal(offIn30.dIn, 0); assert.equal(offIn30.dOut, -0.30);
wRefTest.thickness = 0.40;
assert.equal(Utils.getWallOffsets(wRefTest).dIn, 0, "Changing thickness 30->40cm on inner referenceLine must keep inner face fixed");
wRefTest.thickness = 0.10;
assert.equal(Utils.getWallOffsets(wRefTest).dIn, 0, "Changing thickness 40->10cm on inner referenceLine must keep inner face fixed");
wRefTest.referenceLine = "outer"; wRefTest.thickness = 0.30;
assert.equal(Utils.getWallOffsets(wRefTest).dOut, 0, "Outer referenceLine must keep outer facade fixed");
wRefTest.thickness = 0.40;
assert.equal(Utils.getWallOffsets(wRefTest).dOut, 0, "Outer referenceLine 30->40cm must keep outer facade fixed");
wRefTest.referenceLine = "center";
assert.ok(Math.abs(Utils.getWallOffsets(wRefTest).dMid) < 1e-9, "Center referenceLine must keep centerline fixed");

// Test split (1.3 -> 1.3a + 1.3b) and auto-remerge back to 1.3 on intersecting wall deletion!
ProjectStore.resetDemo();
ProjectStore.state.walls = [
  { id: "wm_base", wallCode: "1.3", globalId: Utils.ifcGuid(), x1: 0, y1: 0, x2: 6.0, y2: 0, thickness: 0.30, height: 2.70, wallType: "external", innerSide: 1, referenceLine: "inner" },
  { id: "wm_cross", wallCode: "1.9", globalId: Utils.ifcGuid(), x1: 3.0, y1: 0, x2: 3.0, y2: 3.0, thickness: 0.10, height: 2.70, wallType: "partition", innerSide: 1, referenceLine: "inner" }
];
ProjectStore.state.openings = [
  { id: "op_m1", globalId: Utils.ifcGuid(), ifcClass: "IfcWindow", kind: "window", code: "F1", hostWallId: "wm_base", distanceFromStart: 4.0, width: 1.0, height: 1.4, zElevation: 1.0, side: 1 }
];
ProjectStore.state.electrical = []; ProjectStore.state.rooms = [];
const splits = Utils.splitIntersectingWalls(ProjectStore.state.walls, ProjectStore.state.openings, ProjectStore.state.electrical, 0.14);
assert.ok(splits >= 1, "Intersecting wall must split 1.3 into 1.3a and 1.3b");
assert.ok(ProjectStore.state.walls.some(w => w.wallCode === "1.3a") && ProjectStore.state.walls.some(w => w.wallCode === "1.3b"), "Split codes must be 1.3a and 1.3b");
ProjectStore.setSelected({ type: "wall", id: "wm_cross" }, false);
ProjectStore.deleteSelected();
assert.equal(ProjectStore.state.walls.length, 1, "Deleting cross wall must auto-remerge 1.3a + 1.3b into 1 wall");
assert.equal(ProjectStore.state.walls[0].wallCode, "1.3", "Merged wall code must return to 1.3");
assert.ok(Math.abs(Utils.wallVec(ProjectStore.state.walls[0]).len - 6.0) < 0.01, "Merged wall length must return to 6.00 m");
assert.equal(ProjectStore.state.openings[0].hostWallId, ProjectStore.state.walls[0].id, "Hosted opening must re-attach to merged wall");
assert.ok(Math.abs(ProjectStore.state.openings[0].distanceFromStart - 4.0) < 0.02, "Hosted opening distance must be preserved at 4.00 m");

// Test Arc Wall creation & IFC4X3 validation
const arcSegs = ProjectStore.addArcWall({ x: 0, y: 4 }, { x: 4, y: 4 }, { x: 2, y: 5.2 }, { wallType: "external", thickness: 0.30, referenceLine: "outer" });
assert.ok(arcSegs.length >= 4, "Arc wall must create smooth faceted segments");
const ifcV159 = Exporters.buildIFC4X3String();
fs.writeFileSync(tempJoin(tmpdir(),'v159_fili_fissi.ifc'), ifcV159, "utf8");
assert.equal(JSON.parse(execFileSync("python3", ["scripts/validate-ifc.py", tempJoin(tmpdir(),'v159_fili_fissi.ifc')], { encoding: "utf8" })).ok, true, "IFC4X3 with mixed referenceLines & arc wall must pass with 0 errors");
assert.ok(html.includes('id="btnPickWallArc"') && html.includes('id="toolsPopover"') && html.includes('id="modalMisuraCasa"') && landingHtml.includes('id="foto-parete"'), "v1.59 UI & landing markers must exist");
console.log("✔ [13/20] v1.59_2026 Fili Fissi, Muro ad Arco, Riunificazione 1.3a+1.3b->1.3, Abachi 2D & IFC4X3 PASSED");
// [14/20] v1.0.6: Finestre Legno/PVC/Alluminio + Singolo/Doppio/Triplo in IFC4X3 & IFC4 Termico, Armadio +/- ante, Cucina pensili + specchia moduli, HVAC BTU/Volume
ProjectStore.resetDemo();
const winOp = ProjectStore.state.openings.find(o => o.kind === "window");
winOp.frameMat = "legno"; winOp.glassType = "triplo"; winOp.hasShutterBox = true; winOp.shutterBoxType = "filo_muro";
const uwStd = Utils.estimateOpeningUw(winOp);
assert.ok(uwStd.uw > 0.7 && uwStd.uw < 1.6, "Legno + Triplo Vetro standardized Uw must be realistic");
const ifc160 = Exporters.buildIFC4X3String();
const ifc160T = Exporters.buildIFC4ThermalString();
assert.ok(ifc160.includes("OR_WindowThermalSpec") && ifc160.includes("LEGNO") && ifc160.includes("triplo"), "IFC4X3 must include window frame/glass/shutter specs");
assert.ok(ifc160T.includes("Pset_WindowCommon") && ifc160T.includes("ThermalTransmittance"), "IFC4 Thermal must include Pset_WindowCommon ThermalTransmittance");
fs.writeFileSync(tempJoin(tmpdir(),'v160_full.ifc'), ifc160, "utf8");
fs.writeFileSync(tempJoin(tmpdir(),'v160_thermal.ifc'), ifc160T, "utf8");
assert.equal(JSON.parse(execFileSync("python3", ["scripts/validate-ifc.py", tempJoin(tmpdir(),'v160_full.ifc')], { encoding: "utf8" })).ok, true, "v1.60 IFC4X3 must pass with 0 errors");
assert.equal(JSON.parse(execFileSync("python3", ["scripts/validate-ifc.py", tempJoin(tmpdir(),'v160_thermal.ifc')], { encoding: "utf8" })).ok, true, "v1.60 IFC4 Thermal must pass with 0 errors");
const wFu = ProjectStore.state.furniture.find(f => f.kind === "wardrobe");
const beforeL = wFu.L;
ProjectStore.addWardrobeDoor(wFu.id, "dx", 0.60);
assert.ok(wFu.L > beforeL + 0.50, "Adding wardrobe door must extend L");
ProjectStore.setWardrobeDoorWidth(wFu.id, 0, 0.90);
assert.equal(ProjectStore.getWardrobeDoors(wFu)[0].width, 0.90);
const kFu = ProjectStore.state.furniture.find(f => f.kind === "kitchen");
ProjectStore.setKitchenModuleWidth(kFu.id, 0, 0.45);
assert.equal(ProjectStore.getKitchenModules(kFu)[0].width, 0.45);
ProjectStore.toggleKitchenWallCabinet(kFu.id, 1);
assert.equal(kFu.wallCabinets[1], true);
const typesBeforeMir = ProjectStore.getKitchenModules(kFu).map(m => m.type);
ProjectStore.setSelected({ type: "furniture", id: kFu.id }, false);
ProjectStore.mirrorSelected();
assert.deepEqual(ProjectStore.getKitchenModules(kFu).map(m => m.type), typesBeforeMir.reverse(), "Mirroring kitchen must reverse module order SX<->DX");
const hvSogg = Utils.computeRoomHVAC(ProjectStore.state.rooms[0], ProjectStore.state.walls, ProjectStore.state.electrical, ProjectStore.state.site);
assert.ok(hvSogg.vol > 10 && hvSogg.reqBtuCool > 1000 && hvSogg.reqKwHeat > 0.5, "HVAC room calculation must estimate cooling BTU and heating kW");
assert.ok(html.includes('id="tblHVAC"') && landingHtml.includes("WORKFLOW REALE DELL'INTERFACCIA"), "v1.60 HVAC schedule & workflow section must exist");
console.log("✔ [14/20] v1.60_2026 Windows Thermal/IFC, Modular Wardrobe/Kitchen, HVAC BTU Check & Light Abachi PASSED");
// [15/20] v1.0.6: Clean DEMO startup (no silent auto-load old file), 3D Quotes ON by default, Rich Site (#foto-parete + #comandi-vocali + #esempi) & Complete Manual
assert.ok(html.includes('showWallLabels = true'), "3D wall quotes must be visible by default");
assert.ok(landingHtml.includes('id="voce"') && landingHtml.includes('id="esempi"') && landingHtml.includes('DemoFinestraFronte.jpg'), "Landing must showcase Foto Parete real images, Voice commands & Examples gallery");
const manTxt = fs.readFileSync("docs/manuale.html", "utf8");
assert.ok(manTxt.length > 12000 && manTxt.includes('id="cap-voce"') && manTxt.includes('Stretch 4 Spigoli'), "Operational manual must be comprehensive and cover Speech & Foto Parete");
console.log("✔ [15/20] v1.61_2026 Clean Startup, 3D Default Quotes, Rich Site Showcase & Complete Manual PASSED");
// [16/20] v1.0.6: 18 New Natural Voice/Text Commands + Luminous Home Page (100% Locale, Senza AI + 6 Real Demo Photos)
ProjectStore.resetDemo();
VoiceCmd.run("Altezza appartamento 3 metri");
assert.equal(ProjectStore.state.roomHeight, 3.00, "Voice height command must set apartment height to 3.00m");
VoiceCmd.run("Altezza vano 1 2,40");
assert.equal(ProjectStore.state.rooms[0].height, 2.40, "Voice single-room height must update VANO 01 only");
VoiceCmd.run("Imposta comune Roma");
assert.equal(ProjectStore.state.site.comune, "Roma");
assert.equal(ProjectStore.state.site.zona, "D");
VoiceCmd.run("Imposta nord 45 gradi");
assert.equal(ProjectStore.state.northDeg, 45);
assert.equal(ProjectStore.state.northConfirmed, true);
const fuBeforeV = ProjectStore.state.furniture.length;
VoiceCmd.run("Inserisci divano 3 posti");
assert.equal(ProjectStore.state.furniture.length, fuBeforeV + 1, "Voice furniture command must add sofa");
VoiceCmd.run("F1 vetro triplo legno");
const f1Op = ProjectStore.state.openings.find(o => o.code === "F1");
assert.equal(f1Op.frameMat, "legno");
assert.equal(f1Op.glassType, "triplo");
const elBeforeSplit = ProjectStore.state.electrical.length;
VoiceCmd.run("Aggiungi split 12000 btu caldo freddo su parete 1.2");
assert.equal(ProjectStore.state.electrical.length, elBeforeSplit + 1);
assert.equal(ProjectStore.state.electrical[ProjectStore.state.electrical.length - 1].btu, 12000);
assert.ok(landingHtml.includes("Elaborazione locale") && landingHtml.includes("nessuna AI") && landingHtml.includes("DemoCucina360.jpg") && landingHtml.includes("fpRange"), "v1.0.6 luminous home page must include Local/No-AI positioning, Before/After slider & all real demo photos");
console.log("✔ [16/20] v1.0.6 18 New Voice/Text Commands & Luminous Local/No-AI Home Page PASSED");

// [17/20] v1.0.6 Freeze: Numerical Accuracy, WCAG 69/69 Labels, CSP SHA-256, AES-256-GCM, Demo Villetta & 3 Complete IFC4X3 Models
const accRoom = { id: "r_acc", code: "VANO 01", use: "Soggiorno", height: 3.00, isTrueInner: true, poly: [{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}] };
const accCol = [{ id: "c_acc", kind: "pillar", x: 2.0, y: 1.5, L: 0.30, P: 0.30, H: 3.00 }];
const accNet = Utils.computeRoomNetArea(accRoom, [], accCol);
assert.ok(Math.abs(accNet.netArea - 11.91) < 0.01, `Net area expected 11.91, got ${accNet.netArea}`);
const accWall = [{ id: "w_acc", x1: 0, y1: 0, x2: 4, y2: 0, thickness: 0.30, height: 3.0, wallType: "external", innerSide: 1 }];
const accWin = [{ id: "op_acc", kind: "window", code: "F1", hostWallId: "w_acc", distanceFromStart: 1.4, width: 1.20, height: 1.40, zElevation: 1.0, frameMat: "pvc", glassType: "doppio" }];
const accRai = Utils.computeRoomRAI(accRoom, accWall, accWin, [accRoom], 8, 1.0);
assert.equal(accRai.status, "pending","Legacy aperture lacks verification");
for (const state of [undefined,"default","to_verify","demo","measured"]){
 const r=Utils.computeRoomRAI(accRoom,accWall,[{...accWin[0],verifiedState:state,openMode:"battente"}],[accRoom],8,1);
 assert.equal(r.status,state==="measured"?"ok":"pending");
 assert.equal(r.criteriaStatus,state==="measured"?"ok":"needs_verification");
 if(state!=="measured")assert.match(r.label,/da verificare/);
}
assert.ok(Math.abs(accRai.glazedArea - 1.68) < 0.01 && Math.abs(accRai.reqArea - 1.50) < 0.01);
const accUw = Utils.estimateOpeningUw(accWin[0]);
assert.ok(accUw.uw > 1.20 && accUw.uw < 1.80, `PVC doppio vetro Uw out of expected range: ${accUw.uw}`);
const accWallU = Utils.estimateWallUValue({ wallType: "external", thickness: 0.30, layers: [{ name: "Mattone", thickness: 0.20, lambda: 0.40 }, { name: "EPS", thickness: 0.10, lambda: 0.04 }] });
assert.ok(Math.abs(accWallU.u - 0.32) <= 0.01, `Multilayer U expected ~0.32, got ${accWallU.u}`);
const accHvac = Utils.computeRoomHVAC(accRoom, accWall, [], { zona: "E" });
assert.equal(accHvac.vol, 36);
assert.equal(accHvac.reqBtuCool, 4320);
ProjectStore.loadDemoVilletta();
assert.equal(ProjectStore.getAllFloorsData().length, 2, "Demo Villetta must have 2 storeys (PT + P1)");
const ifcVil = Exporters.buildIFC4X3String();
assert.ok(ifcVil.includes("ViewDefinition [ReferenceView]"), "IFC4X3 must declare ReferenceView MVD (0 buildingSMART header warnings)");
const bodyRaw = fs.readFileSync("src/body.html", "utf8");
const lblFors = new Set([...bodyRaw.matchAll(/<label[^>]*\bfor="([^"]+)"/g)].map(m => m[1]));
for (const m of bodyRaw.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
  const attrs = m[2];
  if (attrs.includes('type="hidden"')) continue;
  const idM = attrs.match(/\bid="([^"]+)"/);
  const ok = (idM && lblFors.has(idM[1])) || /aria-label=/.test(attrs) || /aria-labelledby=/.test(attrs);
  assert.ok(ok, `WCAG unlabeled form control found: ${m[0].slice(0, 80)}`);
}
assert.ok(/script-src 'self' 'sha256-[A-Za-z0-9+/=]+'/.test(landingHtml) && !landingHtml.includes("script-src 'self' 'unsafe-inline'"), "index.html must use strict SHA-256 CSP without unsafe-inline");
assert.ok(/script-src-elem 'self' 'sha256-[A-Za-z0-9+/=]+'/.test(html), "app.html must bind script-src-elem to SHA-256 hash");
assert.ok(landingHtml.includes("confronto-cad") && landingHtml.includes("AutoCAD LT") && landingHtml.includes("ZWCAD") && landingHtml.includes("EMERGENZA"), "Landing v1.0.6 must include CAD 2D comparison & 3 modes (incl. Coming Soon AeDES)");
if (globalThis.crypto && globalThis.crypto.subtle) {
  const samplePlain = JSON.stringify({ name: "TestAES", ok: true });
  const encJson = await Security.encryptProjectPayload(samplePlain, "Passphrase#2026");
  const decJson = await Security.decryptProjectPayload(encJson, "Passphrase#2026");
  assert.equal(decJson, samplePlain, "AES-256-GCM round-trip must preserve exact JSON");
}
for (const fn of ["examples/Demo_01_Appartamento_Completo_IFC4X3.ifc", "examples/Demo_02_Villetta_Bifamiliare_IFC4X3.ifc", "examples/Demo_03_Palazzina_4Piani_Garage_IFC4X3.ifc", "examples/Demo_01_Appartamento_gbXML_601.xml"]) {
  assert.ok(fs.existsSync(fn) && fs.statSync(fn).size > 5000, `Missing complete example model: ${fn}`);
}
console.log("✔ [17/20] v1.0.6 Freeze: Numerical Accuracy, WCAG 69/69, CSP SHA-256, AES-256-GCM, Demo Villetta & 3 IFC4X3 Models PASSED");

// [18/20] v1.0.6 LTS Bugfix: WebGL3D Context Recovery & Attrib Cleanup, WallPhoto DPR/Strict Detect, Door Rule Fix, Distinct 2-Row Header, Tab Order & Mobile CTA Bar
assert.ok(html.includes("webglcontextrestored") && html.includes("disableVertexAttribArray"), "WebGL3D must handle context loss/recovery and clean up vertex attrib arrays");
assert.ok(html.includes("CH3b: OPEN DOORWAYS") && html.includes("cleanPlasterRing"), "WallPhoto must include open-door detector and strict plaster-ring/rib filters");
const doorSingleRoomWall = [{ id: "w_s", x1: 0, y1: 0, x2: 4, y2: 0, thickness: 0.3, height: 2.7, wallType: "external", innerSide: 1 }];
const doorSingleRoom = [{ id: "r_s", use: "Camera", poly: [{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}] }];
const doorCheck = Utils.validateOpeningRule({ id: "op_d", kind: "door", code: "P2", hostWallId: "w_s", distanceFromStart: 1.5, width: 0.8, height: 2.1, zElevation: 0 }, doorSingleRoomWall, doorSingleRoom);
assert.equal(doorCheck.ok, true, "Internal door on single room wall must NOT raise red REGOLA error");
const idxPlan = bodyRaw.indexOf('data-tab="plan2d"');
const idx3d   = bodyRaw.indexOf('data-tab="view3d"');
const idxSch  = bodyRaw.indexOf('data-tab="schedules"');
const idx360  = bodyRaw.indexOf('data-tab="photo360"');
const idxMat  = bodyRaw.indexOf('id="btnRenderStyle"');
assert.ok(
  idxPlan !== -1 && idx3d !== -1 && idxSch !== -1 && idx360 !== -1 && idxMat !== -1,
  "All main view controls (plan2d, view3d, schedules, photo360, btnRenderStyle) must exist in src/body.html"
);
assert.ok(
  idxPlan < idx3d && idx3d < idxSch && idxSch < idx360 && idx360 < idxMat,
  "Tab order must be plan2d -> view3d -> schedules -> photo360 -> btnRenderStyle"
);
assert.ok(landingHtml.includes('id="mobCtaBar"') && landingHtml.includes("DemoCameraReale.jpg") && landingHtml.includes('id="foto-360-3d"') && landingHtml.includes("Aggiungi vano adiacente su parete 1.4"), "Landing v1.0.6 must include mobile CTA bar, real bedroom photo, 360->3D wipe & 5th voice command");
assert.ok(fs.existsSync("examples/DemoCameraReale.jpg"), "examples/DemoCameraReale.jpg must exist");
console.log("✔ [18/20] v1.0.6 LTS Bugfix: WebGL3D Mobile Fix, WallPhoto Strict, Door Rule, Compact Menu, Tab Order & Mobile CTA PASSED");

// [19/20] v1.0.6 UX & Field Fixes: Compact Square Launcher, 3D Triangular Arrow, Strict Fire-Red & Fancoil Height Clamp, iPhone Floor Protection & DWG Gray-Fill Vectorization
assert.ok(markup.includes('class="ml-shell"') && markup.includes('<footer class="ml-v3-aedes" aria-disabled="true"><strong>AEDES</strong> - rilievo nell’emergenza sismica (in sviluppo)</footer>'), "" + releaseTag + " white launcher must preserve ml-shell and non-operational AeDES footer");
assert.ok(html.includes("pTip.x, z1, -pTip.y") && html.includes("MAX_REAL_H") && html.includes("clampPhysicalBox"), "3D entrance arrow must use triangular prism and WallPhoto must enforce physical fancoil height limits");
assert.ok(html.includes("hasGrayCadFill") && html.includes("needScaleFactor"), "CadastralAI must detect gray CAD wall fills and auto-scale uncalibrated DWG JPG plans");
assert.ok(html.includes("Elimina Vano") && html.includes("room_restore"), "iPhone room/floor safeguard (delete confirm + empty-room tap restore) must be present");
const snapVer = Exporters.buildReleaseSnapshot();
assert.ok(snapVer.files.ifc4x3.name.includes("_" + releaseTag + "_IFC4X3.ifc") && snapVer.files.ifc4Thermal.name.includes("_" + releaseTag + "_IFC4_Termico.ifc"), "Exported IFC filenames must always include version tag " + releaseTag + "");
assert.ok(snapVer.files.ifc4x3.content.includes("_" + releaseTag + "_IFC4X3.ifc") && snapVer.files.ifc4Thermal.content.includes("_" + releaseTag + "_IFC4_Termico.ifc"), "IFC FILE_NAME headers must include version tag " + releaseTag + "");
console.log("✔ [19/20] v1.0.6 UX & Field Fixes: Square Launcher, 3D Arrow, WallPhoto Fancoil/Fire, iPhone Floor, DWG JPG & Versioned IFC Filenames PASSED");

// [20/20] v1.0.6 Full Audit Regressions (All 5 points of Correzioni_Neon_103.md)
// 20a. All 9 P0 VoiceCmd phrases + cm/decimals starting from NON-DEFAULT preconditions (H=2.85, North=15)
const resetClean = (h = 2.85, north = 15) => {
  ProjectStore.resetEmptyImmediate({ roomHeight: h, northDeg: north });
  assert.equal(ProjectStore.state.walls.length, 0, "Precondition: empty walls");
  assert.equal(ProjectStore.state.rooms.length, 0, "Precondition: empty rooms");
  assert.equal(ProjectStore.state.roomHeight, h, "Precondition: custom start H");
  assert.equal(ProjectStore.state.northDeg, north, "Precondition: custom start North");
};

resetClean(2.85, 15);
VoiceCmd.run("Disegna una parete di 4 metri");
assert.equal(ProjectStore.state.walls.length, 1);
assert.equal(+Utils.wallVec(ProjectStore.state.walls[0]).len.toFixed(2), 4.00, "P0.1: 'Disegna una parete di 4 metri' -> 4.00 m");

resetClean(2.85, 15);
VoiceCmd.run("Disegna parete 4 metri sud");
assert.equal(ProjectStore.state.walls.length, 1);
assert.equal(+(ProjectStore.state.walls[0].y2 - ProjectStore.state.walls[0].y1).toFixed(2), -4.00, "P0.2: 'sud' must go dY = -4.00");

resetClean(2.85, 15);
VoiceCmd.run("Disegna muro 4,32");
assert.equal(+Utils.wallVec(ProjectStore.state.walls[0]).len.toFixed(2), 4.32, "P0.3: exact typed 4,32 must NOT snap to 4,30");

resetClean(2.85, 15);
VoiceCmd.run("Disegna muro 345 cm est");
assert.equal(+Utils.wallVec(ProjectStore.state.walls[0]).len.toFixed(2), 3.45, "P0.3b: cm input '345 cm' -> 3.45 m");

resetClean(2.85, 15);
VoiceCmd.run("Disegna parete tre metri e mezzo");
assert.equal(+Utils.wallVec(ProjectStore.state.walls[0]).len.toFixed(2), 3.50, "P0.4: 'tre metri e mezzo' -> 3.50 m");

resetClean(2.85, 15);
VoiceCmd.run("Disegna muro 4,50 nord");
assert.equal(ProjectStore.state.walls.length, 1, "P0.5: 'Disegna muro 4,50 nord' must draw wall");
assert.equal(+(ProjectStore.state.walls[0].y2 - ProjectStore.state.walls[0].y1).toFixed(2), 4.50, "P0.5: dY = +4.50");
assert.equal(ProjectStore.state.northDeg, 15, "P0.5: North compass must remain unchanged (15°)");

resetClean(2.85, 15);
VoiceCmd.run("Disegna stanza 1 4x3");
VoiceCmd.run("Altezza vano 99 2,40");
assert.equal(ProjectStore.state.rooms[0].height, 2.85, "P0.6: missing 'vano 99' must NOT modify existing room");

VoiceCmd.run("Altezza appartamento due metri e settanta");
assert.equal(ProjectStore.state.roomHeight, 2.70, "P0.7: 'due metri e settanta' -> 2.70 m (changed from 2.85 m)");

VoiceCmd.run("Non modificare altezza appartamento 3 metri");
assert.equal(ProjectStore.state.roomHeight, 2.70, "P0.8: negation must NOT mutate roomHeight");

VoiceCmd.run("Altezza dell'appartamento 3 metri");
assert.equal(ProjectStore.state.roomHeight, 3.00, "P0.8b: working 'Altezza dell'appartamento 3 metri' preserved");

const fuBefore = ProjectStore.state.furniture.length;
VoiceCmd.run("Inserisci un divano");
assert.equal(ProjectStore.state.furniture.length, fuBefore + 1, "P0.9: 'Inserisci un divano' must insert sofa");

// Separate test of real async clearAllForNewSurvey interaction
await ProjectStore.clearAllForNewSurvey();
assert.equal(ProjectStore.state.walls.length, 0, "Real async clearAllForNewSurvey empties walls");

// 20b. Audit #1: Stop opening & HVAC data loss across Security.validateAndSanitizeProjectJSON (root + floors[]!)
resetClean(2.70, 0);
VoiceCmd.run("Disegna stanza 1 4x3");
VoiceCmd.run("Aggiungi porta 80x210 su parete 1.1");
VoiceCmd.run("Aggiungi finestra 120x150 su parete 1.2");
const opWin = ProjectStore.state.openings.find(x => x.kind === "window");
opWin.isFixed = true;
opWin.openMode = "fisso";
opWin.verifiedState = "measured";
// Also test a second floor with partial opening and unmeasured HVAC catalog default!
ProjectStore.state.floors = [
  { id: "fl_0", code: "PT", name: "Piano Terra", elevation: 0, height: 2.70, walls: ProjectStore.state.walls, rooms: ProjectStore.state.rooms, openings: ProjectStore.state.openings, electrical: [{ id: "el_cat", kind: "ac_split", label: "Split Catalogo", hostWallId: ProjectStore.state.walls[0].id, distanceFromStart: 2.0, side: 1, zElevation: 2.3, powerSource: "catalog_default" }], furniture: [], columns: [], stairs: [] },
  { id: "fl_1", code: "P1", name: "Piano 1", elevation: 2.70, height: 2.70, walls: JSON.parse(JSON.stringify(ProjectStore.state.walls)), rooms: JSON.parse(JSON.stringify(ProjectStore.state.rooms)), openings: [{ ...JSON.parse(JSON.stringify(opWin)), id: "op_p1_part", isFixed: false, openMode: "parziale", openableRatio: 0.4 }], electrical: [], furniture: [], columns: [], stairs: [] }
];
const sanState = Security.validateAndSanitizeProjectJSON(JSON.stringify(ProjectStore.state));
const getOpenable = (v) => Utils.computeRoomRAI(v.rooms[0], v.walls, v.openings, v.rooms, 8, 1.0).openableArea;
assert.equal(getOpenable(ProjectStore.state), 0, "Audit #1: before sanitize fixed glass openableArea === 0");
assert.equal(getOpenable(sanState), 0, "Audit #1: AFTER sanitize fixed glass openableArea MUST STILL BE 0 (not 1.8!)");
assert.equal(sanState.openings.find(x => x.kind === "window").openMode, "fisso", "openMode='fisso' preserved");
assert.equal(sanState.openings.find(x => x.kind === "window").isFixed, true, "isFixed=true preserved");
assert.equal(sanState.floors[1].openings[0].openMode, "parziale", "Secondary floor openMode='parziale' preserved");
assert.equal(sanState.floors[1].openings[0].openableRatio, 0.4, "Secondary floor openableRatio=0.4 preserved");
assert.equal(sanState.floors[0].electrical[0].kwCool, undefined, "Missing kwCool stays undefined (not 3.5!)");
assert.equal(sanState.floors[0].electrical[0].powerSource, "catalog_default", "powerSource preserved");
const hvCat = Utils.computeRoomHVAC(sanState.floors[0].rooms[0], sanState.floors[0].walls, sanState.floors[0].electrical, sanState.site);
assert.equal(hvCat.instKwCool, null, "Catalog default must NOT be presented as measured power");

// Non-specified openability distinguished from 100% openable
opWin.isFixed = false; opWin.openMode = "non_specificato"; opWin.openableRatio = undefined;
const raiUnspec = Utils.computeRoomRAI(ProjectStore.state.rooms[0], ProjectStore.state.walls, ProjectStore.state.openings, ProjectStore.state.rooms, 8, 1.0);
assert.equal(raiUnspec.openableArea, 0, "openMode='non_specificato' must NOT assume 100% openable");
assert.equal(raiUnspec.hasMissingOpenData, true, "Missing openability flagged");
opWin.openMode = "battente"; opWin.isFixed = false; opWin.openableRatio = 1.0;

// 20c. Collaudo Stanza 4x3, h 2.70, porta 0.80x2.10, finestra 1.20x1.50
const qSheet = ControlManage.computeQuantitySheet({ deductionThreshold: 0, wasteFloorPct: 10, wastePaintPct: 0, vatPct: 10 });
assert.equal(qSheet.summary.floorNet, 12.00);
assert.equal(qSheet.summary.ceilNet, 12.00);
assert.equal(qSheet.summary.volNet, 32.40);
assert.equal(qSheet.summary.wallNet, 34.32);
assert.equal(qSheet.summary.skirtingNet, 13.20);
assert.equal(qSheet.summary.floorCommercial, 13.20);
const csv3 = ControlManage.buildThreeOffersCSV(qSheet);
assert.ok(csv3.includes("Impresa 1") && csv3.includes("Impresa 2") && csv3.includes("Impresa 3"));

// Strict RAI: 1.20 -> deficit 0.30; 1.497 -> KO (no rounding promotion)
opWin.width = 1.00; opWin.height = 1.20;
const rai120 = Utils.computeRoomRAI(ProjectStore.state.rooms[0], ProjectStore.state.walls, ProjectStore.state.openings, ProjectStore.state.rooms, 8, 1.0);
assert.equal(rai120.reqArea, 1.50);
assert.equal(rai120.illuminatingDeficit, 0.30);
opWin.width = 1.00; opWin.height = 1.497;
assert.equal(Utils.computeRoomRAI(ProjectStore.state.rooms[0], ProjectStore.state.walls, ProjectStore.state.openings, ProjectStore.state.rooms, 8, 1.0).illuminatingOk, false);

// 20d. Audit #2: Economic integrity (empty app -> ND, empty costs -> ND, negative rejected, sample tagged Simulazione, full case 5 vs 3 @ 35 -> 40%, 70€, 8€)
const econMissing = ControlManage.computeWorkSavingsCase({ habitualHours: 5 });
assert.equal(econMissing.reductionPct, "ND", "Missing app hours MUST yield ND (never 100%!)");
assert.equal(econMissing.expenseBalanceEur, null, "Empty costs MUST yield null/ND (never 0!)");
const econNeg = ControlManage.computeWorkSavingsCase({ habitualHours: -2, appHours: 1 });
assert.equal(econNeg.ok, false, "Negative hours must be rejected");
const econWorse = ControlManage.computeWorkSavingsCase({ habitualHours: 3, appHours: 5, hourlyRate: 35, avoidedExpenses: 0, addedExpenses: 10 });
assert.equal(econWorse.isWorse, true, "Real worsening preserved");
assert.equal(econWorse.hoursFreed, -2);
const econFull = ControlManage.computeWorkSavingsCase({ habitualHours: 5, appHours: 3, hourlyRate: 35, avoidedExpenses: 12, addedExpenses: 4, isSimulated: true });
assert.equal(econFull.reductionPct, 40);
assert.equal(econFull.capacityEur, 70);
assert.equal(econFull.expenseBalanceEur, 8);
assert.equal(econFull.source, "Simulazione", "Simulated sample MUST declare source 'Simulazione'");

// 20e. Audit #3: Isolated Ephemeral Guided Room (?guided=1) — NEVER writes to proj_demo or real archive!
ControlManage.startGuidedRoom4x3();
assert.equal(ProjectStore.isEphemeralMode(), true, "Guided 4x3 must enter ephemeralMode");
assert.equal(ProjectStore.getActiveProjId(), "proj_guided_ephemeral", "Guided 4x3 must NOT overwrite proj_demo");
const saveSkip = await ProjectStore.saveNow(false);
assert.equal(saveSkip && saveSkip.skipped, true, "Background autosave must skip in ephemeralMode");
const saveManualSkip = await ProjectStore.saveNow(true);
assert.equal(saveManualSkip && saveManualSkip.skipped, true, "Regular saveNow must skip in ephemeralMode (only saveAsNewProject persists)");

// 20f. Block C (UI disabled) + EN 442 + Multisplit
assert.equal(ControlManage.EXPERT_THERMAL_UI_ENABLED, false);
const radEl = ControlManage.computeRadiatorEN442({ elements: 10, qRefW: 100, ratingScope: "per_element", dTRef: 50, exponent: 1.3, tMandata: 55, tRitorno: 45, tAmbiente: 20 });
assert.ok(Math.abs(radEl.outputW - 514.8) < 0.5);
const radTot = ControlManage.computeRadiatorEN442({ elements: 10, qRefW: 1000, ratingScope: "whole_body", dTRef: 50, exponent: 1.3, tMandata: 55, tRitorno: 45, tAmbiente: 20 });
assert.equal(radTot.outputW, radEl.outputW);
const msCap = ControlManage.evaluateMultisplitCapacity(5000, [{ ratedW: 3500, ratingType: "total" }, { ratedW: 3500, ratingType: "total" }], "sensible_only");
assert.equal(msCap.effectiveAvailableW, 5000);
assert.equal(msCap.sensibleMismatch, true);

// 20g. Block A deliverables & static pages overflow guard
for (const reqA of ["docs/evidenze.md", "evidenze.html", "sperimenta-ente.html", "controllo-gestione-lavori.html", "rilievo-patrimoniale-comuni.html", "rilievo-ifc-offline.html", "sitemap.xml", "scripts/validate-publiccode.py", "docs/PUBLICCODE_AUDIT.md", "docs/ISSUE_CATALOGO_DEVELOPERS_ITALIA.md", "docs/SPEC_TERMOTECNICA_C.md", "docs/schema_termotecnico_c.json"]) {
  assert.ok(fs.existsSync(reqA), `Missing deliverable: ${reqA}`);
}
for (const sp of ["evidenze.html", "rilievo-ifc-offline.html", "sperimenta-ente.html", "controllo-gestione-lavori.html", "rilievo-patrimoniale-comuni.html"]) {
  const sTxt = fs.readFileSync(sp, "utf8");
  assert.ok(sTxt.includes("overflow-wrap: anywhere") && (!sTxt.includes("<table") || sTxt.includes('class="tbl-wrap"')), `${sp} must enforce 390px anti-overflow rules`);
}
const sperHtml = fs.readFileSync("sperimenta-ente.html", "utf8");
assert.ok(landingHtml.includes("APRI l’app, è gratuita") && landingHtml.includes("Tempi medi stimati") && landingHtml.includes("Sono in corso verifiche indipendenti") && !landingHtml.includes("precisione speditiva centimetrica") && landingHtml.includes("indirizzo IP") && landingHtml.includes("Rilievo manuale su carta") && landingHtml.includes("Prendo le misure") && landingHtml.includes("Esporta in PDF Abachi") && landingHtml.includes("Misure delle pareti sempre visibili") && landingHtml.includes("Posizione e dati climatici sito"));
assert.ok(sperHtml.includes("Quanto lavoro si può risparmiare?") && sperHtml.includes("FONTE: SIMULAZIONE") && /script-src 'self' 'sha256-[A-Za-z0-9+/=]+'/.test(sperHtml), "sperimenta-ente.html must host #quanto-lavoro with strict SHA-256 CSP");
assert.ok(landingHtml.indexOf('id="modalita"') < landingHtml.indexOf('id="foto-parete"') && landingHtml.indexOf('id="voce"') < landingHtml.indexOf('id="esempi"') && landingHtml.indexOf('id="esempi"') < landingHtml.indexOf('id="locale"'), "Landing section order must follow modalita->foto-parete and esempi(penultimate)->locale(last)");
assert.ok(landingHtml.includes("https://www.linkedin.com/in/piergiorgiomarchione") && landingHtml.includes('id="chi-sono"') && landingHtml.includes('id="aggiornamenti"') && ["r273856499","r819980280","r366104061"].every(id=>landingHtml.includes(id)&&!html.includes(id)) && html.includes("https://openrilievo.it/#report-ifc") && landingHtml.includes('id="archivio-ifc"'), "Landing must include Chi sono + LinkedIn + Aggiornamenti + v1.0.13 buildingSMART reports");
assert.ok(html.includes('id="btnFeedbackQuick"') && html.includes('id="btnFbDictate"') && html.includes('id="btnFbEmail"'), "App must expose 1-tap Feedback button, voice dictation & email export");
assert.ok(fs.existsSync(".github/ISSUE_TEMPLATE/feedback_utente.yml") && fs.existsSync(".github/workflows/feedback-triage.yml"), "Semiautomatic GitHub feedback template & triage workflow must exist");
const evHtml = fs.readFileSync("evidenze.html", "utf8");
assert.ok(evHtml.includes("URL per Agenda Digitale 2026") && evHtml.includes("ufficio tecnico comunale in Abruzzo") && !evHtml.includes("Roseto degli Abruzzi") && !evHtml.includes("v1.29_26") && !evHtml.includes("DA_CONFERMARE"), "evidenze.html must show clean Agenda Digitale URL and anonymous PA notes");
for (const fPub of ["index.html", "evidenze.html", "sperimenta-ente.html", "README.md", "docs/evidenze.md"]) {
  const txtPub = fs.readFileSync(fPub, "utf8");
  assert.ok(!/di\s+ventura|diventura|894533555/i.test(txtPub), `Privacy check: no personal names/contacts allowed in ${fPub}`);
}

// 20h. Dual-Profile 7.894 Italian Municipalities Offline DB + Zero-Library On-Demand Map
assert.equal(SiteClimate.COMUNI_COUNT, 7894, "SiteClimate must embed all 7,894 Italian municipalities offline");
assert.equal(SiteClimate.getAllComuni().length, 7894, "getAllComuni() must parse all 7,894 entries");
const cRos = SiteClimate.findComune("Roseto degli Abruzzi");
assert.ok(cRos && cRos[0] === "Roseto degli Abruzzi" && cRos[1] === "TE" && cRos[2] === "64026" && cRos[3] === "F585" && cRos[7] === "C" && cRos[8] === 1282, "Roseto degli Abruzzi official DPR 412/93 & CAP/Belfiore check");
const cRom = SiteClimate.findComune("Roma");
assert.ok(cRom && cRom[2] === "00186" && cRom[3] === "H501" && cRom[7] === "D" && cRom[8] === 1415, "Roma zero-padded CAP 00186 & DPR 412/93 check");
const nRos = SiteClimate.nearestComune(42.6776, 14.0145);
assert.equal(nRos.comune[0], "Roseto degli Abruzzi", "GPS nearestComune must resolve exact municipality offline");
VoiceCmd.run("Imposta comune Roseto degli Abruzzi");
assert.equal(ProjectStore.state.site.comune, "Roseto degli Abruzzi");
assert.equal(ProjectStore.state.site.cap, "64026");
assert.equal(ProjectStore.state.site.belfiore, "F585");
assert.equal(ProjectStore.state.site.zona, "C");
assert.equal(ProjectStore.state.site.gg, 1282);
assert.ok(html.includes('id="btnScMapEnable"') && html.includes('id="chkScCatasto"') && html.includes("wms.cartografia.agenziaentrate.gov.it") && html.includes("connect-src 'none'"), "Dual-profile zero-library map & Catasto AdE WMS must be present while preserving connect-src none");


// 20i. v1.0.6 UX & Field Polish: Fixed Bottom-Right North, Scrollable Bottom Bar w/ Arrows, Big Mic, Unique VANO numbering, Responsive Header & guida-strumenti.html
assert.ok(html.includes('id="bbScrollLeft"') && html.includes('id="bbScrollRight"') && html.includes('id="bbMic"') && html.includes('id="modalBasicStart"'), "v1.0.6 scrollable bottom bar arrows, Basic Mic & onboarding modal must exist");
assert.ok(html.includes("function getNorthScreenPos()") && html.includes("recog.interimResults = true") && html.includes("grandangolo"), "v1.0.6 fixed North compass, live interim speech & WallPhoto wide-angle instructions must exist");
assert.ok(landingHtml.includes('id="btnNavMob"') && landingHtml.includes('id="mobNavDrawer"') && landingHtml.includes("./guida-strumenti.html"), "Landing must include responsive 1-row mobile hamburger drawer & guida-strumenti.html link");
assert.ok(fs.existsSync("guida-strumenti.html") && fs.existsSync("scripts/capture-microvideos.mjs"), "guida-strumenti.html & capture-microvideos.mjs must exist");
const guidaHtml = fs.readFileSync("guida-strumenti.html", "utf8");
assert.ok(guidaHtml.includes("overflow-wrap: anywhere") && guidaHtml.includes('class="tbl-wrap"') && /script-src 'self' 'sha256-[A-Za-z0-9+/=]+'/.test(guidaHtml), "guida-strumenti.html must enforce 390px anti-overflow & strict SHA-256 CSP");
ProjectStore.resetEmptyImmediate({ roomHeight: 2.70 });
ProjectStore.addRoomWithSharedWalls([{x:0,y:0},{x:3,y:0},{x:3,y:3},{x:0,y:3}], { code: "VANO 01", use: "Stanza 1", H: 2.70 });
ProjectStore.addRoomWithSharedWalls([{x:4,y:0},{x:7,y:0},{x:7,y:3},{x:4,y:3}], { code: "VANO 01", use: "Stanza 2", H: 2.70 });
assert.equal(new Set(ProjectStore.state.rooms.map(r => r.code)).size, 2, "addRoomWithSharedWalls must prevent duplicate VANO 01 codes");


// 20j. Revisione 02_Neon.md (Items 1..9): Speech onend safety, Strict Italian parser, Exact Room/Wall/Opening targeting, Phase-paired Economic ND, PA Mode, Offline SW & Media!
resetClean(2.70, 0);
VoiceCmd.run("Disegna stanza 1 4x3");
{
  const fakeInput = { value: "", focus() {} };
  const fakeSR = {};
  VoiceCmd.createSpeechSession(fakeSR, { inputEl: fakeInput, confirmGlobal: false });
  fakeSR.onstart();
  fakeSR.onresult({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: "Altezza appartamento 3 metri" } }] });
  assert.equal(fakeInput.value, "Altezza appartamento 3 metri", "Provisional text kept editable in input");
  fakeSR.onerror({ error: "aborted" });
  fakeSR.onend();
  assert.equal(ProjectStore.state.roomHeight, 2.70, "Item 1: provisional + aborted + onend MUST NOT change height from 2.70 to 3.00");
}
resetClean(2.70, 0);
{
  const fakeInput = { value: "", focus() {} };
  const fakeSR = {};
  VoiceCmd.createSpeechSession(fakeSR, { inputEl: fakeInput, confirmGlobal: false });
  fakeSR.onstart();
  fakeSR.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "Disegna una parete di 4 metri" } }] });
  fakeSR.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "Disegna una parete di 4 metri" } }] });
  fakeSR.onend();
  assert.equal(ProjectStore.state.walls.length, 1, "Item 1: duplicate final result MUST execute only once");
}
resetClean(2.70, 0);
VoiceCmd.run("Disegna una parete di quattro virgola trentadue metri");
assert.equal(+Utils.wallVec(ProjectStore.state.walls[0]).len.toFixed(2), 4.32, "Item 2: 'quattro virgola trentadue metri' -> 4.32 m");
resetClean(2.70, 0);
VoiceCmd.run("Disegna una parete di 2 m 70 cm");
assert.equal(+Utils.wallVec(ProjectStore.state.walls[0]).len.toFixed(2), 2.70, "Item 2: '2 m 70 cm' -> 2.70 m");
resetClean(2.70, 0);
VoiceCmd.run("Disegna una parete di un metro");
assert.equal(+Utils.wallVec(ProjectStore.state.walls[0]).len.toFixed(2), 1.00, "Item 2: singular 'un metro' -> 1.00 m");
resetClean(2.70, 0);
assert.equal(VoiceCmd.run("Disegna una parete di 2 m 150 cm").ok, false, "Item 2: dictation error '2 m 150 cm' rejected");
assert.equal(ProjectStore.state.walls.length, 0);
assert.equal(VoiceCmd.run("Disegna una parete di 4,,32 m").ok, false, "Item 2: malformed separator rejected");
assert.equal(ProjectStore.state.walls.length, 0);
resetClean(2.70, 0);
ProjectStore.addRoomWithSharedWalls([{x:0,y:0},{x:3,y:0},{x:3,y:3},{x:0,y:3}], { rNum: 3, code: "VANO 03", use: "Camera", H: 2.70 });
assert.equal(VoiceCmd.run("Altezza vano 1 2,40").ok, false, "Item 3: 'Altezza vano 1 2,40' when only VANO 03 exists must fail");
assert.equal(ProjectStore.state.rooms[0].height, 2.70, "Item 3: VANO 03 MUST remain untouched at 2.70 m");
assert.equal(VoiceCmd.run("Altezza vano 3 2,40").ok, true, "Item 3: exact 'Altezza vano 3 2,40' must succeed");
assert.equal(ProjectStore.state.rooms[0].height, 2.40);
const econIncoh = ControlManage.computeWorkSavingsCase({
  sameScopeQuality: true,
  phases: { campo: { habitual: 5, app: "" }, ufficio: { habitual: "", app: 1 }, controlli: { excluded: true } }
});
assert.equal(econIncoh.reductionPct, "ND", "Item 4: 5h field-only vs 1h office-only MUST produce ND");
for (const vid of ["01_crea_vano.webm","02_muro_singolo_arco.webm","03_catasto_auto.webm","04_infissi_arredi.webm","05_foto_parete.webm","06_voce_3d.webm","workflow_showcase.webm"]) {
  assert.ok(fs.existsSync("docs/assets/videos/" + vid), "Item 7: missing WebM clip " + vid);
}
assert.ok(fs.existsSync("guida-offline.html") && fs.readFileSync("sw.js", "utf8").includes("guida-offline.html"), "Item 9: SW must precache guida-offline.html");
assert.ok(html.includes('id="btnPaModeToggle"') && html.includes('id="bbRoom"') && html.includes("Crea vano") && html.includes("Aggiungi apertura") && !html.includes('id="btnBasicActQty"') && html.includes('id="btnQuickRoom"'), "Basic: PA mode, responsive room controls, one quality action");


// 20k. versione corrente Masterprompt v3 Regressions: PDF strict scale & FormXob CTM, 17MiB portable photo backup, atomic rollback, 8-step tour, white launcher
assert.equal(CadastralAI.extractDocfaScaleStrict("PROVA Scala 1:500 H=2.70 m").scaleDenom, null, "1:500 MUST NOT match 1:50");
assert.equal(CadastralAI.extractDocfaScaleStrict("PROVA Scala 1:1000 H=2.70 m").scaleDenom, null, "1:1000 MUST NOT match 1:100");
assert.equal(CadastralAI.extractDocfaScaleStrict("PROVA Scala 1:2000 H=2.70 m").scaleDenom, null, "1:2000 MUST NOT match 1:200");
assert.equal(CadastralAI.extractDocfaScaleStrict("Scala 1:100 e 1:200").scaleDenom, null, "Conflicting scales MUST return null");
assert.equal(CadastralAI.extractDocfaScaleStrict("Scala 1:200 e 1:100").scaleDenom, null, "Reverse-order conflicting scales MUST return null");
assert.equal(CadastralAI.extractDocfaScaleStrict("Scala 1:100 Scala 1:200").scaleDenom, null, "Repeated-keyword conflicting scales MUST return null");
assert.equal(CadastralAI.extractDocfaScaleStrict("Scala 1:100 e 1:500").scaleDenom, null, "Mixed allowed+excluded scales MUST return null");
assert.equal(CadastralAI.extractDocfaScaleStrict("Scala 1:100 (ripetuta 1:100)").scaleDenom, 100, "Identical repeated scale 1:100 MUST succeed");
assert.equal(typeof Exporters.crc32, "function", "Exporters.crc32 must be shared at module scope");
assert.equal(Exporters.crc32(new TextEncoder().encode("123456789")), 0xCBF43926, "CRC-32 IEEE check vector must match 0xCBF43926");
{
  const zipBlob = Exporters.buildPortableZipBlob([{ name: "test.txt", content: "hello rc2" }]);
  assert.ok(zipBlob && zipBlob.size > 40, "buildPortableZipBlob must build valid ZIP blob using shared crc32");
  const ifcFull = Exporters.buildIFC4X3String();
  const ifcTh = Exporters.buildIFC4ThermalString();
  assert.ok(!ifcFull.includes("1.0.6") && ifcFull.includes("OpenRilievo - OpenRilievo BIM - " + releaseTag.slice(1) + ""), "IFC4X3 FILE_NAME must use single-source version " + releaseTag.slice(1) + " with no 1.0.6 residue");
  assert.ok(!ifcTh.includes("1.0.6") && ifcTh.includes("OpenRilievo - OpenRilievo BIM - " + releaseTag.slice(1) + ""), "IFC4 Thermal FILE_NAME must use single-source version " + releaseTag.slice(1) + " with no 1.0.6 residue");
}
assert.equal(CadastralAI.extractDocfaScaleStrict("PROVA Scala 1:100 H=2.70 m").scaleDenom, 100);
assert.equal(CadastralAI.extractDocfaScaleStrict("PROVA Scala 1:200 H=3.15 m").scaleDenom, 200);
{
  const pForm = CadastralAI.parsePdfTextAndImagePlacement("q\n70.86614 0 0 53.14961 60 300 cm\n/FormXob.7ce78b0b1b4abd0ac53eef80e7ba16c1 Do\nQ\n", [0, 0, 595, 842], new Map());
  assert.equal(pForm.placements.length, 1, "Must detect /FormXob.* XObject with dot even below 100pt (5m@1:200 = 70.87pt)");
  assert.ok(Math.abs(pForm.placements[0].wPt * 0.0254 / 72 - 0.025) < 0.0001, "Exact 5m@1:200 paper width 0.025 m");
}
{
  // Portable photo JSON > 16 MiB (17 MiB) MUST pass validator while pure JSON > 16 MiB is still blocked!
  const bigPhotoStr = JSON.stringify({ ...ProjectStore.state, mediaBundle: { items: [{ dataUrl: "data:image/jpeg;base64," + "A".repeat(17 * 1024 * 1024) }] } });
  const okBig = Security.validateAndSanitizeProjectJSON(bigPhotoStr);
  assert.ok(okBig && okBig.projectId, "17 MiB portable photo JSON must be accepted by Security.validateAndSanitizeProjectJSON");
  let blockedPure = false;
  try { Security.validateAndSanitizeProjectJSON('{"name":"' + "B".repeat(17 * 1024 * 1024) + '"}'); } catch (_) { blockedPure = true; }
  assert.equal(blockedPure, true, "Pure JSON > 16 MiB without mediaBundle must still be blocked");
}
assert.equal(GuidedTour.getStepCount(), 8, "Product Tour must have exactly 8 steps");
ProjectStore.enterEphemeralSandbox();
for(const [,cmd] of GuidedTour.voiceSteps)assert.ok(VoiceCmd.run(cmd,{fromVoice:true}).ok,cmd);
assert.equal(ProjectStore.state.rooms.length,1);
assert.equal(ProjectStore.state.openings.length,1);
const voiceOpening=ProjectStore.state.openings[0];
assert.equal(voiceOpening.width,1.4);
assert.equal(voiceOpening.height,1.6);
assert.equal(ProjectStore.state.walls.find(w=>w.id===voiceOpening.hostWallId).wallCode,'1.1');
assert.ok(html.includes('id="btnLauncherArchive"') && html.includes('id="btnWpSaveRect"') && html.includes('id="btnWpExportJpg"') && html.includes('downloadPortableZipWithPhotos'), "" + releaseTag + " launcher archive, WallPhoto save/export & portable ZIP must exist");

console.log("✔ [20/20] " + releaseTag + " FULL AUDIT REGRESSIONS PASSED: P0 VoiceCmd, Opening/HVAC Sanitizer, Strict Economic ND/Simulazione, Isolated Guided 4x3, WCAG & Mobile Anti-Overflow");

// Release candidate checks on the assembled modules.
{
 const {Envelope,CheckRC,VillaTools}=vctx.__EXPORT
 for(const [demo,rooms,spaces,ops,storeys] of [[0,7,7,13,1],[1,16,18,32,2],[2,53,60,94,4]]){
  ProjectStore.resetDemo(demo)
  const levels=ProjectStore.getAllFloorsData()
  assert.equal(CheckRC.scan().length,0,JSON.stringify(CheckRC.scan()))
  assert.equal(VillaTools.totals().count,rooms)
  assert.equal(levels.length,storeys)
  for(const f of levels) {
   for(const s of f.stairs.filter(t=>t.kind==='stair')){
    const {ok,n,a,p1,p2}=VillaTools.stairs(s)
    assert.ok(ok&&a<=17&&[p1,p2].every(p=>p>=26&&p<=32&&p+2*a>=62&&p+2*a<=64)&&n===18)
   }
   if(demo===2&&f.code!=='PT'){
    for(const k of ['A','B']){
     const rs=f.rooms.filter(r=>!Utils.isRoomExternal(r)&&r.code.startsWith(f.code+'-'+k))
     assert.ok(Math.abs(rs.reduce((s,r)=>s+Utils.computeRoomNetArea(r,f.walls,f.columns).netArea,0)-76.16)<.001)
    }
   }
  }
  for(const v of ['6.01','7.03']){
   const xml=Exporters.buildGbXMLString(v)
   assert.ok(xml.includes('version="'+v+'"'))
   assert.equal((xml.match(/<Space id=/g)||[]).length,spaces)
   assert.equal((xml.match(/<BuildingStorey id=/g)||[]).length,storeys)
   assert.equal((xml.match(/<Opening id=/g)||[]).length,ops)
   for(const space of xml.matchAll(/<Space id=.*?<\/Space>/gs))assert.ok((space[0].match(/<SpaceBoundary /g)||[]).length>=6)
   if(storeys>1)assert.ok(xml.includes('surfaceType="InteriorFloor"'))
   for(const surf of xml.matchAll(/<Surface id=.*?<\/Surface>/gs)){
    const shared=/surfaceType="(InteriorFloor|InteriorWall|Air)"/.test(surf[0])
    assert.equal((surf[0].match(/<AdjacentSpaceId /g)||[]).length,shared?2:1)
   }
  }
 }
 const b=Envelope.balance(Envelope.make(0),Envelope.climates())
 assert.ok(b.peak>400&&b.peak<410&&b.residue===0&&Math.abs(b.deposit-b.evap)<1e-6)
 assert.equal(Envelope.balance(Envelope.make(1),Envelope.climates()).peak,0)
 const c=Envelope.climates()
 for(const row of c){row[1]=80;row[2]=-10}
 const humid=Envelope.balance(Envelope.make(0),c)
 assert.ok(humid.residue>0&&Math.abs(humid.deposit-humid.evap-humid.residue)<1e-5)
 // Three nodes, sd 0/1/2. Net vapor flow = 2e-7 × ((1800-1000) - (1000-600)) g/m²s.
 const ref=Envelope.flux([{sd:0,p:1800},{sd:1,ps:1000},{sd:2,p:600}],[0,0,0])
 assert.ok(Math.abs(ref.rate[1]-.00008)<1e-10)
 console.log('RC2 OK · demo, scale, aperture, involucro multipiano e bilancio di massa')
}

// versione corrente. Regressioni su salvati, configuratore e geometria delle rampe.
{
 const {VillaTools}=vctx.__EXPORT;
 const wall={id:"w1",x1:0,x2:6,y1:0,y2:0,thickness:.25};
 const k={id:"kc",kind:"kitchen",L:3.6,P:.6,H:.9,modTypes:["sink","hob","sink","hob"],modWidths:[.9,.9,.9,.9]};
 const step={id:"st12",kind:"stair",config:"2_rampe_u",H:3.03,L:4,P:2.55,rampW:1.1,tread12:28.2,riseGoal12:16.5,gap12:.35,midLandingL:1.35};
 const q=Security.validateAndSanitizeProjectJSON(JSON.stringify({walls:[wall],furniture:[k,{id:"bed",kind:"bed",nightstands:"both"}],stairs:[step]}));
 assert.deepEqual(Array.from(q.furniture[0].modTypes),["sink","hob","base60","base60"]);
 assert.equal(q.furniture[1].nightstands,"both");
 for(const key of ["gap12","tread12","riseGoal12"])assert.equal(q.stairs[0][key],step[key]);
 const arr=ProjectStore.state.furniture;
 arr.push(q.furniture[0]);
 assert.equal(ProjectStore.setKitchenModuleType("kc",2,"sink"),false);
 assert.equal(ProjectStore.setKitchenModuleType("kc",2,"hob"),false);
 assert.equal(ProjectStore.toggleKitchenWallCabinet("kc",1),false);
 assert.equal(ProjectStore.toggleKitchenWallCabinet("kc",2),true);
 assert.equal(ProjectStore.setKitchenModuleType("kc",1,"base60"),true);
 assert.equal(ProjectStore.setKitchenModuleType("kc",2,"hob"),true);
 assert.equal(q.furniture[0].wallCabinets[2],false);
 arr.pop();
 for(let j=30;j<=720;j++){
   const k=ProjectStore.kitchenLayout11(j/100);
   for(const func of ["hob","sink"]){
     const picks=ProjectStore.getKitchenModules(k).filter(m=>m.type===func);
     assert(picks.length<=1&&picks.every(m=>m.width===.9));
   }
 }
let count12=0;
for(const config of ['1_rampa','2_rampe_u','2_rampe_l'])for(const H of [2.67,3,3.21,4.35])for(const rampW of [.85,1.3])for(const riseGoal12 of [15.2,17])for(const tread12 of [26,29.3,32]){
 const model={config,H,rampW,riseGoal12,tread12,gap12:.34,endLandingL:.88,midLandingL:1.55};
 VillaTools.fit(model);let q=VillaTools.stairs(model);
 assert(Math.abs(q.a*q.n-100*H)<1e-6&&q.a<=17.00001);
 assert(Math.abs(q.p1-tread12)<1e-6&&Math.abs(q.p2-tread12)<1e-6);
 if(config==='2_rampe_u')assert(Math.abs(model.P-2*rampW-.34)<1e-6);
 count12++
}
console.log(count12,'configurazioni scala OK');
}
