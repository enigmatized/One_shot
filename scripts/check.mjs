import { readFile, access } from 'node:fs/promises';
import assert from 'node:assert/strict';
const slides=JSON.parse(await readFile('site/assets/slides.json','utf8'));
const paths=JSON.parse(await readFile('site/assets/paths.json','utf8'));
const columns=JSON.parse(await readFile('site/assets/feature-columns.json','utf8'));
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
const app=await readFile('site/app.js','utf8');
for(const match of app.matchAll(/(?:src|href)="(assets\/[^"$]+)"/g)) await access(`site/${match[1]}`);
console.log('Checked: 24 slides, 38 columns, 300 observed paths, and all referenced local assets.');
