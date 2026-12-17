// S-87: Home groups the recipes in a section per course. Shell built into a temp copy; every Supabase call is stubbed.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");

const siteDir = path.resolve(__dirname, "..");
const URL_ = "https://stub-s87.supabase.co";
const KEY = "sb_publishable_stub";
let server, base, dist;

test.beforeAll(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "s87-"));
  const code = path.join(tmp, "site");
  fs.mkdirSync(code);
  fs.copyFileSync(path.join(siteDir, "build-shell.js"), path.join(code, "build-shell.js"));
  fs.cpSync(path.join(siteDir, "static"), path.join(code, "static"), { recursive: true });
  const r = spawnSync("node", ["build-shell.js"], {
    cwd: code, encoding: "utf8",
    env: { PATH: process.env.PATH, HOME: process.env.HOME, SUPABASE_URL: URL_, SUPABASE_PUBLISHABLE_KEY: KEY },
  });
  expect(r.status, r.stderr).toBe(0);
  dist = path.join(code, "dist");
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".txt": "text/plain" };
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p === "/") p = "/index.html";
    const f = path.join(dist, p);
    if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); return res.end("no"); }
    res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
    res.end(fs.readFileSync(f));
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.afterAll(() => server && server.close());

const cors = { "access-control-allow-origin": "*" };
const session = { access_token: "tok", refresh_token: "ref", expires_at: 9999999999, user: { id: "u1", email: "sam@example.com", name: "Sam" } };
const signIn = (page) => page.addInitScript((s) => localStorage.setItem("recipes.session", JSON.stringify(s)), session);
// Chip order is deliberately not alphabetical; Side and Sauce have no recipes in the main data set.
const courses = [
  { name: "Breakfast", position: 1 }, { name: "Main", position: 2 }, { name: "Side", position: 3 },
  { name: "Soup", position: 4 }, { name: "Dessert", position: 5 }, { name: "Sauce", position: 6 },
];
const mk = (id, name, course, site = "") => ({
  id, slug: name.toLowerCase().replace(/ /g, "-"), name, site, photo_path: null,
  course: course ? { name: course } : null, recipe_tag: [], recipe_ingredient: [],
});
// Dessert 5 (over 3), Breakfast 4 (over 3), Main 3 (exactly 3), Soup 1, Other 4 (no course, over 3)
const recipes = [
  mk("d1", "Eclair", "Dessert", "Zed Eats"), mk("d2", "Apple Pie", "Dessert", "Zed Eats"), mk("d3", "Brownie", "Dessert", "Amy Bakes"),
  mk("d4", "Custard", "Dessert"), mk("d5", "Doughnut", "Dessert", "Amy Bakes"),
  mk("b1", "Waffles", "Breakfast"), mk("b2", "Pancakes", "Breakfast"), mk("b3", "Omelette", "Breakfast"), mk("b4", "Granola", "Breakfast"),
  mk("m1", "Lasagna", "Main"), mk("m2", "Risotto", "Main"), mk("m3", "Burger", "Main"),
  mk("s1", "Tomato Soup", "Soup"),
  mk("o1", "Mystery A", null), mk("o2", "Mystery B", null), mk("o3", "Mystery C", null), mk("o4", "Mystery D", null),
];
async function stub(page, opts = {}) {
  await page.route(URL_ + "/**", async (route) => {
    const u = route.request().url();
    const json = (j) => route.fulfill({ status: 200, json: j, headers: cors });
    if (u.includes("/rest/v1/recipe_rating_summary")) return json([{ recipe_id: "d4", average: 5, rating_count: 1 }, { recipe_id: "d5", average: 4, rating_count: 1 }, { recipe_id: "d1", average: 3, rating_count: 1 }, { recipe_id: "d2", average: 2, rating_count: 1 }]);
    if (u.includes("/rest/v1/favorite")) return json([]);
    if (u.includes("/rest/v1/rating?")) return json([]);
    if (u.includes("/rest/v1/want_to_try")) return json([]);
    if (u.includes("/storage/v1/")) return json([]);
    if (u.includes("/rest/v1/recipe?")) return json(recipes);
    if (u.includes("/rest/v1/course")) return json(courses);
    return json([]);
  });
}
const inSection = (page, h) => page.locator(".course-section", { has: page.getByRole("heading", { name: h, exact: true, level: 2 }) });
const namesIn = (page, h) => inSection(page, h).locator(".card .name").allTextContents();
const seeAll = (page, h) => inSection(page, h).getByText("See all " + h, { exact: true });
async function open(page) { await stub(page); await page.goto(base + "/"); await expect(page.locator(".course-section").first()).toBeVisible(); }

