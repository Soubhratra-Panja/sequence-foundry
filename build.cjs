// No browser, network or build dependencies required.
const fs = require('node:fs');
const path = require('node:path');
const { trace, swaps, analyze } = require('./engine.js');
const { draw } = require('./plot.js');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html');
const offline = html.replace('<link rel="stylesheet" href="studio.css">', () => '<style>\n' + read('studio.css') + '</style>')
  .replace(/<script src="([\w.-]+\.js)"><\/script>/g, (_, file) => '<script>\n' + read(file) + '</script>');
const input = id => html.match(new RegExp('id="' + id + '"[^>]*value="([^"]+)"'))[1];
const rates = input('returns').split(',').map(Number);
const args = [rates, Number(input('capital')), Number(input('draw'))];
const summary = analyze(...args);
const current = trace(...args);
const pair = swaps(...args)[0];
const chart = draw(summary, current.balances, pair.result.balances, 1100, 338, true);
const money = n => '₹' + Math.round(n).toLocaleString('en-IN');
const poster = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 620" width="1200" height="620" font-family="Segoe UI, Arial, sans-serif" role="img" aria-labelledby="title desc">
  <title id="title">Sequence Foundry · Sequence risk simulator</title>
  <desc id="desc">Two orders of the same returns. The current order ends at ${money(current.ending)}. The swap ends at ${money(pair.result.ending)}.</desc>
  <defs><radialGradient id="back" cx="0" cy="0" r="1"><stop stop-color="#20493e"/><stop offset="1" stop-color="#0d2226"/></radialGradient></defs>
  <rect width="1200" height="620" rx="24" fill="url(#back)"/>
  <g fill="#ccfa76" transform="translate(58 37) skewX(-12)">
    <rect y="18" width="7" height="16"/><rect x="12" y="8" width="7" height="26"/>
    <rect x="24" width="7" height="34"/><rect x="36" y="14" width="7" height="20"/>
  </g>
  <text x="116" y="64" font-size="23" letter-spacing="-.4" font-weight="600" fill="#ecf7ef">Sequence Foundry</text>
  <rect x="880" y="32" width="265" height="44" fill="#1a3838" rx="22"/>
  <text x="1012" y="61" fill="#bde2d8" font-size="19" text-anchor="middle">${summary.count.toLocaleString('en-IN')} distinct orders</text>
  <text x="51" y="145" font-family="Georgia, serif" font-size="54" letter-spacing="-1.8" fill="#f7fbf2">Same returns, different years.</text>
  <g transform="translate(46 172)">${chart.markup}</g>
  <path d="M54 534H1146" stroke="#345354"/>
  <g font-size="21" fill="#c2d9d6">
    <circle cx="63" cy="575" r="7" fill="#ccfa76"/><text x="84" y="582">Original</text>
    <circle cx="416" cy="575" r="7" fill="#68d8fc"/><text x="437" y="582">Swap Y${pair.i + 1} ↔ Y${pair.j + 1}</text>
    <text x="854" y="582">Difference</text>
  </g>
  <g font-size="29" font-weight="600" text-anchor="end">
    <text x="333" y="584" fill="#ccfa76">${money(current.ending)}</text>
    <text x="759" y="584" fill="#68d8fc">${money(pair.result.ending)}</text>
    <text x="1145" y="584" fill="#f1f7ee">${pair.delta >= 0 ? '+' : '−'}${money(Math.abs(pair.delta))}</text>
  </g>
</svg>
`;
fs.writeFileSync(path.join(__dirname, 'preview.svg'), poster);
fs.writeFileSync(process.argv[2] || 'sequence-foundry.html', offline);
