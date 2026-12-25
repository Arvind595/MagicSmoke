# MagicSmoke changelog

## v0.4

- Added an overview that shows all 64 calculators by their schematic, with categories, search, favourites and recent tools.
- Rebuilt the calculator page for phones, tablets and desktops. Results stay in view while typing, and most tools fit a laptop screen without scrolling.
- Added a unit to every input, component markings such as 4k7, preferred-value stepping with the arrow keys, and results in engineering units.
- Brought back the 19 themes, which now apply before the first paint.
- MagicSmoke is now distributed only as an installable web app. Removed the single-file HTML download and its builder.
- Improved the WebAPK with app shortcuts, install screenshots, separate maskable icons and a status bar that follows the theme.
- Reduced the code loaded at launch from 4 MB to 0.1 MB and the initial offline download from 8.9 MB to 0.6 MB.
- Installed apps announce new versions and reject incomplete releases. Inputs survive restarts and updates.
- Merged the two release scripts and repaired the test suite.

## v0.3

- Restored the original calculator layout and added 19 Punchly themes.
- Moved release information and manual update checks into Reference.

## v0.2

- Adopted Punchly’s Light and Midnight palettes, Manrope typography, gradient result cards, and mobile navigation dock.
- Added Settings for appearance, app installation, and release highlights.
- Added manual and automatic update checks with an explicit Reload action. The worker verifies release assets before switching caches.

## v0.1

- Added a two- and three-resistor voltage divider calculator with ground or a custom lower rail, a live schematic, and output voltage, current, and power results.
- Added local input persistence, search, copy, standalone installation, and offline use.