test("S-87.1 each section shows at most its first 3 matches, in Sort by order", async ({ page }) => {
  await open(page);
  // Name (default)
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Brownie", "Custard"]);
  expect(await namesIn(page, "Breakfast")).toEqual(["Granola", "Omelette", "Pancakes"]);
  // Site: sites A-Z, recipes with no site last
  await page.getByLabel("Sort by").selectOption("site");
  expect(await namesIn(page, "Dessert")).toEqual(["Brownie", "Doughnut", "Apple Pie"]);
  // Rating: highest average first
  await page.getByLabel("Sort by").selectOption("rating");
  expect(await namesIn(page, "Dessert")).toEqual(["Custard", "Doughnut", "Eclair"]);
  // search keeps the cap
  await page.getByLabel("Sort by").selectOption("name");
  await page.locator("#q").fill("mystery");
  expect(await namesIn(page, "Other")).toEqual(["Mystery A", "Mystery B", "Mystery C"]);
});

test("S-87.2 a course over 3 recipes has a See all <course> link in its heading", async ({ page }) => {
  await open(page);
  await expect(seeAll(page, "Dessert")).toBeVisible();
  await expect(seeAll(page, "Breakfast")).toBeVisible();
  await expect(inSection(page, "Dessert").locator(".section-head").getByText("See all Dessert", { exact: true })).toHaveCount(1);
});

test("S-87.3 Other over 3 recipes has See all Other", async ({ page }) => {
  await open(page);
  await expect(seeAll(page, "Other")).toBeVisible();
  // down to 3 in Other: no link
  await page.locator("#q").fill("mystery a");
  await expect(seeAll(page, "Other")).toHaveCount(0);
});

test("S-87.4 a course with 3 or fewer recipes shows all and has no See all", async ({ page }) => {
  await open(page);
  expect(await namesIn(page, "Main")).toEqual(["Burger", "Lasagna", "Risotto"]);
  await expect(seeAll(page, "Main")).toHaveCount(0);
  expect(await namesIn(page, "Soup")).toEqual(["Tomato Soup"]);
  await expect(seeAll(page, "Soup")).toHaveCount(0);
  await expect(page.getByText(/^See all/)).toHaveCount(3); // Breakfast, Dessert, Other only
  // a search that leaves 3 Desserts or fewer removes the link
  await page.locator("#q").fill("o");
  await expect(page.locator(".course-section").first()).toBeVisible();
  await page.locator("#q").fill("pie");
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie"]);
  await expect(seeAll(page, "Dessert")).toHaveCount(0);
});

test("S-87.5 a section over 3 shows exactly 3 cards", async ({ page }) => {
  await open(page);
  for (const h of ["Dessert", "Breakfast", "Other"]) await expect(inSection(page, h).locator(".card")).toHaveCount(3);
  await expect(inSection(page, "Main").locator(".card")).toHaveCount(3);
  await expect(page.locator(".course-section .card")).toHaveCount(13);
  // the total count still counts every match
  await expect(page.locator("#count")).toHaveText("17 recipes");
});

test("S-87.6 every section is collapsed to 3 when the page opens", async ({ page }) => {
  await open(page);
  for (const h of ["Dessert", "Breakfast", "Other"]) await expect(inSection(page, h).locator(".card")).toHaveCount(3);
  // leaving All and coming back collapses again; reload too
  await page.locator("#chips .chip", { hasText: "Dessert" }).tap();
  await expect(inSection(page, "Dessert").locator(".card")).toHaveCount(5);
  await page.locator("#chips .chip", { hasText: "All" }).first().tap();
  await expect(inSection(page, "Dessert").locator(".card")).toHaveCount(3);
  await page.reload();
  await expect(inSection(page, "Dessert").locator(".card")).toHaveCount(3);
  await expect(inSection(page, "Breakfast").locator(".card")).toHaveCount(3);
});
