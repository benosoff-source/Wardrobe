# Health files in `benosoff-source/life-data`

The public app never stores a person's food, weight or body. It reads and writes this private repository through the GitHub contents API, the same way recipes, the cellar and the budget do. The token stays in the browser. An assistant adds a meal by committing JSON. No app release is required, and no vision or calorie API runs inside the app.

Each person has their own directory. Either phone can read both, and can log into either one. Recipe energy is shared, because a recipe is the same dish whoever eats it.

A shared meal is two entries, one in each person's week file, each with that person's own `kcal`, `servings` and `grams`. The entry shape does not change. Do not put both people in one file.

## Layout

```
health/ben/profile.json
health/ben/weights.json
health/ben/weeks/2026-12-14.json
health/grace/profile.json
health/grace/weights.json
health/grace/weeks/2026-12-14.json
health/nutrition.json
```

`2026-12-14` is the Monday of that week, as a `YYYY-MM-DD` date in Europe/London. One file per week. Do not invent another folder layout.

The examples below are fictional. Do not copy a real weight, age or meal into the public Wardrobe repository.

## What the app calculates

Do not store daily targets, slot allowances or the weekly budget in these files. The phone computes them.

- BMR is Mifflin–St Jeor. Men: `10×kg + 6.25×cm − 5×age + 5`. Women: the same with `− 161`.
- TDEE is BMR times activity: sedentary 1.2, light 1.375, moderate 1.55, active 1.725, very 1.9.
- A kilogram of loss is 7,700 kcal. The daily deficit is `lossKgPerWeek × 7700 / 7`.
- The daily target is TDEE minus that deficit, rounded, and never under 1,500 kcal for a man or 1,200 kcal for a woman.
- If `targetWeightKg` is already at or above `weightKg`, or `lossKgPerWeek` is 0, the target is maintenance (TDEE) with no deficit.
- The weekly budget is seven times the daily target. It does not reset each morning.
- The current weight for the formula is the latest `weights.json` entry when there is one, otherwise `profile.weightKg`.

A higher day aims at maintenance (TDEE). The other days of the week are lowered so the seven days still sum to the weekly budget. No day is planned under the floor. If the food already eaten means the remaining days cannot stay under the budget without going under the floor, each remaining day stays at the floor and the week simply goes over.

Each morning, today and the days still ahead share what is left of the weekly budget. A day already passed keeps the allowance it had that morning. Eating today reduces today's remainder. It lowers the later days from tomorrow morning.

## Slots

A day has four slots, in this order: `breakfast`, `lunch`, `dinner`, `treats`. Wine is not a fifth slot. A glass is logged on `dinner` or `treats`.

On a full day the treats slot is 10% of that day's allowance. The other 90% is shared by the meals that are on: breakfast 20, lunch 30, dinner 40. Dinner is the largest meal. A light lunch uses 20, 18 and 52 instead, so dinner takes the difference and treats stay at 10%. A skipped slot's share is added back across the meals that remain. Treats are not reduced to pay for a large dinner. They only move when treats itself is skipped, or when treats is the only slot left.

## `health/<person>/profile.json`

```json
{
  "schema": 1,
  "updatedAt": "2026-12-15T08:00:00.000Z",
  "sex": "male",
  "age": 42,
  "heightCm": 180,
  "weightKg": 90,
  "activity": "moderate",
  "targetWeightKg": 82,
  "lossKgPerWeek": 0.5,
  "work": { "slots": ["lunch", "dinner", "treats"], "lightLunch": true },
  "rest": { "slots": ["breakfast", "lunch", "dinner", "treats"], "lightLunch": false },
  "treats": [
    { "id": "treat-jaffa", "name": "Jaffa cake", "kcal": 46 }
  ]
}
```

- `sex` is `male` or `female`. The equation has those two constants.
- `activity` is `sedentary`, `light`, `moderate`, `active` or `very`.
- `age` is years. `heightCm` and the weights are metric. `lossKgPerWeek` is the chosen rate, usually 0.25, 0.5, 0.75 or 1.
- `work` is the default day on a work day. `rest` is every other day. `slots` lists the meals that are on. `lightLunch` makes lunch the smaller share.
- A work day is a date `calendar.json` marks as `work`. A date marked `off` or `social` is a rest day. With no diary entry, Monday to Friday are work days.
- Ben's usual pattern, if `work` and `rest` are omitted from a new file, is a work day of light lunch, dinner and treats, and a rest day with all four slots. Grace's usual pattern is all four slots on both kinds of day, with a normal lunch. Write the objects anyway so the file is explicit.
- `treats` are favourite snacks. One tap in the app logs that many kcal on today's treats slot. `id` must be unique.

## `health/<person>/weights.json`

One entry per date. Logging the same date again replaces it.

```json
{
  "schema": 1,
  "updatedAt": "2026-12-15T07:30:00.000Z",
  "entries": [
    { "id": "wt-1", "date": "2026-12-01", "kg": 91.2 },
    { "id": "wt-2", "date": "2026-12-15", "kg": 90.0 }
  ]
}
```

