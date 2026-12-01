# MagicSmoke

MagicSmoke is an installable electronics calculator for desktop and mobile browsers. Its first calculator covers two- and three-resistor series voltage dividers with a grounded or custom lower rail, including a negative voltage. It shows both taps for a three-resistor chain, signed current, resistance, total and per-resistor power, and an updating schematic. All calculations assume ideal resistors and open-circuit taps.

## Preview locally

From the app directory, run the following and open [http://localhost:8000](http://localhost:8000).

```sh
python -m http.server 8000
```

## Publish on GitHub Pages

1. Add the contents of this directory, including `.nojekyll` and `icons/`, to the root of the `Arvind595/MagicSmoke` repository. Commit them to the branch you want Pages to publish.
2. Open [repository Pages settings](https://github.com/Arvind595/MagicSmoke/settings/pages). Under **Build and deployment**, choose **Deploy from a branch**, select your branch and **/ (root)**, then save.
3. After the deployment succeeds, open [MagicSmoke](https://arvind595.github.io/MagicSmoke/). Use the **Install app** button or your browser’s install menu. Once the app has fully loaded online, it can calculate offline and retain your last inputs on that device.

## Extend the calculator library

- Keep numerical logic in its own module, following `voltage-divider.js`.
- Add each calculator’s name, category, icon, link, and search keywords to `calculators` in `app.js`. The navigation and search both use this list.
- Add any new offline assets to `sw.js` and increment `VERSION` whenever a release updates cached files.
