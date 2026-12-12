// tests/playwright-e2e.mjs — Browser E2E (Desktop + Mobile + Persistence Cycles)
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const { chromium } = await import("playwright");
const smokeOnly = process.argv.includes("--smoke");
const htmlUrl = "file://" + path.resolve("OpenRilievo_BIM_v1.0.7.html");
const landUrl = "file://" + path.resolve("index.html");
const outDir = path.resolve("docs/screenshots_v103");
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });

// 1. Landing page strict CSP & 0 pageerrors check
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


// 1b. Landing responsive overflow check at 320/360/390/768/1440 px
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

// 2. App Basic (Mobile 390x844) & Expert (Desktop 1440x900) + Demo Villetta + 3D Quotes check
for (const [label, vp, btnId] of [["basic_390x844", { width: 390, height: 844 }, "#btnLaunchBasic"], ["expert_1440x900", { width: 1440, height: 900 }, "#btnLaunchExpert"]]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: vp.width < 500 });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  await page.goto(htmlUrl, { waitUntil: "load" });
  await page.waitForSelector("#modeLauncher.open", { timeout: 5000 });
  await page.screenshot({ path: path.join(outDir, `launcher_${label}.png`) });
  await page.click(btnId);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, `workspace_${label}.png`) });
  if (label.startsWith("expert")) {
    await page.evaluate(() => { ProjectStore.loadDemoVilletta(); });
    await page.click("#btnPassa3D");
    await page.waitForTimeout(450);
    const pills3d = await page.locator(".dim3d-pill.wall-red").count();
    assert.ok(pills3d > 0, "3D quotes must be visible by default");
  }
  assert.equal(errs.length, 0, `Page errors in ${label}: ${errs.join("; ")}`);
  await ctx.close();
}

// 3. IndexedDB Persistence cycles (20 in --smoke CI, 1000 in full stress mode)
const totalCycles = smokeOnly ? 20 : 1000;
const stats = { readbackOk: 0, reloadOk: 0, errors: [] };
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto(htmlUrl, { waitUntil: "load" });
await page.click("#btnLaunchExpert");
await page.evaluate(async () => { ProjectStore.state.isDemo = false; ProjectStore.state.name = "StressTest"; await ProjectStore.saveAsNewProject(); });
for (let i = 1; i <= totalCycles; i++) {
  const res = await page.evaluate(async (n) => { ProjectStore.state.name = `StressTest_c${n}`; return await ProjectStore.saveNow(false); }, i);
  if (!res || !res.ok) { stats.errors.push(`Cycle ${i}: ${JSON.stringify(res)}`); break; }
  stats.readbackOk++;
  if (i === totalCycles || i % 65 === 0) {
    await page.reload({ waitUntil: "load" });
    await page.click("#btnLauncherResume");
    assert.equal(await page.evaluate(() => ProjectStore.state.name), `StressTest_c${i}`);
    stats.reloadOk++;
  }
}
assert.equal(stats.errors.length, 0, `Persistence errors: ${stats.errors.join("; ")}`);
console.log("Playwright E2E & Persistence Cycles PASSED:", stats);
await ctx.close();
await browser.close();
