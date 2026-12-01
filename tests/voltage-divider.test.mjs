import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateDivider, formatQuantity } from '../voltage-divider.js';

test('the default grounded divider retains its result', () => {
  const result = calculateDivider(12, 0, [10000, 4700]);
  assert.equal(formatQuantity(result.taps[0].voltage, 'V'), '3.83673 V');
  assert.equal(result.total, 14700);
});

test('a three-resistor divider reports both taps relative to zero', () => {
  const result = calculateDivider(12, -5, [10000, 4700, 2200]);
  assert.deepEqual(result.taps.map(tap => formatQuantity(tap.voltage, 'V')), ['1.94083 V', '−2.78698 V']);
  assert.ok(Math.abs(result.parts.reduce((sum, part) => sum + part.power, 0) - result.power) < 1e-12);
});

test('signed current and zero-ohm links are supported, with invalid stacks rejected', () => {
  const result = calculateDivider(-12, 3, [0, 20, 0]);
  assert.deepEqual(result.taps.map(tap => tap.voltage), [-12, 3]);
  assert.equal(result.current, -0.75);
  assert.throws(() => calculateDivider(12, 0, [0, 0]), /greater than zero/);
});
