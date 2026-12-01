import { zipSync, gzipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { eventsForParty, icsDocument, monthMatrix } from "./calendar";
import { parseDiary } from "./looks";
import {
  blankRecipe,
  draftFromPage,
  draftFromYouTube,
  expandImportFiles,
  importPaprika,
  importPaprikaHtml,
  normaliseKey,
  readRecipePage,
  recipeFromText,
  recipesFromHtml,
} from "./importRecipe";
import { formatMeasure, parseIngredientLine, tidyMeasure, timersIn } from "./measure";
import { mergeDoc } from "./merge";
import { buildSchedule, mergeIngredients, shopFromPlan } from "./plan";
import { type MealPlan } from "./types";

describe("measures", () => {
  it("parses counts and metric units", () => {
    const onions = parseIngredientLine("2 onions");
    expect(onions.quantity).toBe(2);
    expect(onions.unit).toBe("");
    expect(onions.item).toBe("onions");
    const tomatoes = parseIngredientLine("200 g tomatoes");
    expect(tomatoes.quantity).toBe(200);
    expect(tomatoes.unit).toBe("g");
    expect(tomatoes.aisle).toBe("Produce");
    const salt = parseIngredientLine("1/2 tsp salt");
    expect(salt.quantity).toBe(0.5);
    expect(salt.unit).toBe("tsp");
  });

  it("scales into kilograms", () => {
    const scaled = tidyMeasure(600, "g", 2);
    expect(scaled).toEqual({ quantity: 1.2, unit: "kg" });
    expect(formatMeasure(scaled.quantity, scaled.unit)).toBe("1.2 kg");
  });

  it("finds a timer in a step", () => {
    expect(timersIn("Toast it for 2 minutes, then rest.").map((timer) => timer.seconds)).toEqual([120]);
  });
});

describe("imports", () => {
  it("reads schema.org JSON-LD", () => {
    const html = `<script type="application/ld+json">{"@type":"Recipe","name":"Toast","recipeYield":"2","recipeIngredient":["1 slice bread"],"recipeInstructions":[{"@type":"HowToStep","text":"Toast it for 2 minutes."}]}</script>`;
    const [recipe] = recipesFromHtml(html);
    expect(recipe.name).toBe("Toast");
    expect(recipe.steps[0]?.text).toBe("Toast it for 2 minutes.");
    expect(recipe.ingredients[0]?.item).toContain("bread");
  });

  it("unzips a paprika archive and skips a duplicate", () => {
    const raw = {
      name: "Toast",
      ingredients: "1 slice bread",
      directions: "Toast it for 2 minutes.",
      servings: "1",
      categories: ["Breakfast"],
      rating: 4,
      source_url: "https://example.com/toast",
      photo_data: "aGVsbG8=",
    };
    const gzipped = gzipSync(strToU8(JSON.stringify(raw)));
    const archive = zipSync({ "toast.paprikarecipe": gzipped });
    const existing = blankRecipe("Other");
    const first = importPaprika(archive, [existing]);
    expect(first.imported).toHaveLength(1);
    expect(first.photos).toHaveLength(1);
    expect(first.imported[0]?.categories).toEqual(["Breakfast"]);
    const again = importPaprika(archive, first.imported);
    expect(again.skipped).toBe(1);
    expect(again.imported).toHaveLength(0);
    expect(normaliseKey("Toast", "https://example.com/toast")).toBe(normaliseKey(" toast ", "https://example.com/toast"));
  });

  it("reads a Paprika HTML export, keeps sections, and attaches a photo from the zip", () => {
    const html = `<div class="recipe" itemscope itemtype="http://schema.org/Recipe">
      <h1 class="name" itemprop="name">Baked Buffalo Custard Tart</h1>
      <p class="categories"><span itemprop="recipeCategory">Dessert</span></p>
      <div class="metadata"></div>
      <div class="infobox">
        <p>Prep Time: <span itemprop="prepTime">55 min</span></p>
        <p>Cook Time: <span itemprop="cookTime">25 min</span></p>
        <p>Total Time: <span itemprop="totalTime">1 hr 20 min</span></p>
        <p>Difficulty: <span itemprop="difficulty">Medium</span></p>
        <p>Servings: <span itemprop="recipeYield">4-6</span></p>
        <p>Source: <span itemprop="author">Mark Sargeant</span></p>
        <p>Web: <a itemprop="url" href="https://example.com/tart">example</a></p>
      </div>
      <div class="rating" itemprop="aggregateRating" itemscope><span itemprop="ratingValue">4</span></div>
      <div class="photobox"><img class="photo" itemprop="image" src="Images/abc/abc.jpg" alt=""></div>
      <div class="ingredientsbox"><div class="ingredients text">
        <h3 class="subhead">For the pastry</h3>
        <p class="line" itemprop="recipeIngredient">150 g plain flour</p>
        <p class="line" itemprop="recipeIngredient">80 g butter</p>
        <p class="line">For the filling:</p>
        <p class="line" itemprop="recipeIngredient">3 large eggs</p>
      </div></div>
      <div class="directionsbox"><div class="directions text">
        <p itemprop="recipeInstructions">Heat the oven to 180°C.</p>
        <p itemprop="recipeInstructions">Bake for 25 minutes.</p>
      </div></div>
      <div class="notesbox"><h2>Notes</h2><div class="notes text">Best eaten warm.</div></div>
      <div class="nutritionbox"><h2>Nutrition</h2><div class="nutrition text">420 kcal</div></div>
    </div>`;
    const photo = strToU8("jpeg-bytes");
    const archive = zipSync({
      "Export/Tart.html": strToU8(html),
      "Export/Images/abc/abc.jpg": photo,
    });
    const files = expandImportFiles("paprika.zip", archive);
    const result = importPaprikaHtml(files, []);
    expect(result.imported).toHaveLength(1);
    expect(result.skipped).toBe(0);
    expect(result.photos).toHaveLength(1);
    const recipe = result.imported[0];
    expect(recipe?.name).toBe("Baked Buffalo Custard Tart");
    expect(recipe?.categories).toEqual(["Dessert"]);
    expect(recipe?.prepMinutes).toBe(55);
    expect(recipe?.cookMinutes).toBe(25);
    expect(recipe?.servings).toBe(4);
    expect(recipe?.rating).toBe(4);
    expect(recipe?.sourceUrl).toBe("https://example.com/tart");
    expect(recipe?.notes).toContain("Best eaten warm.");
    expect(recipe?.notes).toContain("Source: Mark Sargeant");
    expect(recipe?.notes).toContain("Difficulty: Medium");
    expect(recipe?.notes).toContain("Total time: 1 hr 20 min");
    expect(recipe?.notes).toContain("Nutrition: 420 kcal");
    expect(recipe?.ingredients.map((item) => item.item)).toEqual(["For the pastry:", "plain flour", "butter", "For the filling:", "large eggs"]);
    expect(recipe?.ingredients[0]?.quantity).toBeNull();
    expect(recipe?.ingredients[1]?.quantity).toBe(150);
    expect(recipe?.ingredients[1]?.unit).toBe("g");
    expect(recipe?.steps.map((step) => step.text)).toEqual(["Heat the oven to 180°C.", "Bake for 25 minutes."]);
    expect(result.photos[0]?.dataUrl.startsWith("data:image/jpeg;base64,")).toBe(true);
    const again = importPaprikaHtml(files, result.imported);
    expect(again.skipped).toBe(1);
    expect(again.imported).toHaveLength(0);
    const loose = importPaprikaHtml([{ name: "Tart.html", bytes: strToU8(html) }], []);
    expect(loose.photos).toHaveLength(0);
    const beside = importPaprikaHtml(
      [
        { name: "Tart.html", bytes: strToU8(html) },
        { name: "abc.jpg", bytes: photo },
      ],
      [],
    );
    expect(beside.photos).toHaveLength(1);
  });

  it("splits a made-up recipe text into ingredients and steps", () => {
    const recipe = recipeFromText(`Lemon tart

Ingredients
150 g plain flour
80 g butter
For the filling:
3 eggs

Method
Heat the oven to 180°C.
Bake for 25 minutes.

Notes
Best warm.
Serves 6
Prep: 20 min`);
    expect(recipe?.name).toBe("Lemon tart");
    expect(recipe?.ingredients.map((item) => item.item)).toEqual(["plain flour", "butter", "For the filling:", "eggs"]);
    expect(recipe?.steps.map((step) => step.text)).toEqual(["Heat the oven to 180°C.", "Bake for 25 minutes."]);
    expect(recipe?.notes).toBe("Best warm.");
    expect(recipe?.servings).toBe(6);
    expect(recipe?.prepMinutes).toBe(20);
  });

  it("reads schema.org JSON-LD from a made-up page and keeps the page as the source", () => {
    const html = `<script type="application/ld+json">{"@type":"Recipe","name":"Orange cordial","recipeYield":"4","image":"https://example.com/cordial.jpg","recipeIngredient":["2 oranges","50 g sugar"],"recipeInstructions":["Simmer for 10 minutes."]}</script>`;
    const recipe = draftFromPage(html, "https://example.com/cordial");
    expect(recipe?.name).toBe("Orange cordial");
    expect(recipe?.sourceUrl).toBe("https://example.com/cordial");
    expect(recipe?.imageUrl).toBe("https://example.com/cordial.jpg");
    expect(recipe?.ingredients).toHaveLength(2);
    expect(recipe?.steps[0]?.text).toBe("Simmer for 10 minutes.");
  });

  it("builds a video draft from the title, thumbnail and description", async () => {
    const description = `Ingredients\n2 slices bread\nButter\n\nMethod\nToast it for 2 minutes.`;
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const href = String(input);
      if (href.includes("oembed")) {
        return new Response(JSON.stringify({ title: "Perfect toast", thumbnail_url: "https://img.example/toast.jpg" }));
      }
      if (href.startsWith("https://www.youtube.com/watch")) return new Response("", { status: 403 });
      if (href.startsWith("https://r.jina.ai/") && href.includes("X") === false) {
        return new Response(description);
      }
      return new Response("", { status: 404 });
    }) as typeof fetch;
    const recipe = await draftFromYouTube("https://www.youtube.com/watch?v=abcdefghijk", fetchImpl);
    expect(recipe.name).toBe("Perfect toast");
    expect(recipe.sourceUrl).toBe("https://www.youtube.com/watch?v=abcdefghijk");
    expect(recipe.imageUrl).toBe("https://img.example/toast.jpg");
    expect(recipe.ingredients.map((item) => item.item)).toContain("slices bread");
    expect(recipe.steps[0]?.text).toBe("Toast it for 2 minutes.");
  });

  it("tries the page itself, then the backup reader", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const href = String(input);
      calls.push(href);
      if (href === "https://recipes.example/tart") return new Response("", { status: 403 });
      if (href.startsWith("https://r.jina.ai/")) return new Response("<p>Lemon tart</p>");
      return new Response("", { status: 404 });
    }) as typeof fetch;
    const text = await readRecipePage("https://recipes.example/tart", fetchImpl);
    expect(text).toContain("Lemon tart");
    expect(calls[0]).toBe("https://recipes.example/tart");
    expect(calls.some((url) => url.startsWith("https://r.jina.ai/"))).toBe(true);
    const blocked = (async () => new Response("", { status: 500 })) as typeof fetch;
    await expect(readRecipePage("https://recipes.example/tart", blocked)).rejects.toThrow(/backup reader failed/);
  });
});

