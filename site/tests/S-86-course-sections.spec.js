// S-86: Home groups the recipes in a section per course. Shell built into a temp copy; every Supabase call is stubbed.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");

const siteDir = path.resolve(__dirname, "..");
const URL_ = "https://stub-s86.supabase.co";
const KEY = "sb_publishable_stub";
let server, base, dist;

test.beforeAll(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "s86-"));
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
const mk = (id, name, course, extra = {}) => ({
  id, slug: name.toLowerCase().replace(/ /g, "-"), name, site: "", photo_path: extra.photo || null,
  course: course ? { name: course } : null,
  recipe_tag: (extra.tags || []).map((t, i) => ({ position: i, tag: { name: t } })), recipe_ingredient: [],
});
const recipes = [
  mk("r1", "Zesty Cake", "Dessert"), mk("r2", "Apple Pie", "Dessert"),
  mk("r3", "Tomato Soup", "Soup", { photo: "r3/photo.jpg", tags: ["vegan", "quick"] }),
  mk("r4", "Pancakes", "Breakfast"), mk("r5", "Lasagna", "Main"),
  mk("r6", "Mystery Dish", null), mk("r7", "Ghost Dish", "Retired Course"),
];
async function stub(page, opts = {}) {
  await page.route(URL_ + "/**", async (route) => {
    const u = route.request().url();
    const json = (j) => route.fulfill({ status: 200, json: j, headers: cors });
    if (u.includes("/rest/v1/recipe_rating_summary")) return json([{ recipe_id: "r3", average: 4.5, rating_count: 2 }]);
    if (u.includes("/rest/v1/favorite")) return json(opts.favs || []);
    if (u.includes("/rest/v1/rating?")) return json(opts.rated || []);
    if (u.includes("/rest/v1/want_to_try")) return json(opts.want || []);
    if (u.includes("/storage/v1/")) return route.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"), headers: cors });
    if (u.includes("/rest/v1/recipe?")) return json(opts.recipes || recipes);
    if (u.includes("/rest/v1/course")) return json(courses);
    return json([]);
  });
}
const heads = (page) => page.locator(".course-section h2").allTextContents();
const inSection = (page, h) => page.locator(".course-section", { has: page.getByRole("heading", { name: h, exact: true, level: 2 }) });
const namesIn = (page, h) => inSection(page, h).locator(".card .name").allTextContents();

test("S-86.1 matching recipes show in sections, not one flat grid", async ({ page }) => {
  await stub(page);
  await page.goto(base + "/");
  await expect(page.locator(".course-section").first()).toBeVisible();
  expect(await page.locator(".course-section").count()).toBeGreaterThan(1);
  await expect(page.locator("#grid")).toHaveCount(0);
  await expect(page.locator(".course-section .card")).toHaveCount(7);
  await expect(page.locator("#count")).toHaveText("7 recipes");
});

test("S-86.2 each section heading is the course name as stored", async ({ page }) => {
  await stub(page);
  await page.goto(base + "/");
  for (const h of ["Breakfast", "Main", "Soup", "Dessert"]) {
    await expect(page.getByRole("heading", { level: 2, name: h, exact: true })).toHaveCount(1);
  }
  expect(await namesIn(page, "Soup")).toEqual(["Tomato Soup"]);
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Zesty Cake"]);
});

test("S-86.3 sections follow the course chip order", async ({ page }) => {
  await stub(page, { recipes: recipes.concat([mk("r8", "Garlic Bread", "Side"), mk("r9", "Pesto", "Sauce")]) });
  await page.goto(base + "/");
  await expect(page.locator(".course-section").first()).toBeVisible();
  expect(await heads(page)).toEqual(["Breakfast", "Main", "Side", "Soup", "Dessert", "Sauce", "Other"]);
});

