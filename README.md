# Toast & Sunshine

A small offline breakfast game. Choose a bread, toast it, add spreads and toppings, set the table, and save a breakfast to your diary.

## Play

[Play Toast & Sunshine](https://sadonglee6-hash.github.io/toast-and-sunshine/). Open the game online once and wait for **Offline ready** on the home screen. After that, reopen the same address in the same browser even if the network is disconnected. The home screen also has **Download offline game**, a complete HTML copy for a desktop browser. Each browser keeps its own progress and diary.

To run the editable game locally, use the following command and open http://localhost:8000.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

## GitHub Pages

Run `python3 pages.py` after editing the game and commit the generated `docs/` folder. GitHub Pages serves `main` → `/docs`. The build uses the Python standard library. The small first page includes the game code and featured breakfast. The remaining art loads on demand while the full pantry downloads in the background. The service worker verifies release checksums and caches the page, pantry, manifest and icons before marking the kitchen ready. The download button combines the page and pantry into a self-contained HTML file.

To test the hosted version locally, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs` and visit http://localhost:8000/.

## Controls

- Drag the bread into the toaster, turn the dial and press the lever. Buttons are available for each action.
- Choose a spread, then tap the bread. A butter knife lowers onto the point you touched and pushes the spread across the cut face. Choose another spread to change the top layer, or select **Layer another spread** to keep both. **Undo** reverses a whole application.
- Drag a solid topping from the pantry, or select it and tap to place it. Select a placed topping to rotate, scale, duplicate, reorder or remove it.
- Hold and sweep to sprinkle. For honey or chocolate drizzle, choose the drizzle and tap the toast.
- Choose tableware and drag the toast, drink or decorations into place. Tap the served toast or drink to eat or sip.
- Save the plated breakfast as a PNG or diary entry. Entries keep the editable recipe, name, mood and note. Progress and diary entries use the current browser's local storage.
- Tab moves between controls. Enter uses the selected tool on a focused worktop. Arrow keys move a selected item. Command/Ctrl + Z undoes an action, and adding Shift redoes it.

## Source

- dist/js/catalog.mjs defines the ingredients, stages and hidden recipes.
- dist/js/knife.mjs animates the knife and deposits material along its contact path.
- dist/js/render.mjs draws the bread, spreads, toppings, table, bites and exported image.
- dist/js/app.mjs connects controls to the recipe. dist/js/store.mjs saves progress and diary entries in IndexedDB.
- dist/js/sound.mjs synthesizes the music, ambient sound and kitchen effects.
- dist/assets contains the layered food and tableware artwork. art-prompts.json records the generated asset briefs.

Rebuild the standalone file with the command below.

```sh
python3 offline.py "Toast & Sunshine.html"
```
