import fs from "node:fs";
import { webkit } from "playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4173/Wardrobe/";
const browser = await webkit.launch();
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization,accept,content-type,x-github-api-version",
  "access-control-allow-methods": "GET,PUT,DELETE,OPTIONS",
};

async function install(page) {
  const files = new Map();
  await page.route("https://api.github.com/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname.replace(/^\/repos\/benosoff-source\/life-data\/contents\/?/, ""));
    if (request.method() === "GET") {
      const exact = files.get(path);
      if (!exact) {
        await route.fulfill({ status: 404, headers: cors, contentType: "application/json", body: "{}" });
        return;
      }
      await route.fulfill({
        status: 200,
        headers: cors,
        contentType: "application/json",
        body: JSON.stringify({ path, sha: exact.sha, encoding: "base64", content: Buffer.from(exact.text).toString("base64") }),
      });
      return;
    }
    if (request.method() === "PUT") {
      const body = JSON.parse(request.postData() || "{}");
      const text = Buffer.from(body.content, "base64").toString("utf8");
      const sha = `sha-${files.size + 1}`;
      files.set(path, { sha, text });
      await route.fulfill({ status: 201, headers: cors, contentType: "application/json", body: JSON.stringify({ content: { sha, path } }) });
      return;
    }
    await route.fulfill({ status: 404, headers: cors, body: "{}" });
  });
  return files;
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
  await page.addInitScript(() => localStorage.setItem("life-github-token", "github_pat_test_device_only"));
  const files = await install(page);
  files.set("calendar.json", {
    sha: "calendar",
    text: JSON.stringify([{ date: "2026-12-20", title: "Office", start: "09:00", end: "17:30", kind: "work" }]),
  });
  const fail = async (message) => {
    const text = await page.locator("body").innerText();
    throw new Error(`${width}x${height}: ${message}\n${text.slice(0, 700)}`);
  };
  const click = async (name) => {
    const button = page.getByRole("button", { name }).first();
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await page.waitForTimeout(160);
  };
  await page.goto(base, { waitUntil: "networkidle" });
  await click(/Black herringbone/);
  await click(/Black tee/);
  await page.locator(".none-today").first().click();
  await page.waitForTimeout(200);
  const nones = page.locator(".none-today");
  await nones.nth(0).click();
  await nones.nth(1).click();
  await nones.nth(2).click();
  await page.waitForTimeout(200);
  await click(/Black Vivos/);
  await page.locator("[data-item='sock-navy']").click();
  await page.waitForSelector("text=Ready to wear");
  if (!(await page.getByText("Navy M&S").count())) await fail("sock card is not Navy M&S");
  if (await page.getByText("fine-rib").count()) await fail("a sock name still invents fine-rib");
  if (!(await page.getByText("No coat.").count())) await fail("skipped coat line is not capitalised");
  const shape = await page.locator("[data-figure]").first().getAttribute("data-figure");
  if (shape !== "slim") await fail(`expected slim trousers, saw ${shape}`);
  const fills = await page.locator("[data-figure] path").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("fill")).filter(Boolean));
  if (!fills.includes("#111111")) await fail("figure is missing the black cloth");

  await page.getByRole("button", { name: "Save this outfit" }).click();
  await page.getByLabel("Name").fill("Tuesday");
  await page.getByRole("button", { name: "Save outfit", exact: true }).click();
  await page.getByRole("button", { name: "Actions for Tuesday" }).click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  if (!(await page.getByText("Copy of Tuesday").count())) await fail("duplicate was not kept");
  await page.getByRole("button", { name: "Actions for Copy of Tuesday" }).click();
  await page.getByRole("button", { name: "Delete" }).click();

  if (await page.getByRole("button", { name: "Today", exact: true }).count()) await fail("today scheduling is still in the header");
  if (await page.getByRole("button", { name: "Tomorrow", exact: true }).count()) await fail("tomorrow scheduling is still in the header");
  await page.getByRole("button", { name: "Save this outfit" }).click();
  await page.getByLabel("Name").fill("Friday");
  await page.getByRole("button", { name: "Save outfit", exact: true }).click();
  await page.getByRole("button", { name: "Actions for Friday" }).click();
  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  await page.getByRole("textbox", { name: "Day", exact: true }).fill("2026-12-18");
  await page.getByRole("button", { name: "Set day", exact: true }).click();
  if (!(await page.getByText("Fri 18 Dec").count())) await fail("scheduled day was not shown on the outfit");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add to calendar" }).click();
  const ics = fs.readFileSync(await (await downloadPromise).path(), "utf8").replace(/\r\n /g, "");
  if (!ics.includes("TZID:Europe/London") || !ics.includes("T070000") || !ics.includes("20261218")) await fail(`bad calendar file: ${ics.slice(0, 300)}`);
  await page.getByRole("button", { name: "Change day", exact: true }).click();
  await page.getByRole("textbox", { name: "Day", exact: true }).fill("2026-12-20");
  await page.getByRole("button", { name: "Set day", exact: true }).click();
  if (!(await page.getByText("Sun 20 Dec").count())) await fail("changed day was not shown");
  if (await page.getByText("Fri 18 Dec").count()) await fail("the previous day is still shown");
  await page.getByRole("button", { name: "Diary" }).click();
  const day = () => page.getByRole("button", { name: "2026-12-20", exact: true });
  for (let i = 0; i < 3 && !(await day().count()); i += 1) {
    await page.getByRole("button", { name: "Next month" }).click();
  }
  await day().click();
  if (!(await page.getByRole("button", { name: /Friday/ }).count())) await fail("diary day did not list the look");
  if (!(await page.getByText("Work day").count())) await fail("diary nudge was missing");
  await page.getByRole("button", { name: "Remove day" }).click();
  if (await page.getByText("Sun 20 Dec").count()) await fail("removed day is still shown");
  if (await page.getByRole("button", { name: "Remove day" }).count()) await fail("remove day stayed after the day was cleared");
  if (!(await page.getByRole("button", { name: "Schedule", exact: true }).count())) await fail("schedule was not offered again");
  const stored = JSON.parse(files.get("looks.json").text);
  const friday = stored.looks.find((item) => item.name === "Friday");
  if (!friday || friday.date !== null || friday.kind !== "kept" || friday.trouserId !== "black-herringbone") {
    await fail(`saved outfit lost its clothes or day: ${JSON.stringify(friday)}`);
  }
  if (!files.has("looks.json")) await fail("looks were not written for sync");

  console.log("looks ok", width, height);
  await context.close();
}

await run(390, 844);
await run(1180, 820);
await browser.close();
console.log("looks webkit passed");
