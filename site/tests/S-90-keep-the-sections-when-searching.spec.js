// S-90: Home groups the recipes in a section per course. Shell built into a temp copy; every Supabase call is stubbed.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");

const siteDir = path.resolve(__dirname, "..");
const URL_ = "https://stub-s90.supabase.co";
const KEY = "sb_publishable_stub";
let server, base, dist;

test.beforeAll(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "s90-"));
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

const chip = (page, n) => page.locator("#chips .chip", { hasText: new RegExp("^" + n + "$") });
const heads = (page) => page.getByRole("heading", { level: 2 });
const search = (page, t) => page.locator("#q").fill(t);

test("S-90.1 search or a tag keeps one section per course with only matching recipes", async ({ page }) => {
  await open(page);
  await search(page, "quick");
  await expect(heads(page)).toHaveText(["Breakfast", "Main", "Soup", "Dessert", "Other"]);
  await expect(page.locator(".course-section .card")).toHaveCount(3 + 3 + 1 + 3 + 3);
  expect(await namesIn(page, "Dessert")).not.toContain("Eclair");
  await search(page, "Zed");
  await expect(heads(page)).toHaveText(["Dessert"]);
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Eclair"]);
  await search(page, "");
  await page.locator("a.tag[data-tag='Quick']").first().tap();
  await expect(page.locator("#q")).toHaveValue("Quick");
  await expect(heads(page)).toHaveText(["Breakfast", "Main", "Soup", "Dessert", "Other"]);
  await expect(page.locator(".course-section")).toHaveCount(5);
});

test("S-90.2 each section keeps its heading, at most 3 matches, See all when more than 3", async ({ page }) => {
  await open(page);
  await search(page, "quick");
  await expect(count(page, "Dessert")).toHaveCount(3);
  await expect(link(page, "Dessert")).toHaveText("See all Dessert");
  await expect(link(page, "Breakfast")).toHaveText("See all Breakfast");
  await expect(link(page, "Other")).toHaveText("See all Other");
  await expect(count(page, "Main")).toHaveCount(3);
  await expect(link(page, "Main")).toHaveCount(0);
  await expect(count(page, "Soup")).toHaveCount(1);
  await expect(link(page, "Soup")).toHaveCount(0);
  // Dessert has exactly 3 matches for "Amy": no link
  await search(page, "Amy");
  await expect(count(page, "Dessert")).toHaveCount(2);
  await expect(link(page, "Dessert")).toHaveCount(0);
});

test("S-90.3 a course with no match has no section; courseless matches show in Other", async ({ page }) => {
  await open(page);
  await search(page, "Mystery");
  await expect(heads(page)).toHaveText(["Other"]);
  await expect(count(page, "Other")).toHaveCount(3);
  await search(page, "Tomato");
  await expect(heads(page)).toHaveText(["Soup"]);
  await expect(page.getByRole("heading", { name: "Other", level: 2 })).toHaveCount(0);
  await search(page, "Mystery B");
  await expect(heads(page)).toHaveText(["Other"]);
  await expect(count(page, "Other")).toHaveCount(1);
});

test("S-90.4 See all and Show fewer work in a searched list", async ({ page }) => {
  await open(page);
  await search(page, "quick");
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(4);
  await expect(link(page, "Dessert")).toHaveText("Show fewer Dessert");
  await expect(count(page, "Breakfast")).toHaveCount(3);
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(3);
  await expect(link(page, "Dessert")).toHaveText("See all Dessert");
  await expect(page.locator("#q")).toHaveValue("quick");
});

test("S-90.5 changing the search text or selecting a tag returns expanded sections to 3", async ({ page }) => {
  await open(page);
  await search(page, "quick");
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(4);
  await search(page, "quic");
  await expect(count(page, "Dessert")).toHaveCount(3);
  await expect(link(page, "Dessert")).toHaveText("See all Dessert");
  await link(page, "Breakfast").tap();
  await expect(count(page, "Breakfast")).toHaveCount(4);
  await page.locator("a.tag[data-tag='Quick']").first().tap();
  await expect(page.locator("#q")).toHaveValue("Quick");
  await expect(count(page, "Breakfast")).toHaveCount(3);
  await expect(link(page, "Breakfast")).toHaveText("See all Breakfast");
});

test("S-90.6 search with a course chip shows only that course's section with every match", async ({ page }) => {
  await open(page);
  await chip(page, "Dessert").tap();
  await search(page, "quick");
  await expect(heads(page)).toHaveText(["Dessert"]);
  await expect(count(page, "Dessert")).toHaveCount(4);
  await expect(page.getByText(/See all|Show fewer/)).toHaveCount(0);
});

test("S-90.7 nothing matching shows no section and the nothing-matches message", async ({ page }) => {
  await open(page);
  await search(page, "zzzz");
  await expect(page.locator(".course-section")).toHaveCount(0);
  await expect(page.getByText("Nothing matches that. Try another word.")).toBeVisible();
  await search(page, "");
  await expect(page.locator(".course-section")).toHaveCount(5);
  await expect(page.getByText("Nothing matches that. Try another word.")).toBeHidden();
});

test("S-90.8 Favorites, Want to try and Rated keep the sections when searching", async ({ page }) => {
  await signIn(page);
  await stub(page);
  await page.route(URL_ + "/rest/v1/favorite*", (route) => route.fulfill({ status: 200, json: all, headers: cors }));
  await page.goto(base + "/?favorites=1");
  await expect(page.locator(".course-section").first()).toBeVisible();
  await search(page, "quick");
  await expect(heads(page)).toHaveText(["Breakfast", "Main", "Soup", "Dessert", "Other"]);
  await expect(count(page, "Dessert")).toHaveCount(3);
  await link(page, "Dessert").tap();
  await expect(count(page, "Dessert")).toHaveCount(4);
  await search(page, "Mystery");
  await expect(heads(page)).toHaveText(["Other"]);
  await search(page, "zzzz");
  await expect(page.locator(".course-section")).toHaveCount(0);
  await expect(page.getByText("Nothing matches that. Try another word.")).toBeVisible();

  for (const c of ["Want to try", "Rated"]) {
    await page.goto(base + "/");
    await expect(page.locator(".course-section").first()).toBeVisible();
    await page.locator("#mine .chip", { hasText: new RegExp("^" + c + "$") }).tap();
    await search(page, "quick");
    await expect(heads(page)).toHaveText(["Breakfast", "Main", "Soup", "Dessert", "Other"]);
    await expect(count(page, "Dessert")).toHaveCount(3);
    await link(page, "Dessert").tap();
    await expect(count(page, "Dessert")).toHaveCount(4);
    await search(page, "Mystery");
    await expect(heads(page)).toHaveText(["Other"]);
    await search(page, "zzzz");
    await expect(page.locator(".course-section")).toHaveCount(0);
    await expect(page.getByText("Nothing matches that. Try another word.")).toBeVisible();
  }
});
