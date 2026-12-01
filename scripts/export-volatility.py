"""Read-only export for the volatility explorer. Deployment uses the saved JSON.

python3 scripts/export-volatility.py --project ../15_optiver_project_2026
Requires numpy and polars. Reads existing features and book observations only.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import polars as pl

parser = argparse.ArgumentParser()
parser.add_argument('--project', required=True, type=Path)
args = parser.parse_args()
project = args.project.resolve()
destination = Path(__file__).resolve().parents[1] / 'site/assets/volatility.json'
source = 'workflow_attempt_3/outputs/features_train.parquet'
frame = pl.read_parquet(project / source).select(
    'stock_id', 'time_id', 'rv_wap', 'target', 'spread_mean', 'size_best_mean'
).sort(['stock_id', 'time_id'])
assert frame.select(pl.all().is_finite().all()).row(0) == (True,) * 6
assert frame.select((pl.col('rv_wap', 'target', 'spread_mean', 'size_best_mean') > 0).all()).row(0) == (True,) * 4
cuts = np.quantile(frame['rv_wap'].to_numpy(), [1/3, 2/3])
current = np.digitize(frame['rv_wap'].to_numpy(), cuts, right=True)
following = np.digitize(frame['target'].to_numpy(), cuts, right=True)
transitions = [[int(((current == i) & (following == j)).sum()) for j in range(3)] for i in range(3)]
rng = np.random.default_rng(27)
observations = []
grid = np.arange(0, 601, 5)
for group in frame.partition_by('stock_id', maintain_order=True):
    stock = int(group['stock_id'][0])
    sample = group[rng.choice(len(group), size=min(18, len(group)), replace=False).tolist()].sort('time_id')
    book = pl.read_parquet(project / f'data/project/book_train.parquet/stock_id={stock}').filter(
        pl.col('time_id').is_in(sample['time_id'].implode())
    ).sort(['time_id', 'seconds_in_bucket'])
    wap = (pl.col('bid_price1') * pl.col('ask_size1') + pl.col('ask_price1') * pl.col('bid_size1')) / (pl.col('bid_size1') + pl.col('ask_size1'))
    book = book.with_columns(log_wap=wap.log())
    for row in sample.iter_rows(named=True):
        window = book.filter(pl.col('time_id') == row['time_id'])
        seconds, prices = window['seconds_in_bucket'].to_numpy(), window['log_wap'].to_numpy()
        assert len(prices) > 1
        measured = float(np.sqrt(np.sum(np.diff(prices)**2)))
        assert np.isclose(measured, row['rv_wap'], rtol=1e-5), (stock, row['time_id'])
        indices = np.clip(np.searchsorted(seconds, grid, side='right') - 1, 0, len(seconds)-1)
        observations.append(dict(stock=stock, window=int(row['time_id']), current=row['rv_wap'],
            next=row['target'], spread=row['spread_mean'], depth=row['size_best_mean'],
            regime=int(np.digitize(row['rv_wap'], cuts, right=True)),
            nextRegime=int(np.digitize(row['target'], cuts, right=True)),
            values=np.round((prices[indices] - prices[0]) * 1e4, 3).tolist()))

output = dict(version=1, source=source, count=len(observations), stockCount=frame['stock_id'].n_unique(),
    trainingCount=len(frame), regimeCuts=cuts.tolist(), seed=27, windowsPerStock=18,
    sampling='18 windows sampled without replacement from each of the 86 training stocks, using NumPy seed 27. Equal stock representation; sample counts are not estimates of training-wide frequencies.',
    provenance='Current volatility, next-window target, mean relative spread, and mean best-level book size are copied from the existing training feature table, joined by stock_id and time_id. Next volatility is the observed target, not a forecast or an adjacent time_id.',
    features=dict(spread='Mean of ask_price1 / bid_price1 − 1 across book updates; shown in basis points.', depth='Mean of bid_size1 + ask_size1 across book updates; shown in book-size units.'),
    pathSampling='Current-window WAP, carried forward on a five-second grid from 0 to 600 seconds; 10,000 × log(WAP / first observed WAP). Current volatility uses full-resolution observations, not the displayed grid. No next-window price path is inferred from the target.',
    trainingTransitions=transitions, observations=observations)
destination.write_text(json.dumps(output, separators=(',', ':')) + '\n')
print(f'Exported {len(observations)} windows across {output["stockCount"]} stocks ({destination.stat().st_size:,} bytes). Original project read only.')
