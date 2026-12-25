# MagicSmoke v0.5

78 electronics calculators with live schematics in one installable web app. It is plain HTML, CSS and JavaScript with no build step, account or server code. Chrome on Android installs it as a WebAPK, and Chrome or Edge on a computer install the same app. After the first visit everything works offline.

Serve this directory over HTTPS or localhost, because installation and offline use are not available for local files. For example, run `python3 -m http.server 8080` and visit http://localhost:8080/.

## Using the tools

- The overview shows every calculator by its schematic. Filter by category, search by name, circuit or part number, and star tools to keep them on top. Recent tools follow the favourites. Link directly to a calculator using the address bar, for example `index.html#design-astable`.
- Each input has its own unit. Pick one beside the value, or type a component marking such as `4k7`, `100n` or `2.2 µF` on a keyboard. Wire sizes accept mm² or AWG up to `4/0`, and copper thickness µm, mil or oz. Entering a field selects its value, so typing replaces it. Tap a value on the schematic to edit it.
- Ohm’s law starts from any two of voltage, current, resistance and power. Choose the pair under **Known values**. Switching to another pair keeps the circuit.
- Series and parallel calculators take two to five parts. Leave unused positions empty.
- Results update while you type. On phones the main result stays docked at the bottom, above the on-screen keyboard, until the results are in view.
- **Standard parts** and **Rounding** set the preferred resistor series for all tools. Select **Use** to accept a suggested input. Design estimates with standard output parts leave input values unchanged.
- Preferred values cover E3, E6, E12, E24, E48, E96 and E192. Errors are signed relative to the target. Nearest uses absolute distance and resolves ties downward. Exact values stay unchanged in every mode.
- Settings has 19 themes including AMOLED variants, the start page, significant digits and resistor defaults. Settings, inputs, favourites and recent tools are kept in browser local storage where supported. **Reset** restores a tool's inputs and can be undone.
- The calculations assume ideal or simplified circuits. Always check the selected device data sheet, operating range, tolerances, dissipation, stability and worst-case performance. A preferred value may exceed a design limit. For example, round a current-limiting resistor up and verify the resulting current.

| Key | Action |
| --- | --- |
| `/` or `Ctrl`+`K` | Search. `↓` moves into the list and `Enter` opens the first match |
| `↑` `↓` in a resistor field | Next or previous preferred value |
| `↑` `↓` in other fields | Change the second significant digit |
| `Enter` | Next input |

## Screen layouts

| Width | Layout |
| --- | --- |
| Below 660 px | One column: schematic, inputs, results, then formulas. The result is docked while it is out of view. |
| 660 to 1023 px | Tablets and phones in landscape: inputs and results beside the schematic. |
| From 1024 px | Sidebar with all tools, a toolbar, and everything for one calculator on a single screen. |

## Live schematics

All 78 calculators include a vector schematic. It updates on every valid edit, unit change, reset and accepted suggestion. While an input is invalid the drawing keeps its place without values. The input being edited is underlined in the drawing. Use the corner button for a larger view and scroll sideways inside it on small screens. Close it with the close button, Escape or the Android back gesture.

- Colored labels show live values. Additional model parameters appear below the schematic on wide screens and in the larger view. Calculated parts use the ideal design values shown in Results. The standard resistor finder shows the selected preferred value.
- Dots indicate connected branches. Crossings without dots are separate nets. Equal resistor symbols such as R₀ indicate matching requirements when the calculator does not prescribe an absolute value.
- These are simplified circuit models. Supply rails for op-amps, bypass capacitors and device-specific protection components may be omitted. The heat sink tool uses a thermal resistance equivalent circuit. Verify the manufacturer's application circuit and pinout before building.

## Catalog

| Category | Tools | Coverage |
| --- | ---: | --- |
| Resistors | 8 | Ohm’s law and power, standard values, series and parallel, divider design and output, three-resistor divider, LED series resistor |
| Capacitors & inductors | 6 | Series and parallel, capacitive and inductive reactance, LC resonance, RC charge and discharge |
| Wiring & batteries | 3 | PCB trace width, wire voltage drop, battery life |
| Op-amps | 33 | Gain and resistor design, buffer, summers, differential and instrumentation circuits, converters, integration and differentiation, active filters, comparators, Schmitt triggers, precision rectification, oscillators, log and antilog, peak hold, bandwidth and slew rate |
| NE555 | 14 | Astable, monostable and bistable circuits, PWM, resistor and capacitor design, VCO, missing pulse detector, linear ramp, symmetric oscillator and division |
| Three-pin regulators | 14 | LM317, LM337, LM350, LM338, 78xx, 79xx, fixed and adjustable LDOs, current source, ground lift, TL431, shunt feed and thermal sizing |

These tools cover common configurations. Device-specific variants and arbitrary circuit simulation are outside this implementation.

