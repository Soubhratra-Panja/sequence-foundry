const test = require('node:test');
const assert = require('node:assert/strict');
const { analyze, trace, swaps, exchange, distinctCount } = require('./engine.js');
const { draw } = require('./plot.js');

const sample = [14, -26, 9, 32, -9, 7, 21, -4];
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' differs from ' + b);

test('compounds before withdrawing and records the first partial payment', () => {
  const result = trace([20, -50, 100], 100, 45);
  assert.deepEqual(result.balances, [100, 75, 0, 0]);
  assert.equal(result.firstMiss, 2);
  assert.equal(result.unpaid, 52.5);
});

test('a zero balance after a fully paid final withdrawal counts as funded', () => {
  const result = analyze([0, 0, 0], 300, 100);
  assert.equal(result.funded, 1);
  assert.equal(result.count, 1);
  assert.equal(result.draw95, 100);
  assert.equal(result.max, 0);
  assert.equal(trace([0, 0, 0], 300, 101).firstMiss, 3);
});

test('repeated values are enumerated only once per distinct ordering', () => {
  assert.equal(distinctCount([4, 4, 8, 8, 8]), 10);
  const report = analyze([100, 0, 0], 100, 20);
  assert.equal(report.count, 3);
  assert.deepEqual([report.min, report.median, report.max], [100, 120, 140]);
  assert.deepEqual(report.bands[1], [100, 80, 140, 120]);
});

test('with no withdrawals every ordering ends at the same value', () => {
  const report = analyze(sample, 1000000, 0);
  close(report.min, report.max);
  assert.ok(swaps(sample, 1000000, 0).every(pair => pair.delta === 0));
  assert.equal(report.funded, report.count);
});

test('the example covers 95% at the boundary and fewer orders one rupee above', () => {
  const result = analyze(sample, 1000000, 120000);
  assert.equal(result.count, 40320);
  assert.equal(result.funded, 36329);
  assert.equal(result.draw95, 114790);
  const required = Math.ceil(result.count * 0.95);
  assert.ok(analyze(sample, 1000000, result.draw95).funded >= required);
  assert.ok(analyze(sample, 1000000, result.draw95 + 1).funded < required);
});

test('the most influential exchange is reversible and leaves the input intact', () => {
  const pairs = swaps(sample, 1000000, 120000);
  assert.equal(pairs.length, 28);
  const { i, j, delta, path } = pairs[0];
  assert.deepEqual([i, j], [1, 6]);
  close(delta, 310242.06411264);
  assert.deepEqual(exchange(path, i, j), sample);
  assert.equal(sample[1], -26);
});

test('all paths may fall short, including the first payment', () => {
  const report = analyze([-95, -90, -80], 100, 250);
  assert.equal(report.funded, 0);
  assert.equal(report.max, 0);
  assert.equal(report.draw95, 0);
});

test('invalid scenarios fail before enumeration', () => {
  for (const values of [[1, 2], [NaN, 0, 3], [-100, 1, 1], Array(10).fill(3)]) {
    assert.throws(() => analyze(values, 1000, 10), RangeError);
  }
  assert.throws(() => trace(sample, 0, 0), RangeError);
  assert.throws(() => trace(sample, 100, -1), RangeError);
});

test('the backdrop keeps actual trajectories before percentile sorting', () => {
  const report = analyze([100, 0, 0], 100, 20);
  assert.deepEqual(report.paths, [
    [100, 80, 60, 100], [100, 80, 140, 120], [100, 180, 160, 140]
  ]);
  const large = analyze(sample, 1000000, 120000);
  assert.equal(large.paths.length, 32);
  assert.ok(large.paths.every(path => path[0] === 1000000 && path.length === 9));
});

test('the replay cursor interpolates chart points and stops at both endpoints', () => {
  const report = analyze(sample, 1000000, 120000);
  const base = trace(sample, 1000000, 120000);
  const variant = swaps(sample, 1000000, 120000)[0].result;
  for (const width of [260, 640, 1100]) {
    const plot = draw(report, base.balances, variant.balances, width, 280);
    assert.equal(plot.cursor(-1).x, plot.left);
    assert.equal(plot.cursor(10).x, plot.right);
    assert.equal(plot.cursor(1).currentY, plot.cursor(1).variantY);
    assert.ok(plot.cursor(2).currentY > plot.cursor(2).variantY);
    assert.equal(plot.cursor(3.5).year, 3);
    assert.ok(Math.abs(plot.cursor(3.5).currentY -
      (plot.cursor(3).currentY + plot.cursor(4).currentY) / 2) <= .11);
    assert.doesNotMatch(plot.markup, /NaN|Infinity|undefined/);
  }
});

test('fully depleted paths stay on the baseline through the final year', () => {
  const report = analyze([0, 0, 0], 100, 300);
  const [path] = report.paths;
  const plot = draw(report, path, path, 360, 215);
  assert.equal(plot.cursor(1).currentY, plot.base);
  assert.equal(plot.cursor(3).variantY, plot.base);
});