## `health/<person>/weeks/<monday>.json`

`<monday>` is the Monday of the entry's date. Food on Thursday 18 December 2026 belongs in `health/ben/weeks/2026-12-14.json`.

```json
{
  "schema": 1,
  "weekOf": "2026-12-14",
  "updatedAt": "2026-12-15T13:05:00.000Z",
  "higherDays": ["2026-12-19"],
  "days": {
    "2026-12-15": { "skip": ["lunch"], "unskip": [] }
  },
  "entries": [
    {
      "id": "log-example-1",
      "date": "2026-12-15",
      "time": "13:05",
      "slot": "lunch",
      "name": "Tomato soup",
      "quantity": "1 serving",
      "grams": 320,
      "kcal": 280,
      "protein": 8,
      "carbs": 36,
      "fat": 9,
      "recipeId": "tomato-soup",
      "servings": 1,
      "source": "chat"
    }
  ]
}
```

`higherDays` are the planned higher days (a cheat day). Use the date, not a weekday name. The week still sums to seven daily targets.

`days` is only for a one-day change. The pattern already skips Ben's work-day breakfast, so that skip is not written here. To skip an extra meal, add its slot to `skip`. To put back a meal the pattern had off, add it to `unskip`. `lightLunch` may be set `true` or `false` to override the pattern for that date only. Omit `days` when nothing was changed by hand.

### A food entry

Required:

| Field | Meaning |
| --- | --- |
| `id` | New id, unique in the file. `log-` plus random letters is fine. The app merges entries by `id`. |
| `date` | `YYYY-MM-DD` in Europe/London. |
| `time` | `HH:MM`, 24-hour, Europe/London. |
| `slot` | `breakfast`, `lunch`, `dinner` or `treats`. |
| `name` | What was eaten. |
| `kcal` | Whole kilocalories for this portion, not per 100 g. |
| `source` | `chat` when Ben said it, `photo` when it came from a picture, `app` when the phone logged it. |

Optional, and omitted when unknown:

| Field | Meaning |
| --- | --- |
| `quantity` | Short portion text, such as `1 serving` or `175 ml`. |
| `grams` | Number. |
| `protein`, `carbs`, `fat` | Grams. |
| `recipeId` | A recipe id from `recipes/<id>.json`, when this portion is that recipe. |
| `servings` | How many recipe servings this portion was. May be a fraction. |
| `wineId` | A wine id from `cellar.json`. |
| `ml` | Millilitres poured. |
| `abv` | Alcohol by volume, such as `13.5`. |
| `treatId` | A favourite treat id from the profile. |

Read the week file before writing. Append the entry. Leave every other entry in place. Bump `updatedAt`. If two saves race, the app unions entries by `id`.

### Wine

A glass is an ordinary entry with `wineId`, `ml` and `abv`. Energy is alcohol only: `kcal = round(ml × (abv / 100) × 0.789 × 7)`. A 175 ml glass at 13.5% is 130 kcal. Pour sizes used in the app are 125 ml, 175 ml, 250 ml, half a bottle (375 ml) and a bottle (750 ml).

Logging the glass does not change `cellar.json`. The bottle count drops by one only when someone taps **Bottle finished**. An assistant must not decrement `bottles` as a side effect of writing a glass. If Ben says the bottle is finished, then edit that wine's `bottles` in `cellar.json`, and nothing else about the wine.

## `health/nutrition.json`

Shared. Keyed by recipe id. The app fills this the first time it can estimate a recipe, and reuses the figure until the ingredients change.

```json
{
  "schema": 1,
  "updatedAt": "2026-12-15T12:00:00.000Z",
  "recipes": {
    "roast-chicken": {
      "recipeId": "roast-chicken",
      "kcalPerServing": 540,
      "proteinPerServing": 42,
      "carbsPerServing": 8,
      "fatPerServing": 28,
      "gramsPerServing": 280,
      "source": "given",
      "fingerprint": "",
      "updatedAt": "2026-12-15T12:00:00.000Z"
    }
  }
}
```

`source` is `estimate` or `rough` when the app built it from the ingredient list, or `given` when a person supplied the number. A `given` figure is kept even if the ingredient list later changes. To correct the app's estimate, write `source: "given"` and the per-serving numbers. `fingerprint` can be left empty on a given figure.

## Adding a meal from outside the app

1. Take the date in Europe/London and find that week's Monday.
2. Open `health/ben/weeks/<monday>.json`, or start from the empty template above if it does not exist yet.
3. Append one object to `entries` with a new `id`, the slot, the name, the kcal and `source`.
4. Commit that file. Do not commit the meal to Wardrobe.

The phone picks the file up on the next sync. Until then, anything edited on the phone stays in the on-device cache and is merged if both sides changed.

`schema` is `1`.
