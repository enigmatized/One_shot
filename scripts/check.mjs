import { readFile, access } from 'node:fs/promises';
import assert from 'node:assert/strict';
const slides=JSON.parse(await readFile('site/assets/slides.json','utf8'));
const paths=JSON.parse(await readFile('site/assets/paths.json','utf8'));
const columns=JSON.parse(await readFile('site/assets/feature-columns.json','utf8'));
const volatility=JSON.parse(await readFile('site/assets/volatility.json','utf8'));
assert.equal(slides.length,24);
assert.equal(new Set(slides.map(s=>s.id)).size,24);
assert.equal(columns.length,38);
assert.equal(paths.paths.length,300);
for(const slide of slides){
  assert(slide.title && slide.notes && slide.label);
  assert(!slide.html.includes('/_blob/'),'Claude-only asset reference remains');
  for(const match of slide.html.matchAll(/src="([^"]+)"/g)) await access(`site/${match[1]}`);
}
for(const path of paths.paths){
  assert.equal(path.values.length,paths.seconds.length);
  assert(path.values.every(Number.isFinite));
  assert(path.regime>=0 && path.regime<=2);
}
assert.equal(volatility.observations.length,volatility.count);
assert.equal(volatility.count,1548);
assert.equal(volatility.trainingTransitions.flat().reduce((a,b)=>a+b,0),volatility.trainingCount);
const stocks=new Map(),windows=new Set();
for(const point of volatility.observations){
  const key=`${point.stock}/${point.window}`;
  assert(!windows.has(key),'Duplicate volatility observation');windows.add(key);
  stocks.set(point.stock,(stocks.get(point.stock)||0)+1);
  for(const field of ['current','next','spread','depth'])assert(Number.isFinite(point[field])&&point[field]>0);
  const regime=value=>volatility.regimeCuts.filter(cut=>value>cut).length;
  assert.equal(point.regime,regime(point.current));assert.equal(point.nextRegime,regime(point.next));
  assert.equal(point.values.length,121);assert(point.values.every(Number.isFinite));assert.equal(point.values[0],0);
}
assert.equal(stocks.size,86);assert([...stocks.values()].every(count=>count===18));
const app=await readFile('site/app.js','utf8');
for(const match of app.matchAll(/(?:src|href)="(assets\/[^"$]+)"/g)) await access(`site/${match[1]}`);
console.log('Checked: 24 slides, 38 columns, 300 observed paths, 1,548 volatility observations across 86 stocks, regime assignments, and local assets.');
