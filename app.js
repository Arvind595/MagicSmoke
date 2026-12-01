import { calculateDivider, formatQuantity, parseNumber, resistanceUnits } from './voltage-divider.js';
import { connectUpdates } from './updates.js';

const $ = id => document.getElementById(id);
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const calculators = [
  { name: 'Voltage divider', category: 'DC fundamentals', icon: 'divider', href: '#main', keywords: 'resistor resistance voltage negative rail bias tap attenuation' },
];

const form = $('divider-form');
const resistanceIds = ['r1', 'r2', 'r3'];
const storageKey = 'magicsmoke.voltage-divider.v1';
const defaults = {
  topology: '2', rail: 'ground', vin: '12', vref: '0',
  r1: '10', 'r1-unit': 'kohm', r2: '4.7', 'r2-unit': 'kohm', r3: '2.2', 'r3-unit': 'kohm',
};
const inputOptions = {
  topology: ['2', '3'],
  rail: ['ground', 'custom'],
  ...Object.fromEntries(resistanceIds.map(id => [`${id}-unit`, Object.keys(resistanceUnits)])),
};
let state = loadState();
let copyText = '';
let toastTimer;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey)) ?? {};
    return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
      const value = saved[key];
      const choices = inputOptions[key];
      const valid = typeof value === 'string' && (choices ? choices.includes(value) : value.length <= 80);
      return [key, valid ? value : fallback];
    }));
  } catch {
    return { ...defaults };
  }
}

function persistState() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Storage may be disabled. */ }
}

function syncForm() {
  form.elements.topology.value = state.topology;
  form.elements.rail.value = state.rail;
  for (const id of ['vin', ...resistanceIds, ...resistanceIds.map(id => `${id}-unit`)]) $(id).value = state[id];
}

function setTopology() {
  const count = Number(state.topology);
  const custom = state.rail === 'custom';
  const displayedReference = custom ? state.vref : '0';
  if ($('vref').value !== displayedReference) $('vref').value = displayedReference;
  $('vref').disabled = !custom;
  $('r3-field').hidden = count === 2;
  $('r3').disabled = count === 2;
  $('r3-unit').disabled = count === 2;
  $('r2-role').textContent = count === 2 ? 'Bottom resistor' : 'Middle resistor';
  $('tap-legend').textContent = count === 2 ? 'Output tap' : 'Output taps';
  $('schematic-variant').textContent = `${count} resistors`;
  $('result-grid').classList.toggle('has-two-taps', count === 3);
  return { count, custom };
}

function readInputs(count, custom) {
  const invalid = new Map();
  const vin = parseNumber(state.vin);
  const vref = custom ? parseNumber(state.vref) : 0;
  if (!Number.isFinite(vin)) invalid.set('vin', 'Enter a valid input voltage.');
  if (!Number.isFinite(vref)) invalid.set('vref', 'Enter a valid reference voltage, for example −5.');
  const resistors = resistanceIds.slice(0, count).map(id => {
    const value = parseNumber(state[id]) * resistanceUnits[state[`${id}-unit`]];
    if (!Number.isFinite(value) || value < 0) invalid.set(id, `Enter a nonnegative resistance for ${id.toUpperCase()}.`);
    return value;
  });

  let result;
  let message = invalid.values().next().value ?? '';
  if (invalid.size === 0) {
    try {
      result = calculateDivider(vin, vref, resistors);
    } catch (error) {
      message = error.message;
      if (resistors.every(value => value === 0)) resistanceIds.slice(0, count).forEach(id => invalid.set(id, message));
    }
  }
  for (const id of ['vin', 'vref', ...resistanceIds]) $(id).setAttribute('aria-invalid', String(invalid.has(id)));
  const error = $('input-error');
  error.textContent = message;
  error.hidden = !message;
  return { vin, vref, resistors, result };
}

