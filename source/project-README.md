# Forecasting ten-minute volatility on unseen stocks

Garrett Peuse · Data Science, Fall 2026 · Optiver realized-volatility project

For each stock and ten-minute window, forecast the realized volatility of the
**next** ten minutes from the current window's order book and trades. The
test stocks never appear in training, so every model is validated on stocks
it has not seen.

## Result

| | RMSPE (lower is better) |
|---|---:|
| Naive forecast: next window = this window | 0.345 |
| First submitted model: one XGBoost tree | 0.261 |
| **Submitted model: volatility-gated blend**, out of fold on all 86 training stocks | **0.244** |
| Submitted blend, 85 stocks without the outlier stock 11 | 0.232 |
| **Submitted estimate of the test RMSPE** | **0.2333** |

The submitted model blends four members, each averaged over five seeds: one
XGBoost tree, three "specialist" trees (one per third of current volatility),
a small neural net, and a wide neural net. The blend weights are
non-negative, sum to one, and are fitted separately for each volatility
third.

Three findings carry the project:

1. **Model structure mattered more than more features.** After the first 38
   columns, no feature group moved the error by more than the tree's own
   seed-to-seed noise. The gains came from splitting by volatility regime and
   blending different model types.
2. **One stock can steer a pooled metric.** Stock 11 is 1% of the rows and
   about 18% of the squared error. It nearly chose the feature list, so every
   later decision is reported on all 86 stocks and on the 85 without it.
3. **Different model types made different mistakes.** The blend beats the
   single tree on 5 of 5 folds and 83 of 86 stocks.

## Deliverables

| File | What it is |
|---|---|
| `final/optiver_final.ipynb` | The project notebook: features, selection, XGBoost and neural-network tuning, the blend, validation, and the test-RMSPE estimate. Executed, with outputs. |
| `final/optiver_lib.py` | All project code in one module, imported by the notebook. |
| `report/optiver_report.qmd` | The Quarto report source. |
| `report/optiver_report.html` | The rendered report (self-contained). |
| `workflow_attempt_17/outputs/final_submission.csv` | The 99,580 test forecasts. |
| `workflow_attempt_17/outputs/final_estimate.json` | The submitted RMSPE estimate, 0.2333. |

## Rules the work follows

- **Stocks are held out, not rows.** Validation uses five stock-grouped
  folds. A row-level split would let a model learn each stock's usual level.
- **The metric is RMSPE.** Trees are trained with weights of 1 / target²,
  rescaled to mean 1 in each training fold. The nets use the squared
  percentage error directly as their loss, with a softplus output.
- **`stock_id` is never a feature, and `time_id` is not a clock.** Each
  feature uses one stock and one window only.
- **The `stock_id`s are course labels.** The professor remapped them away
  from the public Kaggle ids, so the same integer is not the same stock.
  Nothing here is joined to, or compared with, public results by id.
- **Polars, not pandas**, for reading the data.

## Data

The course data is not in this repository. Put the six files in
`data/project/`:

```
book_train.parquet   book_test.parquet
trade_train.parquet  trade_test.parquet
train_targets.csv    test_targets_submission_format.csv
```

Feature tables, model forecasts, and checkpoints (Parquet files) are derived
from that data and are also left out of the repository because of their size.
Running a workflow's `python/` scripts recreates them. The CSV, JSON, figure,
and HTML outputs are included.

## Running

Python 3.12 with Polars, NumPy, XGBoost, PyTorch, scikit-learn, and
matplotlib. Quarto renders the report.

```bash
# The notebook (about 2-3 minutes once the workflow outputs exist)
cd final && jupyter nbconvert --to notebook --execute --inplace optiver_final.ipynb

# The report
cd report && QUARTO_PYTHON=$(which python) quarto render optiver_report.qmd
```

`MODE = "full"` in the notebook's first cell rebuilds every feature from the
raw data and retrains every model into `final/rebuild/`.

## Repository layout

```
Part_0/                 orientation: the assignment, the scoring, the data, first plots
notebooks/              the professor's assignment and naive baseline
workflow_attempt_N/     one experiment per folder (below)
final/                  the project notebook and code library
report/                 the Quarto report
presentation/           code for the presentation figures
```

Each workflow folder has the same shape:

```
README.md          what the step does and how to run it
assumptions.md     the decisions behind it
insights.md        what the result means
python/            the code
notebooks/         an executed walk-through
outputs/           scores, tables, forecasts
figures/           plots
reports/           a rendered HTML report
```

## The workflows

Each workflow is one bounded experiment with its comparison and adoption
rule written down before it ran. Scores are out of fold unless noted. "The
17 stocks" is a holdout set that was used for development before the
all-86 five-fold scheme replaced it.

### Baseline and features

