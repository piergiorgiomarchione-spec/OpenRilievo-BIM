// scripts/capture-microvideos.mjs — Automated Mute Micro-Videos (5–9s) for guida-strumenti.html
import fs from "node:fs";
const VERSION=JSON.parse(fs.readFileSync("src/manifest.json","utf8")).version;
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const APP_URL = "file://" + path.resolve(ROOT, "app.html");
const DEMO_CATASTO = path.resolve(ROOT, "docs/home/rilievo/planimetria.pdf");
const DEMO_WALL_PHOTO = path.resolve(ROOT, "examples/DemoFinestraFronte.jpg");
const OUT_DIR = path.resolve(ROOT, "docs/assets/videos");
fs.mkdirSync(OUT_DIR, { recursive: true });

async function recordClip(browser, outName, viewport, runSteps) {
  const tmpDir = path.join(OUT_DIR, "_tmp_" + outName);
  fs.mkdirSync(tmpDir, { recursive: true });
  const ctx = await browser.newContext({
    viewport,
    hasTouch: viewport.width <= 500,
    recordVideo: { dir: tmpDir, size: { width: 640, height: 360 } }
  });
  const p = await ctx.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>localStorage.setItem("or-guide-116","yes"));
  try {
    await p.goto(APP_URL, { waitUntil: "load" });
    await p.waitForSelector("#modeLauncher.open", { timeout: 10000 });
    await runSteps(p);
    await p.waitForTimeout(900);
  } finally {
    const vid = p.video();
    await ctx.close();
    if (vid) {
      const vp = await vid.path();
      const target = path.join(OUT_DIR, `${outName}.webm`);
      if (fs.existsSync(vp)) fs.copyFileSync(vp, target);
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  if(errors.length)throw Error(errors.join("\n"));
  console.log(`🎬 Registrato ${VERSION} · ${outName}.webm`);
}

(async () => {
  const browser = await chromium.launch({ executablePath:process.env.CHROME||undefined, headless: true });
  const VP = { width: 960, height: 540 };
  try {
    await recordClip(browser, "01_crea_vano", VP, async (p) => {
      await p.click("#btnLaunchBasic"); await p.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
      await p.waitForTimeout(600);
      await p.evaluate(() => ProjectStore.resetEmptyImmediate({ roomHeight: 2.7 }));
      await p.click("#slot1");
      await p.waitForTimeout(700);
      await p.fill("#qrL", "4.00");
      await p.fill("#qrP", "3.00");
      await p.waitForTimeout(500);
      await p.click("#btnConfirmQuickRoom");
      await p.waitForTimeout(1400);
    });
    await recordClip(browser, "02_muro_singolo_arco", VP, async (p) => {
      await p.click("#btnLaunchExpert"); await p.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
      await p.waitForTimeout(500);
      await p.evaluate(() => ProjectStore.resetEmptyImmediate({ roomHeight: 2.7 }));
      await p.click("#slot2",{button:"right"});
      await p.waitForTimeout(900);
      await p.click("[data-option=wall]");
      await p.waitForTimeout(500);
      await p.evaluate(() => VoiceCmd.run("Disegna muro 4,50 est"));
      await p.waitForTimeout(900);
      await p.evaluate(() => VoiceCmd.run("Disegna muro 3,20 nord"));
      await p.waitForTimeout(1000);
    });
    await recordClip(browser, "03_catasto_auto", VP, async (p) => {
      await p.click("#btnLaunchExpert"); await p.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
      await p.waitForTimeout(500);
      await p.evaluate(() => ProjectStore.resetEmptyImmediate({ roomHeight: 2.7 }));
      await p.click("#btnBgPlanModal");
      await p.waitForTimeout(600);
      if (fs.existsSync(DEMO_CATASTO)) {
        await p.check("#pdfSheetChoice");
      await p.setInputFiles("#inputBgPlanFile", DEMO_CATASTO);
      await p.click("#surveyFlow .go");
        await p.click("#btnBgScale100"); // scala scelta per il PDF dimostrativo
      await p.waitForFunction(() => { const b = document.getElementById("btnBgAutoVectorize"); return b && !b.disabled; }, { timeout: 10000 });
        await p.waitForTimeout(700);
        await p.click("#btnBgAutoVectorize");
      await p.fill("#cadScaleReview input[inputmode=decimal]", "4,05");
      await p.waitForTimeout(1200);
      await p.click("#cadScaleReview button:last-child");
      await p.waitForFunction(()=>ProjectStore.state.walls.some(w=>w.cadastralScale?.measured===4.05));
        await p.waitForTimeout(1800);
      }
    });
    await recordClip(browser, "04_infissi_arredi", { width: 412, height: 740 }, async (p) => {
      await p.click('#btnLauncherDemo'); await p.click('#orDemo0'); await p.click('#openDemo');
      await p.waitForTimeout(600);
      await p.click("#slot3",{button:"right"});
      await p.waitForTimeout(1000);
      await p.keyboard.press("Escape");await p.click("#slot4",{button:"right"});
      await p.waitForTimeout(1000);
      await p.click("[data-option=furniture]");
      await p.waitForTimeout(1100);
    });
    await recordClip(browser, "05_foto_parete", VP, async (p) => {
      await p.click('#btnLauncherDemo'); await p.click('#orDemo0'); await p.click('#openDemo');
      await p.waitForTimeout(500);
      await p.evaluate(() => {
        const w = ProjectStore.state.walls[0];
        if (w && typeof WallPhoto !== "undefined") WallPhoto.open(w.id);
      });
      await p.waitForTimeout(700);
      if (fs.existsSync(DEMO_WALL_PHOTO)) {
        await p.setInputFiles("#inputWallPhotoFile", DEMO_WALL_PHOTO);
        await p.waitForTimeout(1000);
        await p.click("#btnWpRectify");
        await p.waitForTimeout(1200);
      }
    });
    await recordClip(browser, "06_voce_3d", VP, async (p) => {
      await p.click('#btnLauncherDemo'); await p.click('#orDemo0'); await p.click('#openDemo');
      await p.waitForTimeout(500);
      await p.evaluate(() => {
        VoiceCmd.toggleBar(true);
        VoiceCmd.run("Imposta comune Roseto degli Abruzzi");
      });
      await p.waitForTimeout(1000);
      await p.click('[data-tab="view3d"]');
      await p.waitForTimeout(1400);
      await p.evaluate(() => UI.openMisuraCasa());
      await p.waitForTimeout(1200);
    });
  } finally {
    await browser.close();
  }
})();
