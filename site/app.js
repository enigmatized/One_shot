import { mountVolatility } from './volatility.js';
const main = document.querySelector('#main');
const COLORS = ['#2b796d', '#8f9870', '#b46a32'];
const REGIMES = ['Calm', 'Middle', 'Wild'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let cleanup = () => {};
let slides, pathData, columns;
const readStorage = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const writeStorage = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Reading never depends on storage. */ } };
const visited = new Set(readStorage('one-shot-visited', []));
const chapters = [
  { title: 'The result', subtitle: 'A question, then a forecast', range: '01—03', start: 'cover', branches: [['validation', 'Why hold out whole stocks?', 'Explain'], ['rmspe', 'What does RMSPE measure?', 'Try it']] },
  { title: 'The signals', subtitle: 'What a window can tell us', range: '04—12', start: 'features', branches: [['features', 'Inside the 38 features', 'Inspect'], ['paths', 'A landscape of price paths', 'Explore · 3D'], ['volatility', 'What happens after a wild window?', 'Explore · 3D']] },
  { title: 'The models', subtitle: 'XGBoost, nets and specialists', range: '13—17', start: 'xgb', branches: [['experiments', 'Ideas we left behind', 'Evidence'], ['stock11', 'The stock that moved the score', 'Investigate']] },
  { title: 'The blend', subtitle: 'From specialists to a blend', range: '18—21', start: 'blendmix', branches: [['blend', 'Explore the regime weights', 'Try it'], ['nested', 'How honest is the score?', 'Evidence']] },
  { title: 'The unknown', subtitle: 'Estimating our own error', range: '22—24', start: 'estimate', branches: [['estimate', 'Where 0.2333 comes from', 'Investigate'], ['paths', 'Back to the observations', 'Explore · 3D']] },
];
const deep = {
  validation: { label: 'Explain / validation', title: 'Hold out the stock. Keep the question honest.', intro: 'The test asks us to forecast stocks we have never trained on. Validation should ask the same question.', related: ['rmspe', 'stock11', 'nested'], html: () => `
    <p>A random split of rows could put windows from the same stock in both training and validation. A model could then benefit from learning a stock’s typical behavior. Here, whole stocks stay together.</p>
    <h2>Five folds. Five chances to be unseen.</h2><p>The 86 training stocks are divided into five groups. Fit on four groups, predict the fifth, and rotate. Combining those held-out predictions produces an out-of-fold forecast for every training row.</p>
    <div class="experiment"><p class="eyebrow">Choose the group to hold out</p><div class="folds">${Array.from({length:5},(_,i)=>`<button data-fold="${i}" aria-pressed="${i===0}">Fold ${i+1}<small>${i===0?'Predict':'Train'}</small></button>`).join('')}</div><p id="fold-reading" aria-live="polite"></p></div>
    <p>The same folds support comparisons between feature groups and models. Regime cutoffs are learned from training stocks, and each held-out window is routed using its own current volatility.</p>
    <div class="callout">A held-out score measures generalization under this split. Repeatedly choosing ideas after looking at those scores can still introduce selection optimism.</div>
    <p>That distinction motivates the fully nested blend check. It tests how the weights were learned; it cannot erase all earlier research decisions.</p>` },
  rmspe: { label: 'Try it / the metric', title: 'A miss is measured relative to the truth.', intro: 'RMSPE asks how large each forecast error is as a fraction of the actual volatility.', related: ['validation', 'stock11'], html: () => `
    <div class="formula">RMSPE = √ mean [ ((actual − forecast) / actual)² ]</div>
    <p>A miss of 0.001 has different consequences when actual volatility is 0.002 versus 0.02. Dividing by the actual value puts each error on a relative scale.</p>
    <div class="experiment"><p class="eyebrow">Illustrative single-window example</p>
      <label class="range-row">Actual <input id="metric-actual" type="range" min="1" max="100" value="20"><output id="actual-value"></output></label>
      <label class="range-row">Forecast <input id="metric-pred" type="range" min="1" max="100" value="25"><output id="pred-value"></output></label>
      <div id="metric-result" class="readout" aria-live="polite"></div><p class="notice">For one observation, RMSPE equals the absolute percentage error. The project aggregates squared relative errors across all rows before taking the square root.</p>
    </div><h2>Why the training weights matter</h2><p>For the trees, weighting squared errors by 1 / actual² aligns training with squared percentage error. The weights are rescaled to mean one within each training fold. This keeps regularization parameters on a meaningful scale.</p><p>The neural nets optimize squared percentage error directly, with a softplus output. Very small positive targets can produce large relative errors, which helps explain stock 11’s influence.</p>` },
  stock11: { label: 'Investigate / the outlier', title: 'One stock nearly chose the feature list.', intro: 'Stock 11 accounts for about 1% of rows and 18% of squared percentage error in the motivating analysis.', related: ['features', 'rmspe', 'estimate'], html: () => `
    <p>Its order book is unusually deep and its spread unusually wide. Some future windows barely move, making the denominator of percentage error very small.</p>
    <img src="assets/figures/03_spread_paradox.png" alt="Removing spread improves stock 11 dramatically, while 66 of 68 other stocks get worse.">
    <h2>A better mean can hide a worse model.</h2><p>Backward block removal suggested dropping spread. The pooled improvement came from stock 11: its RMSPE fell from about 1.19 to 0.78. Meanwhile, 66 of the other 68 stocks got worse. The shorter list also lost on 17 untouched stocks.</p>
    <p>We retained all 38 features and began reporting both the all-86 score and the 85-stock score. Stock 11 stays in all-86 reporting. It is excluded when fitting the final blend weights.</p>
    <div class="callout">Removing a difficult stock from a diagnostic view does not make it disappear from the forecasting problem. Both views are needed to understand what changed.</div>
    <p>Retraining without stock 11 and attempting an overshoot-risk funnel did not solve it without tradeoffs elsewhere. Its behavior remains a limitation.</p>` },
  features: { label: 'Inspect / feature dictionary', title: 'Thirty-eight columns. Five questions.', intro: 'Each feature summarizes one stock in one ten-minute window. Stock ID is never a predictor; time ID is never treated as a clock.', related: ['experiments', 'stock11', 'paths'], html: () => {
    const groups = [['Volatility',7,'How much did the price move?','WAP and midpoint realized volatility; early and late movement; update count.'],['Spread',5,'How wide and unstable was the gap?','Average, maximum, variation, ending spread, and its change.'],['Trades',8,'What actually traded?','Volume, order count, active seconds, size, price movement, and timing.'],['Book size and imbalance',6,'How much liquidity sat on either side?','Depth, bid–ask balance, and how that balance evolved.'],['Clock of variance',12,'When did the movement happen?','Ten minute shares, the center of variance in time, and the heaviest minute.']];
    let offset=0; return groups.map(([name,n,q,d])=>{const cs=columns.slice(offset,offset+n);offset+=n;return `<details class="feature-group"><summary>${name} <span class="micro">/ ${n} columns</span></summary><p><b>${q}</b><br>${d}</p><div class="feature-columns">${cs.map(c=>`<code>${c}</code>`).join('')}</div></details>`;}).join('')+`
    <h2>What earns a place?</h2><p>Removing a feature group and refitting asks whether the other groups can replace it. Shuffling a group at prediction time asks how strongly the fitted model relies on it. These answer different questions.</p><img src="assets/figures/09_why_features.png" alt="A volatility-only tree reaches 0.248 RMSPE versus 0.237 for all 38 columns; removing spread hurts 84 of 85 ordinary stocks."><p>These checks use one seed. Small pooled differences near the seed noise deserve caution; stock counts provide an additional view.</p><p><a href="assets/feature_evidence.json" target="_blank" rel="noopener">Inspect the saved feature evidence ↗</a></p>`;
  } },
  experiments: { label: 'Evidence / rejected experiments', title: 'A promising idea still has to survive comparison.', intro: 'The project built roughly 90 features and kept 38. Many plausible additions repeated information the model already had.', related: ['features', 'stock11', 'blend'], html: () => `
    <img src="assets/figures/02_feature_groups.png" alt="Three-seed feature comparisons straddle zero, with gains similar to baseline seed noise.">
    <h2>The experiment ledger</h2><table><thead><tr><th>Idea</th><th>What the evidence said</th></tr></thead><tbody>
    <tr><td>Price-path clusters</td><td>Mostly sorted windows by an already-known variance center.</td></tr><tr><td>Liquidity, reversal, burst and sampling features</td><td>Small gains changed across seeds or depended on stock 11.</td></tr><tr><td>Shorter feature list</td><td>Improved one unusual stock while hurting most others.</td></tr><tr><td>Overshoot-risk funnel</td><td>AUC around 0.62; helped stock 11 and hurt the rest.</td></tr><tr><td>Longer-trained nets in the blend</td><td>Improved individual nets; blend gain stayed below the 0.0005 adoption margin.</td></tr><tr><td>A fifth blend member</td><td>Error correlation of 0.994 with the small net; little new information.</td></tr><tr><td>Median or lowest-of-four forecasts</td><td>Lost to fitted weights on all five folds on the 85 ordinary stocks.</td></tr></tbody></table>
    <div class="callout">A useful blend member makes different mistakes. Improving a model in isolation does not guarantee that it improves the combined forecast.</div>` },
  blend: { label: 'Try it / regime weights', title: 'Different conditions. Different combinations.', intro: 'The submitted model routes each window by its current volatility and combines specialist trees with neural networks.', related: ['nested', 'validation', 'experiments'], html: () => `
    <h2>First, choose the specialist.</h2><p>Each specialist is a complete XGBoost regressor containing 200 boosted trees, with maximum depth three. All use the same 38 features and model settings. Their training rows differ: one sees calm windows, one middle windows, and one wild windows, pooled across the training stocks.</p>
    <p>The 1/3 and 2/3 quantiles of current WAP realized volatility on the training rows define the bands. Each held-out fold uses cutoffs from its training side. The next window’s target never chooses the band.</p>
    <p>There are three specialist fits per seed and five seeds, or 15 XGBoost models. A new window uses its matching specialist from each seed, and those five predictions are averaged into one specialist forecast. The three regimes’ specialist predictions are not averaged together.</p><p><a href="#slide/specialists">See the specialist training and routing diagram on slide 17 ↗</a></p>
    <h2>Then, choose the blend weights.</h2>
    <p>Four members were considered: a general tree, volatility specialists, a small net, and a wide net. Each member is averaged over five seeds. Non-negative blend weights sum to one within each volatility third.</p>
    <div class="experiment"><p class="eyebrow">Inspect the submitted weights</p><label for="blend-regime">Current volatility regime</label> <select id="blend-regime"><option value="0">Calm · below 0.0024</option><option value="1">Middle · 0.0024–0.0042</option><option value="2">Wild · above 0.0042</option></select><div class="weight-bar" id="weight-bar"></div><p id="weight-reading" aria-live="polite"></p><p class="notice">Rounded weights from the submitted file. This control selects fitted regimes; it does not refit the model.</p></div>
    <h2>The general XGBoost model gets zero weight.</h2><p>The specialist forecast replaces the general XGBoost forecast in the final submitted mixture. Calm windows pair it with the wide net. Wild windows pair it with the small net. Selecting a specialist and combining its forecast with nets are two separate operations.</p>
    <p>For out-of-fold reporting, weights applied to a fold are fitted using other folds. The stricter nested check also refits the underlying members inside each outer training set.</p><p>These boundaries and weights are specific to this dataset. Fold-to-fold weights vary, especially in the calm regime, where the wide-net share ranges roughly from 34% to 73%.</p><p><a href="assets/weights-by-fold.csv" download>Download the fitted fold weights ↗</a></p>` },
  nested: { label: 'Evidence / a stricter check', title: 'Rebuild the evidence inside each training split.', intro: 'The nested check asks whether the blend’s advantage survives stricter separation when learning its weights.', related: ['validation', 'blend', 'estimate'], html: () => `
    <p>The original weight fitting used predictions from models that could have partly trained on the outer scored fold. To check that dependency, all four members were refitted inside each outer training set, and blend weights were learned only from those inner predictions.</p>
    <div class="stats"><div><span class="stat-value">500</span><span class="stat-label">Additional inner member fits</span></div><div><span class="stat-value">0.2439</span><span class="stat-label">Original all-86 RMSPE</span></div><div><span class="stat-value">0.2437</span><span class="stat-label">Fully nested all-86 RMSPE</span></div></div>
    <h2>The result survives this check.</h2><p>On the 85 ordinary stocks, the nested score is 0.2322 versus 0.2319 originally. Both views support a similar assessment of the blend.</p>
    <div class="callout">Nesting checks the weight-fitting procedure. The model families, regime rule, and stock-11 treatment were still chosen after seeing these folds. That broader selection uncertainty remains.</div><p><a href="assets/nested-metrics.json" target="_blank" rel="noopener">Inspect the saved nested-check metrics ↗</a></p>` },
  estimate: { label: 'Investigate / the hidden test set', title: 'Predicting error is a modeling problem, too.', intro: '0.2333 is the submitted estimate of hidden-test RMSPE. It is distinct from the measured out-of-fold score.', related: ['stock11', 'nested', 'validation'], html: () => `
    <h2>First, vary which stocks show up.</h2><p>The saved bootstrap draws 26 training stocks, with replacement, to match the test-set size, and recomputes pooled out-of-fold RMSPE 20,000 times.</p><img src="assets/figures/bootstrap.png" alt="Bootstrap distributions of 26-stock test-set RMSPE; stock 11 creates additional high-error humps.">
    <div class="experiment"><p class="eyebrow">Inspect saved bootstrap summaries</p><label for="bootstrap-set">Resampling population</label> <select id="bootstrap-set"><option value="85">85 stocks, excluding stock 11</option><option value="86">All 86 stocks</option></select><div id="bootstrap-summary" aria-live="polite"></div><p class="notice">These are saved research results. Changing this control selects a population; it does not generate a new bootstrap.</p></div>
    <h2>Then, account for the test stocks’ profiles.</h2><p>No test stock has a book profile close to stock 11’s. Test stocks are also somewhat less active than training stocks. The five most similar training stocks, using book-profile features, predict each test stock’s difficulty.</p><p>That method improves leave-one-stock-out log-error prediction against a constant by about 45%. Applied to the 26 test stocks, it gives the submitted estimate of <b>0.2333</b>.</p>
    <div class="callout">The bootstrap range describes resampled training-stock mixtures under this procedure. It is not a guarantee about the hidden-test score.</div><p><a href="assets/estimate-metrics.json" target="_blank" rel="noopener">Inspect estimate and bootstrap metrics ↗</a></p>` },
};
const slideBranches = {
  cover:['paths','rmspe'],scoreboard:['validation','stock11','blend'],validation:['validation','rmspe','stock11'],
  features:['features','experiments'],windows:['volatility','paths','blend'],pull:['volatility','paths','rmspe'],featuresmodel:['features'],
  featurestested:['experiments','paths'],featurestested2:['experiments','paths'],featurenoise:['experiments'],selection:['stock11','features'],
  whyfeatures:['features','stock11'],xgb:['experiments','validation'],shallow:['features','paths'],nets:['experiments','stock11'],seeds:['experiments','blend'],
  specialists:['blend','volatility','paths'],blendmix:['blend','nested'],blend:['blend','nested'],blendresult:['nested','stock11'],failed:['experiments','stock11'],
  estimate:['estimate','stock11'],difficulty:['estimate','stock11'],nexttime:['nested','experiments','paths'],
};
const branchTitles = { volatility:'Explore current vs. next volatility in 3D',paths:'Explore paths in 3D',validation:'Why hold out whole stocks?',rmspe:'Understand RMSPE',stock11:'Investigate stock 11',features:'Explore the 38 features',experiments:'Inspect rejected experiments',blend:'Explore regime weights',nested:'Inspect the nested check',estimate:'Understand the test estimate' };
const branchHref = (id, from='cover') => `#${['paths','volatility'].includes(id)?'explore':'deep'}/${id}?from=${encodeURIComponent(from)}`;
const legend = () => `<div class="legend">${REGIMES.map((r,i)=>`<span style="--c:${COLORS[i]}">${r}</span>`).join('')}</div>`;
function breadcrumb(parts) { return `<div class="breadcrumb"><a href="#map">The map</a>${parts.map(([label,href])=>`<span>/</span>${href?`<a href="${href}">${label}</a>`:`<span>${label}</span>`}`).join('')}</div>`; }
function rememberedSlide() { const id=readStorage('one-shot-last','cover');return slides.some(s=>s.id===id)?id:'cover'; }

