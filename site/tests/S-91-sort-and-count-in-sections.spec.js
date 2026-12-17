// S-91: Home groups the recipes in a section per course. Shell built into a temp copy; every Supabase call is stubbed.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");

const siteDir = path.resolve(__dirname, "..");
const URL_ = "https://stub-s91.supabase.co";
const KEY = "sb_publishable_stub";
let server, base, dist;

test.beforeAll(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "s91-"));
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
async function stub(page, opts = {}) {
  await page.route(URL_ + "/**", async (route) => {
    const u = route.request().url();
    const json = (j) => route.fulfill({ status: 200, json: j, headers: cors });
    if (u.includes("/rest/v1/recipe_rating_summary")) return json([{ recipe_id: "d4", average: 5, rating_count: 1 }, { recipe_id: "d5", average: 4, rating_count: 1 }, { recipe_id: "d1", average: 3, rating_count: 1 }, { recipe_id: "d2", average: 2, rating_count: 1 }]);
    if (u.includes("/rest/v1/favorite")) return json([]);
    if (u.includes("/rest/v1/rating?")) return json(opts.ratings || all.map((a) => ({ ...a, stars: 3 })));
    if (u.includes("/rest/v1/want_to_try")) return json(all);
    if (u.includes("/storage/v1/")) return json([]);
    if (u.includes("/rest/v1/recipe?")) return json(opts.recipes || recipes);
    if (u.includes("/rest/v1/course")) return json(courses);
    return json([]);
  });
}
const inSection = (page, h) => page.locator(".course-section", { has: page.getByRole("heading", { name: h, exact: true, level: 2 }) });
const namesIn = (page, h) => inSection(page, h).locator(".card .name").allTextContents();
const link = (page, h) => inSection(page, h).locator(".section-head").getByRole("button", { name: new RegExp("^(See all|Show fewer) " + h + "$") });
const count = (page, h) => inSection(page, h).locator(".card");
async function open(page, member = false, opts = {}) {
  if (member) await signIn(page);
  await stub(page, opts);
  await page.goto(base + "/");
  await expect(page.locator(".course-section").first()).toBeVisible();
}

const chip = (page, n) => page.locator("#chips .chip", { hasText: new RegExp("^" + n + "$") });
const heads = (page) => page.getByRole("heading", { level: 2 });
const search = (page, t) => page.locator("#q").fill(t);
const sortBy = (page, v) => page.getByLabel("Sort by").selectOption(v);
const total = (page) => page.locator("#count");

test("S-91.1 changing Sort by reorders inside each section; sections stay in chip order", async ({ page }) => {
  await open(page);
  await expect(page.getByLabel("Sort by")).toHaveValue("name");
  await sortBy(page, "site");
  await expect(heads(page)).toHaveText(["Breakfast", "Main", "Soup", "Dessert", "Other"]);
  expect(await namesIn(page, "Dessert")).toEqual(["Brownie", "Doughnut", "Apple Pie"]);
  await sortBy(page, "rating");
  await expect(heads(page)).toHaveText(["Breakfast", "Main", "Soup", "Dessert", "Other"]);
  expect(await namesIn(page, "Dessert")).toEqual(["Custard", "Doughnut", "Eclair"]);
  await sortBy(page, "name");
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Brownie", "Custard"]);
});

test("S-91.2 Name: the first 3 of a collapsed section are the first 3 A to Z", async ({ page }) => {
  await open(page);
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Brownie", "Custard"]);
  expect(await namesIn(page, "Breakfast")).toEqual(["Granola", "Omelette", "Pancakes"]);
  expect(await namesIn(page, "Other")).toEqual(["Mystery A", "Mystery B", "Mystery C"]);
  expect(await namesIn(page, "Main")).toEqual(["Burger", "Lasagna", "Risotto"]);
  await link(page, "Dessert").tap();
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Brownie", "Custard", "Doughnut", "Eclair"]);
});

test("S-91.3 case ignored; Site order with no site last and ties by name; Rating inside sections", async ({ page }) => {
  const rs = [
    mk("a1", "banana bread", "Dessert", "Zed Eats"), mk("a2", "Apple Pie", "Dessert", "amy bakes"), mk("a3", "cherry tart", "Dessert", ""),
    mk("a4", "Apricot Cake", "Dessert", "Amy Bakes"), mk("a5", "Date Roll", "Dessert", ""),
  ];
  await open(page, false, { recipes: rs });
  await link(page, "Dessert").tap();
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Apricot Cake", "banana bread", "cherry tart", "Date Roll"]);
  await sortBy(page, "site");
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Apricot Cake", "banana bread", "cherry tart", "Date Roll"]);
  // Visitor Rating (average), unrated last, ties by name
  await page.reload();
  await expect(page.locator(".course-section").first()).toBeVisible();
  await sortBy(page, "rating");
  await link(page, "Dessert").tap();
  const names = await namesIn(page, "Dessert");
  expect(names).toEqual(["Apple Pie", "Apricot Cake", "banana bread", "cherry tart", "Date Roll"]);
});

