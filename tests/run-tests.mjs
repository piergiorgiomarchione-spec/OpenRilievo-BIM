// tests/run-tests.mjs — Automated QA, Regression & IFC4X3 E2E Test Suite (OpenRilievo BIM v1.48_26)
import fs from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

console.log("=== OpenRilievo BIM v1.48_26 Automated Test Suite ===");

// 1. Modular build byte-for-byte integrity
const html = fs.readFileSync("index.html", "utf8");
const manifest = JSON.parse(fs.readFileSync("src/manifest.json", "utf8"));
const verHtml = fs.readFileSync(`OpenRilievo_BIM_${manifest.version}.html`, "utf8");
const rebuilt =
  fs.readFileSync("src/head.html", "utf8") +
  "<style>" + fs.readFileSync("src/styles.css", "utf8") + "</style>" +
  fs.readFileSync("src/body.html", "utf8") +
  "<script>" + manifest.modules.map((p) => fs.readFileSync(p, "utf8")).join("") + fs.readFileSync("src/boot.js", "utf8") + "</script>" +
  fs.readFileSync("src/tail.html", "utf8");
const shaIdx = crypto.createHash("sha256").update(html).digest("hex");
assert.equal(shaIdx, crypto.createHash("sha256").update(rebuilt).digest("hex"), "src/ rebuild must match index.html byte-for-byte");
assert.equal(shaIdx, crypto.createHash("sha256").update(verHtml).digest("hex"), "versioned HTML must match index.html byte-for-byte");
console.log("✔ [1/10] Modular src/ -> index.html & versioned HTML SHA-256 identical");

// 2. Security & CSP checks
assert.ok(html.includes("connect-src 'none'"), "CSP connect-src 'none' missing");
assert.ok(html.includes("object-src 'none'"), "CSP object-src 'none' missing");
assert.ok(html.includes("base-uri 'none'"), "CSP base-uri 'none' missing");
assert.equal((html.match(/<script\b/gi) || []).length, 1, "Must have exactly one inline <script>");
console.log("✔ [2/10] Security CSP & single-script integrity OK");

// 3. Markup & ARIA checks (Note: does not replace manual WCAG 2.1 AA audit)
const head = html.slice(0, html.indexOf("</head>"));
assert.ok(!head.includes("user-scalable=no"), "Viewport must allow pinch-zoom (WCAG 1.4.4)");
assert.ok(!head.includes("maximum-scale=1"), "Viewport must not cap zoom at 1.0");
const markup = html.slice(0, html.indexOf("<script>"));
const modals = markup.match(/<div class="modal-backdrop"[^>]*>/g) || [];
assert.ok(modals.length >= 18 && modals.every((m) => m.includes('role="dialog"') && m.includes('aria-modal="true"')), "All modals must declare role=dialog aria-modal=true");
assert.ok(markup.includes('id="modeLauncher"') && markup.includes('id="btnLaunchBasic"') && markup.includes('id="btnLaunchExpert"') && markup.includes('id="basicBottomBar"'), "Basic/Expert dual-mode launcher and Basic bottom bar must be present");
console.log(`✔ [3/10] Markup ARIA & zoom checks OK (${modals.length} modals)`);

// 4. PWA & Governance files + scoped sw.js check
for (const reqFile of ["manifest.webmanifest", "sw.js", "icons/icon.svg", "publiccode.yml", "LICENSE", "README.md", "CHANGELOG.md", "SECURITY.md", "CONTRIBUTING.md"]) {
  assert.ok(fs.existsSync(reqFile), `Missing required file: ${reqFile}`);
}
JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8"));
const swTxt = fs.readFileSync("sw.js", "utf8");
assert.ok(swTxt.includes("CACHE_PREFIX") && swTxt.includes("k.startsWith(CACHE_PREFIX)"), "sw.js must restrict cache cleanup to app prefix/scope");
console.log("✔ [4/10] PWA manifest, scoped sw.js, governance & docs OK");

