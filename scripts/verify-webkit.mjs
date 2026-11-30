import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { webkit } from "playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4173/Wardrobe/";
const outDir = process.env.SHOTS ?? "/tmp/outfits-shots";
fs.mkdirSync(outDir, { recursive: true });

function lum(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function stats(buffer) {
  const png = PNG.sync.read(buffer);
  const values = [];
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i + 3] < 200) continue;
    values.push(lum(png.data[i], png.data[i + 1], png.data[i + 2]));
  }
  values.sort((a, b) => a - b);
  const at = (p) => values[Math.min(values.length - 1, Math.floor(values.length * p))];
  const bright = values.filter((v) => v > 0.82).length / values.length;
  return { p10: at(0.1), median: at(0.5), bright, n: values.length };
}

const failures = [];

function check(name, theme, got, expect) {
  const problems = [];
  if (expect.maxBright != null && got.bright > expect.maxBright) problems.push(`bright ${got.bright.toFixed(3)} > ${expect.maxBright}`);
  if (expect.maxMedian != null && got.median > expect.maxMedian) problems.push(`median ${got.median.toFixed(3)} > ${expect.maxMedian}`);
  if (expect.maxP10 != null && got.p10 > expect.maxP10) problems.push(`p10 ${got.p10.toFixed(3)} > ${expect.maxP10}`);
  if (expect.minMedian != null && got.median < expect.minMedian) problems.push(`median ${got.median.toFixed(3)} < ${expect.minMedian}`);
  const line = `${theme} ${name}: p10 ${got.p10.toFixed(3)} median ${got.median.toFixed(3)} bright ${got.bright.toFixed(3)}`;
  console.log(problems.length ? `FAIL ${line} (${problems.join("; ")})` : `ok   ${line}`);
  if (problems.length) failures.push(`${theme} ${name}: ${problems.join("; ")}`);
}

const DARK = {
  "black-herringbone": { maxBright: 0.08, maxMedian: 0.45, maxP10: 0.22 },
  "tee-black": { maxBright: 0.08, maxMedian: 0.4, maxP10: 0.2 },
  "uniqlo-wide-navy": { maxBright: 0.08, maxMedian: 0.45, maxP10: 0.28 },
  "coat-reiss": { maxBright: 0.12, maxMedian: 0.5, maxP10: 0.3 },
  "dark-brown-barrel-legs": { maxBright: 0.08, maxMedian: 0.5, maxP10: 0.42 },
  "shoes-brisbane": { maxBright: 0.1, maxMedian: 0.5, maxP10: 0.4 },
  "sock-ms-thick-black": { maxBright: 0.08, maxMedian: 0.5, maxP10: 0.25 },
  "sock-americano": { maxBright: 0.08, maxMedian: 0.5, maxP10: 0.25 },
  "tee-white": { minMedian: 0.8 },
};

async function shoot(page, name) {
  const file = path.join(outDir, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log("shot", file);
}

async function sample(page, theme) {
  const swatch = page.locator('[data-proof="black-herringbone"] .swatch');
  const computed = await swatch.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      background: style.backgroundColor,
      filter: style.filter,
      scheme: style.colorScheme,
    };
  });
  console.log(theme, "computed", computed);
  if (computed.filter && computed.filter !== "none") failures.push(`${theme} filter ${computed.filter}`);
  if (!/rgba?\(0,\s*0,\s*0,\s*0\)/.test(computed.background) && computed.background !== "transparent") {
    failures.push(`${theme} swatch background ${computed.background}`);
  }
  for (const [id, expect] of Object.entries(DARK)) {
    const svg = page.locator(`[data-proof="${id}"] .swatch svg`);
    const buffer = await svg.screenshot();
    check(id, theme, stats(buffer), expect);
  }
}

const browser = await webkit.launch();

async function run(theme, viewport, shots) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    colorScheme: theme,
    hasTouch: true,
    isMobile: viewport.width < 900,
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForSelector("text=Black herringbone");
  for (const shot of shots) await shoot(page, shot);
  await page.goto(`${base}?swatches=1`, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-proof='black-herringbone']");
  await sample(page, theme);
  await context.close();
}

await run("light", { width: 390, height: 844 }, ["iphone-light.png"]);
await run("dark", { width: 390, height: 844 }, ["iphone-dark.png"]);

const ipad = await browser.newContext({
  viewport: { width: 1180, height: 820 },
  deviceScaleFactor: 2,
  colorScheme: "light",
  hasTouch: true,
  serviceWorkers: "block",
});
const ipadPage = await ipad.newPage();
await ipadPage.goto(base, { waitUntil: "networkidle" });
await ipadPage.waitForSelector("text=So far");
await shoot(ipadPage, "ipad-light-landscape.png");
await ipadPage.getByRole("button", { name: /Off duty/ }).click();
await ipadPage.waitForSelector("text=Uniqlo wide sweats");
await shoot(ipadPage, "ipad-light-offduty.png");
await ipad.close();

