import {pathToFileURL} from "node:url";
import {readFileSync as versionFile} from "node:fs";
const releaseTag=JSON.parse(versionFile("src/manifest.json","utf8")).version;
// tests/playwright-e2e.mjs — Browser E2E (Desktop + Mobile + Persistence + Archive + 8-Step Tour)
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const { chromium } = await import("playwright");
const smokeOnly = process.argv.includes("--smoke");
const htmlUrl = pathToFileURL(path.resolve("OpenRilievo_BIM_" + releaseTag + ".html")).href;
const landUrl = pathToFileURL(path.resolve("index.html")).href;
const outDir = path.resolve(process.env.OR_SCREENSHOTS_DIR || (await import("node:os")).tmpdir(), "openrilievo-e2e");
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath:process.env.CHROME||undefined, headless: true, args: ["--use-gl=angle", "--use-angle=swiftshader"] });

{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  await page.goto(landUrl, { waitUntil: "load" });
  await page.waitForTimeout(300);
  assert.equal(errs.length, 0, `Landing page errors: ${errs.join("; ")}`);
  await ctx.close();
}

for (const vw of [320, 360, 390, 768, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: 800 }, hasTouch: vw < 500 });
  const page = await ctx.newPage();
  await page.goto(landUrl, { waitUntil: "load" });
  await page.waitForTimeout(200);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(ov <= 1, `Landing horizontal overflow at ${vw}px: +${ov}px`);
  await page.screenshot({ path: path.join(outDir, `landing_${vw}px.png`) });
  await ctx.close();
}

for (const [label, vp, btnId] of [["basic_390x844", { width: 390, height: 844 }, "#btnLaunchBasic"], ["expert_1440x900", { width: 1440, height: 900 }, "#btnLaunchExpert"]]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: vp.width < 500 });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  await page.goto(htmlUrl, { waitUntil: "load" });
  await page.waitForSelector("#modeLauncher.open", { timeout: 5000 });
  const archTxt = await page.locator("#btnLauncherArchive").textContent();
  assert.ok(archTxt && archTxt.includes("0 rilievi"), `Empty archive expected, got: ${archTxt}`);
  await page.click("#btnLauncherArchive");
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(outDir, `launcher_${label}.png`) });
  await page.click(btnId); await page.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, `workspace_${label}.png`) });
  if (label.startsWith("basic")) {
    await page.evaluate(() => GuidedTour.start({ useGuidedSandbox: true }));
    for (let s = 1; s <= 8; s++) {
      const bdg = await page.locator("#tourStepBadge").textContent();
      assert.ok(bdg && bdg.includes(`${s} / 8`), `Expected tour step ${s}/8, got ${bdg}`);
      if(s===2){await page.click('#orPractice .w1');assert.match(await page.innerText('#orPractice [role=status]'),/1.1/);await page.click('#orPractice .w2')}
      else if(s===4){
        assert.match(await page.innerText('#orPractice code'),/porta di ingresso su 1\.1/);
        const win=await page.locator('#orPractice .window').boundingBox(), tag=await page.locator('#orPractice .w2').boundingBox();
        assert.ok(win.y>=tag.y+tag.height);
        await page.click('#btnTourNext');assert(await page.isVisible('#orPractice .entry'));
      }
      else if(s===6){const [download]=await Promise.all([page.waitForEvent('download'),page.click('#btnTourNext')]);assert.equal(download.suggestedFilename(),'OpenRilievo_Esercitazione.zip')}
      else await page.click("#btnTourNext");
    }
    await page.waitForTimeout(150);
  }
  if (label.startsWith("expert")) {
    await page.evaluate(() => { ProjectStore.loadDemoVilletta(); });
    await page.click('[data-tab="view3d"]');
    await page.waitForSelector(".dim3d-pill.wall-red");await page.click("#btn3DWallLabels");await page.waitForSelector(".dim3d-pill.wall-red",{state:"hidden"});
    assert.equal(await page.locator(".dim3d-pill.wall-red").count(),0)
    await page.click("#btn3DWallLabels")
    await page.waitForSelector(".dim3d-pill.wall-red", {timeout: 10000});
    const pills3d = await page.locator(".dim3d-pill.wall-red").count();
    assert.ok(pills3d > 0, "3D quotes must be visible on request");
  }
  assert.equal(errs.length, 0, `Page errors in ${label}: ${errs.join("; ")}`);
  await ctx.close();
}

