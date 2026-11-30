import { webkit } from "playwright";

const base = process.env.BASE_URL ?? "http://127.0.0.1:4173/Wardrobe/";
const look = {
  schema: 1,
  updatedAt: "2026-11-30T22:00:00.000Z",
  looks: [
    {
      id: "look-morning",
      name: "Tomorrow morning",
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
  ],
};

const browser = await webkit.launch();

async function open(time) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date(time) });
  await page.addInitScript((stored) => {
    localStorage.setItem("life-looks", JSON.stringify(stored));
  }, look);
  await page.goto(base, { waitUntil: "networkidle" });
  return { context, page };
}

const night = await open("2026-11-30T22:30:00Z");
await night.page.waitForSelector("text=Black herringbone");
if (await night.page.locator("[data-screen=today]").count()) {
  throw new Error("tonight already showed tomorrow's outfit");
}
await night.page.clock.setSystemTime(new Date("2026-12-01T07:00:00Z"));
await night.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
await night.page.waitForSelector("[data-screen=today]");
await night.page.waitForSelector("text=Tomorrow morning");
if (!(await night.page.locator("[data-figure]").count())) throw new Error("today screen has no figure");
if (!(await night.page.locator("[data-shoe=vivo]").count())) throw new Error("vivos are not drawn as a shoe");
if (!(await night.page.getByText("Navy M&S").count())) throw new Error("today screen missed the sock");
await night.page.getByRole("button", { name: "Change it" }).click();
await night.page.waitForSelector("text=Ready to wear");
if (await night.page.locator("[data-screen=today]").count()) throw new Error("change it stayed on the today screen");
await night.context.close();

const morning = await open("2026-12-01T07:30:00Z");
await morning.page.waitForSelector("[data-screen=today]");
await morning.page.getByRole("button", { name: "Start fresh" }).click();
await morning.page.waitForSelector("text=Trousers");
if (await morning.page.locator("[data-screen=today]").count()) throw new Error("start fresh kept today's outfit");
await morning.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
await morning.page.waitForTimeout(300);
if (await morning.page.locator("[data-screen=today]").count()) throw new Error("same morning brought the outfit back");
await morning.page.clock.setSystemTime(new Date("2026-12-02T08:00:00Z"));
await morning.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
await morning.page.waitForTimeout(300);
if (await morning.page.locator("[data-screen=today]").count()) throw new Error("a day with no look opened today's outfit");

console.log("today outfit ok");
await morning.context.close();
await browser.close();
