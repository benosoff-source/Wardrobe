import { webkit } from "playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4173/Wardrobe/";
const look = {
  schema: 1,
  updatedAt: "2026-11-30T22:00:00.000Z",
  looks: [
    {
      id: "look-morning",
      name: "Office",
      kind: "dated",
      date: "2026-12-01",
      profile: "ben",
      group: "work",
      trouserId: "black-herringbone",
      teeId: "tee-black",
      knitId: null,
      knitSkipped: true,
      fleeceId: null,
      fleeceSkipped: true,
      coatId: null,
      coatSkipped: true,
      hatId: null,
      hatSkipped: true,
      shoeId: "shoes-vivos",
      sockId: "sock-navy",
      createdAt: "2026-11-30T22:00:00.000Z",
      updatedAt: "2026-11-30T22:00:00.000Z",
    },
    {
      id: "look-weekend",
      name: "Weekend",
      kind: "kept",
      date: null,
      profile: "ben",
      group: "work",
      trouserId: "black-herringbone",
      teeId: "tee-white",
      knitId: null,
      knitSkipped: true,
      fleeceId: null,
      fleeceSkipped: true,
      coatId: null,
      coatSkipped: true,
      hatId: null,
      hatSkipped: true,
      shoeId: "shoes-vivos",
      sockId: "sock-navy",
      createdAt: "2026-11-29T22:00:00.000Z",
      updatedAt: "2026-11-29T22:00:00.000Z",
    },
  ],
};

const browser = await webkit.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true,
  serviceWorkers: "block",
});
const page = await context.newPage();
await page.addInitScript((stored) => {
  localStorage.setItem("life-looks", JSON.stringify(stored));
}, look);
await page.goto(base, { waitUntil: "networkidle" });
await page.waitForSelector("text=Saved outfits");
if (await page.locator("[data-screen=today]").count()) throw new Error("a stored day opened a today screen");
if (await page.getByRole("button", { name: "Today", exact: true }).count()) throw new Error("today is still in the header");
if (await page.getByRole("button", { name: "Tomorrow", exact: true }).count()) throw new Error("tomorrow is still in the header");
if (!(await page.getByText("Office").count())) throw new Error("dated outfit was dropped");
if (!(await page.getByText("Weekend").count())) throw new Error("saved outfit was dropped");
if (!(await page.getByText("Tue 1 Dec").count())) throw new Error("scheduled day was dropped");
await page.getByRole("button", { name: "Load Office, Tue 1 Dec" }).click();
await page.waitForSelector("text=Ready to wear");
if (!(await page.getByText("Navy M&S").count())) throw new Error("stored outfit lost its clothes");
console.log("stored outfits ok");
await context.close();
await browser.close();
