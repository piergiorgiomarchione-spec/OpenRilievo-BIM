// scripts/capture-manual.mjs — OpenRilievo BIM v1.62_2026 (EUPL-1.2)
// Genera screenshot PNG (inclusi Foto Parete & Comandi Vocali) e video workflow LENTO e leggibile
// con barra didascalica su ogni passaggio usando le foto reali in examples/.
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
    await page.waitForTimeout(700);
  }
}

async function confirmNorthIfOpen(page) {
  const modal = page.locator("#modalNorthAlert.open");
  if (await modal.count()) {
    await page.click("#btnConfirmCurrentNorth");
    await page.waitForTimeout(550);
  }
}

async function setBanner(page, stepTxt, subTxt = "") {
  await page.evaluate(({ st, sb }) => {
    let el = document.getElementById("__pwCaptionBanner");
    if (!el) {
      el = document.createElement("div");
      el.id = "__pwCaptionBanner";
      el.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:99999;background:rgba(15,23,42,0.94);border:2px solid #38bdf8;color:#ffffff;padding:8px 18px;border-radius:12px;font-family:-apple-system,Segoe UI,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,0.55);text-align:center;pointer-events:none;max-width:86vw;";
      document.body.appendChild(el);
    }
    el.innerHTML = `<div style="font-size:15px;font-weight:800;color:#7dd3fc;">${st}</div>` + (sb ? `<div style="font-size:12px;color:#e2e8f0;margin-top:2px;">${sb}</div>` : "");
  }, { st: stepTxt, sb: subTxt });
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
  await page.waitForTimeout(700);
  if (!keepLauncher) await enterExpertMode(page);
  await stepsFn(page);
  await page.waitForTimeout(1000);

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

  // 1. Screenshot statici completi (inclusi Foto Parete & Comandi Vocali!)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("app.html: " + String(e)));

  await page.goto(APP_URL, { waitUntil: "load" });
  await page.waitForTimeout(550);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "00_launcher_basic_expert.png") });
  await enterExpertMode(page);
  await page.waitForTimeout(550);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "01_plan2d_materiali.png") });
  await page.click("#btnRenderStyle"); await page.waitForTimeout(350);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "02_plan2d_cad_uni.png") });
  await page.click("#btnRenderStyle"); await page.waitForTimeout(350);
  await page.click("#btnPassa3D"); await page.waitForTimeout(750);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "03_view3d_dollhouse.png") });
  await page.click("#btnIfcSpatial3D"); await page.waitForTimeout(350);
  await confirmNorthIfOpen(page); await page.waitForTimeout(550);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "04_view3d_ifc_spaziale.png") });
  await page.click("#btnIfcSpatial3D"); await page.waitForTimeout(350);
  await page.click('[data-tab="schedules"]'); await page.waitForTimeout(500);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "05_abachi_rai_cme.png") });
  await page.click("#btnExportModal"); await page.waitForTimeout(450);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "06_export_buildingsmart.png") });
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);

  // Screenshot 07: Foto Parete con riconoscimento automatico reale
  await page.click('[data-tab="plan2d"]'); await page.waitForTimeout(400);
  if (fs.existsSync(DEMO_FINESTRA)) {
    await page.evaluate(() => { const w = ProjectStore.state.walls[0]; if (w) WallPhoto.open(w.id); });
    await page.waitForTimeout(500);
    await page.setInputFiles("#inputWallPhotoFile", DEMO_FINESTRA);
    await page.waitForTimeout(700);
    await page.click("#btnWpRectify");
    await page.waitForTimeout(700);
    await page.click("#btnWpAutoDetect");
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.resolve(SHOTS_DIR, "07_foto_parete_auto.png") });
    await page.evaluate(() => WallPhoto.close());
    await page.waitForTimeout(300);
  }
  // Screenshot 08: Comandi Vocali & Barra CAD
  await page.click("#btnVoiceBar");
  await page.waitForTimeout(450);
  await page.fill("#cmdInput", "Disegna stanza 2 3,50x4,00 • Aggiungi porta battente 80x210 su parete 1.1");
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "08_comandi_vocali.png") });
  await ctx.close();

  // 2. VIDEO PRINCIPALE LENTO, CHIARO E COMPLETO PER OPENRILIEVO.IT (2.2-3.2s per step!)
  await recordGesture(browser, "workflow_showcase", async (p) => {
    await setBanner(p, "OpenRilievo BIM v1.62 — 100% Locale, Senza AI", "Scelta modalità Basic (Misura Casa) o Expert (CAD / OpenBIM)");
    await p.waitForTimeout(2200);
    await enterExpertMode(p);
    await p.waitForTimeout(1600);

    // 1) Caricamento planimetria catastale anonima + Genera Muri
    if (fs.existsSync(DEMO_CATASTO)) {
      await setBanner(p, "1/8 · Importa Planimetria Catastale (PDF / JPG)", "Caricamento pianta anonima e generazione automatica dei muri");
      await p.click("#btnBgPlanModal");
      await p.waitForTimeout(1400);
      await p.setInputFiles("#inputBgPlanFile", DEMO_CATASTO);
      await p.waitForTimeout(1800);
      await p.click("#btnBgAutoVectorize");
      await p.waitForTimeout(2600);
    }

    // 2) Posizione & Dati Climatici automatici: ricerca "Roma"
    await setBanner(p, "2/8 · Posizione & Dati Climatici Automatici", "Ricerca 'Roma': compila Zona Climatica D, Gradi Giorno e coordinate");
    await p.click("#btnSiteClimate");
    await p.waitForTimeout(1400);
    await p.fill("#scSearchCap", "Roma");
    await p.waitForTimeout(1600);
    await p.evaluate(() => {
      const sel = document.getElementById("scSelectCap");
      if (sel && sel.options.length) {
        const idx = Array.from(sel.options).findIndex(o => /Roma/i.test(o.text));
        if (idx >= 0) { sel.selectedIndex = idx; sel.dispatchEvent(new Event("change")); }
      }
    });
    await p.waitForTimeout(1800);
    await p.click("#btnSaveSiteClimate");
    await p.waitForTimeout(1400);

    // 3) Nuovo rilievo + Costruzione Vano 3x4 m con "Disegna Vano"
    await setBanner(p, "3/8 · Disegna Vano 4,00 × 3,00 m", "Menu Muro (4 icone: Singolo, Concatenato, Arco, Disegna Vano) + Fili Fissi");
    await p.evaluate(() => { ProjectStore.clearAllForNewSurvey(); Plan2D.clearBgPlan(); });
    await p.waitForTimeout(1000);
    await p.click("#btnToolWall");
    await p.waitForTimeout(1800);
    await p.click("#btnPickRectRoom");
    await p.waitForTimeout(1000);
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
    await p.waitForTimeout(2400);

    // 4) Selezione quota muro 1.3 in 2D e modifica lunghezza (4.00 -> 5.20 m)
    await setBanner(p, "4/8 · Modifica Quota Muro 1.3 in 2D", "Clicca direttamente sulla quota e imposta la nuova misura: 4,00 → 5,20 m");
    await p.evaluate(() => {
      const w13 = ProjectStore.state.walls.find(w => w.wallCode === "1.3") || ProjectStore.state.walls[2];
      if (w13) {
        ProjectStore.setSelected({ type: "wall", id: w13.id }, false);
        UI.editDimByMeta({ kind: "wall_total", wallId: w13.id });
      }
    });
    await p.waitForTimeout(1600);
    const cdInp = p.locator("#cdFields input").first();
    if (await cdInp.count()) {
      await cdInp.fill("5.20");
      await p.waitForTimeout(1400);
      await p.click("#btnCdOk");
    }
    await p.waitForTimeout(2200);

    // 5) Switch in 3D (sfondo bianco + Quote SUBITO visibili!) e modifica quota direttamente in 3D
    await setBanner(p, "5/8 · Vista 3D con Quote Immediate & Modifica in 3D", "Sfondo bianco pulito, etichette infissi e modifica misura cliccando la quota 3D");
    await p.click("#btnPassa3D");
    await p.waitForTimeout(2200);
    await p.click("#btnToggle3DLabels");
    await p.waitForTimeout(1200);
    const pill3d = p.locator(".dim3d-pill.wall-red").first();
    if (await pill3d.count()) {
      await pill3d.click();
      await p.waitForTimeout(1500);
      const inp3 = p.locator("#cdFields input").first();
      if (await inp3.count()) {
        await inp3.fill("5.50");
        await p.waitForTimeout(1400);
        await p.click("#btnCdOk");
      }
    }
    await p.waitForTimeout(2200);

    // 6) Foto Parete Raddrizzata (DemoFinestraFronte: Stretch 4 Spigoli -> Rettifica -> Rileva -> 3D!)
    if (fs.existsSync(DEMO_FINESTRA)) {
      await setBanner(p, "6/8 · Foto Parete → Stretch 4 Spigoli → Riconoscimento Automatico", "Da una foto reale rileva Porta, Finestra, Termosifone, Applique e Presa 503");
      await p.evaluate(() => { const w = ProjectStore.state.walls[0]; if (w) WallPhoto.open(w.id); });
      await p.waitForTimeout(1600);
      await p.setInputFiles("#inputWallPhotoFile", DEMO_FINESTRA);
      await p.waitForTimeout(2200);
      await p.click("#btnWpRectify");
      await p.waitForTimeout(2200);
      await p.click("#btnWpAutoDetect");
      await p.waitForTimeout(2600);
      if (await p.locator("#btnWpCommit").isEnabled()) {
        await p.click("#btnWpCommit");
        await p.waitForTimeout(2200);
      } else { await p.evaluate(() => WallPhoto.close()); }
    }
    // Orbita 3D per mostrare gli elementi generati sulla parete!
    await p.mouse.move(640, 380);
    await p.mouse.down();
    await p.mouse.move(840, 330, { steps: 24 });
    await p.mouse.up();
    await p.waitForTimeout(2200);

    // 7) Comandi Vocali / Speech CAD (disegna oggetti parlando/digitando!)
    await setBanner(p, "7/8 · Comandi Vocali & Barra CAD (Speech)", "Inserisci pareti, infissi, luci e impianti dettando le misure esatte");
    await p.click("#btnVoiceBar");
    await p.waitForTimeout(1400);
    await p.fill("#cmdInput", "Aggiungi 2 punti luce distanti 50 cm a soffitto");
    await p.waitForTimeout(1600);
    await p.click("#btnCmdExec");
    await p.waitForTimeout(2000);
    await p.fill("#cmdInput", "Altezza appartamento 3 metri");
    await p.waitForTimeout(1500);
    await p.click("#btnCmdExec");
    await p.waitForTimeout(1600);
    await p.fill("#cmdInput", "Inserisci divano 3 posti");
    await p.waitForTimeout(1500);
    await p.click("#btnCmdExec");
    await p.waitForTimeout(1800);
    await p.click("#btnCmdClose");
    await p.waitForTimeout(600);

    // 8) Foto 360° + Abachi Chiari (RAI, CME, BTU/Volume) + Export buildingSMART
    if (fs.existsSync(DEMO_CUCINA_360)) {
      await setBanner(p, "8/8 · Foto 360° da Centro Stanza, Abachi Chiari & Export IFC4X3", "Esplorazione 360°, tabelle RAI/CME/BTU ed esportazione validata buildingSMART");
      await p.click('[data-tab="photo360"]');
      await p.waitForTimeout(1400);
      await p.setInputFiles("#inputMedia360", DEMO_CUCINA_360);
      await p.waitForTimeout(2000);
    }
    await p.click('[data-tab="schedules"]');
    await p.waitForTimeout(2400);
    await p.click("#btnExportModal");
    await p.waitForTimeout(2200);
  }, true);

  await recordGesture(browser, "gesto_switch_2d_3d", async (p) => {
    await p.click("#btnRenderStyle"); await p.waitForTimeout(900);
    await p.click("#btnRenderStyle"); await p.waitForTimeout(800);
    await p.click("#btnPassa3D"); await p.waitForTimeout(1200);
    await p.mouse.move(640, 380); await p.mouse.down(); await p.mouse.move(780, 340, { steps: 18 }); await p.mouse.up();
    await p.waitForTimeout(900);
    await p.click("#btnIfcSpatial3D"); await p.waitForTimeout(450);
    await confirmNorthIfOpen(p); await p.waitForTimeout(1200);
  });

  await recordGesture(browser, "gesto_diagnostica_muri_vani", async (p) => {
    await p.click("#btnToolsMenu"); await p.waitForTimeout(900);
    await p.click("#btnCheckMicroGaps2D"); await p.waitForTimeout(1200);
    await p.click("#btnToolsMenu"); await p.waitForTimeout(800);
    await p.click("#btnCheckRoomsCov2D"); await p.waitForTimeout(1200);
  });

  await recordGesture(browser, "gesto_cucina_colonne", async (p) => {
    await p.evaluate(() => {
      ProjectStore.setSelected({ type: "furniture", id: "fu_kitchen" }, true);
      ProjectStore.setKitchenModuleType("fu_kitchen", 0, "fridge");
      ProjectStore.toggleKitchenWallCabinet("fu_kitchen", 1);
      ProjectStore.toggleKitchenWallCabinet("fu_kitchen", 2);
    });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { ProjectStore.setKitchenModuleType("fu_kitchen", 3, "oven"); });
    await p.waitForTimeout(900);
    await p.click("#btnPassa3D"); await p.waitForTimeout(1400);
  });

  // 3. Verifica pagina vetrina index.html
  const ctxL = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pageL = await ctxL.newPage();
  pageL.on("pageerror", (e) => errors.push("index.html: " + String(e)));
  await pageL.goto(LANDING_URL, { waitUntil: "load" });
  await pageL.waitForTimeout(700);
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