function renderMap(params) {
  const at = slides.some(s=>s.id===params.get('at')) ? params.get('at') : rememberedSlide();
  const seen=visited.size;
  main.innerHTML = `<section class="map-hero"><div><p class="overline">An explorable research story</p><h1>One forecast.<br><em>Many ways in.</em></h1><p class="lede">Can ten minutes of market activity tell us what happens next? Follow the story, question the choices, and find your own path through the evidence.</p><div class="actions"><a class="btn" href="#slide/cover">Start the story <span>→</span></a>${seen?`<a class="btn secondary" href="#slide/${at}">Continue reading ↗</a>`:`<a class="btn secondary" href="#explore/paths">Explore the paths ↗</a>`}</div></div>
    <div class="field-preview"><div class="field-head"><span>600 seconds in the market</span><span class="micro">OBSERVED · TRAINING DATA</span></div><div class="canvas-wrap"><canvas id="map-canvas" role="img" aria-label="Observed price paths from 300 sampled training windows, colored by volatility regime."></canvas></div><div class="field-head">${legend()}<button class="btn secondary small" id="map-pause">${reduced.matches?'Replay':'Pause'}</button></div><p class="canvas-caption">Each line is a ten-minute window. Compressed height keeps quiet and extreme paths visible.</p></div></section>
    <section aria-labelledby="map-title"><div class="map-intro"><div><h2 id="map-title">The story has another dimension.</h2><p>Move along the chapters. Branch downward whenever a question catches your eye.</p></div><div class="map-key"><b>━ Main story</b>┆ Optional deeper exploration</div></div>
    <div class="chapter-map">${chapters.map((c,i)=>`<article class="chapter"><a class="chapter-top" href="#slide/${c.start}"><div class="chapter-num"><span>CHAPTER 0${i+1}</span><span>↗</span></div><h3>${c.title}</h3><span class="chapter-range">Slides ${c.range}</span></a><details class="chapter-details" ${params.has('at') && slides.find(s=>s.id===at).chapter===i?'open':''}><summary>${slides.filter(s=>s.chapter===i).length} slides · ${c.subtitle}</summary><ul>${slides.filter(s=>s.chapter===i).map(s=>`<li><a href="#slide/${s.id}" ${params.has('at')&&s.id===at?'aria-current="location"':''}><span>${String(s.index).padStart(2,'0')}</span>${s.title}${visited.has(s.id)?' ✓':''}</a></li>`).join('')}</ul></details><div class="branch-line">${c.branches.map(([id,t,type])=>`<a class="branch-node" href="${branchHref(id,c.start)}"><span class="branch-type">${type}</span>${t}<span class="arrow">↗</span></a>`).join('')}</div></article>`).join('')}</div>
    <div class="map-bottom"><span><b>24 slides</b> · 8 deeper explanations · 2 interactive labs${seen?` · ${seen} slides visited`:''}</span><span>Every branch has a way back. <a href="assets/project-report.html" target="_blank" rel="noopener">Read the full report ↗</a></span></div></section>`;
  const anim = animatePaths(document.querySelector('#map-canvas'),{compact:true});
  document.querySelector('#map-pause').onclick = e=>{anim.toggle();e.target.textContent=anim.running?'Pause':'Replay';};
  cleanup=anim.destroy;
}

