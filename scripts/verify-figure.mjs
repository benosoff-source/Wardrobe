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

async function pick(id) {
  const button = page.locator(`.tiles [data-item='${id}']`).first();
  await button.scrollIntoViewIfNeeded();
  await button.click();
  await page.waitForTimeout(200);
}

async function shot(file) {
  const figure = page.locator(".figure").first();
  await figure.scrollIntoViewIfNeeded();
  await figure.screenshot({ path: file });
}

async function expectLayers({ tee, knit, mid, coat }) {
  const figure = page.locator(".figure").first();
  const got = {
    tee: (await figure.getAttribute("data-tee")) ?? "",
    knit: (await figure.getAttribute("data-knit")) ?? "",
    mid: (await figure.getAttribute("data-mid")) ?? "",
    coat: (await figure.getAttribute("data-coat")) ?? "",
    trim: (await figure.getAttribute("data-trim")) ?? "",
  };
  const want = { tee, knit, mid, coat, trim: knit ? tee : "" };
  for (const key of Object.keys(want)) {
    if (got[key] !== want[key]) throw new Error(`${key} ${got[key]} expected ${want[key]}`);
  }
  for (const id of [mid, coat].filter(Boolean)) {
    if (!(await page.locator(`[data-open-item='${id}']`).count())) throw new Error(`${id} is not drawn open`);
  }
  if (!mid && !coat && (await page.locator("[data-open-item]").count())) {
    throw new Error("a closed outfit drew an open layer");
  }
}

await click(/Black herringbone/);
await click(/Blue tee/);
await click(/Orange jumper/);
await expectLayers({ tee: "tee-blue", knit: "knit-orange", mid: "", coat: "" });
await shot("/opt/cursor/artifacts/figure-blue-knit.png");

await pick("fleece-cream");
await expectLayers({ tee: "tee-blue", knit: "knit-orange", mid: "fleece-cream", coat: "" });
await shot("/opt/cursor/artifacts/figure-blue-knit-fleece.png");

await page.locator(".stepper").getByRole("button", { name: /Shoes/ }).click();
await pick("shoes-vivos");
await pick("sock-navy");
await page.locator(".stepper").getByRole("button", { name: /Outer/ }).click();
await pick("hat-black-beanie");
await expectLayers({ tee: "tee-blue", knit: "knit-orange", mid: "fleece-cream", coat: "" });
if (!(await page.locator("[data-shoe='vivo']").count())) throw new Error("Black Vivos were not drawn");
await shot("/opt/cursor/artifacts/figure-ben-look.png");

await pick("jacket-blouson");
await pick("coat-reiss");
await expectLayers({ tee: "tee-blue", knit: "knit-orange", mid: "jacket-blouson", coat: "coat-reiss" });
await shot("/opt/cursor/artifacts/figure-blouson-reiss.png");

await page.getByRole("button", { name: /Reset|Start again/ }).click();
await click(/Black herringbone/);
await pick("tee-white");
await pick("knit-oatmeal");
await pick("coat-reiss");
await expectLayers({ tee: "tee-white", knit: "knit-oatmeal", mid: "", coat: "coat-reiss" });
await shot("/opt/cursor/artifacts/figure-light-coat.png");

console.log("figure shots ok");
await browser.close();
