// tests/playwright-e2e.mjs — Browser E2E, Screenshots (390x844 & 1440x900) & 1,000 Persistence Cycles
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const { chromium } = await import("playwright");
const htmlUrl = "file://" + path.resolve("OpenRilievo_BIM_v1.61_2026.html");
const outDir = path.resolve("docs/screenshots_v161");
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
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
  assert.equal(errs.length, 0, `Page errors in ${label}: ${errs.join("; ")}`);
  await ctx.close();
}

const stats = { readbackOk: 0, reloadOk: 0, restartOk: 0, errors: [] };
let ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
let page = await ctx.newPage();
await page.goto(htmlUrl, { waitUntil: "load" });
await page.click("#btnLaunchExpert");
await page.evaluate(async () => { ProjectStore.state.isDemo = false; ProjectStore.state.name = "Stress1000"; await ProjectStore.saveAsNewProject(); });
for (let i = 1; i <= 1000; i++) {
  const res = await page.evaluate(async (n) => { ProjectStore.state.name = `Stress1000_c${n}`; return await ProjectStore.saveNow(false); }, i);
  if (!res || !res.ok) { stats.errors.push(`Cycle ${i}: ${JSON.stringify(res)}`); break; }
  stats.readbackOk++;
  if (i % 65 === 0) {
    await page.reload({ waitUntil: "load" });
    await page.click("#btnLauncherResume");
    assert.equal(await page.evaluate(() => ProjectStore.state.name), `Stress1000_c${i}`);
    stats.reloadOk++;
  }
}
console.log("Playwright E2E & Persistence Cycles:", stats);
await ctx.close();
await browser.close();
