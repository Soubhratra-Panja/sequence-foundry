/* All amounts use the same units. Returns are percentages, not fractions. */
const Foundry = (() => {
  'use strict';

  function validate(returns, capital, draw) {
    if (!Array.isArray(returns) || returns.length < 3 || returns.length > 9 ||
        !returns.every(x => Number.isFinite(x) && x >= -95 && x <= 200)) {
      throw new RangeError('Use 3–9 annual returns from −95% to 200%.');
    }
    if (!Number.isFinite(capital) || capital <= 0 || capital > 1e9 ||
        !Number.isFinite(draw) || draw < 0 || draw > 1e9) {
      throw new RangeError('Use positive capital and a nonnegative withdrawal, each up to ₹100 crore.');
    }
  }

  // Avoid treating a round-off residue on the final payment as a shortfall.
  function settle(available, draw) {
    const net = available - draw;
    return Math.abs(net) <= 1e-12 * Math.max(available, draw) ? 0 : net;
  }

  function trace(returns, capital, draw) {
    validate(returns, capital, draw);
    const balances = [capital];
    let firstMiss = null;
    let unpaid = 0;
    let growth = 1;
    let discountSum = 0;
    for (const [index, rate] of returns.entries()) {
      const factor = 1 + rate / 100;
      const net = settle(balances[index] * factor, draw);
      if (net < 0) {
        firstMiss ??= index + 1;
        unpaid -= net;
      }
      balances.push(Math.max(0, net));
      growth *= factor;
      discountSum += 1 / growth;
    }
    return { balances, ending: balances.at(-1), firstMiss, unpaid, capacity: capital / discountSum };
  }

  function distinctCount(values) {
    let total = 1;
    const seen = new Map();
    for (const [i, value] of values.entries()) {
      seen.set(value, (seen.get(value) || 0) + 1);
      total = total * (i + 1) / seen.get(value);
    }
    return total;
  }

  function quantile(sorted, fraction) {
    const position = fraction * (sorted.length - 1);
    const lower = Math.floor(position);
    return sorted[lower] + (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower);
  }

  // Visit each unique prefix once. One typed array per year avoids retaining
  // hundreds of thousands of separate paths in the browser.
  function analyze(returns, capital, draw) {
    validate(returns, capital, draw);
    const count = distinctCount(returns);
    const sorted = [...returns].sort((a, b) => a - b);
    const factors = sorted.map(rate => 1 + rate / 100);
    const years = sorted.length;
    const columns = sorted.map(() => new Float64Array(count));
    const limits = new Float64Array(count);
    let cursor = 0;
    let funded = 0;
    function walk(depth, used, balance, growth, discounts, complete) {
      if (depth === years) {
        limits[cursor++] = capital / discounts;
        if (complete) funded++;
        return;
      }
      for (let i = 0; i < years; i++) {
        if (used & (1 << i)) continue;
        if (i > 0 && sorted[i] === sorted[i - 1] && !(used & (1 << (i - 1)))) continue;
        const start = cursor;
        const net = settle(balance * factors[i], draw);
        const next = Math.max(0, net);
        const product = growth * factors[i];
        walk(depth + 1, used | (1 << i), next, product, discounts + 1 / product, complete && net >= 0);
        columns[depth].fill(next, start, cursor);
      }
    }
    walk(0, 0, capital, 1, 0, true);
    // Preserve a few actual trajectories before sorting columns independently.
    // Their positions span the enumeration. They do not estimate probabilities.
    const sampleSize = Math.min(count, 32);
    const paths = Array.from({ length: sampleSize }, (_, i) => {
      const rank = Math.floor((i + 0.5) * count / sampleSize);
      return [capital, ...columns.map(column => column[rank])];
    });
    for (const column of columns) column.sort();
    limits.sort();
    const bands = [0.1, 0.5, 0.9].map(p => [capital, ...columns.map(col => quantile(col, p))]);
    // Pick the largest threshold that covers the required number of orders.
    const required = Math.ceil(95 * count / 100);
    const threshold = limits[count - required];
    const draw95 = Math.floor(threshold + Number.EPSILON * threshold * years * 2);
    const final = columns.at(-1);
    return { count, funded, draw95, bands, paths, min: final[0], max: final.at(-1), median: bands[1].at(-1) };
  }

  function exchange(returns, i, j) {
    const copy = [...returns];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  }

  function swaps(returns, capital, draw) {
    const original = trace(returns, capital, draw);
    const pairs = [];
    for (let i = 0; i < returns.length; i++) {
      for (let j = i + 1; j < returns.length; j++) {
        const path = exchange(returns, i, j);
        const result = trace(path, capital, draw);
        const delta = result.ending - original.ending;
        pairs.push({ i, j, path, result, delta: Math.abs(delta) < 1e-6 ? 0 : delta });
      }
    }
    return pairs.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  }

  return { analyze, trace, swaps, exchange, distinctCount, validate };
})();

if (typeof module !== 'undefined') module.exports = Foundry;
