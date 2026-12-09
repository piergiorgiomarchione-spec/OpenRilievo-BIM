// scripts/build-singlefile.mjs — OpenRilievo BIM v1.61_2026 (EUPL-1.2)
// Assembla:
// 1) src/landing.html -> index.html (Pagina Vetrina openrilievo.it)
// 2) src/ moduli -> app.html + OpenRilievo_BIM_v1.61_2026.html (identici byte-per-byte)
import fs from "node:fs";
import crypto from "node:crypto";

const manifest = JSON.parse(fs.readFileSync("src/manifest.json", "utf8"));
const landing = fs.readFileSync("src/landing.html", "utf8");
const head = fs.readFileSync("src/head.html", "utf8");
const css = fs.readFileSync("src/styles.css", "utf8");
const body = fs.readFileSync("src/body.html", "utf8");
const mods = manifest.modules.map((p) => fs.readFileSync(p, "utf8")).join("");
const boot = fs.readFileSync("src/boot.js", "utf8");
const tail = fs.readFileSync("src/tail.html", "utf8");

const appOut = `${head}<style>${css}</style>${body}<script>${mods}${boot}</script>${tail}`;
const verFile = `OpenRilievo_BIM_${manifest.version}.html`;

fs.writeFileSync("index.html", landing, "utf8");
fs.writeFileSync("app.html", appOut, "utf8");
fs.writeFileSync(verFile, appOut, "utf8");

const shaLanding = crypto.createHash("sha256").update(landing, "utf8").digest("hex");
const shaApp = crypto.createHash("sha256").update(appOut, "utf8").digest("hex");
console.log(`✅ Built index.html (${Buffer.byteLength(landing, "utf8")} bytes) SHA-256: ${shaLanding}`);
console.log(`✅ Built app.html & ${verFile} (${Buffer.byteLength(appOut, "utf8")} bytes) SHA-256: ${shaApp}`);
