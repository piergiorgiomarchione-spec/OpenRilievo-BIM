// scripts/build-singlefile.mjs — OpenRilievo BIM v1.57_2026 (EUPL-1.2)
// Assembla i sorgenti modulari src/ in index.html + OpenRilievo_BIM_v1.57_2026.html identici byte-per-byte
import fs from "node:fs";
import crypto from "node:crypto";

const manifest = JSON.parse(fs.readFileSync("src/manifest.json", "utf8"));
const head = fs.readFileSync("src/head.html", "utf8");
const css = fs.readFileSync("src/styles.css", "utf8");
const body = fs.readFileSync("src/body.html", "utf8");
const mods = manifest.modules.map((p) => fs.readFileSync(p, "utf8")).join("");
const boot = fs.readFileSync("src/boot.js", "utf8");
const tail = fs.readFileSync("src/tail.html", "utf8");

const out = `${head}<style>${css}</style>${body}<script>${mods}${boot}</script>${tail}`;
const verFile = `OpenRilievo_BIM_${manifest.version}.html`;
fs.writeFileSync("index.html", out, "utf8");
fs.writeFileSync(verFile, out, "utf8");

const sha = crypto.createHash("sha256").update(out, "utf8").digest("hex");
console.log(`✅ Built index.html & ${verFile} (${Buffer.byteLength(out, "utf8")} bytes)`);
console.log(`🔒 SHA-256: ${sha}`);
