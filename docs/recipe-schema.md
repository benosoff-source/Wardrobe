# Recipe files in `benosoff-source/life-data`

The public app never stores personal recipes. It reads and writes this private repository through the GitHub contents API. An outside process, including a coding agent, can add a recipe by committing one JSON file. No app release is required.

Grace is a collaborator on the same repository. Recipes, the meal plan, shopping lists and dinner parties are shared. Wardrobes are not: the app keeps Ben's clothes in the public Outfits code, and Grace's wardrobe is empty until it is added there.

## Layout

```
README.md
mealplan.json
shopping.json
prep.json
recipes/<id>.json
recipes/images/<id>.jpg
parties/<id>.json
parties/attachments/<id>.pdf
looks.json
calendar.json
```

`<id>` is a lowercase slug of the recipe name (`roast-chicken`). If that file already exists, use `roast-chicken-2`.

## `recipes/<id>.json`

```json
{
  "schema": 1,
  "id": "roast-chicken",
  "name": "Roast chicken",
  "servings": 4,
  "prepMinutes": 20,
  "cookMinutes": 75,
  "categories": ["Dinner"],
  "tags": ["sunday"],
  "rating": 4,
  "favourite": false,
  "notes": "",
  "author": "Jane Cook",
  "sourceUrl": "",
  "ingredients": [
    { "id": "ing-1", "quantity": 1.5, "unit": "kg", "item": "chicken", "aisle": "Meat & fish" }
  ],
  "steps": [
    { "id": "step-1", "text": "Heat the oven to 200°C. Roast for 75 minutes." }
  ],
  "makeAhead": [
    { "id": "ahead-1", "dayOffset": -1, "text": "Salt the chicken and leave it uncovered." }
  ],
  "imagePath": "recipes/images/roast-chicken.jpg",
  "imageUrl": "",
  "createdAt": "2026-11-30T12:00:00.000Z",
  "updatedAt": "2026-11-30T12:00:00.000Z"
}
```

- `schema` is `1`.
- `servings` is the yield written on the recipe. The phone scales a recipe by amount (`1×`, `1 ½×`, `2×`) rather than by asking for a new serving count. A missing serving count still opens, and the original yield stays visible when the recipe already has one.
- `author` is optional. It is the chef or writer. Older recipes omit it. The library still groups those under Chef by reading a `Source: Name` line in `notes`, and if that is missing, the domain of `sourceUrl`. That reading happens on the phone and does not rewrite the file.
- `quantity` is a number, or `null` when the ingredient is "to taste".
- A group heading from a Paprika import, such as "For the pastry:", is an ingredient with no quantity, an empty unit, and a name ending in a colon. It is not a shopping item.
- `unit` is metric where it can be: `g`, `kg`, `ml`, `l`, `tsp`, `tbsp`. Leave it empty for a count ("2 onions").
- `dayOffset` is days relative to a dinner party. `0` is the day, `-1` the day before, `-3` three days before.
- `imagePath` points at a file committed beside the recipe. `imageUrl` is optional, for a picture that already lives on the web.
- Photos committed under `recipes/images/` should be JPEG or PNG. The app displays `imagePath` from the device cache, then `imageUrl`.
- `winePairing` is optional. Leave it out and the app ranks bottles from `cellar.json` (quantity above zero) with a fixed rule set. There is no model and no network call inside the app. When nothing in the cellar fits, the recipe shows a style line instead, such as `Full-bodied red, e.g. Barolo or Syrah`.

## `winePairing`

Written on `recipes/<id>.json`. Every field is optional. The app keeps the object when the recipe is edited. The example ids are fictional. Do not copy a real bottle id into this public repository.

```json
"winePairing": {
  "role": "main",
  "weight": 3,
  "prefer": "red",
  "style": {
    "red": "Full-bodied red, e.g. Barolo or Syrah",
    "white": "A white with some body, e.g. oaked Chardonnay"
  },
  "updatedAt": "2026-12-16T13:50:00.000Z",
  "options": {
    "red": [
      { "wineId": "example-claret", "tier": "everyday", "note": "A softer claret for a weeknight." },
      { "wineId": "example-rioja", "tier": "mid", "note": "Cedar and cherry for the meat." },
      { "wineId": "example-barolo", "tier": "special", "note": "Firm tannins for the seared crust." }
    ],
    "white": [
      { "wineId": "example-chardonnay", "tier": "everyday", "note": "Ripe fruit for someone who would rather drink white." },
      { "wineId": "example-champagne", "tier": "mid", "note": "Bubbles and acidity with the sear." },
      { "wineId": "example-viognier", "tier": "special", "note": "Apricot and texture enough for the meat." }
    ]
  }
}
```

