import { webkit } from "playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4173/Wardrobe/";
const browser = await webkit.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
  serviceWorkers: "block",
});
const page = await context.newPage();
await page.goto(base, { waitUntil: "networkidle" });

async function click(name) {
  const button = page.getByRole("button", { name }).first();
  await button.scrollIntoViewIfNeeded();
  await button.click();
  await page.waitForTimeout(200);
}

async function shot(file) {
  const figure = page.locator(".figure").first();
  await figure.scrollIntoViewIfNeeded();
  await figure.screenshot({ path: file });
}

async function expectBody(id, trim) {
  const figure = page.locator(".figure").first();
  const body = await figure.getAttribute("data-body");
  const shown = await figure.getAttribute("data-trim");
  if (body !== id) throw new Error(`body ${body} expected ${id}`);
  if ((shown ?? "") !== trim) throw new Error(`trim ${shown} expected ${trim}`);
}

await click(/Black herringbone/);
await click(/Cream Percival/);
await click(/Orange jumper/);
await page.locator(".stepper").getByRole("button", { name: /Shoes/ }).click();
await click(/Black Vivos/);
await page.locator("[data-item='sock-navy']").click();
await page.waitForSelector(".figure");
await expectBody("knit-orange", "tee-cream");
await shot("/opt/cursor/artifacts/figure-tee-knit.png");

await page.getByRole("button", { name: /Reset|Start again/ }).click();
await click(/Black herringbone/);
await click(/Cream Percival/);
await expectBody("tee-cream", "");
if (!(await page.locator("[data-arms=skin]").count())) throw new Error("tee-only arms are not skin");
await shot("/opt/cursor/artifacts/figure-tee-only.png");

await click(/Orange jumper/);
await page.locator("[data-item='jacket-blouson']").click();
await expectBody("jacket-blouson", "knit-orange");
await shot("/opt/cursor/artifacts/figure-knit-blouson.png");

await page.locator(".stepper").getByRole("button", { name: /Shoes/ }).click();
await click(/Brown boots/);
await page.locator("[data-item='sock-navy']").click();
if ((await page.locator(".figure").first().getAttribute("data-body")) !== "jacket-blouson") {
  throw new Error("boots shot lost the blouson");
}
await shot("/opt/cursor/artifacts/figure-boots.png");
await page.locator(".stepper").getByRole("button", { name: /Shoes/ }).click();
await page.locator("[data-item='shoes-galaxy']").click();
await shot("/opt/cursor/artifacts/figure-trainers.png");
await page.locator("[data-item='shoes-brisbane']").click();
await shot("/opt/cursor/artifacts/figure-loafers.png");

console.log("figure shots ok");
await browser.close();
