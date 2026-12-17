// S-89: Home groups the recipes in a section per course. Shell built into a temp copy; every Supabase call is stubbed.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");

const siteDir = path.resolve(__dirname, "..");
const URL_ = "https://stub-s89.supabase.co";
const KEY = "sb_publishable_stub";
let server, base, dist;

test.beforeAll(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "s89-"));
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

test("S-89.1 a course chip shows only that course's section with every matching recipe", async ({ page }) => {
  await open(page);
  await chip(page, "Dessert").tap();
  await expect(page.locator(".course-section")).toHaveCount(1);
  await expect(count(page, "Dessert")).toHaveCount(5);
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Brownie", "Custard", "Doughnut", "Eclair"]);
  // with search text, only matching recipes
  await page.locator("#q").fill("Zed");
  await expect(count(page, "Dessert")).toHaveCount(2);
  await expect(page.locator(".course-section")).toHaveCount(1);
});

test("S-89.2 the section has the course heading and no See all or Show fewer", async ({ page }) => {
  await open(page);
  await chip(page, "Breakfast").tap();
  await expect(page.getByRole("heading", { name: "Breakfast", level: 2, exact: true })).toBeVisible();
  await expect(count(page, "Breakfast")).toHaveCount(4);
  await expect(page.getByRole("button", { name: /See all|Show fewer/ })).toHaveCount(0);
  await expect(page.getByText(/See all|Show fewer/)).toHaveCount(0);
  // also for a course with 3 or fewer
  await chip(page, "Soup").tap();
  await expect(page.getByRole("heading", { name: "Soup", level: 2, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /See all|Show fewer/ })).toHaveCount(0);
});

test("S-89.3 no other course section and no Other section shows", async ({ page }) => {
  await open(page);
  await chip(page, "Main").tap();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Main"]);
  await expect(page.getByRole("heading", { name: "Other", level: 2 })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Dessert", level: 2 })).toHaveCount(0);
  await expect(page.locator(".course-section .card")).toHaveCount(3);
});

test("S-89.4 All goes back to the sections collapsed to 3, even after expanding", async ({ page }) => {
  await open(page);
  await link(page, "Dessert").tap();
  await link(page, "Other").tap();
  await expect(count(page, "Dessert")).toHaveCount(5);
  await chip(page, "Dessert").tap();
  await expect(page.locator(".course-section")).toHaveCount(1);
  await chip(page, "All").tap();
  await expect(page.locator(".course-section")).toHaveCount(5);
  await expect(count(page, "Dessert")).toHaveCount(3);
  await expect(count(page, "Breakfast")).toHaveCount(3);
  await expect(count(page, "Other")).toHaveCount(3);
  await expect(link(page, "Dessert")).toHaveText("See all Dessert");
  await expect(link(page, "Other")).toHaveText("See all Other");
});

test("S-89.5 no recipe for the course shows no section and the nothing-matches message", async ({ page }) => {
  await open(page);
  await chip(page, "Sauce").tap();
  await expect(page.locator(".course-section")).toHaveCount(0);
  await expect(page.getByText("Nothing matches that. Try another word.")).toBeVisible();
  // with search text that excludes the whole course
  await chip(page, "Soup").tap();
  await expect(page.locator(".course-section")).toHaveCount(1);
  await page.locator("#q").fill("zzzz");
  await expect(page.locator(".course-section")).toHaveCount(0);
  await expect(page.getByText("Nothing matches that. Try another word.")).toBeVisible();
});

test("S-89.6 the selected course chip shows as selected, only one at a time", async ({ page }) => {
  await open(page);
  await expect(page.locator("#chips .chip[aria-pressed=true]")).toHaveText("All");
  await chip(page, "Dessert").tap();
  await expect(page.locator("#chips .chip[aria-pressed=true]")).toHaveCount(1);
  await expect(chip(page, "Dessert")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "All")).toHaveAttribute("aria-pressed", "false");
  await chip(page, "Main").tap();
  await expect(page.locator("#chips .chip[aria-pressed=true]")).toHaveCount(1);
  await expect(chip(page, "Main")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "Dessert")).toHaveAttribute("aria-pressed", "false");
});
