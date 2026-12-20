// scripts/capture-manual.mjs — OpenRilievo BIM (EUPL-1.2)
// Video workflow lento e leggibile (3,5–4,5 s per passaggio) con didascalie chiare:
// 3 Modalità (BASIC / EXPERT / EMERGENZA AeDES Coming Soon) -> Demo Appartamento 2D/3D (Quote ON) ->
// Demo Villetta 2 Piani 2D/3D (Quote ON) -> Nuovo File -> Catasto -> Roma -> Vano 3x4 ->
// Quote 2D/3D -> Foto Parete Reale -> Comandi Vocali -> Foto 360° -> Abachi & Export IFC4X3.
import { chromium } from "playwright";
import fs from "node:fs";
const VERSION=JSON.parse(fs.readFileSync("src/manifest.json","utf8")).version;
import path from "node:path";

const ROOT = process.cwd();
const APP_URL = "file://" + path.resolve(ROOT, "app.html");
const LANDING_URL = "file://" + path.resolve(ROOT, "index.html");
const SHOTS_DIR = path.resolve(ROOT, "docs/assets/shots");
const VIDEOS_DIR = path.resolve(ROOT, "docs/assets/videos");
const DEMO_CATASTO = path.resolve(ROOT, "docs/home/rilievo/planimetria.pdf");
const DEMO_FINESTRA = path.resolve(ROOT, "examples/DemoFinestraFronte.jpg");
const DEMO_CUCINA_360 = path.resolve(ROOT, "examples/DemoCucina360.jpg");

fs.mkdirSync(SHOTS_DIR, { recursive: true });
fs.mkdirSync(VIDEOS_DIR, { recursive: true });

async function enterExpertMode(page) {
  const launcher = page.locator("#modeLauncher.open");
  if (await launcher.count()) {
    await page.click("#btnLaunchExpert"); await page.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
    await page.evaluate(() => ProjectStore.resetDemo());
    await page.waitForTimeout(800);
  }
}

async function startCleanSurvey(p) {
  await p.evaluate(() => { ProjectStore.clearAllForNewSurvey(); });
  await p.waitForTimeout(250);
  const okBtn = p.locator("#modalCompactDialog.open #btnCdOk");
  if (await okBtn.count()) {
    await okBtn.click();
    await p.waitForTimeout(400);
  }
  await p.evaluate(() => {
    if (typeof UI !== "undefined" && UI.closeModals) UI.closeModals();
    if (typeof Plan2D !== "undefined" && Plan2D.clearBgPlan) Plan2D.clearBgPlan(true);
  });
  await p.waitForTimeout(250);
}

async function confirmNorthIfOpen(page) {
  const modal = page.locator("#modalNorthAlert.open");
  if (await modal.count()) {
    await page.click("#btnConfirmCurrentNorth");
    await page.waitForTimeout(600);
  }
}