- `role` is `main`, `side`, `sauce`, `starter`, `dessert` or `other`. In a meal the main chooses the bottles. A side or a sauce does not add bottles of its own. If several mains are on the plate, the one with the higher `weight` drives. If there is no main, the richest dish is used.
- `weight` is `1`, `2` or `3`. `3` is the richest or most strongly flavoured.
- `clash`, on a side or a sauce, pushes a poor bottle down. `tannic-red` is a red with noticeable tannin. `heavy-red` is full-bodied or very tannic. `sweet` is a sweet wine. The bottles stay on the list, after the ones that still fit.
- `prefer` is `red` or `white`, the colour shown first. Rosé, sparkling and orange count as white, as do sweet whites.
- `options.red` and `options.white` are the bottles for each colour. Aim for everyday, mid and special. `wineId` is a cellar id. `note` is one line on why that bottle works. A missing bottle, or one with `bottles` of `0`, is skipped. Leave a tier out rather than force a poor match.
- `style.red` and `style.white` are one line each. A single string is the older shape and is used for both colours.
- For this cellar, everyday is under £20, mid is £20 up to £40, and special is £40 and over.
- `updatedAt` is when the pairing was written, ISO-8601. The app stores it and does not show it.
- A meal is the open recipe plus any dishes added to it, or one party course. One Wine section, with a Red / White switch. A party course shows one red and one white. The bottle poured is the best tier a side has not pushed down.
- Older files may have a flat `options` array, or `wineIds` and a single `note`. The app still reads those.
- A side, sauce or other dish with no bottles of its own shows nothing when opened alone. Otherwise the rules read the dish from the title, categories, tags and ingredients, and the bottle from colour, grape, price, and any `region`, `style`, `sweetness` or `body`.

### Cellar wine ids

`wineIds` must be the `id` of an object in `cellar.json` → `wines`. Copy that field. Do not invent one from the producer or the vintage when `id` is already set.

When a wine object has no `id`, the app assigns one while reading the file, and writes it back the next time stock is saved:

1. Lowercase the `name`.
2. Strip accents (`Château` becomes `chateau`).
3. Turn every run of characters that are not `a-z` or `0-9` into a single hyphen, and trim hyphens from the ends.
4. If nothing is left, the base is `wine`.
5. Append a hyphen and the wine's position in the `wines` array, counting from 1. The first wine named `Example Barolo` becomes `example-barolo-1`. The second wine of the same name becomes `example-barolo-2`.
6. If that id is already used by an earlier wine, append the same `-<position>` suffix again.

An id that is already on the object is kept as written, including its capitals and hyphens. Two objects must not share an id. A later duplicate is given the generated suffix instead.

## Other files

`mealplan.json` maps ISO dates to meals. A meal value is a recipe id.

```json
{
  "schema": 1,
  "weekOf": "2026-11-30",
  "days": { "2026-11-30": { "dinner": "roast-chicken" } }
}
```

`shopping.json` is the ticked list. The app rebuilds it from the current week and keeps ticks when the ingredient and unit still match.

`prep.json` is the prep list. It keeps, for each day, the serve time, any order the cook has dragged into place, and which steps are ticked. It stores step keys, not a copy of the recipes. An empty `order` means the app is still choosing the running order. A party task is listed on `party.date` plus `task.dayOffset`, under that party's name, so a job for the day before the meal shows on that earlier day.

```json
{
  "schema": 1,
  "updatedAt": "2026-12-16T18:00:00.000Z",
  "days": {
    "2026-12-16": {
      "serveTime": "19:30",
      "order": ["roast-chicken:step-1", "roast-chicken:step-2"],
      "done": ["roast-chicken:step-1"]
    }
  }
}
```

`parties/<id>.json` holds the date, `serveTime` (`HH:MM`), optional `arrivalTime` (`HH:MM`), guests, menu (`recipeId` and `servings`), notes, generated tasks and a shopping list. Tasks can be edited after they are generated. Each task stores `recipeId` from the recipe it was generated from. An empty `recipeId` is a loose step, including one whose text says "(no recipe)". A task written before that field existed still opens a recipe only when its text starts with that recipe's exact name and then ": ". A task may also have `label`, a few words for the prep list. The list shows `label`, or a short form of `text` when `label` is absent. The full `text` is kept for the sheet. A task may also have `anchor`: `"arrival"` or `"serve"`. Omit `anchor`, or set `"serve"`, and the step follows `serveTime`. `"arrival"` follows `arrivalTime`. Changing `serveTime` shifts only serving steps by the same number of minutes. Changing `arrivalTime` shifts only arrival steps. The first time `arrivalTime` is set, existing steps stay where they are. A step with an empty `time` is not shifted. If a shift crosses midnight, `dayOffset` moves with the clock, so a prep-day step with no time stays on that prep day. Omit `arrivalTime` and arrival steps use `serveTime`. `menuFile` is optional. When it is a path such as `parties/attachments/<id>.pdf`, that PDF is the menu. When it is `""`, the app builds the menu from the recipes. A missing `menuFile` does the same, except Christmas lunch 2026, which uses `parties/attachments/christmas-lunch-2026-menus.pdf`.

`looks.json` is `{ schema, updatedAt, looks }`. Each look has `profile` (`ben` or `grace`), `kind` (`dated` or `kept`), an optional `date`, a name, and the chosen item ids. Dated looks can be added to a calendar at 07:00 Europe/London.

`calendar.json` is optional. It is an array of `{ date, title, start, end, kind }` where `kind` is `work`, `social`, or `off`. If the file is absent or unreadable, Outfits simply shows no diary nudge.

## Adding a recipe from outside the app

1. Commit `recipes/<id>.json` with the fields above.
2. If there is a photo, commit it at `imagePath`.
3. Use a new id. The app de-duplicates imports by name plus `sourceUrl`, but a committed file with the same path replaces the old one.
4. The phone picks the file up on the next sync. Until then, anything edited on the phone stays in the on-device cache and is merged if both sides changed.

The app writes with the GitHub contents API. If the file's SHA has moved, it fetches the remote JSON, merges lists by `id`, keeps the newer `updatedAt` for plain fields, and writes once more.

The month calendar is not its own file. It is drawn from `mealplan.json` and from each party's date plus `tasks[].dayOffset`. Add to calendar downloads an `.ics` whose times use `Europe/London`.