// 5. Execute core modules in isolated VM with complete Canvas 2D mock (fixes ctx.rect crash)
const noop = () => {};
const mockCtx = {
  fillRect: noop, strokeRect: noop, clearRect: noop, rect: noop, roundRect: noop,
  beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop, stroke: noop, fill: noop,
  arc: noop, ellipse: noop, bezierCurveTo: noop, quadraticCurveTo: noop,
  save: noop, restore: noop, clip: noop, translate: noop, rotate: noop, scale: noop, setTransform: noop,
  setLineDash: noop, fillText: noop, strokeText: noop, drawImage: noop,
  measureText: () => ({ width: 20 }),
  createPattern: () => ({}),
  createLinearGradient: () => ({ addColorStop: noop })
};
let lastToast = "";
const makeEl = (id = "") => ({
  id, style: {},
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  getContext: () => mockCtx, setAttribute: noop, removeAttribute: noop, getAttribute: () => "", hasAttribute: () => false,
  addEventListener: noop, querySelector: () => null, querySelectorAll: () => [],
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
  Uint8Array, Uint32Array, Float32Array, DataView, TextEncoder, Error, Promise, crypto,
  setTimeout: () => 0, clearTimeout: noop,
  window: { addEventListener: noop, isSecureContext: true, __OPENRILIEVO_CLEAN_HTML__: "<!DOCTYPE html>\n<html><body>CLEAN_DIST</body></html>" },
  document: {
    getElementById: (id) => makeEl(id),
    createElement: () => makeEl(),
    querySelectorAll: () => [],
    documentElement: makeEl("html")
  },
  localStorage: {
    getItem: (k) => lsMap.has(k) ? lsMap.get(k) : null,
    setItem: (k, v) => { if (throwStorage) throw new Error("Quota simulata"); lsMap.set(k, String(v)); }
  },
  CV360: { getSavedDataUrl: () => null, generateSynthetic360: noop }
};
const coreFiles = [
  "src/modules/01_Security.js",
  "src/modules/02_SiteClimate.js",
  "src/modules/03_Textures.js",
  "src/modules/04_BIM_CATALOG.js",
  "src/modules/05_Utils.js",
  "src/modules/06_LAYERS_DEF.js",
  "src/modules/07_ProjectStore.js",
  "src/modules/08_MediaStore.js",
  "src/modules/15_Schedules.js",
  "src/modules/16_Exporters.js"
];
const bundleSrc = coreFiles.map((p) => fs.readFileSync(p, "utf8")).join("\n") + "\n;globalThis.__EXPORT = { Security, Utils, ProjectStore, Exporters, Schedules };";
const vctx = vm.createContext(sandbox);
vm.runInContext(bundleSrc, vctx);
const { Security, Utils, ProjectStore, Exporters, Schedules } = vctx.__EXPORT;

// 6. P0.2 & P0.3: GUID with '$' preserved + nested floors[] validated + v1.44 migration
const q = Security.validateAndSanitizeProjectJSON(JSON.stringify({
  walls: [{ id: "w1", globalId: "0$12345678901234567890", thickness: -8 }],
  rooms: [{ id: "r1", zones: [{ area: 12, height: 2.2 }, { area: 8, height: 3.0 }], poly: [{x:0,y:0},{x:4,y:0},{x:4,y:5},{x:0,y:5}] }],
  openings: [{ id: "o1", hostWallId: "w1", kind: "window", ug: 3, uf: 4, width: 1.2, height: 1.4 }],
  furniture: [{ id: "f1", kind: "kitchen", modTypes: ["dw45", "sink", "dw60"] }],
  floors: [{ id: "fl_0", walls: [{ id: "w1", globalId: "0$12345678901234567890", thickness: -8 }] }]
}));
assert.equal(q.walls[0].globalId, "0$12345678901234567890", "GUID containing $ must be preserved intact");
assert.equal(q.walls[0].thickness, 0.05, "Root negative thickness must clamp to 0.05");
assert.equal(q.floors[0].walls[0].thickness, 0.05, "Nested floor negative thickness must ALSO clamp to 0.05");
assert.equal(q.rooms[0].zones.length, 2, "Attic zones must be preserved");
assert.equal(q.openings[0].ug, 3, "Opening Ug must be preserved");
assert.deepEqual(q.furniture[0].modTypes, ["dishwasher", "sink", "dishwasher"], "dw45/dw60 must migrate to dishwasher");
assert.deepEqual(q.furniture[0].modWidths, [0.45, null, 0.60], "dw45/dw60 widths must be preserved");
console.log("✔ [5/10] P0.2/P0.3 GUID '$', nested floor sanitization & v1.44 migration OK");

// 7. v1.44 engineering regressions (U multistrato, Uw ISO 10077-1, Attic Hm)
const uWall = Utils.estimateWallUValue({ wallType: "external", thickness: 0.38, stratigraphy: "30/0.72+8/0.04" });
assert.equal(uWall.u, 0.39, `Expected U=0.39 for 30/0.72+8/0.04, got ${uWall.u}`);
const uwWin = Utils.estimateOpeningUw({ kind: "window", width: 1.2, height: 1.4, ug: 3.0, uf: 4.0, hasShutterBox: false });
assert.ok(uwWin.uw > 3.0 && uwWin.source === "iso_10077_1", `Expected EN ISO 10077-1 Uw>3.0, got ${JSON.stringify(uwWin)}`);
const hmAttic = Utils.getRoomEffectiveHeight({ isAttic: true, hMin: 1.0, hMax: 3.0, zones: [{ area: 12, height: 2.2 }, { area: 8, height: 3.0 }] });
assert.equal(hmAttic.hm, 2.52, `Expected weighted Hm=2.52, got ${hmAttic.hm}`);
console.log("✔ [6/10] v1.44 engineering regressions (U=0.39, Uw ISO 10077-1, Hm=2.52) OK");

// 8. P0.5 Geometry: closeMicroGaps zero overlap, balcony 4.76 m², F3 no false warning
const f3 = ProjectStore.state.openings.find(o => o.code === "F3");
assert.equal(Utils.validateOpeningRule(f3, ProjectStore.state.walls, ProjectStore.state.rooms).ok, true, "F3 window with parapet overlooking balcony must not trigger error");
const oldBalc = Schedules.computeData().totExt;
ProjectStore.state.rooms = ProjectStore.state.rooms.filter(r => r.code !== "VANO 05");
const zones = ProjectStore.scanUncoveredRoomRegions(false);
assert.equal(zones.length, 1, "Expected 1 uncovered balcony region");
ProjectStore.createRoomFromUncovered(0);
const newBalc = Schedules.computeData().totExt;
assert.ok(Math.abs(newBalc - oldBalc) < 0.05, `Balcony area drifted: ${oldBalc} -> ${newBalc}`);
ProjectStore.resetDemo();
ProjectStore.state.rooms = []; ProjectStore.state.openings = [];
ProjectStore.state.walls = [
  { id: "w0", x1: 0, y1: 0, x2: 1, y2: 0, thickness: 0.1, height: 2.7, innerSide: 1, wallType: "partition" },
  { id: "w1", x1: 1.12, y1: 0, x2: 2, y2: 0, thickness: 0.1, height: 2.7, innerSide: 1, wallType: "partition" }
];
ProjectStore.closeMicroGaps();
assert.equal(ProjectStore.state.walls[0].x2, 1.06, "Collinear gap must meet at midpoint 1.06 without overlap");
assert.equal(ProjectStore.state.walls[1].x1, 1.06, "Collinear gap must meet at midpoint 1.06 without overlap");
console.log(`✔ [7/10] P0.5 Geometry OK (F3 valid, Balcony ${oldBalc}->${newBalc} m², micro-gap midpoint 1.06)`);

// 9. P0.1 Persistence failure guard + P0.4 Clean HTML isolation
ProjectStore.resetDemo();
throwStorage = true;
const saveRes = await ProjectStore.saveNow(true);
assert.equal(saveRes.ok, false, "saveNow must fail when both IndexedDB and localStorage fail");
assert.ok(lastToast.includes("ERRORE SALVATAGGIO"), `Toast must report failure, got: ${lastToast}`);
throwStorage = false;
const cleanHtml = Exporters.getCleanSelfHTML();
assert.ok(!cleanHtml.includes("DEMO Appartamento Completo"), "Clean HTML export must not leak project names");
console.log("✔ [8/10] P0.1 Save failure guard & P0.4 Clean HTML isolation OK");

// 10. P0.6 Deterministic IFC4X3 + Shared Inter-Storey Slabs + validate-ifc.py (including negative GUID test)
const ifc1 = Exporters.buildIFC4X3String();
const ifc2 = Exporters.buildIFC4X3String();
assert.equal(Security.sha256Hex(ifc1), Security.sha256Hex(ifc2), "Consecutive IFC exports on same revision must have identical SHA-256");
fs.writeFileSync("/tmp/demo_v148.ifc", ifc1, "utf8");
const vDemo = JSON.parse(execFileSync("python3", ["scripts/validate-ifc.py", "/tmp/demo_v148.ifc"], { encoding: "utf8" }));
assert.equal(vDemo.ok, true, `DEMO IFC validation failed: ${JSON.stringify(vDemo.errors)}`);

// Multi-storey shared slab test (P1 room directly above PT VANO 01)
const r0 = JSON.parse(JSON.stringify(ProjectStore.state.rooms[0]));
ProjectStore.addFloor(false);
Object.assign(r0, { id: "upper", code: "TEST", globalId: Utils.ifcGuid() });
ProjectStore.state.rooms.push(r0);
ProjectStore.emit("test_p1");
const ifcMulti = Exporters.buildIFC4X3String();
fs.writeFileSync("/tmp/multi_v148.ifc", ifcMulti, "utf8");
const vMulti = JSON.parse(execFileSync("python3", ["scripts/validate-ifc.py", "/tmp/multi_v148.ifc"], { encoding: "utf8" }));
assert.equal(vMulti.ok, true, `Multi-storey IFC validation failed: ${JSON.stringify(vMulti.errors)}`);
assert.ok(ifcMulti.includes("Solaio Interpiano Condiviso TEST"), "Expected shared inter-storey slab");
assert.ok(!ifcMulti.includes("Solaio Superiore VANO 01"), "Covered PT room must not emit overlapping upper slab");

// Negative test: validator MUST reject 21-char GlobalId!
const badIfc = ifc1.replace(/IFCWALL\('([^']{22})'/, (_, g) => `IFCWALL('${g.slice(0, 21)}'`);
fs.writeFileSync("/tmp/bad_guid_v148.ifc", badIfc, "utf8");
let badRejected = false;
try { execFileSync("python3", ["scripts/validate-ifc.py", "/tmp/bad_guid_v148.ifc"], { encoding: "utf8" }); }
catch (err) { badRejected = err.stdout && err.stdout.includes("invalid IFC GlobalId"); }
assert.equal(badRejected, true, "validate-ifc.py MUST reject 21-char GlobalId");
console.log("✔ [9/10] P0.5b/P0.6 Deterministic IFC4X3, shared inter-storey slabs & EXPRESS rules OK");
console.log("✔ [10/10] Negative test (21-char GlobalId rejection) PASSED:", JSON.stringify(vDemo.stats));
console.log("=== ALL 10 TEST GROUPS PASSED 100% ===");
