# Sequence Foundry

[![Sequence Foundry chart comparing the original order and a swap of years 2 and 7](preview.svg)](https://soubhratra-panja.github.io/sequence-foundry/)

**[Launch the interactive simulator](https://soubhratra-panja.github.io/sequence-foundry/)** · [Download the offline HTML](https://github.com/Soubhratra-Panja/sequence-foundry/raw/refs/heads/gh-pages/index.html)

How much can the timing of a loss change a portfolio that pays a fixed amount every year? Compare any two years, then watch the difference unfold one withdrawal at a time.

## Try the eight-year experiment

The starting balance is ₹10,00,000. The withdrawal is ₹1,20,000 at the end of each year. The example uses synthetic annual returns of 14%, −26%, 9%, 32%, −9%, 7%, 21% and −4%.

| Experiment | Ending balance |
| --- | ---: |
| Original order | ₹1,94,419 |
| Exchange years 2 and 7 | ₹5,04,661 |
| Difference | +₹3,10,242 |

1. Press **Play**. The green line follows the original order. The blue line exchanges years 2 and 7.
2. Pause at year 2 or drag the slider there. The original balance is ₹6,34,800 and the alternative is ₹11,14,200. The ledger highlights the corresponding year.
3. Choose another pair in **Swap impact**. Press **Apply swap** to update the ledger or **Undo** to go back. Export the current order as CSV.
4. Set the annual withdrawal to zero and rerun the experiment. The order effect disappears because the same growth factors multiply together.

The speed button cycles through 1×, 2× and 0.5×. You can also click the plot to jump to a year. Each displayed amount is a year-end balance after the withdrawal. The faint lines show up to 32 actual paths selected at evenly spaced positions in the enumeration. The shaded band covers the 10th to 90th percentiles, calculated from all distinct orders.

The sample has 40,320 orderings. Exactly 36,329 cover all eight payments. A withdrawal of ₹1,14,790 covers 38,305 orderings, and raising it by ₹1 drops coverage to 38,303, just below the 95% threshold of 38,304.

## Model

For each period, multiply the opening balance by (1 + return / 100) before paying the withdrawal. The payment is capped at the available balance. The ledger records unpaid amounts without borrowing or carrying them into future payments. An account that reaches zero exactly as it pays the last withdrawal counts as fully funded.

The scenario accepts 3–9 annual returns from −95% to 200%. A sorted depth-first traversal skips duplicate values at each level. At most 362,880 orders are evaluated. The chart uses linear interpolation between ranked balances at each year. Its median and shaded band summarize the population at each date and can combine different paths.

For one ordering, let G(t) be the cumulative growth factor through year t. The maximum level year-end withdrawal is the initial balance divided by the sum of 1/G(t) over all years. The **95% coverage draw** ranks these amounts and rounds down to the largest whole-rupee withdrawal covered by at least 95% of distinct orderings.

The calculator assigns equal weight to each distinct order of the chosen returns. Treat the resulting coverage as a property of that scenario. The model assumes fixed nominal withdrawals and excludes taxes, fees and inflation.

## Development

Open `index.html` directly in a browser. The simulator uses no packages or external data. With Node.js 24, run the tests and regenerate the README graphic and offline HTML.

```sh
node --test engine.test.cjs
node build.cjs
```

`engine.js` contains the enumeration, payment and sensitivity calculations. `plot.js` draws both versions of the chart. `studio.js` handles playback, the swap matrix and CSV export. The `gh-pages` branch serves the generated `sequence-foundry.html` as `index.html`.