function renderDiagram({ count, custom, vin, vref, resistors, result }) {
  const y = count === 2 ? [25, 123, 220] : [25, 89, 155, 220];
  const x = 167;
  const text = (position, baseline, value, type = '', anchor = 'start') =>
    `<text x="${position}" y="${baseline}" text-anchor="${anchor}" class="${type}">${value}</text>`;
  const voltage = value => formatQuantity(value, 'V', true);
  const wire = (d, css = '') => `<path class="wire ${css}" d="${d}"/>`;
  const start = `<circle class="rail-dot" cx="${x}" cy="${y[0]}" r="4"/>` +
    text(183, 29, 'VIN', 'drawing-label') + text(217, 29, voltage(vin), 'drawing-value');
  const last = y.at(-1);
  const end = custom
    ? `<circle class="rail-dot" cx="${x}" cy="${last}" r="4"/>`
    : wire(`M${x} ${last}v7m-9 0h18m-15 4h12m-9 4h6`);
  const parts = resistors.map((resistance, index) => {
    const center = (y[index] + y[index + 1]) / 2;
    const labelX = x - 21;
    const zigzag = `M${x} ${center - 19}l-7 4 14 5-14 5 14 5-14 5 14 5-7 4`;
    return wire(`M${x} ${y[index]}V${center - 19}M${x} ${center + 14}V${y[index + 1]}`) + wire(zigzag) +
      text(labelX, center - 1, `R${index + 1}`, 'drawing-label', 'end') +
      text(labelX, center + 15, formatQuantity(resistance >= 0 ? resistance : NaN, 'Ω', true), 'drawing-value', 'end');
  });
  const taps = y.slice(1, -1).map((baseline, index) => {
    const terminal = 232;
    const name = count === 2 ? 'VOUT' : `VTAP${index + 1}`;
    return wire(`M${x} ${baseline}H${terminal}`, 'tap-wire') +
      `<circle class="tap-dot" cx="${x}" cy="${baseline}" r="4.2"/><circle class="tap-terminal" cx="${terminal}" cy="${baseline}" r="3.8"/>` +
      text(244, baseline - 2, name, 'drawing-label drawing-tap') +
      text(244, baseline + 15, voltage(result?.taps[index].voltage), 'drawing-value');
  });
  const label = custom ? 'VREF' : 'GND';
  $('diagram').innerHTML = parts.join('') + taps.join('') + start + end + text(183, 224, label, 'drawing-label') + text(224, 224, voltage(vref), 'drawing-value');
  $('diagram').setAttribute('aria-label', `Series divider with ${count} resistors, from input ${voltage(vin)} to ${custom ? `reference ${voltage(vref)}` : 'ground'}, with ${count - 1} output ${count === 2 ? 'tap' : 'taps'}.`);
}

function renderResults({ count, custom, vin, vref, resistors, result }) {
  const f = formatQuantity;
  const taps = Array.from({ length: count - 1 }, (_, index) => {
    const tap = result?.taps[index];
    return {
      label: count === 2 ? 'Output voltage' : `Tap ${index + 1} voltage`,
      value: f(tap?.voltage, 'V'),
      note: tap ? `${count === 2 ? 'VOUT' : `VTAP${index + 1}`} · ${f(tap.ratio * 100, '%', true)} of rail span` : 'Relative to 0 V',
      primary: true,
    };
  });
  const metrics = [...taps,
    { label: 'Divider current', value: f(result?.current, 'A'), note: 'Signed from VIN to VREF' },
    { label: 'Total resistance', value: f(result?.total, 'Ω'), note: 'Series resistance' },
    { label: 'Total power', value: f(result?.power, 'W'), note: 'Resistor dissipation' },
  ];
  $('result-grid').innerHTML = metrics.map(({ label, value, note, primary }) =>
    `<div class="metric${primary ? ' primary' : ''}"><div class="metric-label">${label}</div><div class="metric-value">${value}</div><div class="metric-note">${note}</div></div>`).join('');

  $('resistor-table').tBodies[0].innerHTML = resistors.map((_, index) => {
    const part = result?.parts[index];
    return `<tr><th scope="row">R${index + 1}</th><td>${f(part?.drop, 'V')}</td><td>${f(part?.power, 'W')}</td></tr>`;
  }).join('');
  copyText = result ? [
    `Voltage divider · ${count} resistors · ideal, no load`,
    `VIN = ${f(vin, 'V')}, VREF = ${f(vref, 'V')}${custom ? '' : ' (ground)'}`,
    ...resistors.map((value, index) => `R${index + 1} = ${f(value, 'Ω')}`),
    ...metrics.map(({ label, value }) => `${label} = ${value}`),
    ...result.taps.map(({ ratio }, index) => `${count === 2 ? 'Output' : `Tap ${index + 1}`} ratio = ${f(ratio * 100, '%')}`),
    ...result.parts.map(({ drop, power }, index) => `R${index + 1} drop = ${f(drop, 'V')}, power = ${f(power, 'W')}`),
  ].join('\n') : '';
  $('copy').disabled = !copyText;
}

