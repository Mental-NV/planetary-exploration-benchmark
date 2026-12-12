import test from 'node:test';
import assert from 'node:assert/strict';
import {seedFromText,fromGeo,toGeo,elevation,flightAltitude,noise,ORBIT_ALTITUDE} from '../src/world.js';
test('planet seed is stable and distinct',()=>{
  assert.equal(seedFromText('Aster'),seedFromText('Aster')); assert.notEqual(seedFromText('Aster'),seedFromText('Aster 2'));
  const d=fromGeo(.4,-2); assert.equal(elevation(d,123),elevation(d,123)); assert.notEqual(elevation(d,123),elevation(d,124));
});
test('geography is continuous across the longitude seam',()=>{
  assert.ok(Math.abs(elevation(fromGeo(.4,Math.PI),57)-elevation(fromGeo(.4,-Math.PI),57))<1e-8);
  const [lat,lon]=toGeo(fromGeo(-.5,2)); assert.ok(Math.abs(lat+.5)<1e-12 && Math.abs(lon-2)<1e-12);
});
test('lattice noise remains continuous at negative boundaries',()=>{
  assert.ok(Math.abs(noise([-1-1e-5,2.8,-7.2],12)-noise([-1+1e-5,2.8,-7.2],12))<1e-8);
});
test('descent reaches target and never reverses or overshoots',()=>{
  let last=Infinity;
  for(let i=0;i<=100;i++){const h=flightAltitude(ORBIT_ALTITUDE,2,i/100);assert.ok(h<=last && h>=1.9999);last=h;}
  assert.ok(Math.abs(last-2)<1e-10);
});
