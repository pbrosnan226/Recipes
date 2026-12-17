// S-81: List / Grid toggle on the recipe page. The page shell is built into a temp copy (site/dist is never touched) and
// Supabase is answered by the test, so no network is needed.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");
const G = require("../static/grid.js");

const siteDir = path.resolve(__dirname, "..");
const SB = "https://fixture.supabase.test";
let server, base;

const ing = (n, key, name, quantity, unit, extra = {}) => ({ position: n, ingredient_key: key, name, text_as_written: name, group_name: null, quantity, quantity_high: null,
  unit_singular: unit, unit_plural: unit, fixed_text: null, lead_text: null, grams_before: null, hidden: false, ...extra });
const recipe = {
  id: "r1", slug: "brownies", name: "Brownies", base_amount: 4, amount_noun: "servings", servings_label: "Servings", photo_path: null,
  course: null, description: null, site: "x", source_url: "none", author: null, prep_time: null, cook_time: null, total_time: null, nutrition_basis: null,
  recipe_tag: [], recipe_note: [], nutrient: [],
  serving_option: [{ position: 1, amount: 4, label: "4" }, { position: 2, amount: 8, label: "8" }],
  recipe_ingredient: [ing(1, "butter", "butter", 4, "oz"), ing(2, "sugar", "sugar", 1, "cup"), ing(3, "eggs", "eggs", 2, null), ing(4, "salt", "salt", null, null, { fixed_text: "pinch" })],
  step: [{ position: 1, text: "Melt butter ({butter})." }, { position: 2, text: "Mix in sugar ({sugar})." }, { position: 3, text: "Fold in eggs ({eggs})." }, { position: 4, text: "Bake." }],
};

test.beforeAll(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "s81-"));
  const code = path.join(tmp, "site");
  fs.mkdirSync(code);
  fs.copyFileSync(path.join(siteDir, "build-shell.js"), path.join(code, "build-shell.js"));
  fs.cpSync(path.join(siteDir, "static"), path.join(code, "static"), { recursive: true });
  const r = spawnSync("node", ["build-shell.js"], { cwd: code, encoding: "utf8",
    env: { PATH: process.env.PATH, HOME: process.env.HOME, SUPABASE_URL: SB, SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture" } });
  expect(r.status, r.stderr).toBe(0);
  const dist = path.join(code, "dist");
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".txt": "text/plain" };
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p === "/recipe") p = "/recipe.html";
    const f = path.join(dist, p);
    if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); return res.end("no"); }
    res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
    res.end(fs.readFileSync(f));
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}/`;
});
test.afterAll(() => server && server.close());

test("S-81.1 model: band starts at the first step naming the ingredient; none when no step does", () => {
  const groups = [{ name: "", rows: [{ key: "a", name: "a", amount: "1" }, { key: "b", name: "b", amount: "2" }, { key: "c", name: "c", amount: "3" }] }];
  const m = G.model(groups, ["x {a}", "y {b} {a}", "z"]);
  expect(m.rows.map((r) => r.start)).toEqual([0, 1, -1]);
});

test("S-81.2 toggle switches between the list and the grid, and the grid follows the servings", async ({ page }) => {
  await page.route(SB + "/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([recipe]) }));
  await page.goto(`${base}recipe?name=brownies`);
  await expect(page.locator("#recipe h1")).toHaveText("Brownies");
  await expect(page.locator("#steps")).toBeVisible();
  await expect(page.locator("#gridview")).toBeHidden();
  await page.locator("#view-grid").tap();
  await expect(page.locator("#view-grid")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#gridview")).toBeVisible();
  await expect(page.locator("#steps")).toBeHidden();
  await expect(page.locator("#gridview thead .gstep")).toHaveCount(4);
  await expect(page.locator("#gridview tbody tr")).toHaveCount(4);
  const rows = await page.locator("#gridview tbody tr").evaluateAll((trs) => trs.map((tr) => Array.from(tr.querySelectorAll("td")).map((td) => (td.classList.contains("start") ? "S" : td.classList.contains("on") ? "x" : ".")).join("")));
  expect(rows).toEqual(["Sxxx", ".Sxx", "..Sx", "...."]);
  await expect(page.locator("#gridview .gstep").first()).toContainText("4 oz");
  await page.locator("#sv").selectOption("8");
  await expect(page.locator("#gridview .gstep").first()).toContainText("8 oz");
  await page.locator("#view-list").tap();
  await expect(page.locator("#steps")).toBeVisible();
  await expect(page.locator("#gridview")).toBeHidden();
});

test("S-81.3 on a phone the grid scrolls sideways and the ingredient column stays put", async ({ page }) => {
  await page.route(SB + "/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([recipe]) }));
  await page.goto(`${base}recipe?name=brownies`);
  await page.locator("#view-grid").tap();
  const wrap = page.locator("#gridview");
  expect(await wrap.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const left = () => page.locator("#gridview .ging").first().evaluate((e) => Math.round(e.getBoundingClientRect().left));
  const before = await left();
  await wrap.evaluate((e) => { e.scrollLeft = 200; });
  expect(await left()).toBe(before);
});
