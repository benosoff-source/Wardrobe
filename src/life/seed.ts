/** Written to the private repo the first time a device connects and README.md is missing. */
export const LIFE_README = `# life-data

Private kitchen and household files for the Home app. The app code stays in the public Wardrobe repository. This repository is the only place personal recipes, plans and lists are stored.

Ben and Grace share everything here except wardrobes. Each person uses their own fine-grained GitHub token, limited to this repository, with Contents set to read and write. The token lives in the browser on that device. It is not committed.

## Files

- \`recipes/<id>.json\` one recipe
- \`recipes/images/<id>.jpg\` optional photo
- \`mealplan.json\` the shared week
- \`shopping.json\` the shared list
- \`prep.json\` the prep list: for each day, the serve time, a dragged step order, and ticked steps. Keys are \`recipeId:stepId\`. The recipes themselves stay in \`recipes/\`.
- \`parties/<id>.json\` a dinner party
- \`parties/attachments/<id>.pdf\` an optional menu PDF. The plan's \`menuFile\` points at it
- \`looks.json\` saved outfits for Ben and for Grace
- \`shop.json\` the ongoing list of things to buy, for the person whose wardrobe this is
- \`calendar.json\` optional. An array of \`{ date, title, start, end, kind }\` with kind \`work\`, \`social\`, or \`off\`. If the file is missing, the app carries on.
- \`budget/household.json\` bills, income, statement lines, and category rules. \`hoff\` is reserved for a later shared tab and is left unused.
- \`cellar.json\` the wine cellar. Each wine has \`id\`, \`name\`, \`notes\` (tasting notes), \`grape\`, \`grapeDetail\`, \`alcohol\`, \`producer\`, \`producerDetail\`, \`price\` (pounds), \`bottles\`, \`colour\` (\`red\`, \`white\`, \`sparkling\`, \`rosé\`, \`orange\`, \`dessert\`), \`location\` (\`Wine rack / fridge\` or \`Boxed\`), and \`label\`. Optional \`region\`, \`style\`, \`sweetness\` (\`dry\`, \`off-dry\`, \`medium\`, \`sweet\`) and \`body\` (\`light\`, \`medium\`, \`full\`) are kept when present. Pairing uses them, and infers body from the grape and region when \`body\` is blank. Sherry is stored as \`dessert\`. A wine has one location; the same wine in both places is two entries. \`label\` is a path such as \`cellar/labels/<id>.jpg\`, not the picture itself. Stock changes in the app write this file and keep that path.
- \`cellar/labels/<id>.jpg\` the matching label close-up for that wine. The app shows it on the cellar list and on the wine. Photos are added here from outside the app.
- \`health/<person>/\` calorie tracking for that person (\`ben\` or \`grace\`). \`profile.json\` is the body and the usual day. \`weights.json\` is the weight log. \`weeks/<monday>.json\` is that week's food. \`health/nutrition.json\` is shared recipe energy. The field-by-field schema is in the public repo at \`docs/health-data.md\`.

The field-by-field schema, including \`makeAhead.dayOffset\` and the optional \`winePairing\` block (\`options\` with \`wineId\`, \`tier\` and \`note\`, plus \`style\` and \`updatedAt\`), is in the public repo at \`docs/recipe-schema.md\`. \`wineId\` values are the \`id\` fields from \`cellar.json\`. A recipe added by committing a JSON file is picked up on the next sync. If the phone has also edited that file, the app refetches, merges lists by id, and keeps the newer plain fields.

\`schema\` is \`1\`.
`;
