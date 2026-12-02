# Add to Shopping

The clothes app cannot write to Apple Reminders itself. It opens a Shortcut named **Add to Shopping**. You make that Shortcut once. There is no signed iCloud link for it. The steps below are the whole setup.

## Make a list called Shopping

1. Open the **Reminders** app.
2. Tap **Add List**.
3. Name it **Shopping**.
4. Tap **Done**.

If you already have a list with that exact name, leave it.

## Make the Shortcut

1. Open the **Shortcuts** app.
2. Tap **+**.
3. Tap the name at the top and type **Add to Shopping**. It must match, including the capitals.
4. Tap **Add Action**.
5. Search **Receive**. Tap **Receive**.
6. Tap **Input** and choose **Text**.
7. Tap **Add Action**.
8. Search **Split**. Tap **Split Text**.
9. Tap **by** and choose **New Lines**.
10. Tap **Add Action**.
11. Search **Repeat**. Tap **Repeat with Each**.
12. Inside **Repeat with Each**, tap **Add Action**.
13. Search **Reminder**. Tap **Add New Reminder**.
14. Tap the reminder's text field. Choose **Repeat Item**.
15. Tap **List**. Choose **Shopping**.
16. Tap **Done**.

## Use it

On a recipe, set the servings, then tap **Add to shopping list**, or the button beside one ingredient. On the shopping list, tap **Add to Reminders**. The first time, tap **Allow** if the phone asks.

If Shortcuts cannot open, the list is copied instead. Paste it into Reminders yourself.