function render() {
  const { count, custom } = setTopology();
  const values = { count, custom, ...readInputs(count, custom) };
  renderDiagram(values);
  renderResults(values);
}

form.addEventListener('input', event => {
  const field = event.target;
  const key = field.name || field.id;
  if (!Object.hasOwn(defaults, key)) return;
  state[key] = field.value;
  persistState();
  render();
});
form.addEventListener('submit', event => event.preventDefault());
$('reset').addEventListener('click', () => {
  state = { ...defaults };
  syncForm();
  persistState();
  render();
  announce('Inputs reset');
});

function announce(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
}

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copyText);
    announce('Results copied');
  } catch {
    const field = document.createElement('textarea');
    field.value = copyText;
    field.className = 'copy-buffer';
    field.readOnly = true;
    document.body.append(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { /* Manual selection is available. */ }
    field.remove();
    $('copy').focus();
    announce(copied ? 'Results copied' : 'Clipboard unavailable. Select the results to copy them.');
  }
});

const catalog = $('catalog');
const query = $('catalog-query');

function updateCatalog() {
  const terms = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = calculators.filter(item => terms.every(term => `${item.name} ${item.category} ${item.keywords}`.toLowerCase().includes(term)));
  const categories = new Set(matches.map(item => item.category));
  $('catalog-results').innerHTML = matches.length ? [...categories].map(category =>
    `<section><h3>${category}</h3>${matches.filter(item => item.category === category).map(item =>
      `<a class="catalog-result" href="${item.href}">${icon(item.icon)}<span>${item.name}</span></a>`).join('')}</section>`).join('') : '<p>No calculators match your search.</p>';
}

function openCatalog() {
  if (document.querySelector('dialog[open]')) return;
  query.value = '';
  updateCatalog();
  catalog.showModal();
  query.focus();
}

document.querySelectorAll('[data-catalog]').forEach(button => button.addEventListener('click', openCatalog));
query.addEventListener('input', updateCatalog);
query.addEventListener('keydown', event => {
  if (event.key === 'Enter') $('catalog-results').querySelector('a')?.click();
});
$('catalog-results').addEventListener('click', event => {
  if (event.target.closest('a')) catalog.close();
});
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, textarea, select, [contenteditable]')) return;
  if (event.key === '/') {
    event.preventDefault();
    openCatalog();
  }
});

function revealReference() { $('reference').open = true; }
document.querySelector('.reference-link').addEventListener('click', revealReference);
window.addEventListener('hashchange', () => { if (location.hash === '#reference') revealReference(); });
if (location.hash === '#reference') revealReference();

const settings = $('settings-dialog');
const themeSelect = $('theme-select');
const deviceTheme = matchMedia('(prefers-color-scheme: dark)');
const themeKey = 'magicsmoke.theme';
try {
  const savedTheme = localStorage.getItem(themeKey);
  if (['light', 'dark', 'system'].includes(savedTheme)) themeSelect.value = savedTheme;
} catch { /* The default theme still works with storage disabled. */ }

function applyTheme() {
  const dark = themeSelect.value === 'dark' || (themeSelect.value === 'system' && deviceTheme.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#17172a' : '#f7f7ff';
}
applyTheme();
deviceTheme.addEventListener('change', applyTheme);
themeSelect.addEventListener('change', () => {
  applyTheme();
  try { localStorage.setItem(themeKey, themeSelect.value); } catch { /* Browser storage may be disabled. */ }
});
$('open-settings').addEventListener('click', () => settings.showModal());

let installPrompt;
const installButton = document.querySelector('[data-install]');
const installDialog = $('install-dialog');
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', () => { installPrompt = null; $('install-row').hidden = true; });
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) $('install-row').hidden = true;

installButton.addEventListener('click', async () => {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    try { await prompt.prompt(); return; } catch { /* Show the browser instructions. */ }
  }
  $('install-help').innerHTML = '<p><strong>Desktop and Android</strong> · Open the browser menu and look for Install app or Add to Home screen.</p><p><strong>iPhone and iPad</strong> · Open in Safari, tap Share, then choose Add to Home Screen.</p>';
  installDialog.showModal();
});

syncForm();
render();
connectUpdates(announce);
