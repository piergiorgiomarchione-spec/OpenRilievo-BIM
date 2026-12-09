// scripts/capture-manual.mjs — OpenRilievo BIM v1.60_2026 (EUPL-1.2)
// Genera screenshot PNG + video dimostrativo del workflow completo usando le foto reali in examples/.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const APP_URL = "file://" + path.resolve(ROOT, "app.html");
const LANDING_URL = "file://" + path.resolve(ROOT, "index.html");
const SHOTS_DIR = path.resolve(ROOT, "docs/assets/shots");
const VIDEOS_DIR = path.resolve(ROOT, "docs/assets/videos");
const DEMO_CATASTO = path.resolve(ROOT, "examples/DemoCatastoAnonimo.png");
const DEMO_FINESTRA = path.resolve(ROOT, "examples/DemoFinestraFronte.jpg");
const DEMO_TERRAZZO = path.resolve(ROOT, "examples/DemoTerrazzoFronte.jpg");
const DEMO_CUCINA_360 = path.resolve(ROOT, "examples/DemoCucina360.jpg");

fs.mkdirSync(SHOTS_DIR, { recursive: true });
fs.mkdirSync(VIDEOS_DIR, { recursive: true });

async function enterExpertMode(page) {
  const launcher = page.locator("#modeLauncher.open");
  if (await launcher.count()) {
    await page.click("#btnLaunchExpert");
    await page.waitForTimeout(500);
  }
}