function renderSlide(id) {
  const slide=slides.find(s=>s.id===id); if(!slide) {renderMissing();return;}
  visited.add(id);writeStorage('one-shot-visited',[...visited]);writeStorage('one-shot-last',id);
  const i=slide.index-1;
  main.innerHTML = breadcrumb([[chapters[slide.chapter].title,`#map?at=${id}`],[`Slide ${String(slide.index).padStart(2,'0')}`]])+
    `<article><header class="slide-header"><div><p class="eyebrow">${id==='cover'?'Optiver / realized volatility':slide.label}</p><h1>${id==='cover'?'Forecasting<br><em>the future.</em>':slide.title}</h1></div><div class="slide-number">${String(slide.index).padStart(2,'0')} <small>/ 24</small></div></header>
    <div class="slide-content"><div class="slide-body">${id==='cover'?coverHtml():slide.html}</div><details class="notes"><summary>Read the speaker’s explanation</summary><p>${slide.notes}</p></details></div>
    <aside class="branch-shelf" aria-label="Explore this slide further"><span>Take a deeper path ↘</span>${slideBranches[id].map(b=>`<a class="branch-chip" href="${branchHref(b,id)}">${branchTitles[b]} ↗</a>`).join('')}</aside>
    <nav class="slide-navigation" aria-label="Presentation navigation">${i?`<a class="btn secondary" rel="prev" href="#slide/${slides[i-1].id}">← Previous</a>`:`<a class="btn secondary" href="#map">← The map</a>`}<div class="progress" aria-label="Slide progress">${slides.map(s=>`<a href="#slide/${s.id}" title="${s.index}. ${s.title}" aria-label="Slide ${s.index}: ${s.title}" ${s.id===id?'aria-current="step"':''} class="${visited.has(s.id)?'seen':''} ${s.id===id?'current':''}"></a>`).join('')}</div>${i<23?`<a class="btn" rel="next" href="#slide/${slides[i+1].id}">Next slide →</a>`:`<a class="btn" href="#map?at=nexttime">Return to the map ↗</a>`}</nav></article>`;
  if(id==='cover') {
    const anim=animatePaths(document.querySelector('#cover-canvas'));
    document.querySelector('#cover-pause').onclick=e=>{anim.toggle();e.target.textContent=anim.running?'Pause':'Replay';};
    document.querySelector('#cover-replay').onclick=()=>{anim.replay();document.querySelector('#cover-pause').textContent='Pause';};
    cleanup=anim.destroy;
  }
  installInlineLinks(id);
  installImageZoom();
}
function coverHtml() { return `<div class="cover-intro"><div><h2>Ten minutes observed.<br>Ten minutes unknown.</h2><p>Predict the next window’s realized volatility from the current window’s order book and trades—on stocks the model has never seen.</p><a class="text-link" href="${branchHref('paths')}">Step inside the price paths ↗</a></div><div><div class="canvas-wrap"><canvas id="cover-canvas" role="img" aria-label="300 observed ten-minute WAP paths draw one after another, colored by current volatility."></canvas></div><div class="canvas-toolbar">${legend()}<button id="cover-pause" class="btn secondary small">${reduced.matches?'Replay':'Pause'}</button><button id="cover-replay" class="btn secondary small">Restart ↻</button></div><p class="canvas-caption">Observed paths · 6 training stocks · 300 windows · log basis points on a compressed (asinh) scale.</p></div></div><div class="stats"><div><span class="stat-value">0.345</span><span class="stat-label">Naive forecast<br>Next window = current window</span></div><div><span class="stat-value">0.244</span><span class="stat-label">Measured out-of-fold blend<br>All 86 training stocks</span></div><div><span class="stat-value">0.2333</span><span class="stat-label">Submitted test-score estimate<br>26 unseen test stocks</span></div></div>`; }

