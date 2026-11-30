# Presentation

The 15-minute deck for the Optiver project, 20 slides with speaker notes. Slides 5 and 6 define the feature groups in plain words and can be skipped if time is short.

- Live deck: https://claude.ai/artifact/NGoqp6A4RFCMmiM9Ehxw4z (private until shared).
  It can be presented from the page and exported as PowerPoint or PDF.
- `make_figures.py` draws the five summary charts in `figures/` from saved
  station outputs. Nothing is refit. `05_net_tuning.png` (workflow 21) is on
  slide 10.
- `deck_source/` is a copy of the deck's files: `deck.json`, `deck.css`, and
  one HTML file per slide. Images are referenced by their uploaded asset ids.
  The other eight charts come from workflows 4, 6, 15, 16, 17, and 18.

Updated November 26 (version 11 of the hosted deck): cover name; slide 10
is now the neural-network tuning result (workflow 21); slide 11 tells the
corrected seed story (the 30-epoch cap, not the seed); slide 13 says the tree
gets almost no weight; slide 14 adds the nested check (workflow 19, 0.2437);
slide 15 lists the median and lowest-of-four combiners (workflow 22); slide 18
adds tuned nets as blend members. Still 18 slides. The hosted deck and
`deck_source/` match as of that version; edit the hosted deck and copy back.

Updated November 28 (version 15): slide 2 chart labels "1 feature" / "the
same 38 features" and spells out out-of-fold; slide 3 explains out of fold
and the 1 / target² weights; new slide 5 (`windows`, 300 WAP paths and the
one-second data note); slide 6 gives column-by-column counts; the tested
groups are split over slides 7 and 8 with pictures. Figures 06–08 are drawn
by `make_figures.py`. Slides after 8 were renumbered (+2).
