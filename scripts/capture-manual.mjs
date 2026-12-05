// scripts/capture-manual.mjs — OpenRilievo BIM v1.46_26 (EUPL-1.2)
// Genera automaticamente screenshot PNG e micro-video WebM dei gesti principali per docs/manuale.html
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const APP_URL = "file://" + path.resolve(ROOT, "index.html");
const SHOTS_DIR = path.resolve(ROOT, "docs/assets/shots");
const VIDEOS_DIR = path.resolve(ROOT, "docs/assets/videos");

fs.mkdirSync(SHOTS_DIR, { recursive: true });
fs.mkdirSync(VIDEOS_DIR, { recursive: true });

async function recordGesture(browser, name, stepsFn) {
  const tmpDir = path.resolve(VIDEOS_DIR, "_tmp_" + name);
  fs.mkdirSync(tmpDir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 760 },
    recordVideo: { dir: tmpDir, size: { width: 960, height: 570 } }
  });
  const page = await context.newPage();
  await page.goto(APP_URL, { waitUntil: "load" });
  await page.waitForTimeout(450);
  await stepsFn(page);
  await page.waitForTimeout(450);
  const video = page.video();
  await context.close();
  if (video) {
    const srcPath = await video.path();
    const dstPath = path.resolve(VIDEOS_DIR, `${name}.webm`);
    fs.copyFileSync(srcPath, dstPath);
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`🎥 Registrato micro-video: docs/assets/videos/${name}.webm`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });

  // 1. Screenshot statici principali (compatibili con gli ID DOM verificati in CI)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  await page.goto(APP_URL, { waitUntil: "load" });
  await page.waitForTimeout(500);

  await page.screenshot({ path: path.resolve(SHOTS_DIR, "01_plan2d_materiali.png") });
  await page.click("#btnRenderStyle");
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "02_plan2d_cad_uni.png") });
  await page.click("#btnRenderStyle");
  await page.waitForTimeout(200);

  await page.click("#btnPassa3D");
  await page.waitForTimeout(550);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "03_view3d_dollhouse.png") });

  await page.click("#btnIfcSpatial3D");
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "04_view3d_ifc_spaziale.png") });

  await page.click('[data-tab="schedules"]');
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "05_abachi_rai_cme.png") });

  await page.click('[data-tab="plan2d"]');
  await page.click("#btnVoiceBar");
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "06_barra_vocale_cad.png") });
  await ctx.close();

  // 2. Micro-video WebM automatici dei gesti chiave (v1.46_26)
  await recordGesture(browser, "gesto_switch_2d_3d", async (p) => {
    await p.click("#btnRenderStyle");
    await p.waitForTimeout(500);
    await p.click("#btnRenderStyle");
    await p.waitForTimeout(400);
    await p.click("#btnPassa3D");
    await p.waitForTimeout(700);
    await p.mouse.move(640, 380);
    await p.mouse.down();
    await p.mouse.move(780, 340, { steps: 14 });
    await p.mouse.up();
    await p.waitForTimeout(500);
    await p.click("#btnIfcSpatial3D");
    await p.waitForTimeout(650);
  });

  await recordGesture(browser, "gesto_diagnostica_muri_vani", async (p) => {
    await p.click("#btnToolWall");
    await p.waitForTimeout(500);
    await p.click("#btnCheckMicroGaps2D");
    await p.waitForTimeout(750);
    await p.click("#btnToolWall");
    await p.waitForTimeout(400);
    await p.click("#btnCheckRoomsCov2D");
    await p.waitForTimeout(750);
  });

  await recordGesture(browser, "gesto_cucina_colonne", async (p) => {
    // Seleziona cucina in DEMO e apre Inspector con moduli Colonna Frigo / Forno / Lavastoviglie
    await p.evaluate(() => {
      ProjectStore.setSelected({ type: "furniture", id: "fu_kitchen" }, true);
      ProjectStore.setKitchenModuleType("fu_kitchen", 0, "fridge");
    });
    await p.waitForTimeout(700);
    await p.evaluate(() => {
      ProjectStore.setKitchenModuleType("fu_kitchen", 3, "oven");
    });
    await p.waitForTimeout(600);
    await p.click("#btnPassa3D");
    await p.waitForTimeout(900);
  });

  await browser.close();
  console.log("✅ Manuale CI: screenshot PNG e micro-video WebM generati.");
}

main().catch((err) => { console.error(err); process.exit(1); });
