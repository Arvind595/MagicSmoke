# MagicSmoke v0.3

A standalone electronics calculator built with HTML, CSS and JavaScript. Open index.html in a modern browser or serve this directory with a static web server. No build, API or external assets are required. For example, run `python3 -m http.server 8080` and visit http://localhost:8080/.

This is a local standalone implementation. To add it alongside an existing project, copy the app directory into a new subdirectory of your static site and link to its index.html. Check for existing files before merging it at the site root.

## Using the tools

- Search with / or expand a category. Link directly to a calculator using the address bar, for example `index.html#design-astable`.
- Settings controls the theme, startup tool, significant digits for calculated results, resistor series, rounding direction and hints. Defaults are System, Standard resistor finder, 4 digits, E24, nearest and visible hints. The finder shares its series and selection controls with Settings.
- Settings persist in browser local storage where supported. File URL storage varies by browser. Inputs are remembered while switching tools in the current page. Reset restores the active tool's inputs.
- Preferred values cover E3, E6, E12, E24, E48, E96 and E192. Errors are signed relative to the target. Nearest uses absolute distance and resolves ties downward. Exact values stay unchanged in every mode. Use the Use button to accept a suggested input. Design estimates with standard output parts leave input values unchanged.
- Read the units beside each numeric field. The calculations assume ideal or simplified circuits. Always check the selected device data sheet, operating range, tolerances, dissipation, stability and worst-case performance. A preferred value may exceed a design limit. For example, round a current-limiting resistor up and verify the resulting current.

## Live schematics

All 64 calculators include a vector schematic above the results. The diagram updates on every valid edit, unit change, reset and accepted resistor suggestion. Invalid inputs clear the drawing until valid values are available again. Select **Expand** for a larger drawing. On small screens, scroll horizontally inside the enlarged view. Close it with the close button or Escape.

- Purple labels show live values. Additional model parameters appear below the schematic. Calculated parts use the ideal design values shown in Results. The standard resistor finder shows the selected preferred value.
- Dots indicate connected branches. Crossings without dots are separate nets. Equal resistor symbols such as R₀ indicate matching requirements when the calculator does not prescribe an absolute value.
- These are simplified circuit models. Supply rails for op-amps, bypass capacitors and device-specific protection components may be omitted. The heat sink tool uses a thermal resistance equivalent circuit. Verify the manufacturer's application circuit and pinout before building.

## Catalog

| Category | Tools | Coverage |
| --- | ---: | --- |
| Resistors | 3 | Standard values, divider, LED series resistor |
| Op-amps | 33 | Gain and resistor design, buffer, summers, differential and instrumentation circuits, converters, integration and differentiation, active filters, comparators, Schmitt triggers, precision rectification, oscillators, log and antilog, peak hold, bandwidth and slew rate |
| NE555 | 14 | Astable, monostable and bistable circuits, PWM, resistor and capacitor design, VCO, missing pulse detector, linear ramp, symmetric oscillator and division |
| Three-pin regulators | 14 | LM317, LM337, LM350, LM338, 78xx, 79xx, fixed and adjustable LDOs, current source, ground lift, TL431, shunt feed and thermal sizing |

These tools cover common configurations. Device-specific variants and arbitrary circuit simulation are outside this implementation.

## Development

- series.js implements preferred-value matching.
- circuits.js contains field definitions, equations, validation and rounded-part estimates.
- schematics.js draws each topology using the validated inputs and result rows.
- app.js renders the catalog, results and settings.
- Run `node --test test.js` with Node 20 or later. Tests use only built-in modules.
- Run `node bundle.js > ../MagicSmoke-v0.3.html` to rebuild a portable single-file copy from the source.

## Equations

Each calculator stores its display equations as an array of LaTeX strings in circuits.js. Use JavaScript raw template literals to preserve backslashes. Notes and captions support inline math between dollar signs. The local KaTeX 0.16.22 distribution in vendor/katex includes the MIT license and WOFF2 fonts. Keep that directory with the app when deploying the source. The single-file build embeds the renderer, fonts and license for offline use.

## Copying equations

Each equation has three actions. **Copy LaTeX** copies the symbolic expression without math delimiters. **LaTeX with values** substitutes the current inputs and includes numeric scale factors for the indicated units. **Copy Excel** copies a formula starting with `=` for a single cell. Values are embedded as numbers, so copy again after an input change. The button indicates the result unit. Percentage outputs are on a 0–100 scale and should use General or Number formatting.

Excel formulas use English function names, decimal points and commas between function arguments. Regional Excel settings may require translation. If the browser blocks copying, use the selected text in the fallback field. Invalid inputs leave symbolic copying available.

The templates in exports.js follow the field order in circuits.js. Keep them aligned when changing the calculators.

## Editable Excel workbooks

Select **Export to Excel** on any valid calculator. The .xlsx file contains current inputs in blue cells starting at B5. Results start at B14 and reference those cells. Use the indicated units, including percentages as numbers from 0 to 100. Excel should use automatic calculation. The resistor finder uses ohms and preserves the series and rounding rule chosen at export. Its hidden Preferred sheet contains the lookup values. No macros, network connection or add-ins are needed.

ExcelJS 4.4.0 is bundled locally under vendor/exceljs with its MIT license. workbook.js maps the calculator outputs to Excel formulas. Run the tests and compare recalculated Excel results after changing the calculation definitions.

## Install or download MagicSmoke

Serve the project folder over HTTPS or localhost. Keep all assets under the same path, including manifest.webmanifest, sw.js, assets.js, both PNG icons, offline.html and vendor. Use **Get the app** in the sidebar. Install from the browser prompt when offered. On iPhone or iPad, use Safari's Share menu and Add to Home Screen. Once the offline cache is ready the installed app can reopen without a connection. Some browsers do not offer app installation.

**Download offline HTML** saves a self-contained copy for compatible browsers. Opening a local file does not enable browser installation or automatic updates.

After editing the app, run `node build.js` to regenerate offline.html and the versioned offline asset list before deploying. Close existing app windows to let a new service worker activate.

## PDF reports

Select **Export to PDF** below the inputs to download the current calculator as an A4 report. Each export captures a snapshot of the active inputs, units, calculated results, labeled schematic, symbolic equations and numeric substitutions. The finder includes the chosen resistor series and rounding mode. Invalid inputs disable export. The report uses a light print layout independently of the screen theme.

Reports are generated in the browser without uploading data. Headings and tables are selectable PDF text. MathJax renders the equations from the same LaTeX as the copy controls. The diagrams and typeset equations are embedded at print resolution. Conversion factors in substituted equations account for the input and result units.

The local PDF dependencies in vendor/pdf are jsPDF 4.2.0, MathJax 3.2.2 (TeX to SVG) and subsets of DejaVu Sans regular and bold. Their licenses are included in that directory and the standalone build.