const ipadDark = await browser.newContext({
  viewport: { width: 820, height: 1180 },
  deviceScaleFactor: 2,
  colorScheme: "dark",
  hasTouch: true,
  serviceWorkers: "block",
});
const ipadDarkPage = await ipadDark.newPage();
await ipadDarkPage.goto(base, { waitUntil: "networkidle" });
await ipadDarkPage.waitForSelector("text=So far");
await shoot(ipadDarkPage, "ipad-dark-portrait.png");
await ipadDark.close();

const flow = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  colorScheme: "light",
  hasTouch: true,
  isMobile: true,
  serviceWorkers: "block",
});
const flowPage = await flow.newPage();
await flowPage.goto(base, { waitUntil: "networkidle" });
const click = async (name) => {
  const button = flowPage.getByRole("button", { name }).first();
  await button.scrollIntoViewIfNeeded();
  await button.click();
  await flowPage.waitForTimeout(300);
};
await click(/Black herringbone/);
await click(/Black tee/);
await click(/Grey wool jumper/);
await flowPage.waitForSelector("text=Fleece, coat and hat");
await flowPage.getByRole("button", { name: "None today" }).first().click();
await click(/Black Barbour/);
await click(/Black beanie/);
await flowPage.waitForSelector("text=Shoes and socks");
await shoot(flowPage, "iphone-light-shoes.png");
await flowPage.getByRole("heading", { name: "Socks", exact: true }).scrollIntoViewIfNeeded();
await flowPage.waitForTimeout(200);
await shoot(flowPage, "iphone-light-socks.png");
await click(/Black Vivos/);
await click(/Americano/);
await flowPage.waitForSelector("text=Ready to wear");
await flowPage.waitForTimeout(900);
await shoot(flowPage, "iphone-light-outfit.png");
await flowPage.getByRole("button", { name: "Colours" }).click();
await flowPage.waitForSelector("text=The 60%");
await shoot(flowPage, "iphone-light-colours.png");
await flow.close();

async function exerciseEditing(width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: "light",
    hasTouch: true,
    isMobile: width < 900,
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const fail = (message) => {
    throw new Error(`${width}x${height}: ${message}`);
  };
  await page.goto(base, { waitUntil: "networkidle" });
  const click = async (name) => {
    const button = page.getByRole("button", { name }).first();
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await page.waitForTimeout(200);
  };
  await click(/Black herringbone/);
  await click(/Black tee/);
  await click(/Grey wool jumper/);
  await page.waitForSelector("text=Fleece, coat and hat");
  const summary = width >= 740 ? page.locator(".rail") : page.locator(".chips");
  await summary.getByRole("button", { name: /Black tee/ }).click();
  await page.waitForSelector("text=Top and knit");
  await click(/Blue tee/);
  const backToFleece = page.getByRole("button", { name: "Back to where I was" });
  if (await backToFleece.isDisabled()) fail("continue control was disabled");
  await backToFleece.click();
  await page.waitForSelector("text=Fleece, coat and hat");
  if (!(await summary.getByRole("button", { name: /Grey wool jumper/ }).count())) {
    fail("knit was cleared after a compatible tee change");
  }

  await summary.getByRole("button", { name: /Black herringbone/ }).click();
  await page.waitForSelector("text=Choose trousers", { state: "detached" }).catch(() => {});
  await click(/Dark green cords/);
  const onward = page.getByRole("button", { name: /Back to where I was|Continue/ });
  await onward.click();
  await page.waitForSelector("text=Fleece, coat and hat");

  await summary.getByRole("button", { name: /Grey wool jumper/ }).click();
  await click(/Black cardigan/);
  await page.getByRole("button", { name: "Back to where I was" }).click();
  await page.waitForSelector("text=Fleece, coat and hat");

  await page.getByRole("button", { name: "None today" }).first().click();
  await click(/Black Barbour/);
  await click(/Black beanie/);
  await page.waitForSelector("text=Shoes and socks");
  await summary.getByRole("button", { name: /Black Barbour/ }).click();
  await page.waitForSelector("text=Fleece, coat and hat");
  await click(/Navy Reiss coat/);
  await page.getByRole("button", { name: "Back to where I was" }).click();
  await page.waitForSelector("text=Shoes and socks");
  if (!(await summary.getByRole("button", { name: /Navy Reiss/ }).count())) {
    fail("coat edit did not stick");
  }
  console.log(`editing ok ${width}x${height}`);
  await context.close();
}

await exerciseEditing(1180, 820);
await exerciseEditing(390, 844);

await browser.close();

if (failures.length) {
  console.error("\nPixel checks failed:");
  for (const failure of failures) console.error(" -", failure);
  process.exit(1);
}
console.log("\nWebKit checks passed");
