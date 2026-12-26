'use strict';

(() => {
  const el = id => document.getElementById(id);
  const format = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  const axis = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
  const money = n => '₹' + format.format(Math.max(0, n));
  const deltaText = n => (n < -0.5 ? '−' : n >= 0.5 ? '+' : '') + money(Math.abs(n));
  const label = n => (n > 0 ? '+' : '') + n + '%';
  const form = el('scenario');
  const history = [];
  let capital, draw, rates, summary, current, pairs, selected, first;
  let busy = false;

  function text(id, value) {
    el(id).textContent = value;
  }

  function part(tag, parent, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  }

  function chart() {
    if (!current) return;
    const canvas = el('chart');
    const ctx = canvas.getContext('2d');
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    const [low, middle, high] = summary.bands;
    const cap = Math.max(...high, ...current.balances, ...selected.result.balances) * 1.06;
    const x = i => 64 + (width - 80) * i / rates.length;
    const y = amount => height - 30 - (height - 46) * amount / cap;
    ctx.font = '12px "Segoe UI", sans-serif';
    ctx.fillStyle = '#52685e';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const amount = i * cap / 4;
      ctx.fillText('₹' + axis.format(amount), 56, y(amount) + 4);
      ctx.fillStyle = '#e1e8e3';
      ctx.fillRect(x(0), y(amount), width - 80, 1);
      ctx.fillStyle = '#52685e';
    }
    ctx.textAlign = 'center';
    for (let i = 0; i <= rates.length; i++) {
      ctx.fillText(i ? 'Y' + i : 'Start', x(i), height - 6);
    }
    ctx.beginPath();
    high.forEach((amount, i) => ctx.lineTo(x(i), y(amount)));
    for (let i = rates.length; i >= 0; i--) ctx.lineTo(x(i), y(low[i]));
    ctx.closePath();
    ctx.fillStyle = '#dcebe4';
    ctx.fill();
    function line(values, color, weight, dash) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      ctx.lineJoin = 'round';
      ctx.setLineDash(dash);
      values.forEach((amount, i) => ctx.lineTo(x(i), y(amount)));
      ctx.stroke();
    }
    line(middle, '#728580', 1.7, [6, 5]);
    line(selected.result.balances, '#344cbd', 2.4, [3, 4]);
    line(current.balances, '#036d58', 3, []);
    current.balances.forEach((amount, i) => {
      ctx.fillStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x(i), y(amount), 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    canvas.setAttribute('aria-label', 'Current order ends at ' + money(current.ending) +
      '. Median ends at ' + money(summary.median) + '. Swap preview ends at ' + money(selected.result.ending));
  }

  function preview(pair) {
    selected = pair;
    text('pair', 'Year ' + (pair.i + 1) + ' ↔ Year ' + (pair.j + 1));
    text('effect', deltaText(pair.delta));
    text('swap-note', 'Dotted line ends at ' + money(pair.result.ending) + '. ' +
      (pair.result.firstMiss ? 'First shortfall in year ' + pair.result.firstMiss + '.' : 'All withdrawals covered.'));
    for (const button of el('matrix').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.pair === pair.i + '-' + pair.j));
    }
    el('apply').disabled = rates[pair.i] === rates[pair.j];
    chart();
  }

  function matrix() {
    const grid = el('matrix');
    grid.replaceChildren();
    const peak = Math.abs(pairs[0].delta);
    const lookup = rates.map(() => []);
    for (const pair of pairs) {
      lookup[pair.i][pair.j] = pair;
      lookup[pair.j][pair.i] = pair;
    }
    part('span', grid, '');
    rates.forEach((_, i) => part('span', grid, i + 1));
    rates.forEach((_, i) => {
      part('span', grid, i + 1);
      rates.forEach((__, j) => {
        if (i === j) {
          part('span', grid, '').className = 'diagonal';
          return;
        }
        const pair = lookup[i][j];
        const power = peak ? Math.abs(pair.delta) / peak : 0;
        const color = pair.delta >= 0 ? '0,112,85' : '178,65,36';
        const cell = part('button', grid, power ? (pair.delta > 0 ? '+' : '−') : '·');
        cell.style.background = power ? 'rgba(' + color + ',' + (0.1 + power * 0.9) + ')' : '#edf1ee';
        cell.style.color = power > 0.53 ? '#fff' : '#152f27';
        cell.dataset.pair = pair.i + '-' + pair.j;
        cell.title = 'Swap years ' + (i + 1) + ' and ' + (j + 1) + ' · ' + deltaText(pair.delta);
        cell.setAttribute('aria-label', cell.title);
        cell.onclick = () => preview(pair);
      });
    });
  }

  function rows() {
    return rates.map((rate, i) => {
      const opening = current.balances[i];
      const paid = Math.min(draw, opening * (1 + rate / 100));
      return [i + 1, rate, opening, paid, draw - paid, current.balances[i + 1]];
    });
  }

  function renderOrder() {
    first = null;
    text('tile-note', 'Pick two years to exchange their returns.');
    el('undo').disabled = history.length === 0;
    el('returns').value = rates.join(', ');
    current = Foundry.trace(rates, capital, draw);
    pairs = Foundry.swaps(rates, capital, draw);
    text('ending', money(current.ending));
    text('ending-note', current.firstMiss ? 'First shortfall in year ' + current.firstMiss :
      'All ' + rates.length + ' withdrawals covered');
    text('largest', deltaText(pairs[0].delta));
    text('largest-note', pairs[0].delta ? 'Exchange years ' + (pairs[0].i + 1) + ' and ' + (pairs[0].j + 1) :
      'Every pair gives the same finish');
    document.documentElement.style.setProperty('--n', rates.length);
    const tiles = el('tiles');
    tiles.replaceChildren();
    rates.forEach((value, i) => {
      const tile = part('button', tiles, '');
      if (value < 0) tile.className = 'negative';
      part('small', tile, 'Y' + (i + 1));
      tile.append(label(value));
      tile.setAttribute('aria-pressed', 'false');
      tile.onclick = () => {
        if (first === null) {
          first = i;
          tile.setAttribute('aria-pressed', 'true');
          text('tile-note', 'Choose a year to swap with year ' + (i + 1) + ', or select it again to cancel.');
        } else if (first === i) {
          first = null;
          tile.setAttribute('aria-pressed', 'false');
          text('tile-note', 'Pick two years to exchange their returns.');
        } else {
          change(Foundry.exchange(rates, first, i));
        }
      };
    });
    const ledger = el('ledger');
    ledger.replaceChildren();
    for (const [year, rate, ...amounts] of rows()) {
      const tr = part('tr', ledger, '');
      part('td', tr, year);
      const td = part('td', tr, label(rate));
      if (rate < 0) td.className = 'negative';
      amounts.forEach(n => part('td', tr, money(n)));
    }
    matrix();
    preview(pairs[0]);
  }

  function change(next) {
    if (busy || !form.reportValidity()) return;
    history.push(rates);
    rates = next;
    renderOrder();
  }

  function lockResults(locked) {
    el('results').inert = locked;
    el('export').disabled = locked;
  }

  function run() {
    const values = el('returns').value.split(',').map(value => value.trim() === '' ? NaN : Number(value));
    const initial = el('capital').valueAsNumber;
    const withdrawal = el('draw').valueAsNumber;
    try {
      Foundry.validate(values, initial, withdrawal);
    } catch (error) {
      text('error', error.message);
      el('error').hidden = false;
      return;
    }
    el('error').hidden = true;
    busy = true;
    lockResults(true);
    for (const input of form.querySelectorAll('input')) input.readOnly = true;
    el('run').disabled = true;
    text('orders', 'Computing all distinct orders…');
    // Yield for a paint before enumerating a large scenario.
    requestAnimationFrame(() => setTimeout(() => {
      summary = Foundry.analyze(values, initial, withdrawal);
      rates = values;
      capital = initial;
      draw = withdrawal;
      history.length = 0;
      text('orders', format.format(summary.count) + (summary.count === 1 ? ' distinct order' : ' distinct orders'));
      text('funded', (100 * summary.funded / summary.count).toFixed(1) + '%');
      text('funded-note', format.format(summary.funded) + ' of ' + format.format(summary.count) + ' orders');
      text('limit', money(summary.draw95));
      renderOrder();
      busy = false;
      lockResults(false);
      for (const input of form.querySelectorAll('input')) input.readOnly = false;
      el('run').disabled = false;
    }, 0));
  }

  form.onsubmit = event => { event.preventDefault(); if (!busy) run(); };
  form.oninput = () => {
    lockResults(true);
    el('error').hidden = true;
    text('orders', 'Run analysis to update results');
  };
  el('reverse').onclick = () => change([...rates].reverse());
  el('apply').onclick = () => change(selected.path);
  el('undo').onclick = () => {
    if (history.length && !busy) {
      rates = history.pop();
      renderOrder();
    }
  };
  el('reset').onclick = () => {
    if (busy) return;
    form.reset();
    run();
  };
  el('method').onclick = () => el('details').showModal();
  el('export').onclick = () => {
    if (!current || busy) return;
    const lines = ['Year,Return_percent,Opening_INR,Paid_INR,Unpaid_INR,Closing_INR'];
    for (const [year, rate, ...amounts] of rows()) {
      lines.push([year, rate, ...amounts.map(n => n.toFixed(2))].join(','));
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], {type:'text/csv'}));
    a.download = 'sequence-foundry.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  new ResizeObserver(chart).observe(el('chart'));
  run();
})();
