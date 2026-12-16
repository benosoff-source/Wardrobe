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
- `author` is optional. It is the chef or writer. Older recipes omit it. The library still groups those under Chef by reading a `Source: Name` line in `notes`, and if that is missing, the domain of `sourceUrl`. That reading happens on the phone and does not rewrite the file.
- `quantity` is a number, or `null` when the ingredient is "to taste".
- A group heading from a Paprika import, such as "For the pastry:", is an ingredient with no quantity, an empty unit, and a name ending in a colon. It is not a shopping item.
- `unit` is metric where it can be: `g`, `kg`, `ml`, `l`, `tsp`, `tbsp`. Leave it empty for a count ("2 onions").
- `dayOffset` is days relative to a dinner party. `0` is the day, `-1` the day before, `-3` three days before.
- `imagePath` points at a file committed beside the recipe. `imageUrl` is optional, for a picture that already lives on the web.
- Photos committed under `recipes/images/` should be JPEG or PNG. The app displays `imagePath` from the device cache, then `imageUrl`.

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

`parties/<id>.json` holds the date, `serveTime` (`HH:MM`), guests, menu (`recipeId` and `servings`), notes, generated tasks and a shopping list. Tasks can be edited after they are generated. Each task stores `recipeId` from the recipe it was generated from. An empty `recipeId` is a loose step, including one whose text says "(no recipe)". A task written before that field existed still opens a recipe only when its text starts with that recipe's exact name and then ": ". A task may also have `label`, a few words for the prep list. The list shows `label`, or a short form of `text` when `label` is absent. The full `text` is kept for the sheet. `menuFile` is optional. When it is a path such as `parties/attachments/<id>.pdf`, that PDF is the menu. When it is `""`, the app builds the menu from the recipes. A missing `menuFile` does the same, except Christmas lunch 2026, which uses `parties/attachments/christmas-lunch-2026-menus.pdf`.

`looks.json` is `{ schema, updatedAt, looks }`. Each look has `profile` (`ben` or `grace`), `kind` (`dated` or `kept`), an optional `date`, a name, and the chosen item ids. Dated looks can be added to a calendar at 07:00 Europe/London.

`calendar.json` is optional. It is an array of `{ date, title, start, end, kind }` where `kind` is `work`, `social`, or `off`. If the file is absent or unreadable, Outfits simply shows no diary nudge.

## Adding a recipe from outside the app

1. Commit `recipes/<id>.json` with the fields above.
2. If there is a photo, commit it at `imagePath`.
3. Use a new id. The app de-duplicates imports by name plus `sourceUrl`, but a committed file with the same path replaces the old one.
4. The phone picks the file up on the next sync. Until then, anything edited on the phone stays in the on-device cache and is merged if both sides changed.

The app writes with the GitHub contents API. If the file's SHA has moved, it fetches the remote JSON, merges lists by `id`, keeps the newer `updatedAt` for plain fields, and writes once more.

The month calendar is not its own file. It is drawn from `mealplan.json` and from each party's date plus `tasks[].dayOffset`. Add to calendar downloads an `.ics` whose times use `Europe/London`.