function renderDeep(id, params) {
  const d=deep[id];if(!d){renderMissing();return;}
  const from=validFrom(params);
  main.innerHTML=breadcrumb([[`Slide ${slides.find(s=>s.id===from).index}`,`#slide/${from}`],['Deeper exploration']])+`<article class="deep-page"><header class="deep-header"><p class="eyebrow">${d.label}</p><h1>${d.title}</h1><p class="lede">${d.intro}</p></header><div class="deep-layout"><div class="prose">${d.html()}<div class="actions"><a class="btn" href="#slide/${from}">← Return to slide ${slides.find(s=>s.id===from).index}</a><a class="text-link" href="#map?at=${from}">Locate this on the map</a></div></div><aside class="deep-aside"><p class="eyebrow">Follow a connection</p>${d.related.map(r=>`<a href="${branchHref(r,from)}">${branchTitles[r]} ↗</a>`).join('')}<p class="eyebrow" style="margin-top:30px">Research source</p><p>Existing project results and speaker notes; explanatory interactions are labeled.</p><a href="assets/project-report.html" target="_blank" rel="noopener">Read the full report ↗</a></aside></div></article>`;
  if(id==='validation') {
    const update=selected=>{
      document.querySelectorAll('[data-fold]').forEach((b,i)=>{b.classList.toggle('heldout',i===selected);b.setAttribute('aria-pressed',String(i===selected));b.querySelector('small').textContent=i===selected?'Predict':'Train';});
      document.querySelector('#fold-reading').textContent=`Train using folds ${[1,2,3,4,5].filter(x=>x!==selected+1).join(', ')}. Predict fold ${selected+1}. Every stock in that prediction group is unseen during this fit. Repeat until all five groups have held-out predictions.`;
    };document.querySelectorAll('[data-fold]').forEach(b=>b.onclick=()=>update(Number(b.dataset.fold)));update(0);
  }
  if(id==='rmspe') {
    const update=()=>{const actual=Number(document.querySelector('#metric-actual').value)/10000,pred=Number(document.querySelector('#metric-pred').value)/10000;document.querySelector('#actual-value').textContent=actual.toFixed(4);document.querySelector('#pred-value').textContent=pred.toFixed(4);document.querySelector('#metric-result').textContent=`${(Math.abs((actual-pred)/actual)*100).toFixed(1)}% relative error`;};
    document.querySelectorAll('.experiment input').forEach(el=>el.oninput=update);update();
  }
  if(id==='blend') {
    const update=()=>{const i=Number(document.querySelector('#blend-regime').value),weights=[[47,0,53],[55,17,28],[67,33,0]][i],names=['Specialists','Small net','Wide net'];document.querySelector('#weight-bar').innerHTML=weights.map((w,j)=>w?`<span style="width:${w}%;background:${['#2b796d','#b46a32','#6b8353'][j]}">${w}%</span>`:'').join('');document.querySelector('#weight-reading').textContent=`${REGIMES[i]}: ${names.map((n,j)=>`${n} ${weights[j]}%`).join(' · ')}. General tree: 0%.`;};document.querySelector('#blend-regime').onchange=update;update();
  }
  if(id==='estimate') {
    const update=()=>{const all=document.querySelector('#bootstrap-set').value==='86';document.querySelector('#bootstrap-summary').innerHTML=`<div class="readout">${all?'0.2345':'0.2315'}</div><p>Saved bootstrap median<br>5th–95th percentiles: <b>${all?'0.2218–0.2790':'0.2207–0.2437'}</b></p>`;};document.querySelector('#bootstrap-set').onchange=update;update();
  }
  installImageZoom();
}
function validFrom(params) { const id=params.get('from');return slides.some(s=>s.id===id)?id:'cover'; }
function renderMissing() { main.innerHTML=`<section class="empty"><p class="eyebrow">A path we haven’t mapped</p><h1>This page isn’t here.</h1><a class="btn" href="#map">Return to the map →</a></section>`; }