| # | Step | What happened |
|---|---|---|
| 1 | **Naive forecast** | Reproduces the professor's baseline: predict the next window with the current window's realized volatility. RMSPE 0.3447 on the training labels. Writes a test-shaped file. |
| 2 | **Feature groups** | Builds volatility, spread, trade, and book-size features and scores each group on one stock holdout with a fixed XGBoost. |
| 3 | **The clock inside the window** | Adds when the variance happened: each minute's share, the variance-weighted second, the heaviest minute. These 38 columns become the cached feature table used by everything later. |
| 4 | **Volatility specialists** | One tree per third of current volatility (cuts set on the training stocks). The gain is in the wild third: 0.241 → 0.235 on the 17 stocks. |
| 5 | **Path groups** | k-means on the ten minute-shares, used as indicator columns and as separate trees. Not adopted. |

### Selection and tree tuning

| # | Step | What happened |
|---|---|---|
| 6 | **Block selection and tuning** | Backward elimination by feature block and staged XGBoost tuning on five stock folds. Picks a 30-column list and depth 3, 200 trees, learning rate 0.1. On the 17 stocks the shorter list is worse (0.2417 vs 0.2383 for all 38 columns). |
| 7 | **Selection, stock by stock** | Explains workflow 6: dropping spread lowered the mean only because stock 11 went from 1.185 to 0.779, while 66 of the other 68 stocks got worse. All 38 columns are kept. |
| 8 | **Weight scale** | The raw 1 / target² weights bottom out near 200, so `min_child_weight` could never bind. Rescaling them to mean 1 per fold made it tunable; it settles at 5 with lambda 1. Held-out RMSPE 0.241724 → 0.241651. |
| 9 | **All-86 scoring** | Replaces the 17-stock holdout with five folds over all 86 stocks. The specialists pool lower than one tree on every fold. |

### More features (none adopted)

| # | Step | What happened |
|---|---|---|
| 10 | **WAP, midpoint, and joint liquidity** | 14 features. Each group helps when added alone, but the changes are driven by stock 11. |
| 12 | **Path regression and reversal** | 15 features on a five-second price grid. Mixed by seed and by stock. |
| 13 | **Burst recovery** | What happens after the heaviest minute. Lower on 14 of the 17 stocks, but on only 1 of 3 seeds in the pool. |
| 14 | **Sampling clocks** | Realized volatility read every 5, 15, and 30 seconds. Lower in 0 of 3 seeds once stock 11 is removed. |

### Neural networks and the blend

| # | Step | What happened |
|---|---|---|
| 11 | **Two neural nets** | A small net (one layer of 32) and a wide net (128 → 64, dropout) trained on the squared percentage error. Close to the tree on the 17 stocks. |
| 15 | **The gated blend** | Tree, specialists, small net, and wide net at five seeds each, blended with cross-fitted weights per volatility third. Stock 11 is left out of fitting the weights but kept in every score. **0.2439 on 86, 0.2319 on 85**, against 0.2608 for the tree. This is the submitted model. |
| 16 | **Outlier experiments** | Retraining without stock 11 is a tie. An "outlier funnel" classifier (AUC about 0.62) helps stock 11 and hurts the rest. Not adopted. |
| 17 | **The test-RMSPE estimate** | Each test stock's error is predicted from the five training stocks with the most similar book profile, which beats a constant by 45% in leave-one-stock-out. **Estimate 0.2333.** The plain bootstrap median is 0.2315, with 90% of 26-stock draws between 0.221 and 0.244. Writes the final submission files. |
| 18 | **Longer net training** | Epoch cap 30 → 80. The nets improve a lot alone (wide net 0.2497 → 0.2371 on 85), and the blend moves only 0.23188 → 0.23143, under the 0.0005 adoption margin. |
| 19 | **Nested blend check** | Refits all four members inside each outer training set (500 extra fits) and learns the weights only from those. **0.2437 on 86, 0.2322 on 85**, essentially the same as the reported 0.2439 / 0.2319. |
| 20 | **A fifth member** | A small net with the path features added. Its errors correlate 0.994 with the small net's, a copy rather than a new kind of member. Not adopted. |
| 21 | **Neural-network tuning** | 15 settings: depth 1–3 × width 32/64/128, dropout, and learning rate, plus the two original nets, with the top settings rerun at three seeds. On the 85 stocks 13 of 15 fall within 0.005; depth mostly helps stock 11. Best tested, 2 × 128: 0.2395 on 86 and 0.2325 on 85, a tie with the seed-averaged small net on the 85. The submission is unchanged. |
| 22 | **Combiner rules** | The median of the four members, or the lowest forecast, instead of fitted weights. Both are worse on all five folds on the 85 stocks. The fitted weights do real work. |

## Limitations

- The members, the volatility-third rule, and leaving stock 11 out of the
  weights were chosen after seeing these folds. The nested check removes the
  weight-fitting optimism, not that one.
- Stock 11 is unresolved: its near-still windows are hard to forecast in
  percentage terms, and nothing tried fixed it without hurting other stocks.
- The neural-network search was partial: depth and width were crossed at one
  dropout and learning rate.