const totalCycles = smokeOnly ? 20 : 1000;
const stats = { readbackOk: 0, reloadOk: 0, errors: [] };
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const persistErrs = [];
page.on("pageerror", e => persistErrs.push(String(e)));

await page.goto(htmlUrl, { waitUntil: "load" });
await page.click("#btnLaunchExpert"); await page.evaluate(()=>document.querySelector("#surveyFlow[open]")?.close());
const savedMeta = await page.evaluate(async () => {
  ProjectStore.resetEmptyImmediate({ roomHeight: 2.80, northDeg: 0 });
  ProjectStore.addRoomWithSharedWalls([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }], { code: "VANO 01", use: "Studio", H: 2.80 });
  ProjectStore.state.isDemo = false;
  ProjectStore.state.name = "StressTest";
  await ProjectStore.saveAsNewProject();
  return { id: ProjectStore.getActiveProjId(), walls: ProjectStore.state.walls.length, rooms: ProjectStore.state.rooms.length };
});
assert.equal(savedMeta.walls, 4);
assert.equal(savedMeta.rooms, 1);

for (let i = 1; i <= totalCycles; i++) {
  const res = await page.evaluate(async (n) => {
    ProjectStore.state.name = `StressTest_c${n}`;
    return await ProjectStore.saveNow(false);
  }, i);
  if (!res || !res.ok) { stats.errors.push(`Cycle ${i}: ${JSON.stringify(res)}`); break; }
  stats.readbackOk++;
  if (i === totalCycles || i % 65 === 0) {
    await page.reload({ waitUntil: "load" });
    await page.waitForSelector("#modeLauncher.open", { timeout: 5000 });
    await page.click("#btnLauncherArchive");
    await page.waitForSelector("#modalProject.open #projectsList .layer-row", { timeout: 5000 });
    const targetRow = page.locator("#projectsList .layer-row", { hasText: `StressTest_c${i}` }).first();
    await targetRow.locator("button.btn-open-proj").click();
    await page.waitForTimeout(250);
    const loaded = await page.evaluate(() => ({
      name: ProjectStore.state.name,
      id: ProjectStore.getActiveProjId(),
      walls: ProjectStore.state.walls.length,
      rooms: ProjectStore.state.rooms.length
    }));
    assert.equal(loaded.name, `StressTest_c${i}`);
    assert.equal(loaded.id, savedMeta.id);
    assert.equal(loaded.walls, 4);
    assert.equal(loaded.rooms, 1);
    stats.reloadOk++;
  }
}

const secondId = await page.evaluate(async () => {
  ProjectStore.resetEmptyImmediate({ roomHeight: 2.70, northDeg: 0 });
  ProjectStore.addRoomWithSharedWalls([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 4 }, { x: 0, y: 4 }], { code: "VANO 01", use: "Cucina", H: 2.70 });
  ProjectStore.state.name = "Progetto_Secondo";
  await ProjectStore.saveAsNewProject();
  return ProjectStore.getActiveProjId();
});
assert.notEqual(secondId, savedMeta.id);
await page.reload({ waitUntil: "load" });
await page.waitForSelector("#modeLauncher.open", { timeout: 5000 });
const arch2 = await page.locator("#btnLauncherArchive").textContent();
assert.ok(arch2 && arch2.includes("2 rilievi"), `Expected 2 rilievi in launcher archive, got: ${arch2}`);
await page.locator("#mlRecentRows .ml-v3-row").first().click();
await page.waitForTimeout(250);
assert.equal(await page.evaluate(() => ProjectStore.getActiveProjId()), secondId);
assert.equal(await page.evaluate(() => ProjectStore.state.name), "Progetto_Secondo");

assert.equal(stats.errors.length, 0, `Persistence errors: ${stats.errors.join("; ")}`);
assert.equal(persistErrs.length, 0, `Page errors during persistence/archive: ${persistErrs.join("; ")}`);
console.log("Playwright E2E, Archive Picker, 8-Step Tour & Persistence Cycles PASSED:", stats);
await ctx.close();
await browser.close();
