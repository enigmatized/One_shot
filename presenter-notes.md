# One Shot — Presenter Notes

Read alongside the 24-slide presentation. Each section follows the slide order and uses the title shown in the presentation.

The two optional 3D demonstrations have their own scripts at the end:
[Path Lab](#3d-demo-a-path-lab) and [Volatility Explorer](#3d-demo-b-volatility-explorer).
Each includes a short explanation to say aloud, an axis guide, and a demonstration sequence.

## Slide 01 — Forecasting The Future

**Optional demonstration:** After introducing the results, open “Step inside the price paths.” Use [3D demo A: Path Lab](#3d-demo-a-path-lab).

Open with the three numbers. RMSPE, lower is better. The naive forecast says the next ten minutes look like the last ten: 0.345. Our final model is a blend of XGBoost and neural nets, weighted by volatility regime: 0.244, measured only on stocks each model never trained on. The third number is the estimate we submitted for the hidden test stocks, 0.233, and the last part of the talk explains why it is lower than 0.244. Everything in between is how we got there, including what did not work.

## Slide 02 — After the first tree, every step down came from modelling, not new features

This is the whole talk in one picture. First, how every bar was scored, out of fold: we split the 86 training stocks into five groups, train on four, predict the fifth, and rotate until every group has been predicted once. Every stock's forecast then comes from a model that never saw that stock, which is exactly the test situation. The naive forecast uses one feature, the current window's volatility, and scores 0.345. The first big drop, to 0.261, is the 38 features plus one XGBoost tree, together.

After that the features never change: every bar uses the same 38. Splitting the tree by volatility regime, then blending trees with neural nets, took us to 0.244 on all 86 stocks, 0.232 without the outlier stock. So this chart shows modelling gains; the evidence that more features did not help comes a few slides later.

## Slide 03 — Every score comes from stocks the model never trained on

Three design choices sit under every number. One, out of fold by stock: the 86 training stocks are split into five groups; we train on four, predict the fifth, and rotate, so every stock gets a forecast from a model that never saw it. The test stocks are unseen stocks, so this is the honest rehearsal. A random row split would leak each stock’s usual level of volatility and flatter every model.

Two, we weighted the training errors so the model aims to be equally accurate in percentage terms on calm and wild windows. Otherwise, mistakes in wild windows would matter more simply because their volatility numbers are larger.

Three, one unusual stock, stock 11, made up about 1% of our data but accounted for about 18% of the error feeding into our score. It nearly led us to choose features that helped that one stock while hurting most of the others.

## Slide 04 — About 90 features built from the book and trades; 38 in the final model

Feature groups, high level. The first five groups are the model: current volatility, the spread, trading activity, book depth and imbalance, and where inside the ten minutes the variance happened. That last group, the clock of variance, was the most useful addition after volatility itself. The bottom four rows are ideas we built and tested one at a time on the same folds: price-path shape, a WAP versus midpoint decomposition, joint liquidity conditions, trend and reversal, burst recovery, and volatility on coarser clocks.

The next slides show what a window looks like and define each group in plain words, and slide 10 shows why the tested ones were left out.

## Slide 05 — Volatility persists, and wild windows cool off

**Optional demonstration:** After explaining the categories, open “Explore current vs. next volatility in 3D.” Use [3D demo B: Volatility Explorer](#3d-demo-b-volatility-explorer).

This slide defines calm, middle and wild before interpreting persistence. Each observation is one stock in one ten-minute window. Compute the log change in weighted-average price between consecutive observed book updates, square those changes, sum within the window, and take the square root. This is current WAP realized volatility, rv_wap. Pool the 329,352 training-window RV values across the 86 training stocks and calculate their one-third and two-thirds quantiles with NumPy’s default linear interpolation.

The full cutoffs are 0.0023629792008514196 and 0.004236999240485491. Displayed to six decimals, they are 0.002363 and 0.004237. Assign values at or below the first cutoff to calm, above the first and at or below the second to middle, and above the second to wild. These are window categories, so the same stock can visit all three. The figure shows 300 sampled paths, while all training windows determine the cutoffs and reported statistics. To measure persistence, keep the current-RV cutoffs fixed and classify next-window target volatility with those same cutoffs.

Thus 85 percent stay calm means the fraction of currently calm windows whose following volatility also falls in the calm band. Likewise 79 percent of currently wild windows stay wild. The approximately 14 percent cooling is a separate statistic: the median ratio of next-window to current-window volatility among currently wild windows is about 0.86. That does not mean each wild window falls 14 percent or crosses into the middle category. As an illustration, 0.006 falling 14 percent to 0.00516 remains wild.

These training-wide cutoffs describe this figure; specialist validation recomputes cutoffs within each training fold. The underlying book data records changed snapshots at one-second resolution, so intra-second movement is not observed.

## Slide 06 — The wilder the window, the harder the pull back

This makes "pull toward normal" concrete. Take every training window, all 329 thousand, and sort them into ten equal groups by how volatile they are right now, calmest on the left, wildest on the right. For each group, divide the next ten minutes' volatility by this window's volatility and take the median. If the naive forecast, next equals now, were right, every dot would sit on the dashed line at one. It is only right around the third tenth. The calmest windows are followed by windows about 7 percent busier.

From there the line falls steadily, and the wildest tenth is followed by windows about 21 percent calmer. So the right forecast is not today's volatility, it is today's volatility times a factor that depends on how unusual today is: a bit above one when it is calm, well below one when it is wild. That factor is what a model has to learn, and it is most of the job. A tree that sees only the seven volatility columns, and so can only learn this kind of curve, takes the error from 0.328 to 0.248 on the 85 ordinary stocks; every other feature we built takes it the last step, to 0.237.

Under RMSPE this matters a lot, because a 21 percent overshoot on the wildest windows is a 21 percent error on every one of them. If asked whether this is just regression to the mean: partly, yes. Some windows look wild partly by chance, so the next one looks calmer. For forecasting it does not matter why; the pull is in the data and the model has to learn it.

## Slide 07 — What the features say about a window

Every column we kept answers one of five questions about a window: how much did it move, how unsure is the price, what actually traded, which side is heavier, and when did the movement happen. The 38 columns, group by group; the small number on each piece is how many columns it adds. Volatility is the starting point: realized volatility of the weighted average price and of the plain midpoint, then the WAP over only the first and last two minutes and the difference, so the model sees whether things are heating up or calming down, plus the mean squared return and how many times the book updated.

Spread is the cost of crossing the market, ask minus bid divided by price; when it is wide, people are unsure of the price. Trades is what actually changed hands, not just what was quoted, including a flag for windows with no trades at all. Book size and imbalance asks whether buyers or sellers are heavier and how much is waiting at the best prices. The clock of variance asks when the movement happened. We add up the squared one-second WAP moves inside each minute and divide by the window's total: ten shares that add to one.

The variance centre is the variance-weighted average second, about 300 if movement was even and higher if it came late; the heaviest share is the largest of the ten, 0.1 if even and 0.6 if one spike. A burst in the last minute and a steady drift can have the same volatility but forecast differently. If asked: WAP is the best bid and ask weighted by the size on the opposite side, and realized volatility is the square root of the summed squared log returns.

## Slide 08 — The shape of the path

Ideas we built and tested, then left out, part one: the shape of the price path. Price path is five simple numbers: where the price ended, how far it ranged, the worst fall from a peak and the best rise from a low. The k-means groups: every window has ten minute shares, a ten-number description of when its movement happened. K-means with four groups, fit on the training stocks, learned four typical shapes, shown at the top: heavy in the first minute, heavy in the second, even, and late.

Each window was assigned to its nearest shape, and we tried that two ways: as four yes-or-no columns for the tree, and as a separate tree per shape, the same idea as the volatility specialists. Neither helped, and the reason is in the legend: the four shapes line up by their centre, 248, 262, 297 and 336 seconds. The centre is a column we already had, var_centroid from slide 7: the average second of the window, weighted by how much the price moved in each second.

About 300 means the movement was spread evenly, lower means it came early, higher means late. Windows whose movement came late tend to have a busier next window, and the tree already learns that from the centre directly. So the four groups were a coarse, four-step version of a number the model already had. As columns they changed the score by 0.00001, and a separate tree per group was slightly worse, because each tree trains on fewer rows to relearn the same split.

Path regression and reversal: sample the midpoint every five seconds and fit a straight line. At the bottom left the line fits almost perfectly, a steady trend. At the bottom right the price keeps undoing its own moves, and reversal measures how often that happens. None of these beat the seed-to-seed noise, as slide 10 shows.

## Slide 09 — Liquidity, bursts and coarser clocks

Part two. Decomposition: the WAP is the midpoint plus a tilt toward the thinner side of the book, so the WAP can move because the price moved or because sizes shifted. These columns separate the two, and the liquidity columns flag combinations, such as a wide spread together with a thin, lopsided book. Burst aftermath: slide a sixty-second window across the ten minutes, starting at any second, and find the stretch with the most variance, shaded at the top.

Then measure what happened after it: how much variance came after, whether the price gave back the move, whether the spread and depth went back to normal, and two flags, recovered or continued. The idea is that a shock that heals predicts a calmer next window. It helped on 14 of the 17 held-out stocks, but only in one of three seeds on the cross-validated pool. Sampling clocks: compute volatility from prices read every 5, 15 and 30 seconds instead of every second.

Bid-ask bounce adds back-and-forth movement at one second, so the coarser readings are smaller: the median 30-second reading is 0.75 of the one-second one. Interesting, but it did not change the forecast.

## Slide 10 — The later feature groups moved the score less than a random seed does

This is why we stopped adding features. For six groups, each with four to fifteen columns, we added them to the same tree on the same stock folds at three seeds. The dots straddle zero. The shaded band is the noise floor: the same model, same data, only the random seed changed. A single run would have made several of these look like wins. That pushed us to judge every later idea on several seeds and on stock-level counts, not one pooled number.

## Slide 11 — Block-removal selection followed a single stock, so we kept all 38

Our selection method was backward elimination by block: remove a group, and keep it out if the cross-validated mean improves. It dropped four blocks, including spread. Looking stock by stock showed why. Removing spread rescued stock 11, from 1.19 to 0.78, and that one stock moved the mean. Sixty-six of the other sixty-eight stocks got worse. The shorter list then lost on seventeen stocks we had held back. So the selection analysis told us to keep all 38 columns, and taught us to read every later comparison stock by stock as well as pooled.

## Slide 12 — Why these 38: every group earns its place

The last slide showed that automatic selection was fooled by one stock. So here is the evidence that each group we kept earns its place, measured on held-out stocks with the final tree. Left: the scale. The naive forecast is 0.328 on the 85 ordinary stocks. A tree that sees only the seven volatility columns already gets to 0.248, because it learns that volatility mean-reverts. The other 31 columns take it to 0.237. Right: two tests per group. First, remove the group, refit, and count how many of the 85 stocks got worse.

Second, keep the fitted model and shuffle that group's values across windows, so the model's inputs become nonsense, and see how far the error rises. Shuffling shows what the model leans on: volatility by far, the error jumps by 0.73. Removing shows what is irreplaceable. The extra volatility columns, like midpoint volatility, can be removed because they are near-copies of WAP volatility, which always stays; the model just uses the copy. Spread and trades carry information nothing else has: removing spread hurts 84 of 85 stocks, and removing trades hurts all five folds.

The clock of variance hurts 74 of 85. Book size is the weakest, and I want to be honest about that: its pooled change is inside the seed noise, but removing it still hurts 54 of 85 stocks and four of five folds, which is why we kept it. We did not use XGBoost's built-in importance ranking, because it splits credit between near-duplicate columns and would understate a group like volatility. One seed, so differences under about 0.001 are noise; the stock counts are the steadier evidence.

## Slide 13 — Shallow trees won, and tuning moved the error by less than 0.001

XGBoost tuning, in stages on the training stocks only. Depth first: three won the five-fold mean. Deeper trees fit stock 11’s noise and got worse. Then trees and learning rate: 200 at 0.1. One useful discovery: with weights of one over target squared, every row weighs at least about two hundred, so the minimum child weight grid could never bind. Rescaling the weights to mean one fixed that, and the search settled on child weight 5. The honest result is that tuning moved the held-out error by about half a thousandth.

The model was already near what these features allow.

## Slide 14 — A simple rule, applied to every stock

Why did shallow trees win, and what does that say about the data? The signal is simple. Most of the forecast is: take current volatility and pull it toward normal, because volatility mean-reverts. A tree that sees only the seven volatility columns already takes the error from 0.328 to 0.248; all the other features together add 0.248 to 0.237. A depth-three tree can still capture interactions between three features, and XGBoost adds up two hundred of them, so the model is a sum of many small rules.

Deeper trees did not find extra structure, they fit noise, and most of that noise was stock 11: without it, depths three to five scored the same. Because the test stocks are unseen, a simple rule that holds across every stock beats a detailed rule that fits a particular stock. The data rewards a simple, robust rule, and that is also why model structure beat more features.

## Slide 15 — Fifteen nets: on ordinary stocks the architecture barely mattered

Our first two nets were picked by hand: a small net with one hidden layer of 32 units, and a wide net of 128 then 64 units with dropout and weight decay. Both are trained directly on RMSPE with a softplus output, so a forecast can never be negative, and the number of epochs is chosen by early stopping on training stocks only. Then we searched the architecture properly, with an 80-epoch cap: one, two or three hidden layers of 32, 64 or 128 units; dropout 0, 0.1 or 0.3; three learning rates; plus the two original nets as controls.

Fifteen settings, same 38 features, same five stock folds. Each dot is one setting. Left to right is the error on the 85 ordinary stocks: thirteen of fifteen sit within half a hundredth. Only too much regularization, dropout 0.3 or three narrow layers, is clearly worse. Up and down is stock 11 alone: one-layer nets, in orange, are far worse on it. So a ranking on all 86 stocks rewards depth, and a ranking on the 85 does not; we report that disagreement rather than pick the population that flatters a winner.

The best tested net, two layers of 128, scores 0.2325 on the 85 averaged over three seeds. That ties the seed-averaged small net, so tuning bought robustness on stock 11, not a better forecast for ordinary stocks. It beats the original wide net on 67 of 85 stocks. The submitted file was not changed.

## Slide 16 — A 30-epoch cap, not the seed, made the wide net unstable

Each dot is the same model on the same data with only the random seed changed. Trees are stable to about a thousandth. The wide net, stopped at 30 epochs, swung by 0.026 between seeds. We first read that as seed noise. It was mostly undertraining: most fits hit the 30-epoch cap before early stopping could act. With the cap at 80, the wide net is better, 0.250 to 0.237 on the 85 stocks, and its seed spread drops to 0.004; in the fifteen-net sweep the finalists moved by about a thousandth between seeds, smaller than the differences between settings.

The submitted blend was built with the 30-epoch nets, which is why every member is the average of five seeds: averaging removes most of that variation. Retraining the nets longer and rebuilding the blend improved it by only 0.0005, under our pre-set margin, so the file stayed as it was.

## Slide 17 — A specialist is an XGBoost model trained on one volatility third

Yes: each specialist is a complete XGBoost regressor trained only on windows in one current-volatility band. XGBoost is itself an ensemble: each specialist contains 200 boosted trees, with maximum depth three, and uses the same 38 input features and hyperparameters as the general XGBoost model. On each training split we calculate the one-third and two-thirds quantiles of rv_wap, the current window’s WAP realized volatility. Those training-derived cutoffs assign both training and held-out windows to calm, middle or wild.

The specialist sees training windows from its own band across many stocks; it is not a model for an individual stock. A stock can contribute different windows to different specialists. Each target is the following window’s volatility, but future volatility is never used to choose the specialist. The training weights are inverse squared targets with a floor at the first percentile of targets on the full training side, then normalized to mean one separately within each band.

This gives each specialist a meaningful regularization scale. We repeat the three specialist fits for each of five seeds. A new window is routed to one specialist per seed, and those five forecasts are averaged. All three specialists are not averaged together for the same window. The resulting one-number specialist forecast is then combined with the neural-network forecasts in the later blend. The next slide shows whether training this way helped.

## Slide 18 — The specialist gain is clearest in wild windows

Now that the specialists are defined, this chart asks whether the separate fits help. The earlier experiment used 17 held-out stocks. In wild windows, the general XGBoost model scores 0.241 and the regime-specific model scores 0.235. The calm and middle changes are smaller. In the later all-86 five-fold comparison, the specialist member beats the general XGBoost model on every fold and 82 of 86 stocks. The diagram on the previous slide explains the internal routing: current volatility chooses one specialist per seed, and five seeds are averaged.

The next step is a different operation: combine that specialist forecast with neural-network forecasts. We considered four members in total, including the general XGBoost candidate. Non-negative weights summing to one are fitted separately for each volatility third. The general XGBoost member gets zero weight in the final submitted blend; the specialists and the nets provide the forecast.

## Slide 19 — Specialists everywhere, plus the right net for the regime

There are two operations. First, current rv_wap routes each window to its calm, middle or wild XGBoost specialist, and predictions are averaged over five seeds. That is the single Specialists forecast in this table. Second, the blend combines it with the small-net and wide-net forecasts using the row for the window’s current-volatility regime. Rounded submitted weights are: calm, 47% specialists and 53% wide net; middle, 55% specialists, 17% small net and 28% wide net; wild, 67% specialists and 33% small net.

The general XGBoost candidate receives zero weight in all three rows. We do not average all three specialists for a window. The weights are non-negative and each row sums to one. Regime cutoffs and weights shown here are rounded; the code uses their full precision. In out-of-fold scoring, cutoffs come from training stocks and the weights applied to a fold are fitted on the other folds. Final blend weight fitting excludes stock 11, while all-86 scores include it.

Wild and middle weights vary less across folds than calm weights; the calm wide-net share ranges roughly from 34% to 73%.

## Slide 20 — 0.261 → 0.244

The headline. Same 38 features, same folds. The single tree we first submitted scored 0.261 out of fold. The blend scores 0.244. The point I want to make is the picture: each dot is a stock, and 83 of 86 sit below the line. This is not one stock moving the average, which is the trap we fell into in feature selection. It is almost every stock getting a little better. One check on honesty: the blend weights were learned from forecasts made by models that had partly trained on the scored fold.

So we redid it fully nested, retraining all four members inside each training set, 500 extra fits, and learning the weights only from those. The score was 0.2437 against 0.2439. The weights were not flattering us. What nesting cannot undo is that we chose the recipe after seeing these folds.

## Slide 21 — An outlier funnel could not see the outliers coming

The most creative idea that failed. Since one outlier stock dominated the error, we tried a funnel: predict which windows our blend will overshoot, and shrink those forecasts. The classifier was barely better than a coin flip, AUC 0.62. Its riskiest tenth of windows overshoots three percent of the time, against two percent on average, and the best correction in every risk bucket is within two percent of doing nothing. A volatility collapse in the next ten minutes is not visible in the current ten.

The funnel helped stock 11 and cost the ordinary stocks, so we dropped it. The list at the bottom is the rest of what we tried and rejected on the same evidence standard. The last one is simple combiners: the median of the four members, or the lowest forecast. They need no fitting, but both were worse than the fitted weights on all five folds; the lowest forecast helps stock 11 and hurts everyone else. So the fitted weights do real work.

## Slide 22 — Our estimate depends on which stocks land in the test set

The competition ranks how close our estimate is to the real score as heavily as the score itself, so we estimated it as carefully as we modelled. Take every training stock’s out-of-fold errors, draw 26 stocks at random, the size of the test set, compute the pooled RMSPE, and repeat twenty thousand times. Without stock 11 the median is 0.2315, and nine draws in ten fall within about a hundredth either side. The orange humps show what one copy of a stock like 11 would do: 0.27, two copies 0.30.

So the key question is whether the test set has such a stock.

## Slide 23 — The test stocks have thinner books, and thinner books are harder

Two findings from the test set’s features, never its labels. Left: stock 11’s book is about two hundred times deeper than a typical stock’s and three times wider in spread, and no test stock is anywhere near it, so we left it out of the estimate. Right: a stock’s difficulty is predictable from its book profile. The strongest sign is activity: stocks with fewer book updates have higher error. The test stocks are a little thinner than the training stocks.

Predicting each test stock’s error from its five most similar training stocks gives 0.233, slightly above the plain median of 0.2315. Every reasonable method we tried landed between 0.231 and 0.237.

## Slide 24 — Final results

Close on the submitted result. The naive forecast scores about 0.345 and the first submitted XGBoost model about 0.261 out of fold on all 86 training stocks. The final regime-weighted blend scores 0.2439, rounded here to 0.244. It improves on the first submitted model in all five folds and on 83 of 86 stocks. Without stock 11 it scores 0.2319. A fully nested weight-fitting check scores 0.2437 on all 86 stocks. The submission contains 99,580 predictions for windows from 26 test stocks.

Our submitted estimate of the hidden-test RMSPE is 0.2333; this is an estimate, not a measured test outcome. Future work is optional: rebuild the blend around tuned, longer-trained nets, fit smoother regime weights, and explore sequence models and more stable feature selection. Those ideas were not part of the submitted result.

## 3D demo A: Path Lab

**When to open it:** From slide 1, click “Step inside the price paths.” The “Path lab” link at the top also opens it. Allow about one minute for the basic demonstration.

### Say this first

> “Each line is one stock’s price journey during one ten-minute window. Left to right shows time, up and down shows the price change, and the third direction lets us arrange separate windows from calmest to wildest. We’re looking at the market activity that our features summarize.”

### What the axes mean

| Part of the chart | Explain it to the class |
| --- | --- |
| Left to right | Seconds inside a window: 0 to 600, or ten minutes. |
| Height | How far the price has moved from its starting point. Above zero means it rose; below zero means it fell. |
| Front to back | Separate windows, arranged by their current volatility. This direction is a sorting order. |
| Color | The current window’s category: green is calm, muted olive is middle, and orange is wild. |

All lines start at zero so we can compare their movement despite different starting prices. The price measure is WAP, a price between the best bid and ask that also takes the quoted sizes into account.

The height is shown in **log basis points**. For a simple spoken explanation, say “small units of percentage price change.” A move of about 10 log basis points is roughly 0.1%.

### Walk through it

1. **Rotate the landscape slightly.** Say: “The third direction gives each window its own space, so we can inspect more than one path.”
2. **Choose “Calm windows,” then “Wild windows.”** Say: “These categories come from the amount of movement during each window. One stock can have both calm and wild windows.”
3. **Select a line, or move the “Selected window” slider.** Explain the label: “Stock identifies the anonymous stock. Window identifies the ten-minute sample. The number after the slash is the window ID.”
4. **Change “View” to “2D selected path.”** Say: “Now we can follow just this window from beginning to end.” The 2D view uses a linear height scale shared across the sample.
5. **Return to the slide.** Say: “The features turn this whole journey into numbers describing how much it moved, when it moved, and what the order book and trades were doing.”

### The distinction to emphasize

> “Finishing higher tells us the price went up. Volatility tells us how much it moved along the way. A price can bounce around and finish where it started, yet still have high volatility.”

A high endpoint alone does not establish that a path is more volatile than another. The up-and-down movements throughout the window determine realized volatility.

### If someone asks about the display

- **Why does the height say “Compressed (asinh)”?** “We squeeze the biggest moves so the quieter paths remain visible. Switch to Linear when comparing actual sizes of moves.” Equal distances in the compressed view do not mean equal price changes.
- **Are neighboring lines consecutive windows?** “Each line is a separate sample. We arranged them by volatility, so their positions do not establish a sequence in market time.”
- **How much data is here?** “This view contains 300 real windows from six training stocks, selected to illustrate different paths.” Use the full-dataset analysis on the slides for overall percentages.
- **Why do the lines have steps?** “We display prices every five seconds and keep the last observed price until the next display point. The volatility calculation uses the original, finer-resolution observations.”
- **Does the opening animation show the whole market evolving in order?** “It draws separate sampled windows one after another for illustration. Each line still has its own ten-minute clock.”

**One-sentence takeaway:** “This chart shows the raw price journeys that we compress into features before making a forecast.”

## 3D demo B: Volatility Explorer

**When to open it:** From slide 5 or 6, click “Explore current vs. next volatility in 3D.” Allow one to two minutes. Start with “Reset view” if you have already changed the controls.

### Say this first

> “Each dot is one ten-minute window. One direction shows how volatile it is now, another shows how volatile the following window actually became, and the third adds information about liquidity. This lets us explore what tends to happen after calm and wild conditions.”

These dots show recorded training outcomes. The next-window values are the observed answers we are trying to predict. The chart itself does not run a forecasting model.

### What the axes mean

| Part of the chart | Explain it to the class |
| --- | --- |
| X: current realized volatility | How much the price moved around during the observed window. |
| Y: next-window realized volatility | How much it moved around during the following window. |
| Depth: mean spread | The average gap between the best buying and selling prices, expressed relative to price and displayed in basis points. |
| Alternative depth: mean book size | The average total quantity quoted at the best bid and best ask. This is one view of the available liquidity. |
| Color | Whether the **current** window is calm, middle, or wild. |

Here, height means **volatility in the next window**. In the Path Lab, height meant **price change within the current window**. Explain the axes again when moving between the two charts.

### Explain the reference plane

> “The transparent sheet is where next-window volatility would exactly equal current volatility. Below it, things calmed down. Above it, things became more volatile.”

“Calmed down” describes a reduction in volatility. It does not tell us whether the stock price rose or fell.

In the 2D view, that sheet becomes a diagonal line. The same comparison still applies: below the line means lower next-window volatility; above it means higher next-window volatility. This is often the easiest view for introducing the idea.

### Walk through it

1. **Switch “Dimensions” to “2D · current versus next.”** Point out the diagonal line. Say: “The naive forecast assumes next equals current. This line shows where that assumption would be exactly right.”
2. **Click “Wild, but cooling.”** This selects **Stock 63, Window 21988** and filters the display to currently wild windows whose volatility decreased. Say: “This real example goes from about 0.005035 to 0.004336. That is a drop of about 13.9%, but it is still above our wild cutoff of about 0.004237. It cooled off and stayed wild.”
3. **Point to the selected observation’s color and category label.** Say: “Orange describes where it started. The label below tells us both the current and following categories.”
4. **Switch back to 3D and rotate slightly.** Say: “We can add liquidity to the same comparison and inspect how the observations are arranged.” Choose “Mean book size” to change the liquidity measure. Each point keeps its current and next volatility values.
5. **Click “A jump in volatility.”** Say: “The reverse can also happen: some windows become more volatile and move into a higher category.” The selected example is a particular observation, not the average outcome.
6. **Click any point and show the panel below.** Say: “We can inspect the exact values and the price path from the window we observed.” The small path chart shows the current window; the next window is represented by its recorded volatility value.
7. **Return to the slide.** Say: “This is why current volatility is so useful, but using it unchanged as the next forecast leaves room for improvement.”

### Explain the dashed boundaries

The boundaries divide calm, middle, and wild using the same thresholds on both volatility axes:

| Category | Displayed cutoff |
| --- | --- |
| Calm | At or below 0.002363 |
| Middle | Above 0.002363 and at or below 0.004237 |
| Wild | Above 0.004237 |

Say: “We found these cutoffs by sorting current volatility across all training windows and dividing them into three equally sized groups. We then used those same boundaries to describe the following windows.” The displayed cutoffs are rounded; classification uses full precision. During model validation, cutoffs are learned using each fold’s training data.

### If someone asks about the display

- **Why use logarithmic axes?** “The values vary a lot. A log scale gives similar visual space to the same proportional change: doubling from 0.001 to 0.002 gets the same distance as doubling from 0.01 to 0.02.” The volatility axes can switch to Linear; the liquidity axis stays logarithmic.
- **Does a wider spread cause the next window to be wilder?** “This chart lets us inspect an association. It does not establish that one caused the other.”
- **Are the dots the whole dataset?** “There are 1,548 windows here: 18 sampled from each of the 86 training stocks. The slide’s persistence percentages use all 329,352 training windows.” Filtering the chart changes the displayed sample, so its counts should not replace those full-dataset statistics.
- **Does the third axis show time?** “It shows spread or book size. Each dot already pairs a current window with its following volatility outcome.” Window IDs are sample identifiers; numerical ID order does not establish consecutive market time.
- **Can we compare the small price previews directly?** “Read their vertical axes first. Each preview adjusts its height range to the selected window.” The preview’s price movement and the main chart’s volatility are different quantities.

**One-sentence takeaway:** “A wild window can become calmer without becoming calm, and this chart lets us inspect exactly what happened.”