describe("plans", () => {
  it("puts a brine the day before three days out and works back from serving", () => {
    const recipe = blankRecipe("Chicken");
    recipe.steps = [
      { id: "a", text: "Brine the chicken overnight." },
      { id: "b", text: "Roast for 60 minutes." },
    ];
    const tasks = buildSchedule([recipe], "19:30");
    const brine = tasks.find((task) => task.text.includes("Brine"));
    const roast = tasks.find((task) => task.text.includes("Roast"));
    expect(brine?.dayOffset).toBe(-3);
    expect(roast?.dayOffset).toBe(0);
    expect(roast?.time).toBe("18:30");
  });

  it("uses an explicit make-ahead hint", () => {
    const recipe = blankRecipe("Dough");
    recipe.makeAhead = [{ id: "m", dayOffset: -2, text: "Mix the dough" }];
    recipe.steps = [{ id: "s", text: "Bake for 20 minutes." }];
    const tasks = buildSchedule([recipe], "13:00");
    expect(tasks.some((task) => task.dayOffset === -2 && task.text.includes("Mix the dough"))).toBe(true);
    expect(tasks.some((task) => task.dayOffset === 0 && task.text.includes("Bake"))).toBe(true);
  });

  it("merges the same ingredient and keeps a tick", () => {
    const tomato = parseIngredientLine("200 g tomatoes");
    const more = parseIngredientLine("300 g tomatoes");
    const items = mergeIngredients(
      [
        { title: "Salad", ingredients: [tomato], factor: 1 },
        { title: "Sauce", ingredients: [more], factor: 1 },
      ],
      [{ id: "old", item: "tomatoes", quantity: 1, unit: "g", aisle: "Produce", checked: true, from: [] }],
    );
    expect(items).toHaveLength(1);
    expect(items[0]?.quantity).toBe(500);
    expect(items[0]?.checked).toBe(true);
    expect(items[0]?.from).toEqual(["Salad", "Sauce"]);
  });

  it("builds a shopping list from the week", () => {
    const recipe = blankRecipe("Toast");
    recipe.ingredients = [parseIngredientLine("2 slices bread")];
    const plan: MealPlan = { schema: 1, weekOf: "2026-11-30", days: { "2026-11-30": { dinner: recipe.id } } };
    const items = shopFromPlan(plan, [recipe]);
    expect(items.map((item) => item.item)).toContain("slices bread");
  });
});

