// scripts/build-singlefile.mjs — OpenRilievo BIM v1.0.24 (EUPL-1.2)
import fs from "node:fs";
import crypto from "node:crypto";

const manifest = JSON.parse(fs.readFileSync("src/manifest.json", "utf8"));
const stamp = text => text.replaceAll("__OR_VERSION__",manifest.version.slice(1)).replaceAll("__OR_MODULE_LAST__",String(manifest.modules.length-1));
const sw = fs.readFileSync("sw.js","utf8");
const nextSw = sw.replace(/OpenRilievo BIM v\d+\.\d+\.\d+/g, "OpenRilievo BIM "+manifest.version)
  .replace(/(CACHE_PREFIX\})v\d+\.\d+\.\d+/g,"$1"+manifest.version);
if(sw!==nextSw)fs.writeFileSync("sw.js",nextSw,"utf8");
const rawLanding = stamp(fs.readFileSync("src/landing.html", "utf8"));
const rawHead = stamp(fs.readFileSync("src/head.html", "utf8"));
const css = fs.readFileSync("src/styles.css", "utf8");
const body = stamp(fs.readFileSync("src/body.html", "utf8"));
const mods = stamp(manifest.modules.map((p) => fs.readFileSync(p, "utf8")).join("\n;\n"));
const boot = stamp(fs.readFileSync("src/boot.js", "utf8"));
const tail = stamp(fs.readFileSync("src/tail.html", "utf8"));

const appScript = `${mods}\n;\n${boot}`;
if (/<\/script[\s/>]/i.test(appScript)) throw Error('Chiusura script non consentita nel sorgente');
if (/\son[a-z]+\s*=/i.test(body)) throw Error('Attributo evento nel corpo HTML');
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

// Una release dipende soltanto dal proprio HTML autonomo. La cronologia resta in Git.
// Il controllo non elimina mai file. Usare --prepare-release per ripulire solo l'indice.
const checksumPath='MANIFEST_SHA256.json';
const inventory=JSON.parse(fs.readFileSync(checksumPath,'utf8'));
const standalone=/^OpenRilievo_BIM_v(\d+)\.(\d+)\.(\d+)\.html$/;
const older=name=>{
 const m=standalone.exec(name),v=standalone.exec(verFile);
 if(!m||!v)return false;
 for(let i=1;i<=3;i++)if(+m[i]!==+v[i])return +m[i]<+v[i];
 return false;
};
const pages=new Set([...fs.readdirSync('.').filter(p=>/\.html$/.test(p)),...inventory.files.map(x=>x.file).filter(p=>p.endsWith('.html')),'sw.js','manifest.webmanifest']);
const bad=[];
for(const page of pages){
 if(older(page))continue;
 if(!fs.existsSync(page)){bad.push('Pagina mancante '+page);continue;}
 const text=fs.readFileSync(page,'utf8');
 for(const [name] of text.matchAll(/OpenRilievo_BIM_v\d+\.\d+\.\d+\.html/gi))
   if(name!==verFile)bad.push(page+' → '+name);
}
if(bad.length)throw Error('Correggere prima i riferimenti HTML. '+bad.join(', '));
const oldEntries=inventory.files.filter(x=>older(x.file));
if(!inventory.files.some(x=>x.file===verFile))throw Error('Manca la versione corrente in '+checksumPath);
if(oldEntries.length){
 if(!process.argv.includes('--prepare-release'))throw Error('Vecchi HTML nel manifesto. Eseguire node scripts/build-singlefile.mjs --prepare-release');
 inventory.files=inventory.files.filter(x=>!older(x.file));
 inventory.fileCount=inventory.files.length;
 fs.writeFileSync(checksumPath,JSON.stringify(inventory,null,2)+'\n');
}
const candidates=fs.readdirSync('.').filter(older);
console.log('Verifica HTML superata per '+verFile+'. Precedenti da rimuovere dalla radice insieme al nuovo manifesto',candidates);

// Aggiorna solo i file generati. Gli altri scostamenti restano rilevabili in CI.
const generated=new Set(['index.html','app.html','sw.js',verFile]);
for(const row of inventory.files){
 if(!generated.has(row.file))continue;
 const buf=fs.readFileSync(row.file);
 row.bytes=buf.length;row.sha256=crypto.createHash('sha256').update(buf).digest('hex');
}
inventory.cspAppScriptHash=appScriptHash;
inventory.cspLandingScriptHash=landScriptHash;
const updated=JSON.stringify(inventory,null,2)+'\n';
if(updated!==fs.readFileSync(checksumPath,'utf8'))fs.writeFileSync(checksumPath,updated);
