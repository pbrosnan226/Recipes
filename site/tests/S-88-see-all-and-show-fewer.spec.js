// S-88: Home groups the recipes in a section per course. Shell built into a temp copy; every Supabase call is stubbed.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");

const siteDir = path.resolve(__dirname, "..");
const URL_ = "https://stub-s88.supabase.co";
const KEY = "sb_publishable_stub";
let server, base, dist;

test.beforeAll(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "s88-"));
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
const courses = [
  { name: "Breakfast", position: 1 }, { name: "Main", position: 2 }, { name: "Side", position: 3 },
  { name: "Soup", position: 4 }, { name: "Dessert", position: 5 }, { name: "Sauce", position: 6 },
];
const mk = (id, name, course, site = "", tags = []) => ({
  id, slug: name.toLowerCase().replace(/ /g, "-"), name, site, photo_path: null,
  course: course ? { name: course } : null,
  recipe_tag: tags.map((t, i) => ({ position: i, tag: { name: t } })), recipe_ingredient: [],
});
// Dessert 5, Breakfast 4 (both over 3), Main 3, Soup 1, Other 4. Every recipe is tagged "Quick" except Eclair.
const recipes = [
  mk("d1", "Eclair", "Dessert", "Zed Eats"), mk("d2", "Apple Pie", "Dessert", "Zed Eats", ["Quick"]), mk("d3", "Brownie", "Dessert", "Amy Bakes", ["Quick"]),
  mk("d4", "Custard", "Dessert", "", ["Quick"]), mk("d5", "Doughnut", "Dessert", "Amy Bakes", ["Quick"]),
  mk("b1", "Waffles", "Breakfast", "", ["Quick"]), mk("b2", "Pancakes", "Breakfast", "", ["Quick"]), mk("b3", "Omelette", "Breakfast", "", ["Quick"]), mk("b4", "Granola", "Breakfast", "", ["Quick"]),
  mk("m1", "Lasagna", "Main", "", ["Quick"]), mk("m2", "Risotto", "Main", "", ["Quick"]), mk("m3", "Burger", "Main", "", ["Quick"]),
  mk("s1", "Tomato Soup", "Soup", "", ["Quick"]),
  mk("o1", "Mystery A", null, "", ["Quick"]), mk("o2", "Mystery B", null, "", ["Quick"]), mk("o3", "Mystery C", null, "", ["Quick"]), mk("o4", "Mystery D", null, "", ["Quick"]),
];
const all = recipes.map((r) => ({ recipe_id: r.id }));
async function stub(page) {
  await page.route(URL_ + "/**", async (route) => {
    const u = route.request().url();
    const json = (j) => route.fulfill({ status: 200, json: j, headers: cors });
    if (u.includes("/rest/v1/recipe_rating_summary")) return json([{ recipe_id: "d4", average: 5, rating_count: 1 }, { recipe_id: "d5", average: 4, rating_count: 1 }, { recipe_id: "d1", average: 3, rating_count: 1 }, { recipe_id: "d2", average: 2, rating_count: 1 }]);
    if (u.includes("/rest/v1/favorite")) return json([]);
    if (u.includes("/rest/v1/rating?")) return json(all.map((a) => ({ ...a, stars: 3 })));
    if (u.includes("/rest/v1/want_to_try")) return json(all);
    if (u.includes("/storage/v1/")) return json([]);
    if (u.includes("/rest/v1/recipe?")) return json(recipes);
    if (u.includes("/rest/v1/course")) return json(courses);
    return json([]);
  });
}
const inSection = (page, h) => page.locator(".course-section", { has: page.getByRole("heading", { name: h, exact: true, level: 2 }) });
const namesIn = (page, h) => inSection(page, h).locator(".card .name").allTextContents();
const link = (page, h) => inSection(page, h).locator(".section-head").getByRole("button", { name: new RegExp("^(See all|Show fewer) " + h + "$") });
const count = (page, h) => inSection(page, h).locator(".card");
async function open(page, member = false) {
  if (member) await signIn(page);
  await stub(page);
  await page.goto(base + "/");
  await expect(page.locator(".course-section").first()).toBeVisible();
}

test("S-88.1 See all expands the section in place to every matching recipe", async ({ page }) => {
  await open(page);
  await expect(count(page, "Dessert")).toHaveCount(3);
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(5);
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Brownie", "Custard", "Doughnut", "Eclair"]);
  await link(page, "Other").tap();
  await expect(count(page, "Other")).toHaveCount(4);
});