describe("calendar", () => {
  it("builds a London calendar file for the party and the prep day", () => {
    const recipe = blankRecipe("Chicken");
    recipe.makeAhead = [{ id: "m", dayOffset: -2, text: "Make the stock" }];
    recipe.steps = [{ id: "s", text: "Roast for 60 minutes." }];
    const tasks = buildSchedule([recipe], "19:30");
    const events = eventsForParty({
      schema: 1,
      id: "sunday-lunch",
      name: "Sunday lunch",
      date: "2026-12-20",
      serveTime: "19:30",
      guests: ["Grace"],
      menu: [],
      notes: "",
      tasks,
      shopping: [],
      createdAt: "",
      updatedAt: "",
    });
    expect(events.map((event) => event.date).sort()).toEqual(["2026-12-18", "2026-12-20"]);
    const ics = icsDocument(events).replace(/\r\n /g, "");
    expect(ics).toContain("TZID:Europe/London");
    expect(ics).toContain("DTSTART;TZID=Europe/London:20261220T");
    expect(ics).toContain("Make the stock");
    expect(ics).toContain("Roast for 60 minutes.");
    expect(monthMatrix(2026, 11)[0]).toHaveLength(7);
    const morning = icsDocument([
      { uid: "look@life-data", date: "2026-12-01", start: "07:00", end: "07:30", summary: "Tuesday", description: "Navy M&S" },
    ]).replace(/\r\n /g, "");
    expect(morning).toContain("DTSTART;TZID=Europe/London:20261201T070000");
    expect(parseDiary("")).toEqual([]);
    expect(parseDiary("not json")).toEqual([]);
    expect(parseDiary(JSON.stringify([{ date: "2026-12-01", title: "Office", start: "09:00", end: "17:00", kind: "work" }]))[0]?.kind).toBe("work");
  });
});

describe("merge", () => {
  it("unions ingredients by id and keeps the newer note", () => {
    const remote = { updatedAt: "2026-11-01T00:00:00.000Z", notes: "old", ingredients: [{ id: "a", item: "salt" }] };
    const local = {
      updatedAt: "2026-11-02T00:00:00.000Z",
      notes: "new",
      ingredients: [{ id: "b", item: "pepper" }],
    };
    const merged = mergeDoc(remote, local) as { notes: string; ingredients: Array<{ id: string }> };
    expect(merged.notes).toBe("new");
    expect(merged.ingredients.map((item) => item.id).sort()).toEqual(["a", "b"]);
  });
});
