# MagicSmoke changelog

## v0.7

- The drawing of a chip resistor or capacitor no longer underlines the marking being edited. The part gets an outline instead, because a bar below the code has a meaning on real chip resistors.
- The SMD resistor code and its Excel export read the milliohms on Yageo’s low-ohm parts, such as `010` and `51`. The page also explains the bars that Yageo prints above and below some codes.

## v0.6

- Added a resistor colour code for 3 to 6 bands that also finds the colours of a value, an SMD resistor code decoder for 3 and 4 digits, R and L notation and EIA-96, and a capacitor marking decoder with tolerance letters and voltages.
- Markings that can be read in more than one way, such as `22R` or `106J`, list every reading with the likeliest first.
- The Excel export of a decoder decodes other colours and markings, too.
- The standard resistor finder and the colour code share one drawing. Rules with a name show it above the equation.
- Labels in the band-pass filter and linear ramp drawings no longer touch a line, and the enlarge button stays clear of labels on narrow phones.

## v0.5

- Added 14 everyday calculators in two new categories and among the resistors: Ohm’s law and power, series and parallel resistors and capacitors, voltage divider output, a three-resistor divider, capacitive and inductive reactance, LC resonance, RC charge and discharge, PCB trace width to IPC-2221, wire voltage drop and battery life.
- Ohm’s law starts from any two known values. Switching to another pair keeps the circuit.
- Added inductance, length, copper weight, wire gauge and battery capacity units. A unit can be typed behind the number, for example `2 oz` or `18 AWG`.
- The divider with a custom lower rail from v0.1 is back. Its unused module is gone.
- The tests now recalculate every Excel formula and compare it with the calculator.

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
