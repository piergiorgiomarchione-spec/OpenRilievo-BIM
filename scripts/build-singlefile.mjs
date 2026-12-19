// scripts/build-singlefile.mjs — OpenRilievo BIM v1.0.18 (EUPL-1.2)
import fs from "node:fs";
import crypto from "node:crypto";

const manifest = JSON.parse(fs.readFileSync("src/manifest.json", "utf8"));
const stamp = text => text.replaceAll("__OR_VERSION__",manifest.version.slice(1)).replaceAll("__OR_MODULE_LAST__",String(manifest.modules.length-1));
for(const path of ["sw.js","guida-offline.html","offline-en.html","rilievo-ifc-offline.html","sperimenta-ente.html","evidenze.html","candidatura.html"]){
  const before=fs.readFileSync(path,"utf8");
  let after=before.replace(/OpenRilievo BIM v1\.0\.\d+/g, "OpenRilievo BIM "+manifest.version)
    .replace(/(CACHE_PREFIX\})v1\.0\.\d+/g,"$1"+manifest.version);
  if(path==="sperimenta-ente.html"){
    const inline=after.match(/<script>([\s\S]+?)<\/script>/);
    if(!inline)throw Error("Script di calcolo PA assente");
    const hash=crypto.createHash("sha256").update(inline[1]).digest("base64");
    after=after.replace(/(script-src 'self' 'sha256-)[^']+/,(_,prefix)=>prefix+hash);
  }
  if(before!==after)fs.writeFileSync(path,after,"utf8");
}
const rawLanding = stamp(fs.readFileSync("src/landing.html", "utf8"));
const rawHead = stamp(fs.readFileSync("src/head.html", "utf8"));
const css = fs.readFileSync("src/styles.css", "utf8");
const body = stamp(fs.readFileSync("src/body.html", "utf8"));
const mods = stamp(manifest.modules.map((p) => fs.readFileSync(p, "utf8")).join("\n;\n"));
const boot = fs.readFileSync("src/boot.js", "utf8");
const tail = fs.readFileSync("src/tail.html", "utf8");

const appScript = `${mods}\n;\n${boot}`;
const appScriptHash = "sha256-" + crypto.createHash("sha256").update(appScript, "utf8").digest("base64");
const head = rawHead.replaceAll("__APP_SCRIPT_SHA256__", appScriptHash);
const appOut = `${head}<style>${css}</style>${body}<script>${appScript}</script>${tail}`;

const mLandScript = rawLanding.match(/<script>([\s\S]*?)<\/script>/);
if (!mLandScript) throw new Error("Missing <script> block in src/landing.html");
const landScriptHash = "sha256-" + crypto.createHash("sha256").update(mLandScript[1], "utf8").digest("base64");
const landing = rawLanding.replace(
  /script-src 'self' '(?:__LANDING_SCRIPT_SHA256__|sha256-[A-Za-z0-9+/=]+)'/,
  `script-src 'self' '${landScriptHash}'`
);

const verFile = `OpenRilievo_BIM_${manifest.version}.html`;
fs.writeFileSync("index.html", landing, "utf8");
fs.writeFileSync("app.html", appOut, "utf8");
fs.writeFileSync(verFile, appOut, "utf8");

const shaLanding = crypto.createHash("sha256").update(landing, "utf8").digest("hex");
const shaApp = crypto.createHash("sha256").update(appOut, "utf8").digest("hex");
console.log(`✅ Built index.html (${Buffer.byteLength(landing, "utf8")} bytes) CSP=${landScriptHash} SHA-256: ${shaLanding}`);
console.log(`✅ Built app.html & ${verFile} (${Buffer.byteLength(appOut, "utf8")} bytes) CSP=${appScriptHash} SHA-256: ${shaApp}`);
