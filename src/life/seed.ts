/** Written to the private repo the first time a device connects and README.md is missing. */
export const LIFE_README = `# life-data

Private kitchen and household files for the Home app. The app code stays in the public Wardrobe repository. This repository is the only place personal recipes, plans and lists are stored.

Ben and Grace share everything here except wardrobes. Each person uses their own fine-grained GitHub token, limited to this repository, with Contents set to read and write. The token lives in the browser on that device. It is not committed.

## Files

- \`recipes/<id>.json\` one recipe
- \`recipes/images/<id>.jpg\` optional photo
- \`mealplan.json\` the shared week
- \`shopping.json\` the shared list
- \`parties/<id>.json\` a dinner party
- \`parties/attachments/<id>.pdf\` an optional menu PDF. The plan's \`menuFile\` points at it
- \`looks.json\` saved outfits for Ben and for Grace
- \`shop.json\` the ongoing list of things to buy, for the person whose wardrobe this is
- \`person.json\` skin, hair, face and shoulders for the figure. Not the clothes.
- \`calendar.json\` optional. An array of \`{ date, title, start, end, kind }\` with kind \`work\`, \`social\`, or \`off\`. If the file is missing, the app carries on.
- \`budget/household.json\` bills, income, statement lines, and category rules. \`hoff\` is reserved for a later shared tab and is left unused.

The field-by-field schema, including \`makeAhead.dayOffset\`, is in the public repo at \`docs/recipe-schema.md\`. A recipe added by committing a JSON file is picked up on the next sync. If the phone has also edited that file, the app refetches, merges lists by id, and keeps the newer plain fields.

\`schema\` is \`1\`.
`;