Trace widths use the curve fit of the IPC-2221 charts, I = k · ΔT^0.44 · A^0.725 with A in mil² and k = 0.048 for outer or 0.024 for inner layers. The charts end at 35 A, 0.4 in width, 100 °C rise and 3 oz copper. Results beyond that are extrapolated. Copper is taken as 58 MS/m at 20 °C, and the trace tool adds 0.393% resistance per °C. Wire gauges follow ASTM B258.

## Installing

Use **Install app**. It opens the browser's install dialog when available and otherwise shows the steps for the current platform. On Android, Chrome builds a WebAPK: MagicSmoke gets its own entry in the app drawer and settings, app shortcuts for four common tools, and a status bar that follows the theme.

The first visit stores the app and its math fonts for offline use, about 0.6 MB. The PDF and Excel libraries (3.6 MB) follow in the background a few seconds later, or on first use when data saving is on.

## Development

- circuits.js contains field definitions, equations, validation and rounded-part estimates. series.js implements preferred-value matching and units.js the unit families, wire gauges and component markings.
- Alternatives such as the known pairs of Ohm’s law are separate tools with a `choice`. They have their own address, inputs and exports, and share the tile of the tool named in `choice.of`.
- schematics.js draws each topology using the validated inputs and result rows. The overview uses the same drawings without labels.
- app.js handles navigation, the overview, search and settings. tool.js is the calculator page. theme.js runs before the first paint.
- install.js covers installation and updates. sw.js serves the files listed in offline-files.js.
- Run `npm test` with Node 22.7 or later. Tests use only built-in modules.

### Releasing

1. Raise `version` in release.json, describe the changes in `highlights`, and add them to CHANGELOG.md.
2. Run `npm run release:sync`. It stamps the version and writes offline-files.js with a hash for every offline file. Run it after every change to the app, since browsers only look for updates when that list changes. CI checks it with `npm run release:check`.
3. Publish the directory. Open apps offer to reload when the new version has been downloaded completely. Files that do not match their hash, for example during a partial deployment, are never installed.

Keep the location of manifest.webmanifest and its `id` unchanged, otherwise installed copies stop receiving updates. The `id` resolves against the origin, so other apps on the same domain need a different one. Chrome shows the images in screenshots/ in its install dialog. Images of one form factor must share an aspect ratio.

## Equations

Each calculator stores its display equations as an array of LaTeX strings in circuits.js. Use JavaScript raw template literals to preserve backslashes. Notes and captions support inline math between dollar signs. The local KaTeX 0.16.22 distribution in vendor/katex includes the MIT license and WOFF2 fonts. It loads when the first equation is shown. Only the AMS, Main, Math and Size fonts are stored offline, so extend the pattern in scripts/release.mjs when an equation needs another one.

## Copying equations

Each equation has three copy actions. **LaTeX** copies the symbolic expression without math delimiters. **With values** substitutes the current inputs and includes numeric scale factors for the indicated units. **Excel** copies a formula starting with `=` for a single cell. Values are embedded as numbers in the default units of the calculator, so copy again after an input change. The button indicates the result unit. Percentage outputs are on a 0–100 scale and should use General or Number formatting.

Excel formulas use English function names, decimal points and commas between function arguments. Regional Excel settings may require translation. If the browser blocks copying, use the selected text in the fallback field. Invalid inputs leave symbolic copying available.

The templates in exports.js follow the field order in circuits.js. Keep them aligned when changing the calculators.

## Editable Excel workbooks

Select **Excel** on any valid calculator. The .xlsx file contains current inputs in blue cells starting at B5, converted to the default units of the calculator. Results start at B14 and reference those cells. Use the indicated units, including percentages as numbers from 0 to 100. Excel should use automatic calculation. The resistor finder uses ohms and preserves the series and rounding rule chosen at export. Its hidden Preferred sheet contains the lookup values. No macros, network connection or add-ins are needed.

ExcelJS 4.4.0 is bundled locally under vendor/exceljs with its MIT license. workbook.js maps the calculator outputs to Excel formulas. The tests recalculate every formula with changed inputs and compare the results with the calculators. The resistor finder uses lookup functions, so check that workbook in Excel after a change.

## PDF reports

Select **PDF** to download the current calculator as an A4 report. Each export captures a snapshot of the active inputs, units, calculated results, labeled schematic, symbolic equations and numeric substitutions. The finder includes the chosen resistor series and rounding mode. Invalid inputs disable export. The report uses a light print layout independently of the screen theme.

Reports are generated in the browser without uploading data. Headings and tables are selectable PDF text. MathJax renders the equations from the same LaTeX as the copy controls. The diagrams and typeset equations are embedded at print resolution. Conversion factors in substituted equations account for the input and result units.

The local PDF dependencies in vendor/pdf are jsPDF 4.2.0, MathJax 3.2.2 (TeX to SVG) and subsets of DejaVu Sans regular and bold. Their licenses are included in that directory.