function canvasSurface(canvas) {
  const context=canvas.getContext('2d');
  let w=0,h=0;
  const resize=()=>{const r=canvas.getBoundingClientRect();w=r.width;h=r.height;const ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);context.setTransform(ratio,0,0,ratio,0,0);};
  resize();return {context,resize,get w(){return w;},get h(){return h;}};
}
function animatePaths(canvas,{compact=false}={}) {
  const s=canvasSurface(canvas),ctx=s.context;
  const paths=pathData.paths;
  const amplitude=Math.max(...paths.flatMap(p=>p.values.map(Math.abs)))*1.03;
  const scaled=v=>Math.asinh(v/10), scaledMax=scaled(amplitude);
  let frame=0,elapsed=reduced.matches?14000:0,last=0,running=!reduced.matches;
  function draw(){
    const {w,h}=s;ctx.clearRect(0,0,w,h);
    const left=compact?25:43,right=12,top=12,bottom=27;
    const x=t=>left+t/600*(w-left-right), y=v=>top+(1-scaled(v)/scaledMax)/2*(h-top-bottom);
    ctx.strokeStyle='#cdd5c5';ctx.lineWidth=.7;
    [-100,0,100].forEach(v=>{ctx.beginPath();ctx.moveTo(left,y(v));ctx.lineTo(w-right,y(v));ctx.stroke();});
    ctx.fillStyle='#747f70';ctx.font='9px Arial';ctx.textAlign='center';[0,200,400,600].forEach(t=>ctx.fillText(`${t}s`,x(t),h-8));
    if(!compact){ctx.textAlign='right';[-100,0,100].forEach(v=>ctx.fillText(v,left-7,y(v)+3));ctx.textAlign='left';ctx.fillText('log bps · compressed scale',4,10);}
    // A faint, complete field gives context while individual paths are traced.
    paths.forEach(p=>{ctx.beginPath();ctx.strokeStyle=COLORS[p.regime];ctx.globalAlpha=.035;ctx.lineWidth=.6;p.values.forEach((v,j)=>j?ctx.lineTo(x(j*5),y(v)):ctx.moveTo(x(0),y(v)));ctx.stroke();});
    const count=Math.min(paths.length,elapsed/33);
    paths.forEach((p,i)=>{
      const fraction=Math.min(1,Math.max(0,(count-i)/7));if(!fraction)return;
      ctx.beginPath();ctx.strokeStyle=COLORS[p.regime];ctx.globalAlpha=compact?.24:.32;ctx.lineWidth=.8;
      const limit=fraction*(p.values.length-1),n=Math.floor(limit);
      ctx.moveTo(x(0),y(p.values[0]));
      for(let j=1;j<=n;j++){ctx.lineTo(x(pathData.seconds[j]),y(p.values[j-1]));ctx.lineTo(x(pathData.seconds[j]),y(p.values[j]));}
      if(n<p.values.length-1)ctx.lineTo(x((n+(limit-n))*5),y(p.values[n]));ctx.stroke();
    });ctx.globalAlpha=1;
  }
  function tick(now){if(!running)return;if(last)elapsed+=Math.min(now-last,60);last=now;draw();if(elapsed>14000){running=false;const button=document.querySelector(compact?'#map-pause':'#cover-pause');if(button)button.textContent='Replay';return;}frame=requestAnimationFrame(tick);}
  function start(){if(elapsed>=14000)elapsed=0;running=true;last=0;cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);}
  const resize=()=>{s.resize();draw();};const observer=new ResizeObserver(resize);observer.observe(canvas);draw();if(running)frame=requestAnimationFrame(tick);
  return {get running(){return running;},toggle(){if(running){running=false;cancelAnimationFrame(frame);}else start();},replay(){elapsed=0;start();},destroy(){running=false;cancelAnimationFrame(frame);observer.disconnect();}};
}