test("S-86.4 a course with no recipes has no section and no heading", async ({ page }) => {
  await stub(page);
  await page.goto(base + "/");
  await expect(page.locator(".course-section").first()).toBeVisible();
  expect(await heads(page)).toEqual(["Breakfast", "Main", "Soup", "Dessert", "Other"]);
  await expect(page.getByRole("heading", { name: "Side", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sauce", exact: true })).toHaveCount(0);
  // a chip leaving no recipes at all shows no sections either
  await page.locator("#chips .chip", { hasText: "Sauce" }).tap();
  await expect(page.locator(".course-section")).toHaveCount(0);
});

test("S-86.5 recipes with no course show last in 'Other'", async ({ page }) => {
  await stub(page);
  await page.goto(base + "/");
  await expect(page.locator(".course-section").first()).toBeVisible();
  const h = await heads(page);
  expect(h[h.length - 1]).toBe("Other");
  expect(h.filter((x) => x === "Other")).toHaveLength(1);
  // a recipe with no course, and one whose course is not a known chip, both land in Other
  expect(await namesIn(page, "Other")).toEqual(["Ghost Dish", "Mystery Dish"]);
  // with no uncategorised recipes there is no Other section
  await page.locator("#chips .chip", { hasText: "Main" }).tap();
  expect(await heads(page)).toEqual(["Main"]);
});

test("S-86.6 Other follows the same rules as the course sections", async ({ page }) => {
  await stub(page);
  await page.goto(base + "/");
  const other = inSection(page, "Other");
  await expect(other.locator(".grid .card")).toHaveCount(2);
  // same structure as a course section: head with h2, then a grid of cards
  await expect(other.locator(".section-head h2")).toHaveText("Other");
  await expect(inSection(page, "Main").locator(".section-head h2")).toHaveText("Main");
  // search keeps Other's recipes grouped the same way and sorted by name
  await page.locator("#q").fill("dish");
  expect(await heads(page)).toEqual(["Other"]);
  expect(await namesIn(page, "Other")).toEqual(["Ghost Dish", "Mystery Dish"]);
});

test("S-86.7 cards keep photo, course label, name, tags and average rating", async ({ page }) => {
  await stub(page);
  await page.goto(base + "/");
  const card = inSection(page, "Soup").locator(".card");
  await expect(card.locator("img")).toHaveAttribute("alt", "Tomato Soup");
  await expect(card.locator(".eyebrow")).toHaveText("Soup");
  await expect(card.getByRole("link", { name: "Tomato Soup" }).last()).toBeVisible();
  await expect(card.locator(".tags a")).toHaveText(["vegan", "quick"]);
  await expect(card.locator(".rating")).toHaveText("4.5 (2)");
  await expect(inSection(page, "Main").locator(".rating")).toHaveText("No ratings yet");
  // a tag still searches, and the results stay grouped
  await card.getByRole("link", { name: "vegan", exact: true }).tap();
  await expect(page.locator("#q")).toHaveValue("vegan");
  expect(await heads(page)).toEqual(["Soup"]);
});

test("S-86.7 a Member's card keeps their own rating or Want to try badge", async ({ page }) => {
  await signIn(page);
  await stub(page, { rated: [{ recipe_id: "r5", stars: 4 }], want: [{ recipe_id: "r4" }] });
  await page.goto(base + "/");
  await expect(inSection(page, "Main").locator(".rating.mine")).toHaveText("Your rating: 4.0");
  await expect(inSection(page, "Breakfast").locator(".badge")).toHaveText("Want to try");
});

test("S-86.8 Favorites shows its recipes in the same sections", async ({ page }) => {
  await signIn(page);
  await stub(page, { favs: [{ recipe_id: "r1" }, { recipe_id: "r2" }, { recipe_id: "r4" }, { recipe_id: "r6" }] });
  await page.goto(base + "/?favorites=1");
  await expect(page.locator("h1")).toHaveText("Your favorites.");
  await expect(page.locator(".course-section").first()).toBeVisible();
  expect(await heads(page)).toEqual(["Breakfast", "Dessert", "Other"]);
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie", "Zesty Cake"]);
  await expect(page.locator(".course-section .card")).toHaveCount(4);
});

test("S-86.9 Want to try and Rated show their recipes in the same sections", async ({ page }) => {
  await signIn(page);
  await stub(page, {
    want: [{ recipe_id: "r4" }, { recipe_id: "r2" }, { recipe_id: "r6" }],
    rated: [{ recipe_id: "r5", stars: 3 }, { recipe_id: "r1", stars: 5 }],
  });
  await page.goto(base + "/");
  await expect(page.locator(".course-section").first()).toBeVisible();
  await page.locator("#mine .chip", { hasText: "Want to try" }).tap();
  expect(await heads(page)).toEqual(["Breakfast", "Dessert", "Other"]);
  expect(await namesIn(page, "Dessert")).toEqual(["Apple Pie"]);
  await page.locator("#mine .chip", { hasText: "Rated" }).tap();
  expect(await heads(page)).toEqual(["Main", "Dessert"]);
  expect(await namesIn(page, "Dessert")).toEqual(["Zesty Cake"]);
});
