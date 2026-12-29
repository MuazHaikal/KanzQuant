const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const base = process.env.KQ_URL || "http://127.0.0.1:3347";
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM });
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("/api/strategies")) console.log("API response", r.status());
  });
  await page.addInitScript(() => {
    localStorage.setItem("kanzquant.theme.v1", "light");
  });
  async function check(label) {
    for (const theme of ["light", "dark"])
      for (const width of [375, 390, 430, 768, 1366]) {
        await page.setViewportSize({ width, height: 850 });
        await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
        const info = await page.evaluate(() => {
          const nav = document.querySelector(".primary-research-nav");
          return [
            nav.childElementCount,
            nav.scrollWidth - nav.clientWidth,
            document.documentElement.scrollWidth - innerWidth,
            document.querySelector(".kqs").scrollWidth - document.querySelector(".kqs").clientWidth,
            document.querySelector(".workspace-page-update")?.innerText ?? "",
          ];
        });
        assert.deepEqual(info.slice(0, 4), [4, 0, 0, 0], label + width + theme + " " + JSON.stringify(info));
        if (["report"].includes(label)) assert.ok(!info[4].includes("—"));
        if (["workspace", "results", "comparison"].includes(label)) assert.equal(info[4], "");
        else assert.match(info[4], /^Updated as at: (—|\d\d \w+ \d{4})/);
        if (process.env.KQ_SCREEN && [375, 1366].includes(width))
          await page.screenshot({ path: ".cache/" + label + width + theme + ".png" });
      }
    console.log("Both themes ·", label);
  }
  try {
    await page.goto(base + "/strategies", { waitUntil: "networkidle", timeout: 90000 });
    await page.waitForSelector("textarea");
    assert.equal(await page.getByText("Automatically publish anonymous summary if qualified", {exact:true}).count(),0);
    assert.equal(await page.locator(".kq-note").count(), 0);
    await page.getByRole("link", { name: "Leaderboard", exact: true }).tap();
    await page.waitForSelector(".kq-scroll");
    await check("board");
    assert.equal(await page.getByText("Historical validation · Sharpe above 1.0 · 30 closed trades minimum", {exact:false}).count(),0);
    assert.equal(await page.locator(".first-guide").count(), 0);
    await page.getByRole("button", { name: "Open research help" }).tap();
    await page.getByRole("button", { name: "Dismiss first-use guide" }).tap();
    await page.getByRole("button", { name: /^CAGR/ }).press("Enter");
    assert.equal(await page.locator('th[aria-sort="descending"]').count(), 1);
    await page.getByRole("button", {name: /^Drawdown/}).tap();
    await page.getByText("New research").tap();
    await page.waitForSelector("textarea");
    await page.locator(".kq-loading").waitFor({ state: "hidden" });
    await check("workspace");
    await page.setViewportSize({ width: 375, height: 850 });
    assert.equal(await page.locator(".kqs select, .kqs details").count(), 0);
    for (const name of ["History", "Connect AI"]) {
      await page.getByRole(name === "History" ? "link" : "button", {name, exact:true}).tap();
      await page.getByRole("link", {name:"Back to research"}).tap();
    }
    await page.getByLabel("Research objective").fill("63-day momentum, top 3, monthly");
    await page.getByRole("button", { name: "Backtest" }).tap();
    await page.locator(".kq-question,.kqs [role=alert]").first().waitFor({ timeout: 30000 });
    if (await page.locator(".kqs [role=alert]").count())
      throw Error(await page.locator(".kqs [role=alert]").first().innerText());
    await page.reload();
    await page.locator(".kq-result a").first().waitFor({ timeout: 65000 });
    await page.waitForSelector(".kq-preview svg");
    await check("results");
    assert.ok(await page.locator(".kq-preview polyline").first().evaluate(el => el.getBBox().width > 990 && el.getBoundingClientRect().width > 200));
    await page.getByLabel("Research objective").fill("Reduce turnover");
    await page.getByRole("button", { name: "Backtest" }).tap();
    await page.getByText("Session comparison", { exact: false }).waitFor({ timeout: 65000 });
    assert.equal(await page.locator(".kq-result a").count(), 2);
    await check("comparison");
    await page.locator(".kq-result a").first().click();
    await page.waitForSelector(".kq-plot");
    await check("report");
    await page.setViewportSize({ width: 375, height: 820 });
    await page.getByText("Log scale").tap();
    await page.locator(".kq-plot").first().tap();
    await page.locator('input[type="range"]').press("ArrowLeft");
    await page.getByText("Next", { exact: true }).tap();
    await page.locator(".kq-log button").first().tap();
    await page.getByRole("dialog").waitFor();
    await page.getByRole("button", { name: "Close", exact:true }).tap();
    assert.equal(await page.getByRole("dialog").count(), 0);
    const path = base + "/api/strategies/" + page.url().split("/").at(-1);
    const csv = await context.request.get(path + "?csv");
    assert.equal(csv.status(), 200);
    assert.ok((await csv.text()).includes("entryReason"));
    const stranger = await browser.newContext();
    assert.equal((await stranger.request.get(path)).status(), 404);
    assert.equal(
      (await stranger.request.post(base + "/api/strategies", { data: { action: "issue" } })).status(),
      401,
    );
    assert.deepEqual(errors, []);
    console.log("Report, trade export and isolation checks passed");
  } catch (e) {
    console.error((await page.locator("body").innerText()).slice(0, 700));
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
