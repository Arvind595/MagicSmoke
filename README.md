# MagicSmoke

MagicSmoke is an installable electronics calculator for desktop and mobile browsers. Its first calculator covers two- and three-resistor series voltage dividers with a grounded or custom lower rail, including a negative voltage. It shows both taps for a three-resistor chain, signed current, resistance, total and per-resistor power, and an updating schematic. All calculations assume ideal resistors and open-circuit taps.

Use the palette icon to choose a Punchly theme or match your device. Open Reference for release notes and update checks. Inputs and appearance preferences are stored in the browser. The calculator works offline after its first complete online load in a browser that supports service workers.

## Preview locally

From the app directory, run the following and open [http://localhost:8000](http://localhost:8000).

```sh
python -m http.server 8000
```

## Publish on GitHub Pages

Open [repository Pages settings](https://github.com/Arvind595/MagicSmoke/settings/pages) and set **Deploy from a branch** to **main** and **/ (root)**. After pushing a release and seeing a successful deployment, open [MagicSmoke](https://arvind595.github.io/MagicSmoke/). Compare the version under Reference with `displayVersion` in `version.json`.

## Prepare a release

Use Node.js 24 or later. The project has no npm dependencies.

1. Increase the integer `version` by one and write the user-facing highlights in `release.json`. Summarize the changes in `CHANGELOG.md`.
2. Run `npm run release:sync`, `npm test`, and `npm run release:check`. Commit the generated files with the release.
3. Push `main` from GitHub Desktop. The checks run on GitHub, and Pages publishes the branch when configured.

The integer orders updates. The app displays release `2` as `v0.2`, `10` as `v0.10`, `99` as `v0.99`, and `100` as `v1`. The next release is `v1.1`.

The release command updates the visible app version and notes, asset URLs, service-worker cache inventory, `version.json`, and the SHA-256 `deployment-manifest.json`. The service worker verifies the deployed app files before replacing its active cache and retains the previous cache for already-open tabs. The app checks for a new version at startup and every 15 minutes while visible. Choosing **Reload** waits for the new cache and then shows the release highlights.

For a rollback, restore the intended source files, assign a new higher release number, and generate the release again. Use GitHub Desktop to push the new commit.

## Extend the calculator library

- Keep numerical logic in its own module, following `voltage-divider.js`.
- Add each calculator’s name, category, icon, link, and search keywords to `calculators` in `app.js`. The searchable catalog uses this list.
- Add additional app entry points or offline modules to the inventory in `scripts/release.mjs`. The existing `icons/` and `fonts/` directories are inventoried automatically.