async function confirmNorthIfOpen(page) {
  const modal = page.locator("#modalNorthAlert.open");
  if (await modal.count()) {
    await page.click("#btnConfirmCurrentNorth");
    await page.waitForTimeout(450);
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
  await page.waitForTimeout(600);
  if (!keepLauncher) await enterExpertMode(page);
  await stepsFn(page);
  await page.waitForTimeout(700);

  const video = page.video();
  await context.close();
  if (pageErrors.length) throw new Error(`Page errors during video ${name}: ${pageErrors.join(" | ")}`);
  if (video) {
    const srcPath = await video.path();
    fs.copyFileSync(srcPath, path.resolve(VIDEOS_DIR, `${name}.webm`));
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`🎥 Registrato video workflow: docs/assets/videos/${name}.webm`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  // 1. Screenshot statici dell'app reale
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("app.html: " + String(e)));

  await page.goto(APP_URL, { waitUntil: "load" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "00_launcher_basic_expert.png") });
  await enterExpertMode(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "01_plan2d_materiali.png") });
  await page.click("#btnRenderStyle"); await page.waitForTimeout(350);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "02_plan2d_cad_uni.png") });
  await page.click("#btnRenderStyle"); await page.waitForTimeout(300);
  await page.click("#btnPassa3D"); await page.waitForTimeout(650);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "03_view3d_dollhouse.png") });
  await page.click("#btnIfcSpatial3D"); await page.waitForTimeout(350);
  await confirmNorthIfOpen(page); await page.waitForTimeout(500);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "04_view3d_ifc_spaziale.png") });
  await page.click('[data-tab="schedules"]'); await page.waitForTimeout(450);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "05_abachi_rai_cme.png") });
  await page.click("#btnExportModal"); await page.waitForTimeout(400);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "06_export_buildingsmart.png") });
  await ctx.close();

  // 2. VIDEO PRINCIPALE LENTO E CHIARO SUL SITO (openrilievo.it):
  //    Catasto -> Ricerca Roma -> Vano 3x4 -> Quota 2D (Muro 1.3) -> 3D + Quota 3D ->
  //    Foto Parete Reale (DemoFinestraFronte + DemoTerrazzoFronte) -> 3D generato -> Foto 360° (DemoCucina360) -> Abachi!
  await recordGesture(browser, "workflow_showcase", async (p) => {
    await p.waitForTimeout(900);
    await enterExpertMode(p);
    await p.waitForTimeout(900);

    // (a) Planimetria Catastale anonima + Genera Muri
    if (fs.existsSync(DEMO_CATASTO)) {
      await p.click("#btnBgPlanModal");
      await p.waitForTimeout(800);
      await p.setInputFiles("#inputBgPlanFile", DEMO_CATASTO);
      await p.waitForTimeout(1100);
      await p.click("#btnBgAutoVectorize");
      await p.waitForTimeout(1400);
    }

    // (b) Posizione & Dati Climatici automatici: ricerca "Roma"
    await p.click("#btnSiteClimate");
    await p.waitForTimeout(800);
    await p.fill("#scSearchCap", "Roma");
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      const sel = document.getElementById("scSelectCap");
      if (sel && sel.options.length) {
        const idx = Array.from(sel.options).findIndex(o => /Roma/i.test(o.text));
        if (idx >= 0) { sel.selectedIndex = idx; sel.dispatchEvent(new Event("change")); }
      }
    });
    await p.waitForTimeout(1000);
    await p.click("#btnSaveSiteClimate");
    await p.waitForTimeout(900);

    // (c) Nuovo rilievo + Costruzione Vano 3x4 m con "Disegna Vano"
    await p.evaluate(() => { ProjectStore.clearAllForNewSurvey(); Plan2D.clearBgPlan(); });
    await p.waitForTimeout(700);
    await p.click("#btnToolWall");
    await p.waitForTimeout(900);
    await p.click("#btnPickRectRoom");
    await p.waitForTimeout(700);
    await p.evaluate(() => {
      ProjectStore.snapshot();
      ProjectStore.state.isDemo = false;
      ProjectStore.addRoomWithSharedWalls(
        [{ x: 0, y: 0 }, { x: 4.0, y: 0 }, { x: 4.0, y: 3.0 }, { x: 0, y: 3.0 }],
        { rNum: 1, code: "VANO 01", use: "Soggiorno", mat: "parquet", H: 2.70 }
      );
      Plan2D.stopWallDraw();
      ProjectStore.emit("rect_room_add");
      Plan2D.fitView();
    });
    await p.waitForTimeout(1300);

    // (d) Selezione quota muro 1.3 in 2D e modifica lunghezza (4.00 -> 5.20 m)
    await p.evaluate(() => {
      const w13 = ProjectStore.state.walls.find(w => w.wallCode === "1.3") || ProjectStore.state.walls[2];
      if (w13) {
        ProjectStore.setSelected({ type: "wall", id: w13.id }, false);
        UI.editDimByMeta({ kind: "wall_total", wallId: w13.id });
      }
    });
    await p.waitForTimeout(1000);
    const cdInp = p.locator("#cdFields input").first();
    if (await cdInp.count()) {
      await cdInp.fill("5.20");
      await p.waitForTimeout(800);
      await p.click("#btnCdOk");
    }
    await p.waitForTimeout(1200);

    // (e) Switch in 3D (sfondo bianco!), attiva Quote + Etichette, clicca quota muro in 3D e modifica dimensione
    await p.click("#btnPassa3D");
    await p.waitForTimeout(1100);
    await p.click("#btn3DWallLabels");
    await p.waitForTimeout(700);
    await p.click("#btnToggle3DLabels");
    await p.waitForTimeout(900);
    const pill3d = p.locator(".dim3d-pill.wall-red").first();
    if (await pill3d.count()) {
      await pill3d.click();
      await p.waitForTimeout(900);
      const inp3 = p.locator("#cdFields input").first();
      if (await inp3.count()) {
        await inp3.fill("5.40");
        await p.waitForTimeout(800);
        await p.click("#btnCdOk");
      }
    }
    await p.waitForTimeout(1100);

    // (f) Foto Parete Reale #1 (DemoFinestraFronte: Porta + Applique + Presa + Finestra + Termosifone!)
    if (fs.existsSync(DEMO_FINESTRA)) {
      await p.evaluate(() => { const w = ProjectStore.state.walls[0]; if (w) WallPhoto.open(w.id); });
      await p.waitForTimeout(900);
      await p.setInputFiles("#inputWallPhotoFile", DEMO_FINESTRA);
      await p.waitForTimeout(1100);
      await p.click("#btnWpRectify");
      await p.waitForTimeout(1100);
      await p.click("#btnWpAutoDetect");
      await p.waitForTimeout(1400);
      if (await p.locator("#btnWpCommit").isEnabled()) {
        await p.click("#btnWpCommit");
        await p.waitForTimeout(1100);
      } else { await p.evaluate(() => WallPhoto.close()); }
    }

    // (g) Foto Parete Reale #2 (DemoTerrazzoFronte: Porta + Applique + Fancoil + Porta-Finestra!)
    if (fs.existsSync(DEMO_TERRAZZO)) {
      await p.evaluate(() => { const w = ProjectStore.state.walls[2] || ProjectStore.state.walls[0]; if (w) WallPhoto.open(w.id); });
      await p.waitForTimeout(800);
      await p.setInputFiles("#inputWallPhotoFile", DEMO_TERRAZZO);
      await p.waitForTimeout(1000);
      await p.click("#btnWpRectify");
      await p.waitForTimeout(1000);
      await p.click("#btnWpAutoDetect");
      await p.waitForTimeout(1300);
      if (await p.locator("#btnWpCommit").isEnabled()) {
        await p.click("#btnWpCommit");
        await p.waitForTimeout(1100);
      } else { await p.evaluate(() => WallPhoto.close()); }
    }

    // Orbita 3D per mostrare tutti gli elementi generati dalle foto!
    await p.mouse.move(640, 380);
    await p.mouse.down();
    await p.mouse.move(830, 330, { steps: 20 });
    await p.mouse.up();
    await p.waitForTimeout(1200);

    // (h) Foto 360° Reale (DemoCucina360)
    if (fs.existsSync(DEMO_CUCINA_360)) {
      await p.click('[data-tab="photo360"]');
      await p.waitForTimeout(800);
      await p.setInputFiles("#inputMedia360", DEMO_CUCINA_360);
      await p.waitForTimeout(1200);
      await p.mouse.move(640, 380);
      await p.mouse.down();
      await p.mouse.move(820, 380, { steps: 16 });
      await p.mouse.up();
      await p.waitForTimeout(900);
    }

    // Abachi chiari (inclusa Tab. 4 Verifica BTU/Volume) + Export buildingSMART
    await p.click('[data-tab="schedules"]');
    await p.waitForTimeout(1300);
    await p.click("#btnExportModal");
    await p.waitForTimeout(1200);
  }, true);

  await recordGesture(browser, "gesto_switch_2d_3d", async (p) => {
    await p.click("#btnRenderStyle"); await p.waitForTimeout(650);
    await p.click("#btnRenderStyle"); await p.waitForTimeout(550);
    await p.click("#btnPassa3D"); await p.waitForTimeout(850);
    await p.mouse.move(640, 380); await p.mouse.down(); await p.mouse.move(780, 340, { steps: 16 }); await p.mouse.up();
    await p.waitForTimeout(650);
    await p.click("#btnIfcSpatial3D"); await p.waitForTimeout(350);
    await confirmNorthIfOpen(p); await p.waitForTimeout(750);
  });

  await recordGesture(browser, "gesto_diagnostica_muri_vani", async (p) => {
    await p.click("#btnToolsMenu"); await p.waitForTimeout(650);
    await p.click("#btnCheckMicroGaps2D"); await p.waitForTimeout(850);
    await p.click("#btnToolsMenu"); await p.waitForTimeout(550);
    await p.click("#btnCheckRoomsCov2D"); await p.waitForTimeout(850);
  });

  await recordGesture(browser, "gesto_cucina_colonne", async (p) => {
    await p.evaluate(() => {
      ProjectStore.setSelected({ type: "furniture", id: "fu_kitchen" }, true);
      ProjectStore.setKitchenModuleType("fu_kitchen", 0, "fridge");
      ProjectStore.toggleKitchenWallCabinet("fu_kitchen", 1);
      ProjectStore.toggleKitchenWallCabinet("fu_kitchen", 2);
    });
    await p.waitForTimeout(800);
    await p.evaluate(() => { ProjectStore.setKitchenModuleType("fu_kitchen", 3, "oven"); });
    await p.waitForTimeout(700);
    await p.click("#btnPassa3D"); await p.waitForTimeout(1000);
  });

  // 3. Verifica pagina vetrina index.html
  const ctxL = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pageL = await ctxL.newPage();
  pageL.on("pageerror", (e) => errors.push("index.html: " + String(e)));
  await pageL.goto(LANDING_URL, { waitUntil: "load" });
  await pageL.waitForTimeout(650);
  await pageL.screenshot({ path: path.resolve(SHOTS_DIR, "00_landing_vetrina.png"), fullPage: false });
  await ctxL.close();

  await browser.close();
  if (errors.length) {
    console.error("❌ Errori rilevati durante la cattura Playwright:", errors);
    process.exit(1);
  }
  console.log("✅ Showcase & Manuale CI: screenshot PNG e video WebM generati con 0 errori.");
}

main().catch((err) => { console.error(err); process.exit(1); });