test("S-88.2 See all keeps the page, chip, search, sort and other sections", async ({ page }) => {
  await open(page);
  await page.locator("#q").fill("quick");
  await page.getByLabel("Sort by").selectOption("rating");
  const before = await namesIn(page, "Breakfast");
  const url = page.url();
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(4); // 4 Quick desserts
  expect(page.url()).toBe(url);
  await expect(page.locator("#q")).toHaveValue("quick");
  await expect(page.getByLabel("Sort by")).toHaveValue("rating");
  await expect(page.locator("#chips .chip").first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#chips .chip[aria-pressed=true]")).toHaveCount(1);
  expect(await namesIn(page, "Breakfast")).toEqual(before);
  await expect(count(page, "Breakfast")).toHaveCount(3);
  await expect(link(page, "Breakfast")).toHaveText("See all Breakfast");
});

test("S-88.3 an expanded section's link reads Show fewer <course>", async ({ page }) => {
  await open(page);
  await link(page, "Breakfast").tap();
  await expect(link(page, "Breakfast")).toHaveText("Show fewer Breakfast");
  await expect(page.getByText("Show fewer Breakfast", { exact: true })).toHaveCount(1);
  await link(page, "Other").tap();
  await expect(link(page, "Other")).toHaveText("Show fewer Other");
});

test("S-88.4 Show fewer returns the section to 3 and See all again", async ({ page }) => {
  await open(page);
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(5);
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(3);
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Brownie", "Custard"]);
  await expect(link(page, "Dessert")).toHaveText("See all Dessert");
});

test("S-88.5 several sections can be expanded at once, each with its own state", async ({ page }) => {
  await open(page);
  await link(page, "Dessert").tap();
  await link(page, "Breakfast").tap();
  await expect(count(page, "Dessert")).toHaveCount(5);
  await expect(count(page, "Breakfast")).toHaveCount(4);
  await expect(count(page, "Other")).toHaveCount(3);
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(3);
  await expect(count(page, "Breakfast")).toHaveCount(4);
  await expect(link(page, "Breakfast")).toHaveText("Show fewer Breakfast");
  await expect(link(page, "Dessert")).toHaveText("See all Dessert");
});

test("S-88.6 an expanded section stays expanded on Sort by and is re-ordered", async ({ page }) => {
  await open(page);
  await link(page, "Dessert").tap();
  await page.getByLabel("Sort by").selectOption("rating");
  await expect(count(page, "Dessert")).toHaveCount(5);
  await expect(link(page, "Dessert")).toHaveText("Show fewer Dessert");
  expect(await namesIn(page, "Dessert")).toEqual(["Custard", "Doughnut", "Eclair", "Apple Pie", "Brownie"]);
  await page.getByLabel("Sort by").selectOption("site");
  await expect(count(page, "Dessert")).toHaveCount(5);
  expect(await namesIn(page, "Dessert")).toEqual(["Brownie", "Doughnut", "Apple Pie", "Eclair", "Custard"]);
  await expect(count(page, "Breakfast")).toHaveCount(3);
});

test("S-88.7 typing in search or selecting a tag returns every section to 3", async ({ page }) => {
  await open(page);
  await link(page, "Dessert").tap();
  await link(page, "Breakfast").tap();
  await page.locator("#q").fill("quick");
  await expect(count(page, "Breakfast")).toHaveCount(3);
  await expect(count(page, "Dessert")).toHaveCount(3);
  await expect(link(page, "Dessert")).toHaveText("See all Dessert");
  // clearing the search keeps them at 3
  await page.locator("#q").fill("");
  await expect(count(page, "Dessert")).toHaveCount(3);
  // tag
  await link(page, "Breakfast").tap();
  await expect(count(page, "Breakfast")).toHaveCount(4);
  await page.locator("a.tag[data-tag='Quick']").first().tap();
  await expect(page.locator("#q")).toHaveValue("Quick");
  await expect(count(page, "Breakfast")).toHaveCount(3);
  await expect(link(page, "Breakfast")).toHaveText("See all Breakfast");
});

test("S-88.8 changing the Want to try / Rated chips returns every section to 3", async ({ page }) => {
  await open(page, true);
  for (const chip of ["Want to try", "Rated", "All"]) {
    await link(page, "Dessert").tap();
    await link(page, "Breakfast").tap();
    await expect(count(page, "Dessert")).toHaveCount(5);
    await page.locator("#mine .chip", { hasText: new RegExp("^" + chip + "$") }).tap();
    await expect(page.locator("#mine .chip[aria-pressed=true]")).toHaveText(chip);
    await expect(count(page, "Dessert")).toHaveCount(3);
    await expect(count(page, "Breakfast")).toHaveCount(3);
    await expect(link(page, "Dessert")).toHaveText("See all Dessert");
  }
});

test("S-88.9 nothing is saved: reload returns every section to 3", async ({ page }) => {
  await open(page);
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(5);
  await page.reload();
  await expect(count(page, "Dessert")).toHaveCount(3);
  await expect(link(page, "Dessert")).toHaveText("See all Dessert");
});
