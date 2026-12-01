export const resistanceUnits = Object.freeze({ ohm: 1, kohm: 1e3, mohm: 1e6 });

export function parseNumber(text) {
  const normalized = text.trim().replace('−', '-').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) return NaN;
  return Number(normalized);
}

export function calculateDivider(vin, vref, resistors) {
  if (![2, 3].includes(resistors.length) || ![vin, vref, ...resistors].every(Number.isFinite) || resistors.some(value => value < 0)) {
    throw new RangeError('Enter finite rail voltages and two or three nonnegative resistances.');
  }

  const total = resistors.reduce((sum, value) => sum + value, 0);
  if (total === 0) throw new RangeError('Total resistance must be greater than zero.');
  const span = vin - vref;
  const current = span / total;
  const power = current * span;
  if (![total, span, current, power].every(Number.isFinite)) {
    throw new RangeError('These values exceed the calculation range.');
  }

  const taps = resistors.slice(1).map((_, index) => {
    const above = resistors.slice(0, index + 1).reduce((sum, value) => sum + value, 0);
    const below = resistors.slice(index + 1).reduce((sum, value) => sum + value, 0);
    const ratio = below / total;
    const voltage = vin === vref ? vin : vin * ratio + vref * (above / total);
    return { ratio, voltage };
  });
  const parts = resistors.map(resistance => {
    const drop = span * (resistance / total);
    return { resistance, drop, power: current * drop };
  });
  return { taps, current, power, total, parts };
}

const significant = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 6, useGrouping: false });
const scientific = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 6, useGrouping: false, notation: 'scientific' });
const short = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4, useGrouping: false });
const shortScientific = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4, useGrouping: false, notation: 'scientific' });

export function formatQuantity(value, unit, compact = false) {
  if (!Number.isFinite(value)) return '—';
  const engineering = unit !== 'V' && unit !== '%';
  const magnitude = Math.abs(value);
  const scales = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  const [scale, prefix] = engineering && magnitude ? scales.find(([factor]) => magnitude >= factor) ?? [1, ''] : [1, ''];
  const scaled = value === 0 ? 0 : value / scale;
  const useScientific = Math.abs(scaled) >= 1e6 || (scaled !== 0 && Math.abs(scaled) < 1e-4);
  const formatter = compact ? (useScientific ? shortScientific : short) : (useScientific ? scientific : significant);
  return `${formatter.format(scaled).replace('-', '−')}${unit === '%' ? '' : ' '}${prefix}${unit}`;
}