test("S-91.3b Site order across sites, and Rating for a Visitor and a Member inside a section", async ({ page }) => {
  await open(page);
  await link(page, "Dessert").tap();
  await sortBy(page, "site");
  expect(await namesIn(page, "Dessert")).toEqual(["Brownie", "Doughnut", "Apple Pie", "Eclair", "Custard"]);
  await sortBy(page, "rating");
  expect(await namesIn(page, "Dessert")).toEqual(["Custard", "Doughnut", "Eclair", "Apple Pie", "Brownie"]);
  await expect(heads(page)).toHaveText(["Breakfast", "Main", "Soup", "Dessert", "Other"]);
});

test("S-91.3c a Member's Rating sort uses their own ratings inside a section", async ({ page }) => {
  const own = [{ recipe_id: "d1", stars: 5 }, { recipe_id: "d3", stars: 4 }, { recipe_id: "d2", stars: 1 }];
  await open(page, true, { ratings: own });
  await sortBy(page, "rating");
  await link(page, "Dessert").tap();
  expect(await namesIn(page, "Dessert")).toEqual(["Eclair", "Brownie", "Apple Pie", "Custard", "Doughnut"]);
});

test("S-91.4 the count is the total of all matching recipes, including hidden ones", async ({ page }) => {
  await open(page);
  await expect(page.locator(".course-section .card")).toHaveCount(3 + 3 + 3 + 1 + 3);
  await expect(total(page)).toHaveText("17 recipes");
  await search(page, "Tomato");
  await expect(total(page)).toHaveText("1 recipe");
  await search(page, "quick");
  await expect(total(page)).toHaveText("16 recipes");
  await search(page, "zzzz");
  await expect(total(page)).toHaveText("0 recipes");
});

test("S-91.5 the count does not change on See all or Show fewer", async ({ page }) => {
  await open(page);
  await expect(total(page)).toHaveText("17 recipes");
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(5);
  await expect(total(page)).toHaveText("17 recipes");
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(3);
  await expect(total(page)).toHaveText("17 recipes");
});

test("S-91.6 with a course chip the count is that course's matching recipes", async ({ page }) => {
  await open(page);
  await chip(page, "Dessert").tap();
  await expect(total(page)).toHaveText("5 recipes");
  await search(page, "Amy");
  await expect(total(page)).toHaveText("2 recipes");
  await search(page, "Custard");
  await expect(total(page)).toHaveText("1 recipe");
  await search(page, "");
  await chip(page, "Soup").tap();
  await expect(total(page)).toHaveText("1 recipe");
});

test("S-91.7 changing Sort by keeps the chip, the search box and the expanded sections", async ({ page }) => {
  await open(page);
  await search(page, "quick");
  await link(page, "Dessert").tap();
  await sortBy(page, "site");
  await expect(page.locator("#q")).toHaveValue("quick");
  await expect(link(page, "Dessert")).toHaveText("Show fewer Dessert");
  await expect(count(page, "Dessert")).toHaveCount(4);
  await expect(link(page, "Breakfast")).toHaveText("See all Breakfast");
  await expect(total(page)).toHaveText("16 recipes");
  await search(page, "");
  await chip(page, "Dessert").tap();
  await sortBy(page, "rating");
  await expect(chip(page, "Dessert")).toHaveAttribute("aria-pressed", "true");
  await expect(heads(page)).toHaveText(["Dessert"]);
  await expect(count(page, "Dessert")).toHaveCount(5);
});

test("S-91.8 Want to try / Rated chips and the cards work as before, count follows", async ({ page }) => {
  const own = [{ recipe_id: "d1", stars: 5 }, { recipe_id: "d3", stars: 4 }, { recipe_id: "b1", stars: 2 }];
  await open(page, true, { ratings: own });
  await page.locator("#mine .chip", { hasText: /^Rated$/ }).tap();
  await expect(total(page)).toHaveText("3 recipes");
  await expect(heads(page)).toHaveText(["Breakfast", "Dessert"]);
  expect(await namesIn(page, "Dessert")).toEqual(["Brownie", "Eclair"]);
  await sortBy(page, "rating");
  expect(await namesIn(page, "Dessert")).toEqual(["Eclair", "Brownie"]);
  await expect(total(page)).toHaveText("3 recipes");
  await expect(page.locator("#mine .chip", { hasText: /^Rated$/ })).toHaveAttribute("aria-pressed", "true");
  await page.locator("#mine .chip", { hasText: /^All$/ }).tap();
  await expect(total(page)).toHaveText("17 recipes");
  await expect(inSection(page, "Dessert").locator(".card .name").first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Sort by")).toHaveValue("name");
});
