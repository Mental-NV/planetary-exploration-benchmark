import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo} from '../src/world.js';
import {planetCells} from '../src/planet-cells.js';
const key=c=>c.row+':'+c.col;
test('global foliage cells have stable identities across date line and terrain centers',()=>{
 const a=[...planetCells(fromGeo(.45,Math.PI-.000004),11,150,71,30)];
 const b=[...planetCells(fromGeo(.45,-Math.PI+.000004),11,150,71,30)];
 const lookup=new Map(a.map(c=>[key(c),c]));
 assert.equal(lookup.size,a.length);
 let hits=0;
 for(const p of b){
  const found=lookup.get(key(p));
  if(found){hits++;assert.deepEqual(found.direction,p.direction);assert.equal(found.rnd(6),p.rnd(6));}
 }
 assert.ok(hits>150);
});
test('near-pole cell scans stay bounded and finite',()=>{
 const a=[...planetCells(fromGeo(Math.PI/2-1e-7,1),20,130,44,10)];
 assert.ok(a.length<10000&&a.length>50);
 assert.ok(a.every(p=>Number.isFinite(p.direction[0])));
});
