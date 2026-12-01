import { webkit } from "playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4174/Wardrobe/danielle/";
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

const text = await page.locator("body").innerText();
for (const banned of ["herringbone", "Percival", "Uniqlo", "Navy M&S", "life-data", "Black Vivos"]) {
  if (text.toLowerCase().includes(banned.toLowerCase())) {
    throw new Error(`Welcome shows Ben's data: ${banned}`);
  }
}
if (!(await page.getByRole("heading", { name: "Welcome" }).count())) throw new Error("Welcome heading missing");
await page.screenshot({ path: "/opt/cursor/artifacts/danielle-welcome.png", fullPage: true });

await page.getByRole("button", { name: "Try without an account" }).click();
await page.getByRole("button", { name: "Add clothes" }).click();
await page.getByRole("heading", { name: "Add your clothes" }).waitFor();
await page.screenshot({ path: "/opt/cursor/artifacts/danielle-add-clothes.png", fullPage: true });

await page.getByLabel("Name").fill("Red jumper");
await page.locator(".swatches button").nth(7).click();
await page.getByRole("button", { name: "Save" }).click();
await page.getByText("Saved.").waitFor();
await page.getByRole("button", { name: "Outfits" }).click();
await page.getByRole("button", { name: "Red jumper" }).click();
if (!(await page.locator(".figure").count())) throw new Error("Figure did not show");
const worn = await page.locator("body").innerText();
if (!worn.includes("Red jumper")) throw new Error("The new piece is not in the outfit");
for (const banned of ["herringbone", "Percival", "Uniqlo", "Navy M&S"]) {
  if (worn.toLowerCase().includes(banned.toLowerCase())) throw new Error(`Outfit shows Ben's data: ${banned}`);
}
await page.screenshot({ path: "/opt/cursor/artifacts/danielle-outfit.png", fullPage: true });

const keys = await page.evaluate(() => Object.keys(localStorage));
if (keys.some((key) => key.startsWith("life-") || key === "outfits-theme")) {
  throw new Error(`Danielle wrote Ben's storage keys: ${keys.join(",")}`);
}
if (!keys.some((key) => key.startsWith("danielle."))) throw new Error("Danielle storage prefix missing");

console.log("danielle fresh user ok");
await browser.close();
