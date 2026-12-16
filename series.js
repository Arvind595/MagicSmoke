'use strict';

// IEC 60063. The lower series are subsets of E24 or E192.
const preferred = (() => {
  const e24 = [10,11,12,13,15,16,18,20,22,24,27,30,33,36,39,43,47,51,56,62,68,75,82,91];
  const e192 = Array.from({length:192}, (_,i) =>
    i === 185 ? 920 : Math.round(100 * 10 ** (i / 192)));
  const sizes = [3,6,12,24,48,96,192];
  const tables = Object.fromEntries(sizes.map(n => {
    const base = n <= 24 ? e24 : e192;
    return ['E'+n, base.filter((_,i) => i % (base.length/n) === 0)];
  }));

  function match(target, series='E24', rule='nearest') {
    if (!(target > 0 && Number.isFinite(target)) || !Object.hasOwn(tables,series))
      throw RangeError('Choose a positive resistance and a valid series.');
    const values = tables[series];
    const power = Math.floor(Math.log10(target)) - Math.log10(values[0]);
    const candidates = [values.at(-1)/10,...values,values[0]*10,values[1]*10]
      .map(v => Number((v * 10**power).toPrecision(14)));
    const index = candidates.findIndex(v => v >= target*(1-1e-13));
    const upper = candidates[index], lower = candidates[index-1];
    if (!lower || !Number.isFinite(upper)) throw RangeError('Resistance outside supported range.');
    const exact = Math.abs(upper-target) <= target*1e-13;
    const pick = exact || rule==='up' || (rule==='nearest' && upper-target < target-lower-target*1e-13)
      ? index : index-1;
    const value = candidates[pick];
    return {value, below:candidates[pick-1], above:candidates[pick+1],
      error:exact ? 0 : 100*(value-target)/target};
  }
  return {names:Object.keys(tables), match, decade:name=>tables[name].map(v=>v/tables[name][0])};
})();
if (typeof module !== 'undefined') module.exports = preferred;