async function setBanner(page, stepTxt, subTxt = "") {
  await page.evaluate(({ st, sb }) => {
    let el = document.getElementById("__pwCaptionBanner");
    if (!el) {
      el = document.createElement("div");
      el.id = "__pwCaptionBanner";
      el.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:99999;background:rgba(15,23,42,0.95);border:2px solid #38bdf8;color:#ffffff;padding:9px 20px;border-radius:12px;font-family:-apple-system,Segoe UI,sans-serif;box-shadow:0 12px 30px rgba(0,0,0,0.58);text-align:center;pointer-events:none;max-width:88vw;";
      document.body.appendChild(el);
    }
    el.innerHTML = `<div style="font-size:15.5px;font-weight:800;color:#7dd3fc;">${st}</div>` + (sb ? `<div style="font-size:12.5px;color:#e2e8f0;margin-top:3px;">${sb}</div>` : "");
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

  await page.addInitScript(()=>localStorage.setItem("or-guide-120","yes"));
  await page.goto(APP_URL, { waitUntil: "load" });
  await page.waitForTimeout(800);
  if (!keepLauncher) await enterExpertMode(page);
  await stepsFn(page);
  await page.waitForTimeout(1200);

  const video = page.video();
  await context.close();
  if (pageErrors.length) throw new Error(`Page errors during video ${name}: ${pageErrors.join(" | ")}`);
  if (video) {
    const srcPath = await video.path();
    fs.copyFileSync(srcPath, path.resolve(VIDEOS_DIR, `${name}.webm`));
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`🎥 Registrato video workflow lento: docs/assets/videos/${name}.webm`);
}

async function main() {
  const browser = await chromium.launch({ executablePath:process.env.CHROME||undefined, headless: true });
  const errors = [];

  // 1. Screenshot statici reali
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("app.html: " + String(e)));

  await page.addInitScript(()=>localStorage.setItem("or-guide-120","yes"));
  await page.goto(APP_URL, { waitUntil: "load" });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "00_launcher_basic_expert.png") });
  await enterExpertMode(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "01_plan2d_materiali.png") });
  await page.click("#btnRenderStyle"); await page.waitForTimeout(400);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "02_plan2d_cad_uni.png") });
  await page.click("#btnRenderStyle"); await page.waitForTimeout(400);
  await page.click('[data-tab="view3d"]'); await page.waitForTimeout(900);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "03_view3d_dollhouse.png") });
  await page.click("#btnIfcSpatial3D"); await page.waitForTimeout(400);
  await confirmNorthIfOpen(page); await page.waitForTimeout(600);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "04_view3d_ifc_spaziale.png") });
  await page.click("#btnIfcSpatial3D"); await page.waitForTimeout(400);
  await page.click('[data-tab="schedules"]'); await page.waitForTimeout(550);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "05_abachi_rai_cme.png") });
  await page.click("#btnExportModal"); await page.waitForTimeout(500);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "06_export_buildingsmart.png") });
  await page.keyboard.press("Escape"); await page.waitForTimeout(350);

  await page.click('[data-tab="plan2d"]'); await page.waitForTimeout(450);
  if (fs.existsSync(DEMO_FINESTRA)) {
    await page.evaluate(() => { const w = ProjectStore.state.walls[0]; if (w) WallPhoto.open(w.id); });
    await page.waitForTimeout(550);
    await page.setInputFiles("#inputWallPhotoFile", DEMO_FINESTRA);
    await page.waitForFunction(() => { const b = document.getElementById("btnWpRectify"); return b && !b.disabled; }, { timeout: 10000 });
    await page.waitForTimeout(500);
    await page.click("#btnWpRectify");
    await page.waitForTimeout(800);
    await page.click("#btnWpAutoDetect");
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.resolve(SHOTS_DIR, "07_foto_parete_auto.png") });
    await page.evaluate(() => WallPhoto.close(true));
    await page.waitForTimeout(350);
  }
  await page.click("#btnVoiceBar");
  await page.waitForTimeout(500);
  await page.fill("#cmdInput", "Altezza appartamento 3 metri · Inserisci divano 3 posti");
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.resolve(SHOTS_DIR, "08_comandi_vocali.png") });
  await ctx.close();

  // 2. VIDEO PRINCIPALE EXTRA-LENTO & COMPLETO PER OPENRILIEVO.IT
  await recordGesture(browser, "workflow_showcase", async (p) => {
    // 0) Launcher con le 3 modalità (BASIC, EXPERT, EMERGENZA AeDES Coming Soon)
    await setBanner(p, "OpenRilievo BIM " + VERSION + " — Nata per semplificare", "BASIC Mode · EXPERT Mode · EMERGENZA (Schede AeDES - Coming Soon)");
    await p.waitForTimeout(3800);
    await enterExpertMode(p);

    // 1) Demo Appartamento Completo in 2D e 3D CON QUOTE ATTIVE
    await setBanner(p, "1/9 · Demo Appartamento Completo (8 Vani)", "Planimetria 2D con materiali, quote cliccabili e Abachi 2D a destra");
    await p.waitForTimeout(3200);
    await p.click('[data-tab="view3d"]');
    await p.evaluate(() => { WebGL3D.setWallLabels(true); });
    await setBanner(p, "1/9 · Demo Appartamento — Vista 3D con Quote Attive", "Sfondo bianco pulito, quote muri sempre visibili e cliccabili in 3D");
    await p.waitForTimeout(2400);
    await p.mouse.move(640, 380); await p.mouse.down(); await p.mouse.move(820, 340, { steps: 26 }); await p.mouse.up();
    await p.waitForTimeout(2400);

    // 2) Demo Villetta Bifamiliare (2 Piani PT+P1) in 2D e 3D CON QUOTE ATTIVE
    await p.evaluate(() => { ProjectStore.loadDemoVilletta(); WebGL3D.setWallLabels(true); });
    await setBanner(p, "2/9 · Demo Villetta Bifamiliare (2 Piani PT + P1)", "Modello multi-piano IfcBuildingStorey con solai condivisi e quote 3D attive");
    await p.waitForTimeout(2800);
    await p.mouse.move(640, 380); await p.mouse.down(); await p.mouse.move(480, 330, { steps: 26 }); await p.mouse.up();
    await p.waitForTimeout(2600);
    await p.click("#btnPassa2D");
    await p.waitForTimeout(2200);

    // 3) Nuovo File pulito + Importazione Catasto Anonimo
    await setBanner(p, "3/9 · Nuovo Rilievo da Zero + PDF dimostrativo", "Scala di prova 1:100 · distanza simulata 4,05 m");
    await startCleanSurvey(p);
    await p.waitForTimeout(2200);
    if (fs.existsSync(DEMO_CATASTO)) {
      await p.click("#file20");
      await p.click("#btnBgPlanModal");
      await p.waitForTimeout(1800);
      await p.check("#pdfSheetChoice");
      await p.setInputFiles("#inputBgPlanFile", DEMO_CATASTO);
      await p.click("#surveyFlow .go");
      await p.click("#btnBgScale100"); // scala scelta per il PDF dimostrativo
      await p.waitForFunction(() => { const b = document.getElementById("btnBgAutoVectorize"); return b && !b.disabled; }, { timeout: 10000 });
      await p.waitForTimeout(1200);
      await p.click("#btnBgAutoVectorize");
      await p.fill("#cadScaleReview input[inputmode=decimal]", "4,05");
      await p.waitForTimeout(1200);
      await p.click("#cadScaleReview button:last-child");
      await p.waitForFunction(()=>ProjectStore.state.walls.some(w=>w.cadastralScale?.measured===4.05));
      await p.waitForTimeout(3200);
    }

    // 4) Posizione & Dati Climatici Automatici: ricerca "Roma"
    await setBanner(p, "4/9 · Posizione & Dati Climatici (Ricerca 'Roma')", "Compilazione automatica offline: Zona D, Gradi Giorno e coordinate");
    await p.click("#btnSiteClimate");
    await p.waitForTimeout(1800);
    await p.fill("#scSearchCap", "Roma");
    await p.waitForTimeout(2000);
    await p.evaluate(() => {
      const sel = document.getElementById("scSelectCap");
      if (sel && sel.options.length) {
        const idx = Array.from(sel.options).findIndex(o => /Roma/i.test(o.text));
        if (idx >= 0) { sel.selectedIndex = idx; sel.dispatchEvent(new Event("change")); }
      }
    });
    await p.waitForTimeout(2200);
    await p.click("#btnSaveSiteClimate");
    await p.waitForTimeout(1800);

    // 5) Costruzione Vano 4x3 m + Modifica Quota Muro 1.3 in 2D
    await setBanner(p, "5/9 · Disegna Vano 4,00 × 3,00 m + Modifica Quota 2D", "Un solo gesto parametrico genera 4 pareti con Fili Fissi e vano netto");
    await startCleanSurvey(p);
    await p.waitForTimeout(1200);
    await p.click("#slot1",{button:"right"});
    await p.waitForTimeout(2200);
    await p.click("[data-option=rect]");
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      ProjectStore.snapshot(); ProjectStore.state.isDemo = false;
      ProjectStore.addRoomWithSharedWalls([{ x: 0, y: 0 }, { x: 4.0, y: 0 }, { x: 4.0, y: 3.0 }, { x: 0, y: 3.0 }], { rNum: 1, code: "VANO 01", use: "Soggiorno", mat: "parquet", H: 2.70 });
      Plan2D.stopWallDraw(); ProjectStore.emit("rect_room_add"); Plan2D.fitView();
    });
    await p.waitForTimeout(2800);
    await p.evaluate(() => {
      const w13 = ProjectStore.state.walls.find(w => w.wallCode === "1.3") || ProjectStore.state.walls[2];
      if (w13) { ProjectStore.setSelected({ type: "wall", id: w13.id }, false); UI.editDimByMeta({ kind: "wall_total", wallId: w13.id }); }
    });
    await p.waitForTimeout(2000);
    const cdInp = p.locator("#cdFields input").first();
    if (await cdInp.count()) { await cdInp.fill("5.20"); await p.waitForTimeout(1800); await p.click("#btnCdOk"); }
    await p.waitForTimeout(2600);

    // 6) Switch 3D CON QUOTE ATTIVE + Modifica Quota direttamente in 3D
    await setBanner(p, "6/9 · Vista 3D con Quote Attive & Modifica in 3D", "Clicca la misura in 3D e ridimensiona il muro live: 5,20 → 5,50 m");
    await p.click('[data-tab="view3d"]');
    await p.evaluate(() => { WebGL3D.setWallLabels(true); });
    await p.waitForTimeout(2600);
    await p.click("#btnToggle3DLabels");
    await p.waitForTimeout(1400);
    const pill3d = p.locator(".dim3d-pill.wall-red").first();
    if (await pill3d.count()) {
      await pill3d.click(); await p.waitForTimeout(1800);
      const inp3 = p.locator("#cdFields input").first();
      if (await inp3.count()) { await inp3.fill("5.50"); await p.waitForTimeout(1800); await p.click("#btnCdOk"); }
    }
    await p.waitForTimeout(2600);

    // 7) Foto Parete Reale (Stretch 4 Spigoli -> Riconoscimento Locale -> 3D)
    if (fs.existsSync(DEMO_FINESTRA)) {
      await setBanner(p, "7/9 · Foto Parete → Stretch 4 Spigoli → Rilevamento Locale", "Da una foto reale rileva Porta, Finestra, Termosifone, Applique e Presa");
      await p.evaluate(() => { const w = ProjectStore.state.walls[0]; if (w) WallPhoto.open(w.id); });
      await p.waitForTimeout(2000);
      await p.setInputFiles("#inputWallPhotoFile", DEMO_FINESTRA);
      await p.waitForFunction(() => { const b = document.getElementById("btnWpRectify"); return b && !b.disabled; }, { timeout: 10000 });
      await p.waitForTimeout(1500);
      await p.click("#btnWpRectify");
      await p.waitForTimeout(2800);
      await p.click("#btnWpAutoDetect");
      await p.waitForTimeout(3200);
      await p.click("#btnWpSaveRect");
      await p.waitForFunction(() => document.getElementById("wpSavedCount").textContent.includes("salvat"));
      if (await p.locator("#btnWpCommit").isEnabled()) { await p.click("#btnWpCommit"); await p.waitForTimeout(2800); }
      else { await p.evaluate(() => WallPhoto.close(true)); }
    }
    await p.mouse.move(640, 380); await p.mouse.down(); await p.mouse.move(840, 330, { steps: 26 }); await p.mouse.up();
    await p.waitForTimeout(2600);

    // 8) Comandi Vocali / CAD Testuali
    await setBanner(p, "8/9 · Comandi Rapidi & Dettatura (Altezze, Arredi, Impianti)", "'Altezza appartamento 3 metri' · 'Inserisci divano 3 posti' · '2 luci a soffitto'");
    await p.click("#btnVoiceBar");
    await p.waitForTimeout(1800);
    await p.fill("#cmdInput", "Altezza appartamento 3 metri");
    await p.waitForTimeout(2000);
    await p.click("#btnCmdExec");
    await p.waitForTimeout(2200);
    await p.fill("#cmdInput", "Inserisci divano 3 posti");
    await p.waitForTimeout(2000);
    await p.click("#btnCmdExec");
    await p.waitForTimeout(2400);
    await p.click("#btnCmdClose");

    // 9) Foto 360° + Abachi Chiari (RAI, CME, BTU/Volume) + Export IFC4X3
    if (fs.existsSync(DEMO_CUCINA_360)) {
      await setBanner(p, "9/9 · Foto 360° da Centro Stanza, Abachi Chiari & IFC4X3", "Esplorazione 360°, abachi RAI/CME/BTU ed export validato buildingSMART");
      await p.click('[data-tab="photo360"]');
      await p.waitForTimeout(1800);
      await p.setInputFiles("#inputMedia360", DEMO_CUCINA_360);
      await p.waitForTimeout(2600);
    }
    await p.click('[data-tab="schedules"]');
    await p.waitForTimeout(3200);
    await p.click("#btnExportModal");
    await p.waitForTimeout(3000);
  }, true);

  await recordGesture(browser, "gesto_switch_2d_3d", async (p) => {
    await p.click("#btnRenderStyle"); await p.waitForTimeout(1000);
    await p.click("#btnRenderStyle"); await p.waitForTimeout(900);
    await p.click('[data-tab="view3d"]'); await p.waitForTimeout(1500);
    await p.mouse.move(640, 380); await p.mouse.down(); await p.mouse.move(780, 340, { steps: 20 }); await p.mouse.up();
    await p.waitForTimeout(1200);
    await p.click("#btnIfcSpatial3D"); await p.waitForTimeout(500);
    await confirmNorthIfOpen(p); await p.waitForTimeout(1500);
  });

  await recordGesture(browser, "gesto_diagnostica_muri_vani", async (p) => {
    await p.click("#prExtra");await p.click("[data-option=survey]"); await p.waitForTimeout(1000);
    await p.click("#btnCheckMicroGaps2D"); await p.waitForTimeout(1400);
    await p.click("#prExtra");await p.click("[data-option=survey]"); await p.waitForTimeout(900);
    await p.click("#btnCheckRoomsCov2D"); await p.waitForTimeout(1400);
  });

  await recordGesture(browser, "gesto_cucina_colonne", async (p) => {
    await p.evaluate(() => {
      ProjectStore.setSelected({ type: "furniture", id: "fu_kitchen" }, true);
      ProjectStore.setKitchenModuleType("fu_kitchen", 0, "fridge");
      ProjectStore.toggleKitchenWallCabinet("fu_kitchen", 1);
      ProjectStore.toggleKitchenWallCabinet("fu_kitchen", 2);
    });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { ProjectStore.setKitchenModuleType("fu_kitchen", 3, "oven"); });
    await p.waitForTimeout(1000);
    await p.click('[data-tab="view3d"]'); await p.waitForTimeout(1600);
  });

  const ctxL = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pageL = await ctxL.newPage();
  pageL.on("pageerror", (e) => errors.push("index.html: " + String(e)));
  await pageL.goto(LANDING_URL, { waitUntil: "load" });
  await pageL.waitForTimeout(800);
  await pageL.screenshot({ path: path.resolve(SHOTS_DIR, "00_landing_vetrina.png"), fullPage: false });
  await ctxL.close();

  await browser.close();
  if (errors.length) {
    console.error("❌ Errori rilevati durante la cattura Playwright:", errors);
    process.exit(1);
  }
  console.log("✅ Showcase & Manuale CI " + VERSION + ": screenshot PNG e video WebM generati con 0 errori.");
}

main().catch((err) => { console.error(err); process.exit(1); });