function renderLab(params) {
  const from=validFrom(params),fromIndex=slides.find(s=>s.id===from).index;
  const sorted=[...pathData.paths].sort((a,b)=>a.rv-b.rv);
  main.innerHTML=breadcrumb([[`Slide ${fromIndex}`,`#slide/${from}`],['Path lab']])+`<article class="lab-page"><header class="lab-heading"><div><p class="eyebrow">Explore / 300 observed windows</p><h1>A landscape<br>of <em>possibilities.</em></h1><p class="lede">The same ten-minute horizon, seen through different market conditions.</p></div><a class="btn secondary" href="#slide/${from}">← Return to slide ${fromIndex}</a></header>
    <div class="lab-grid"><div class="lab-viewport"><div class="field-head"><span id="lab-view-title">3D / sorted by current volatility</span><span class="micro" id="visible-count">300 WINDOWS</span></div><div class="canvas-wrap"><canvas id="lab-canvas" role="img" aria-label="Interactive price path landscape. Horizontal: elapsed seconds. Depth: window rank by current volatility. Height: log price change in basis points. Use controls to rotate and select a path."></canvas></div><p class="canvas-caption" id="lab-hint">Drag to rotate · select a path below · use the sliders for keyboard control</p>${legend()}</div>
    <aside class="lab-controls"><p class="eyebrow">Your viewpoint</p><div><label for="lab-regime">Windows</label><select id="lab-regime"><option value="all">All volatility regimes</option>${REGIMES.map((r,i)=>`<option value="${i}">${r} windows</option>`).join('')}</select></div><div><label for="lab-mode">View</label><select id="lab-mode"><option value="3d">3D landscape</option><option value="2d">2D selected path</option></select></div>
    <div><label for="lab-yaw">Rotation <output id="yaw-value"></output></label><input id="lab-yaw" type="range" min="-175" max="175" value="-35"></div><div><label for="lab-tilt">Elevation <output id="tilt-value"></output></label><input id="lab-tilt" type="range" min="5" max="75" value="28"></div>
    <div><label for="lab-scale">Height scale</label><select id="lab-scale"><option value="compressed">Compressed (asinh)</option><option value="linear">Linear</option></select></div><div><label for="lab-selected">Selected window</label><input id="lab-selected" type="range" min="0" max="299" value="150"></div><button class="btn secondary small" id="lab-reset">Reset view ↻</button><div class="selected-path" id="selected-path" aria-live="polite"></div></aside></div>
    <div class="lab-provenance"><div><h2>Read the landscape.</h2><p>Horizontal: seconds from 0 to 600. Depth: windows ranked by full-resolution current realized volatility. Height: log WAP change from the first observation, in basis points. Color shows the current-volatility third. Compressed height uses an asinh transform with a 10-bps scale to reveal small moves while retaining extremes. Switch to linear height to compare magnitudes directly; the 2D view always uses a linear scale.</p><p>The depth axis is an ordering of separate windows. Neighboring lines are not consecutive observations of the same stock. Price direction and realized volatility measure different things.</p></div><div><h2>Real observations, prepared for exploration.</h2><p>${pathData.provenance}</p><p>${pathData.sampling}</p><a class="text-link" href="assets/paths.json" download>Download the visualization sample ↗</a><details><summary class="text-link">Read values for the selected path</summary><div id="path-values"></div></details></div></div>
    <aside class="branch-shelf" style="margin:25px 0 0"><span>Follow a connection ↘</span><a class="branch-chip" href="${branchHref('features',from)}">How paths become features ↗</a><a class="branch-chip" href="${branchHref('blend',from)}">Why regimes matter ↗</a></aside></article>`;
  const canvas=document.querySelector('#lab-canvas'),surface=canvasSurface(canvas),ctx=surface.context;
  const yawInput=document.querySelector('#lab-yaw'),tiltInput=document.querySelector('#lab-tilt'),selectedInput=document.querySelector('#lab-selected'),filter=document.querySelector('#lab-regime'),mode=document.querySelector('#lab-mode'),heightScale=document.querySelector('#lab-scale');
  const maxHeight=Math.max(...sorted.flatMap(p=>p.values.map(Math.abs)))*1.08;
  let visible=sorted,selected=150,drag=null,segments=[];
  function project(x,y,z){
    const yaw=Number(yawInput.value)*Math.PI/180,tilt=Number(tiltInput.value)*Math.PI/180;
    const rx=x*Math.cos(yaw)+z*Math.sin(yaw),rz=-x*Math.sin(yaw)+z*Math.cos(yaw);
    const ry=y*Math.cos(tilt)-rz*Math.sin(tilt),depth=y*Math.sin(tilt)+rz*Math.cos(tilt);
    const perspective=3.8/(3.8+depth),scale=Math.min(surface.w/3.6,surface.h/3.8);
    return [surface.w/2+rx*scale*perspective,surface.h*.54-ry*scale*perspective,depth];
  }
  function line(points,color,width=1,alpha=1){ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha;points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();ctx.globalAlpha=1;}
  function label(text,p,align='left'){ctx.font='10px Arial';ctx.fillStyle='#455d4b';ctx.textAlign=align;ctx.fillText(text,p[0],p[1]);}
  function updateSelection(){
    const p=visible[selected];if(!p)return;
    document.querySelector('#selected-path').innerHTML=`<span class="micro">${REGIMES[p.regime].toUpperCase()} WINDOW · ${selected+1} / ${visible.length}</span><h3>Stock ${p.stock} / ${p.window}</h3><p>Current realized volatility: ${p.rv.toFixed(6)}</p><p>Final log price change: ${p.values.at(-1).toFixed(2)} bps</p>`;
    document.querySelector('#path-values').innerHTML=`<table class="path-table"><caption>Selected path, shown every 30 seconds</caption><thead><tr><th>Second</th><th>Log WAP change / bps</th></tr></thead><tbody>${p.values.map((v,i)=>i%6===0?`<tr><td>${i*5}</td><td>${v.toFixed(3)}</td></tr>`:'').join('')}</tbody></table>`;
  }
  function draw(){
    const {w,h}=surface;ctx.clearRect(0,0,w,h);segments=[];
    document.querySelector('#yaw-value').textContent=`${yawInput.value}°`;document.querySelector('#tilt-value').textContent=`${tiltInput.value}°`;
    const is2d=mode.value==='2d';yawInput.disabled=is2d;tiltInput.disabled=is2d;heightScale.disabled=is2d;
    const height=v=>heightScale.value==='linear'?v/maxHeight:Math.asinh(v/10)/Math.asinh(maxHeight/10);
    document.querySelector('#lab-view-title').textContent=is2d?'2D / selected observed window':'3D / sorted by current volatility';
    document.querySelector('#lab-hint').textContent=is2d?'Select a window to compare its direction and scale. The vertical scale is shared across the sample.':'Drag to rotate · click a line to select · sliders provide keyboard control';
    if(is2d){
      const p=visible[selected],left=52,right=18,top=25,bottom=38;
      const x=t=>left+t/600*(w-left-right),y=v=>top+(1-v/maxHeight)/2*(h-top-bottom);
      [-maxHeight/2,0,maxHeight/2].forEach(v=>{line([[left,y(v)],[w-right,y(v)]],'#cdd5c5');label(String(Math.round(v)),[left-8,y(v)+3],'right');});
      [0,200,400,600].forEach(t=>label(`${t}s`,[x(t),h-12],'center'));label('log bps',[left,14]);
      const points=[[x(0),y(p.values[0])]];p.values.forEach((v,i)=>{if(i)points.push([x(i*5),y(p.values[i-1])],[x(i*5),y(v)]);});line(points,COLORS[p.regime],1.8);
    }else{
      for(let k=0;k<=4;k++){const x=-1.2+k*.6;line([project(x,0,-.75),project(x,0,.75)],'#c7d1bd',.65);}
      for(let k=0;k<=4;k++){const z=-.75+k*.375;line([project(-1.2,0,z),project(1.2,0,z)],'#c7d1bd',.65);}
      line([project(-1.2,-1,-.75),project(-1.2,1,-.75)],'#7f927c',1);
      [-1,0,1].forEach(v=>label(`${Math.round(v*maxHeight)} bps`,project(-1.25,v,-.75),'right'));
      [0,300,600].forEach(t=>label(`${t}s`,project(-1.2+t/600*2.4,0,-.85),'center'));
      label('Window rank →',project(1.25,0,.78));
      label(heightScale.value==='linear'?'Linear height':'Height: compressed (asinh)',[14,h-8]);
      const ordered=visible.map((p,i)=>({p,i,z:-.75+i/Math.max(1,visible.length-1)*1.5})).sort((a,b)=>project(0,0,b.z)[2]-project(0,0,a.z)[2]);
      const drawPath=({p,i,z},active=false)=>{
        const points=[];
        p.values.forEach((v,j)=>{const x=-1.2+j/(p.values.length-1)*2.4;if(j)points.push(project(x,height(p.values[j-1]),z));points.push(project(x,height(v),z));});
        line(points,active?'#123c30':COLORS[p.regime],active?2.5:.7,active?1:.32);segments.push({i,points});
      };
      ordered.forEach(p=>drawPath(p));const active=ordered.find(x=>x.i===selected);if(active)drawPath(active,true);
    }
  }
  function refilter(){visible=sorted.filter(p=>filter.value==='all'||p.regime===Number(filter.value));selected=Math.floor(visible.length/2);selectedInput.max=visible.length-1;selectedInput.value=selected;document.querySelector('#visible-count').textContent=`${visible.length} WINDOWS`;updateSelection();draw();}
  filter.onchange=refilter;mode.onchange=draw;heightScale.onchange=draw;yawInput.oninput=draw;tiltInput.oninput=draw;
  selectedInput.oninput=()=>{selected=Number(selectedInput.value);updateSelection();draw();};
  document.querySelector('#lab-reset').onclick=()=>{yawInput.value=-35;tiltInput.value=28;mode.value='3d';heightScale.value='compressed';filter.value='all';refilter();};
  canvas.onpointerdown=e=>{if(mode.value==='2d')return;drag={x:e.clientX,y:e.clientY,yaw:Number(yawInput.value),tilt:Number(tiltInput.value),moved:false};canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;yawInput.value=Math.max(-175,Math.min(175,drag.yaw+dx*.4));tiltInput.value=Math.max(5,Math.min(75,drag.tilt+dy*.25));draw();};
  canvas.onpointerup=e=>{if(drag&&!drag.moved){const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;let best=15,index=selected;segments.forEach(s=>s.points.forEach(p=>{const d=Math.hypot(x-p[0],y-p[1]);if(d<best){best=d;index=s.i;}}));selected=index;selectedInput.value=selected;updateSelection();draw();}drag=null;};
  canvas.onpointercancel=()=>{drag=null;};
  const observer=new ResizeObserver(()=>{surface.resize();draw();});observer.observe(canvas);updateSelection();draw();cleanup=()=>observer.disconnect();
}

