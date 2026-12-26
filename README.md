# Sequence Foundry

Which two years matter most to a portfolio that pays a fixed amount every year? Sequence Foundry answers that question for a list of annual returns. It enumerates every distinct ordering, charts the range of outcomes, and lets you preview each two-year exchange.

## Run locally

Download and extract the repository, then open **index.html** in a modern browser. The app runs offline and uses no external data or packages.

## Try the eight-year experiment

The starting balance is ₹10,00,000. The withdrawal is ₹1,20,000 at the end of each year. The example uses synthetic annual returns of 14%, −26%, 9%, 32%, −9%, 7%, 21% and −4%.

| Experiment | Ending balance |
| --- | ---: |
| Original order | ₹1,94,419 |
| Exchange years 2 and 7 | ₹5,04,661 |
| Difference | +₹3,10,242 |

Select the cell for years 2 and 7 in **Swap impact**. The dotted line previews the exchange. Apply it to see the ledger change, then undo it. Next, set the withdrawal to zero and rerun the experiment. The order effect disappears because the same growth factors multiply together.

The sample has 40,320 orderings. Exactly 36,329 cover all eight payments. A withdrawal of ₹1,14,790 covers 38,305 orderings, and raising it by ₹1 drops coverage to 38,303, just below the 95% threshold of 38,304.

## Model

For each period, multiply the opening balance by (1 + return / 100) before paying the withdrawal. The payment is capped at the available balance. The ledger records unpaid amounts without borrowing or carrying them into future payments. An account that reaches zero exactly as it pays the last withdrawal counts as fully funded.

The scenario accepts 3–9 annual returns from −95% to 200%. A sorted depth-first traversal skips duplicate values at each level. At most 362,880 orders are evaluated. The chart uses linear interpolation between ranked balances at each year. Its median and shaded band summarize the population at each date and can combine different paths.

For one ordering, let G(t) be the cumulative growth factor through year t. The maximum level year-end withdrawal is the initial balance divided by the sum of 1/G(t) over all years. The **95% coverage draw** ranks these amounts and rounds down to the largest whole-rupee withdrawal covered by at least 95% of distinct orderings.

The calculator assigns equal weight to each distinct order of the chosen returns. Treat the resulting coverage as a property of that scenario. The model assumes fixed nominal withdrawals and excludes taxes, fees and inflation.

## Development

Run the regression suite with Node.js 24.

```sh
node --test engine.test.cjs
```

`engine.js` contains the enumeration, payment and sensitivity calculations. `studio.js` draws the chart, handles the swap matrix and exports the current ledger as CSV.
