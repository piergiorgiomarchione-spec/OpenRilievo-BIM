import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const SHOTS_DIR = path.join(ROOT, 'docs', 'assets', 'shots');
const MANUAL_HTML = path.join(ROOT, 'docs', 'manuale.html');
const MANUAL_PDF = path.join(ROOT, 'docs', 'OpenRilievo_BIM_Manuale.pdf');
const INDEX_HTML = path.join(ROOT, 'index.html');

fs.mkdirSync(SHOTS_DIR, { recursive: true });

if (!fs.existsSync(INDEX_HTML)) {
  console.error('ERRORE FATALE: index.html (tutto minuscolo) non trovato nella root del repository!');
  process.exit(1);
}

const indexContent = fs.readFileSync(INDEX_HTML, 'utf-8');
const verMatch = indexContent.match(/class="brand-badge">([^<]+)</);
const APP_VERSION = verMatch ? verMatch[1].trim() : 'v1.42_26';
const BUILD_DATE = new Date().toISOString().slice(0, 10);
console.log(`[OpenRilievo CI] Rilevata versione da index.html: ${APP_VERSION} (${BUILD_DATE})`);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.json': 'application/json; charset=utf-8'
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const full = path.resolve(rootDir, rel);
      if (!full.startsWith(rootDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

async function run() {
  const { server, url } = await startStaticServer(ROOT);
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist'
    ]
  });

  const pageErrors = [];
  const consoleErrors = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2
    });
    const page = await context.newPage();

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto(`${url}/index.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);

    // ================= SMOKE TEST OBBLIGATORIO =================
    const badgeText = (await page.locator('.brand-badge').textContent())?.trim();
    if (!badgeText || badgeText !== APP_VERSION) {
      throw new Error(`Badge versione errato: atteso ${APP_VERSION}, trovato ${badgeText}`);
    }

    // Verifica che i moduli principali siano inizializzati e il tasto Nuovo/DEMO rispondano
    const bootOk = await page.evaluate(() => {
      const mods = ['Security', 'SiteClimate', 'Textures', 'Utils', 'ProjectStore', 'Plan2D', 'Viewer360', 'WebGL3D', 'Schedules', 'Exporters', 'UI', 'VoiceCmd', 'WallPhoto', 'Triangulate', 'CadastralAI', 'DXFImporter', 'OpeningReview', 'FeedbackHub', 'GuidedTour'];
      return {
        missing: mods.filter((m) => { try { return typeof eval(m) === 'undefined'; } catch (_) { return true; } }),
        walls: ProjectStore.state.walls.length,
        rooms: ProjectStore.state.rooms.length,
        openings: ProjectStore.state.openings.length
      };
    });
    if (bootOk.missing.length > 0) {
      throw new Error(`Moduli JS non caricati: ${bootOk.missing.join(', ')}`);
    }
    if (bootOk.walls < 10 || bootOk.rooms < 5) {
      throw new Error(`Stato DEMO incompleto: ${JSON.stringify(bootOk)}`);
    }
    console.log(`[Smoke Test] Boot OK: ${bootOk.walls} muri, ${bootOk.rooms} vani, ${bootOk.openings} infissi.`);

    // Test apertura e chiusura modale "Nuovo" (senza resettare)
    await page.click('#btnNewSurvey');
    await page.waitForSelector('#modalCompactDialog.open', { timeout: 3000 });
    await page.click('#btnCdCancel');
    await page.waitForTimeout(200);
    console.log('[Smoke Test] Tasto Nuovo + modale conferma OK.');

    // ================= SCATTO 01: PLAN 2D CAD TECNICO + QUOTE UNI =================
    await page.evaluate(() => {
      ProjectStore.renderStyle = 'cad';
      ProjectStore.state.layers.QUOTE_UNI = true;
      ProjectStore.emit('ci_shot');
      Plan2D.fitView();
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SHOTS_DIR, '01_plan2d_cad.png') });
    console.log('[Shot 01] 01_plan2d_cad.png salvato.');

    // ================= SCATTO 02: PLAN 2D VISTA MATERIALI =================
    await page.click('#btnRenderStyle');
    await page.evaluate(() => {
      ProjectStore.state.layers.QUOTE_UNI = false;
      ProjectStore.emit('ci_shot');
      Plan2D.fitView();
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SHOTS_DIR, '02_plan2d_materiali.png') });
    console.log('[Shot 02] 02_plan2d_materiali.png salvato.');

    // ================= SCATTO 03: CUCINA MODULARE + MENU VISUALE STILE =================
    await page.evaluate(() => {
      const k = ProjectStore.state.furniture.find((f) => f.kind === 'kitchen');
      if (k) {
        k.activeModIdx = 1;
        ProjectStore.setSelected({ type: 'furniture', id: k.id }, false);
        const pos = Plan2D.getSelectedScreenPos();
        if (pos) UI.openObjectStyleMenu({ type: 'furniture', id: k.id }, k, pos.x, pos.y);
      }
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SHOTS_DIR, '03_cucina_modulare.png') });
    await page.evaluate(() => {
      UI.closeObjectStyleMenu();
      ProjectStore.setSelected(null);
    });
    console.log('[Shot 03] 03_cucina_modulare.png salvato.');

    // ================= SCATTO 04: VISTA 3D DOLLHOUSE =================
    await page.click('#btnPassa3D');
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOTS_DIR, '04_view3d_dollhouse.png') });
    console.log('[Shot 04] 04_view3d_dollhouse.png salvato.');

    // ================= SCATTO 05: VISTA 3D IFC SPAZIALE =================
    await page.click('#btnIfcSpatial3D');
    await page.waitForTimeout(300);
    const northModalOpen = await page.locator('#modalNorthAlert.open').isVisible();
    if (northModalOpen) {
      await page.click('#btnConfirmCurrentNorth');
      await page.waitForTimeout(400);
    }
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(SHOTS_DIR, '05_view3d_ifc_spatial.png') });
    await page.click('#btnIfcSpatial3D');
    console.log('[Shot 05] 05_view3d_ifc_spatial.png salvato.');

    // ================= SCATTO 06: ABACHI & VERIFICA RAI 1/8 =================
    await page.click('button.tab-btn[data-tab="schedules"]');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOTS_DIR, '06_abachi_rai.png') });
    console.log('[Shot 06] 06_abachi_rai.png salvato.');

    // ================= SCATTO 07: CATALOGO BIM VISUALE =================
    await page.click('button.tab-btn[data-tab="plan2d"]');
    await page.waitForTimeout(300);
    await page.evaluate(() => UI.openCatalog('arredi'));
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SHOTS_DIR, '07_catalogo_bim.png') });
    await page.evaluate(() => UI.closeModals());
    console.log('[Shot 07] 07_catalogo_bim.png salvato.');

    // ================= SCATTO 08: BARRA COMANDI VOCALI / CAD =================
    await page.click('#btnVoiceBar');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOTS_DIR, '08_voce_cad.png') });
    await page.click('#btnCmdClose');
    console.log('[Shot 08] 08_voce_cad.png salvato.');

    // ================= SCATTO 09: VIEWPORT MOBILE SMARTPHONE =================
    const mobCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true
    });
    const mobPage = await mobCtx.newPage();
    mobPage.on('pageerror', (err) => pageErrors.push(`[mobile] ${err.message}`));
    await mobPage.goto(`${url}/index.html`, { waitUntil: 'networkidle' });
    await mobPage.waitForTimeout(700);
    await mobPage.screenshot({ path: path.join(SHOTS_DIR, '09_mobile_2d.png') });
    await mobCtx.close();
    console.log('[Shot 09] 09_mobile_2d.png salvato.');

    if (pageErrors.length > 0) {
      throw new Error(`Errori JavaScript runtime rilevati:\n${pageErrors.join('\n')}`);
    }
    if (consoleErrors.length > 0) {
      console.warn(`[Warning] Console errors rilevati (${consoleErrors.length}):`, consoleErrors);
    }

    // ================= AGGIORNA VERSIONE NEL MANUALE WEB & GENERA PDF =================
    if (fs.existsSync(MANUAL_HTML)) {
      let man = fs.readFileSync(MANUAL_HTML, 'utf-8');
      man = man.replace(/data-app-version="[^"]*"/g, `data-app-version="${APP_VERSION}"`);
      man = man.replace(/(<span class="js-ver">)[^<]*(<\/span>)/g, `$1${APP_VERSION}$2`);
      man = man.replace(/(<span class="js-date">)[^<]*(<\/span>)/g, `$1${BUILD_DATE}$2`);
      fs.writeFileSync(MANUAL_HTML, man, 'utf-8');

      const pdfPage = await context.newPage();
      await pdfPage.goto(`${url}/docs/manuale.html`, { waitUntil: 'networkidle' });
      await pdfPage.waitForTimeout(800);
      await pdfPage.emulateMedia({ media: 'print' });
      await pdfPage.pdf({
        path: MANUAL_PDF,
        format: 'A4',
        printBackground: true,
        displayHeaderFooter: true,
        margin: { top: '16mm', bottom: '16mm', left: '14mm', right: '14mm' },
        headerTemplate: `<div style="font-size:7.5pt;color:#64748b;width:100%;padding:0 14mm;display:flex;justify-content:space-between;font-family:sans-serif;"><span>OpenRilievo BIM ${APP_VERSION} — Manuale Tecnico Operativo</span><span>EUPL-1.2 • Offline OpenBIM IFC4X3</span></div>`,
        footerTemplate: `<div style="font-size:7.5pt;color:#64748b;width:100%;padding:0 14mm;display:flex;justify-content:space-between;font-family:sans-serif;"><span>© P. Marchione — piergiorgiomarchione-spec.github.io/OpenRilievo-BIM</span><span>Pag. <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`
      });
      await pdfPage.close();
      console.log(`[PDF] Generato ${MANUAL_PDF} (${fs.statSync(MANUAL_PDF).size} byte)`);
    }

    await context.close();
    console.log('[OpenRilievo CI] Pipeline completata con successo al 100%!');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[OpenRilievo CI] ERRORE:', err);
  process.exit(1);
});
