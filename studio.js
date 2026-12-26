'use strict';

(() => {
  const el = id => document.getElementById(id);
  const format = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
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

  const timeline = el('timeline');
  const svg = el('chart');
  const speeds = [1, 2, 0.5];
  let movie, position = 0, active = false, frame = 0, speed = 0, lastTime;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function seek(t) {
    // Snap floating-point frame sums at exact payment dates.
    const nearest = Math.round(t);
    position = Math.max(0, Math.min(rates.length, Math.abs(t - nearest) < 1e-10 ? nearest : t));
    const { x, currentY, variantY, width, year } =
      movie.cursor(reducedMotion.matches ? Math.floor(position) : position);
    el('window').setAttribute('width', width);
    el('cursor').setAttribute('transform', 'translate(' + x + ' 0)');
    el('green').setAttribute('cy', currentY);
    el('sky').setAttribute('cy', variantY);
    if (movie.year !== year) {
      movie.year = year;
      const base = current.balances[year], variant = selected.result.balances[year];
      const name = year === 0 ? 'Start' : 'Year ' + year + ' of ' + rates.length;
      text('year', name);
      text('now', money(base));
      text('then', money(variant));
      text('gap', deltaText(variant - base));
      timeline.value = year;
      timeline.setAttribute('aria-valuetext', name + ', current ' + money(base) + ', swap ' + money(variant));
      for (const [i, row] of Array.from(el('ledger').children).entries()) {
        row.classList.toggle('focus-year', year === i + 1);
      }
    }
  }

  function pause() {
    active = false;
    cancelAnimationFrame(frame);
    text('play', 'Play');
  }

  function advance(now) {
    if (!active) return;
    if (lastTime !== undefined) seek(position + Math.min(now - lastTime, 100) * speeds[speed] / 950);
    lastTime = now;
    if (position === rates.length) pause();
    else frame = requestAnimationFrame(advance);
  }

  el('play').onclick = () => {
    if (active) {
      pause();
      seek(Math.round(position));
      return;
    }
    if (position === rates.length) seek(0);
    active = true;
    lastTime = undefined;
    text('play', 'Pause');
    frame = requestAnimationFrame(advance);
  };

  timeline.oninput = () => { pause(); seek(timeline.valueAsNumber); };
  el('speed').onclick = () => {
    speed = (speed + 1) % speeds.length;
    text('speed', speeds[speed] + '×');
    el('speed').setAttribute('aria-label', 'Playback speed ' + speeds[speed] + ' times. Change speed.');
  };
  svg.onclick = event => {
    if (!movie) return;
    const px = event.clientX - svg.getBoundingClientRect().left;
    pause();
    seek(Math.round((px - movie.left) * rates.length / (movie.right - movie.left)));
  };

  function chart() {
    if (!current || !svg.clientWidth) return;
    const width = svg.clientWidth, height = svg.clientHeight;
    movie = SequencePlot.draw(summary, current.balances, selected.result.balances, width, height);
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.innerHTML = movie.markup +
      '<g id="cursor"><path d="M0 ' + movie.top + ' V' + movie.base + '" stroke="#c4d9d6" stroke-dasharray="2 4"/>' +
      '<circle id="sky" r="5" stroke="#102c2b" stroke-width="2" fill="#68d8fc"/>' +
      '<circle id="green" r="5" stroke="#102c2b" stroke-width="2" fill="#ccfa76"/></g>';
    svg.setAttribute('aria-label', 'Current order ends at ' + money(current.ending) +
      '. Median ends at ' + money(summary.median) + '. Swap preview ends at ' + money(selected.result.ending));
    seek(position);
  }

  function preview(pair) {
    pause();
    position = rates.length;
    timeline.max = rates.length;
    selected = pair;
    text('alternative', 'Swap Y' + (pair.i + 1) + ' ↔ Y' + (pair.j + 1));
    text('pair', 'Year ' + (pair.i + 1) + ' ↔ Year ' + (pair.j + 1));
    text('effect', deltaText(pair.delta));
    text('swap-note', 'Blue line ends at ' + money(pair.result.ending) + '. ' +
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
    if (locked) pause();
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
