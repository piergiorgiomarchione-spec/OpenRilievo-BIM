// scripts/capture-manual.mjs — OpenRilievo BIM v1.58_2026 (EUPL-1.2)
// Apre l'applicazione reale (app.html) e la vetrina (index.html) in Chromium via Playwright,
// verifica 0 errori JS e genera automaticamente screenshot PNG e clip video WebM MUTE (zero audio)
// in docs/assets/shots/ e docs/assets/videos/.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const APP_URL = "file://" + path.resolve(ROOT, "app.html");
const LANDING_URL = "file://" + path.resolve(ROOT, "index.html");
const SHOTS_DIR = path.resolve(ROOT, "docs/assets/shots");
const VIDEOS_DIR = path.resolve(ROOT, "docs/assets/videos");

fs.mkdirSync(SHOTS_DIR, { recursive: true });
fs.mkdirSync(VIDEOS_DIR, { recursive: true });

async function enterExpertMode(page) {
  const launcher = page.locator("#modeLauncher.open");
  if (await launcher.count()) {
    await page.click("#btnLaunchExpert");
    await page.waitForTimeout(350);
  }
}

async function confirmNorthIfOpen(page) {
  const modal = page.locator("#modalNorthAlert.open");
  if (await modal.count()) {
    await page.click("#btnConfirmCurrentNorth");
    await page.waitForTimeout(400);
  }
}

async function dismissCompactDialogIfOpen(page) {
  const dlg = page.locator("#modalCompactDialog.open");
  if (await dlg.count()) {
    await page.click("#btnCdCancel");
    await page.waitForTimeout(250);
  }
}

async function recordGesture(browser, name, stepsFn, keepLauncher = false) {
  const tmpDir = path.resolve(VIDEOS_DIR, "_tmp_" + name);
  fs.mkdirSync(tmpDir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 760 },
    recordVideo: { dir: tmpDir, size: { width: 1024, height: 608 } }
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  await page.goto(APP_URL, { waitUntil: "load" });
  await page.waitForTimeout(450);
  if (!keepLauncher) await enterExpertMode(page);
  await stepsFn(page);
  await page.waitForTimeout(450);

  const video = page.video();
  await context.close();
  if (pageErrors.length) {
    throw new Error(`Page errors during video ${name}: ${pageErrors.join(" | ")}`);
  }
  if (video) {
    const srcPath = await video.path();
    const dstPath = path.resolve(VIDEOS_DIR, `${name}.webm`);
    fs.copyFileSync(srcPath, dstPath);
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`🎥 Registrato video muto: docs/assets/videos/${name}.webm`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  // 1. Verifica & Screenshot statici dell'app reale (app.html)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("app.html: " + String(e)));

  await page.goto(APP_URL, { waitUntil: "load" });
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "00_launcher_basic_expert.png") });

  await enterExpertMode(page);
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "01_plan2d_materiali.png") });

  await page.click("#btnRenderStyle");
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "02_plan2d_cad_uni.png") });
  await page.click("#btnRenderStyle");
  await page.waitForTimeout(250);

  await page.click("#btnPassa3D");
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "03_view3d_dollhouse.png") });

  await page.click("#btnIfcSpatial3D");
  await page.waitForTimeout(300);
  await confirmNorthIfOpen(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "04_view3d_ifc_spaziale.png") });

  await page.click('[data-tab="schedules"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "05_abachi_rai_cme.png") });

  await page.click("#btnExportModal");
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "06_export_buildingsmart.png") });
  await ctx.close();

  // 2. Clip video WebM MUTE (zero audio) per vetrina index.html e manuale
  await recordGesture(browser, "workflow_showcase", async (p) => {
    await p.waitForTimeout(650);
    await enterExpertMode(p);
    await p.waitForTimeout(650);
    await p.click("#btnRenderStyle");
    await p.waitForTimeout(700);
    await p.click("#btnRenderStyle");
    await p.waitForTimeout(450);
    await p.click("#btnPassa3D");
    await p.waitForTimeout(750);
    await p.mouse.move(640, 380);
    await p.mouse.down();
    await p.mouse.move(820, 330, { steps: 18 });
    await p.mouse.up();
    await p.waitForTimeout(550);
    await p.click("#btnIfcSpatial3D");
    await p.waitForTimeout(300);
    await confirmNorthIfOpen(p);
    await p.waitForTimeout(700);
    await p.click('[data-tab="schedules"]');
    await p.waitForTimeout(750);
    await p.click("#btnExportModal");
    await p.waitForTimeout(950);
  }, true);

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
    await p.waitForTimeout(300);
    await confirmNorthIfOpen(p);
    await p.waitForTimeout(600);
  });

  await recordGesture(browser, "gesto_diagnostica_muri_vani", async (p) => {
    await p.click("#btnToolWall");
    await p.waitForTimeout(500);
    await p.click("#btnCheckMicroGaps2D");
    await p.waitForTimeout(500);
    await dismissCompactDialogIfOpen(p);
    await p.waitForTimeout(350);
    await p.click("#btnToolWall");
    await p.waitForTimeout(400);
    await p.click("#btnCheckRoomsCov2D");
    await p.waitForTimeout(750);
  });

  await recordGesture(browser, "gesto_cucina_colonne", async (p) => {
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

  // 3. Verifica finale pagina vetrina index.html con i media appena generati
  const ctxL = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pageL = await ctxL.newPage();
  pageL.on("pageerror", (e) => errors.push("index.html: " + String(e)));
  await pageL.goto(LANDING_URL, { waitUntil: "load" });
  await pageL.waitForTimeout(600);
  await pageL.screenshot({ path: path.resolve(SHOTS_DIR, "00_landing_vetrina.png"), fullPage: false });
  await ctxL.close();

  await browser.close();
  if (errors.length) {
    console.error("❌ Errori rilevati durante la cattura Playwright:", errors);
    process.exit(1);
  }
  console.log("✅ Showcase & Manuale CI: screenshot PNG e video muti WebM generati con 0 errori.");
}

main().catch((err) => { console.error(err); process.exit(1); });
