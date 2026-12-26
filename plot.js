/* Shared SVG geometry for the interactive simulator and GitHub's script-free preview. */
const SequencePlot = (() => {
  'use strict';
  const axis = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
  const round = x => Math.round(x * 10) / 10;
  const lime = '#ccfa76', sky = '#68d8fc';

  function draw(summary, current, variant, width, height, poster = false) {
    const [low, median, high] = summary.bands;
    const n = current.length - 1;
    const font = poster ? 17 : width < 410 ? 10 : 12;
    const left = poster ? 92 : width < 410 ? 53 : 70;
    const right = width - (poster ? 28 : 13);
    const top = 14, base = height - (poster ? 40 : 26);
    const maximum = Math.max(...high, ...current, ...variant);
    const step = 10 ** Math.floor(Math.log10(maximum / 4));
    const tick = Math.ceil(maximum / (4 * step)) * step;
    const x = i => round(left + (right - left) * i / n);
    const y = v => round(base - (base - top) * v / (4 * tick));
    const point = (v, i) => `${x(i)},${y(v)}`;
    const path = values => 'M' + values.map(point).join(' ');
    const line = (d, color, weight, extra = '') =>
      `<path d="${d}" stroke="${color}" stroke-width="${weight}" fill="none" ${extra}/>`;
    const grid = [];
    for (let i = 0; i <= 4; i++) {
      const pos = y(tick * i);
      grid.push(`<path d="M${left} ${pos}H${right}" stroke="#2d494a"/>
        <text x="${left - 11}" y="${pos + font * .35}" text-anchor="end">₹${axis.format(i * tick)}</text>`);
    }
    for (let i = 0; i <= n; i++) {
      grid.push(`<path d="M${x(i)} ${top}V${base}" stroke="#294344" stroke-dasharray="2 5"/>
        <text x="${x(i)}" y="${height - 5}" text-anchor="middle">${i ? 'Y' + i : 'Start'}</text>`);
    }
    function trace(values, color) {
      const d = path(values);
      return line(d, color, poster ? 15 : 9, 'opacity=".07"') +
        line(d, color, poster ? 4.5 : 2.8) +
        values.map((v,i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${poster ? 5 : 3.2}" fill="#112829" stroke="${color}" stroke-width="2"/>`).join('');
    }
    const reveal = poster ? `<style>
      @keyframes reveal { from { transform: scaleX(0) } to { transform: scaleX(1) } }
      @media (prefers-reduced-motion: no-preference) {
        #window { transform-origin: ${left - 10}px 0; animation: reveal 4.8s ease-in-out both; }
      }
    </style>` : '';
    const markup = `${reveal}<defs>
      <clipPath id="field"><rect x="${left}" y="${top}" width="${right - left}" height="${base - top}"/></clipPath>
      <clipPath id="played"><rect id="window" x="${left - 10}" width="${right - left + 20}" height="${height}"/></clipPath>
      <linearGradient id="percentiles" x2="0" y2="1">
        <stop stop-color="#49c8b2" stop-opacity=".23"/><stop offset="1" stop-color="#58b2be" stop-opacity=".08"/>
      </linearGradient>
    </defs>
    <g font-size="${font}" fill="#a7c2bf">${grid.join('')}</g>
    <g clip-path="url(#field)">
      <path d="${path(high)} L${low.map(point).reverse().join(' ')} Z" fill="url(#percentiles)"/>
      <g opacity=".16">${summary.paths.map(values => line(path(values), '#6fbeb5', 1)).join('')}</g>
      ${line(path(median), '#b0cac8', poster ? 2 : 1.5, 'stroke-dasharray="5 6"')}
    </g>
    <g clip-path="url(#played)" stroke-linejoin="round">${trace(variant, sky)}${trace(current, lime)}</g>`;
    // Cursor motion interpolates pixels only. The side-by-side amounts always
    // describe a completed year, including at a payment shortfall.
    function cursor(position) {
      const t = Math.max(0, Math.min(n, position));
      const i = Math.floor(t);
      const at = series => y(series[i] + (t - i) * (series[Math.min(n,i+1)] - series[i]));
      return { x: x(t), currentY: at(current), variantY: at(variant),
        width: x(t) - left + (t === n ? 20 : 10), year: i };
    }
    return { markup, cursor, left, right, base, top };
  }
  return { draw };
})();
if (typeof module !== 'undefined') module.exports = SequencePlot;