function installInlineLinks(from) {
  const root=main.querySelector('.slide-body');if(!root)return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),texts=[];
  while(walker.nextNode())if(!walker.currentNode.parentElement.closest('a,button,select,option,script,style,canvas,code'))texts.push(walker.currentNode);
  const linked=new Set();
  for(const text of texts){
    const pattern=/out[- ]of[- ]fold|stock 11|RMSPE|38 columns|38 features|\bspecialists?\b/gi;
    const matches=[...text.textContent.matchAll(pattern)];if(!matches.length)continue;
    const fragment=document.createDocumentFragment();let end=0;
    for(const match of matches){
      const term=match[0],id=/specialist/i.test(term)?'specialists':/stock/i.test(term)?'stock11':/RMSPE/i.test(term)?'rmspe':/^38/.test(term)?'features':'validation';
      if(id==='specialists'&&from==='specialists')continue;
      if(linked.has(id))continue;
      fragment.append(document.createTextNode(text.textContent.slice(end,match.index)));
      const link=document.createElement('a');link.href=id==='specialists'?'#slide/specialists':branchHref(id,from);link.className='inline-branch';link.textContent=term;link.title=id==='specialists'?'How specialist XGBoost models work':branchTitles[id];fragment.append(link);linked.add(id);end=match.index+term.length;
    }
    if(end){fragment.append(document.createTextNode(text.textContent.slice(end)));text.replaceWith(fragment);}
  }
}
function installImageZoom() {
  main.querySelectorAll('img').forEach(img=>{
    img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label',`Enlarge chart: ${img.alt}`);
    const open=()=>{const dialog=document.createElement('dialog');dialog.innerHTML=`<div class="close-row"><button class="btn secondary small">Close ×</button></div>`;const copy=img.cloneNode();copy.removeAttribute('tabindex');copy.removeAttribute('role');copy.removeAttribute('aria-label');dialog.append(copy);const caption=document.createElement('p');caption.className='canvas-caption';caption.textContent=img.alt;dialog.append(caption);document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.onclose=()=>{dialog.remove();if(img.isConnected)img.focus();};dialog.onclick=e=>{if(e.target===dialog)dialog.close();};dialog.showModal();};
    img.onclick=open;img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}};
  });
}
function route() {
  cleanup();cleanup=()=>{};
  document.querySelectorAll('dialog').forEach(d=>{d.close();d.remove();});
  const [path,query='']=location.hash.slice(1).split('?'),[view,id]=path.split('/'),params=new URLSearchParams(query);
  if(!view||view==='map')renderMap(params);else if(view==='slide')renderSlide(id);else if(view==='deep')renderDeep(id,params);else if(view==='explore'&&id==='paths')renderLab(params);else if(view==='explore'&&id==='volatility'){const from=params.has('from')?validFrom(params):'windows';const slideIndex=slides.find(s=>s.id===from).index;cleanup=mountVolatility({main,from,slideIndex,breadcrumb:breadcrumb([[`Slide ${slideIndex}`,`#slide/${from}`],['Volatility explorer']]),branchHref});}else renderMissing();
  document.querySelectorAll('[data-nav]').forEach(a=>{const active=a.dataset.nav===(!view||view==='map'?'map':view==='explore'?'paths':'story');a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  document.title=`${main.querySelector('h1')?.textContent.replace(/\s+/g,' ').trim()||'The map'} — One Shot`;
  window.scrollTo(0,0);main.focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||['INPUT','SELECT','TEXTAREA','BUTTON','SUMMARY'].includes(document.activeElement?.tagName))return;
  if(location.hash.startsWith('#slide/')){const id=location.hash.split('/')[1],i=slides.findIndex(s=>s.id===id);if(e.key==='ArrowRight'&&i<23){e.preventDefault();location.hash=`slide/${slides[i+1].id}`;}if(e.key==='ArrowLeft'&&i>0){e.preventDefault();location.hash=`slide/${slides[i-1].id}`;}}
});
try {
  const fetchJson=async path=>{const r=await fetch(path);if(!r.ok)throw new Error(`Could not load ${path}`);return r.json();};
  [slides,pathData,columns]=await Promise.all(['assets/slides.json','assets/paths.json','assets/feature-columns.json'].map(fetchJson));
  window.addEventListener('hashchange',route);route();
} catch(error) { main.innerHTML='<section class="error"><h1>The study couldn’t load.</h1><p>Reload the page, or <a href="assets/project-report.html">read the full research report</a>.</p></section>';console.error(error); }
