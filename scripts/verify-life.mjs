import fs from "node:fs";
import { webkit } from "playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4173/Wardrobe/";
const browser = await webkit.launch();
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization,accept,content-type,x-github-api-version",
  "access-control-allow-methods": "GET,PUT,DELETE,OPTIONS",
};

function install(page) {
  const files = new Map();
  return page.route("https://api.github.com/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname.replace(/^\/repos\/benosoff-source\/life-data\/contents\/?/, ""));
    const auth = request.headers().authorization ?? "";
    if (!auth.startsWith("Bearer ") || auth.length < 12) {
      await route.fulfill({ status: 401, headers: cors, contentType: "application/json", body: JSON.stringify({ message: "bad" }) });
      return;
    }
    if (request.method() === "GET") {
      const exact = files.get(path);
      const children = [...files.keys()].filter((key) => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes("/"));
      if (!exact && children.length > 0) {
        await route.fulfill({
          status: 200,
          headers: cors,
          contentType: "application/json",
          body: JSON.stringify(children.map((key) => ({ path: key, type: "file", sha: files.get(key).sha }))),
        });
        return;
      }
      if (!exact) {
        await route.fulfill({ status: 404, headers: cors, contentType: "application/json", body: "{}" });
        return;
      }
      await route.fulfill({
        status: 200,
        headers: cors,
        contentType: "application/json",
        body: JSON.stringify({
          path,
          sha: exact.sha,
          encoding: "base64",
          content: Buffer.from(exact.text).toString("base64"),
        }),
      });
      return;
    }
    if (request.method() === "PUT") {
      const body = JSON.parse(request.postData() || "{}");
      const existing = files.get(path);
      if (existing && body.sha && body.sha !== existing.sha) {
        await route.fulfill({ status: 409, headers: cors, contentType: "application/json", body: JSON.stringify({ message: "conflict" }) });
        return;
      }
      const text = Buffer.from(body.content, "base64").toString("utf8");
      const sha = `sha-${files.size + 1}`;
      files.set(path, { sha, text });
      await route.fulfill({
        status: 201,
        headers: cors,
        contentType: "application/json",
        body: JSON.stringify({ content: { sha, path } }),
      });
      return;
    }
    await route.fulfill({ status: 404, headers: cors, body: "{}" });
  });
}

async function run(width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: "light",
    hasTouch: true,
    isMobile: width < 900,
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  await install(page);
  const fail = async (message) => {
    const text = await page.locator("body").innerText();
    throw new Error(`${width}x${height}: ${message}\n${text.slice(0, 500)}`);
  };
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForSelector("text=Black herringbone");
  await page.getByRole("button", { name: "Colours" }).click();
  await page.waitForSelector("text=The 60%");
  await page.getByRole("button", { name: "Build" }).click();

  await page.getByRole("button", { name: "Recipes" }).click();
  await page.waitForSelector("text=The kitchen is quiet");
  await page.getByRole("button", { name: "Budget" }).click();
  await page.waitForSelector("text=Coming soon");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.waitForSelector("text=Fine-grained tokens");
  if (!(await page.getByText("Contents, read and write").count())) await fail("token guide missing Contents permission");
  const secret = "github_pat_test_device_only";
  await page.getByLabel("Fine-grained token").fill(secret);
  await page.getByRole("button", { name: "Save on this phone" }).click();
  await page.waitForTimeout(400);
  if ((await page.locator("body").innerText()).includes(secret)) await fail("token was left on screen");

  await page.getByRole("button", { name: "Recipes" }).click();
  await page.getByRole("button", { name: "New recipe" }).click();
  await page.getByLabel("Name").fill("Toast");
  await page.getByLabel("Quantity").fill("1");
  await page.getByLabel("Ingredient").fill("bread");
  await page.getByLabel("Step 1").fill("Toast it for 2 minutes.");
  await page.getByRole("button", { name: "Save recipe" }).click();
  await page.waitForSelector("text=Toast it for 2 minutes.");
  await page.getByRole("button", { name: "More servings" }).click();
  if (!(await page.getByText("3 servings").count())) await fail("servings did not scale");
  await page.getByRole("button", { name: "Cook" }).click();
  await page.waitForSelector("text=Step 1 of 1");
  await page.getByRole("button", { name: "2 minutes" }).click();
  await page.waitForTimeout(1100);
  const timer = await page.locator(".timer").innerText();
  if (!/1:5|0:5|Done/.test(timer)) await fail(`timer did not run: ${timer}`);
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Parties" }).click();
  await page.getByLabel("Name").fill("Sunday lunch");
  await page.locator("input[type=date]").fill("2026-11-30");
  await page.getByRole("checkbox", { name: "Toast" }).check();
  await page.getByRole("button", { name: "Build the schedule" }).click();
  await page.waitForSelector("text=Sunday lunch");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add all days" }).click();
  const download = await downloadPromise;
  const ics = fs.readFileSync(await download.path(), "utf8").replace(/\r\n /g, "");
  if (!ics.includes("TZID:Europe/London")) await fail("calendar file is not London time");
  if (!ics.includes("Toast it for 2 minutes")) await fail("calendar file missed the task");
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await page.getByRole("button", { name: "2026-11-30" }).click();
  await page.waitForSelector("text=Sunday lunch");
  if (!(await page.getByText("Toast it for 2 minutes").count())) await fail("the day did not open its tasks");

  await page.getByRole("button", { name: "Grace", exact: true }).click();
  await page.getByRole("button", { name: "Outfits" }).click();
  await page.waitForSelector("text=Grace's wardrobe is empty");
  if (await page.getByRole("button", { name: /Black herringbone/ }).count()) await fail("Grace can see Ben's clothes");
  await page.getByRole("button", { name: "Ben", exact: true }).click();
  await page.waitForSelector("text=Black herringbone");

  console.log("life ok", width, height);
  await context.close();
}

await run(390, 844);
await run(1180, 820);
await browser.close();
console.log("life webkit passed");
