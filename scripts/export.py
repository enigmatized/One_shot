"""Optional, one-time export from the original project. Never writes to it.

Requires numpy, polars and beautifulsoup4. Deployment uses the checked-in JSON;
this script and the original dataset are not needed to build or serve the site.
Run: python3 scripts/export.py --project ../15_optiver_project_2026
"""
import argparse, json, re, shutil
from pathlib import Path
import numpy as np
import polars as pl
from bs4 import BeautifulSoup

parser = argparse.ArgumentParser()
parser.add_argument('--project', type=Path, required=True)
args = parser.parse_args()
project = args.project.resolve()
root = Path(__file__).resolve().parents[1]
assets = root/'site/assets'
deck = root/'source/deck'
images = dict(scoreboard='01_journey.png', windows='06_window_paths.png', pull='10_pull_toward_normal.png',
    featurestested='07_tested_shape.png', featurestested2='08_tested_burst.png', featurenoise='02_feature_groups.png',
    selection='03_spread_paradox.png', whyfeatures='09_why_features.png', xgb='depth.png', nets='05_net_tuning.png',
    seeds='04_seed_noise.png', specialists='specialists.png', blendmix='weights.png', blendresult='by-stock.png',
    failed='risk-deciles.png', estimate='bootstrap.png', difficulty='difficulty.png')
order = json.loads((deck/'deck.json').read_text())['order']
slides = []
for i, slug in enumerate(order):
    soup = BeautifulSoup((deck/'slides'/f'{slug}.html').read_text(), 'html.parser')
    section = soup.section
    title = (section.find('h2') or section.find('h1') or section.select_one('.statement')).get_text(' ', strip=True)
    eyebrow = section.select_one('.eyebrow')
    label = eyebrow.get_text(' ', strip=True) if eyebrow else ''
    notes = section.find('aside').get_text(' ', strip=True)
    for node in section.select('aside, .pg, .serape, svg, h1, h2, .eyebrow'): node.decompose()
    for image in section.find_all('img'):
        image['src'] = 'assets/figures/' + images[slug]
        image['loading'] = 'lazy'
        image.attrs.pop('style', None)
    for node in section.find_all(True):
        if node.name != 'img': node.attrs.pop('style', None)
    chapter = 0 if i < 3 else 1 if i < 12 else 2 if i < 17 else 3 if i < 21 else 4
    slides.append(dict(id=slug, index=i+1, title=title, label=label,
                       chapter=chapter, html=section.decode_contents(), notes=notes))
# Keep website-specific editorial changes when refreshing the copied deck.
overrides_path = assets/'slide-overrides.json'
overrides = json.loads(overrides_path.read_text()) if overrides_path.exists() else {}
for slide in slides:
    changes = overrides.get(slide['id'], {})
    if set(changes) - {'title', 'label', 'html', 'notes'}:
        raise ValueError(f"Unsupported slide override fields: {slide['id']}")
    slide.update(changes)
(assets/'slides.json').write_text(json.dumps(slides,ensure_ascii=False,indent=2)+'\n')

features = pl.read_parquet(project/'workflow_attempt_3/outputs/features_train.parquet', columns=['rv_wap','target'])
edges = np.quantile(features['rv_wap'].to_numpy(), [1/3,2/3])
rng = np.random.default_rng(0)
paths = []
for sid in [0,9,18,46,85,96]:
    book = pl.read_parquet(project/f'data/project/book_train.parquet/stock_id={sid}').sort(['time_id','seconds_in_bucket'])
    wap = (pl.col('bid_price1')*pl.col('ask_size1') + pl.col('ask_price1')*pl.col('bid_size1'))/(pl.col('bid_size1')+pl.col('ask_size1'))
    book = book.with_columns(log_wap=wap.log())
    ids = rng.choice(book['time_id'].unique().sort().to_numpy(),size=50,replace=False)
    for tid in ids:
        win = book.filter(pl.col('time_id')==tid)
        sec = win['seconds_in_bucket'].to_numpy()
        log = win['log_wap'].to_numpy()
        rv = float(np.sqrt(np.sum(np.diff(log)**2)))
        grid = np.arange(0,601,5)
        # Carry the last observed price forward, including any initial gap.
        ix = np.clip(np.searchsorted(sec,grid,side='right')-1,0,len(sec)-1)
        path = np.round((log[ix]-log[0])*1e4,3).tolist()
        paths.append(dict(stock=int(sid),window=int(tid),rv=round(rv,8),regime=int(np.digitize(rv,edges,right=True)),values=path))
export = dict(provenance='Observed training WAP paths; same six-stock, seed-0 sample as presentation/make_figures.py. Visualization sample, not a representative estimate of all stocks.',
    count=len(paths),seconds=list(range(0,601,5)),units='10,000 × log(WAP / first observed WAP), in log basis points',
    sampling='Last observation carried forward on a 5-second grid. Regime uses full-resolution realized volatility and training-wide third cutoffs. No clipping or per-path rescaling.',
    regimeCuts=edges.tolist(),paths=paths)
(assets/'paths.json').write_text(json.dumps(export,separators=(',',':'))+'\n')
metrics=json.loads((project/'workflow_attempt_15/outputs/metrics.json').read_text())
(assets/'feature-columns.json').write_text(json.dumps(metrics['columns'],indent=2)+'\n')
for src,dest in [('workflow_attempt_15/outputs/by_stock.csv','by-stock.csv'),('workflow_attempt_15/outputs/weights_by_fold.csv','weights-by-fold.csv'),
                 ('workflow_attempt_17/outputs/final_estimate.json','final-estimate.json'),('workflow_attempt_17/outputs/metrics.json','estimate-metrics.json'),
                 ('workflow_attempt_19/outputs/metrics.json','nested-metrics.json')]:
    shutil.copy2(project/src, assets/dest)
print(f'Exported {len(slides)} slides and {len(paths)} real paths; original project was read only.')
