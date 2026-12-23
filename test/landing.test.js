import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo, seedFromText, elevation} from '../src/world.js';
import {landingFrame,landingPoint,makeRing,ringIndex,RING_STRIDE} from '../src/landing.js';

const seed=seedFromText('Aster');
const frame=landingFrame(landingPoint(fromGeo(.31,.53),seed));
const at=(ring,i,j)=>ring.data.slice(RING_STRIDE*((8+j)*17+8+i),RING_STRIDE*((8+j)*17+8+i)+RING_STRIDE);
test('landing point is seeded and above the base ocean for demo seeds',()=>{
 for(const word of ['Aster','Voyager','Night','123']){
  const s=seedFromText(word),a=landingPoint(fromGeo(.31,.53),s);
  assert.deepEqual(a,landingPoint(fromGeo(.31,.53),s));
  assert.ok(elevation(a,s)>100);
 }
});
test('all adjacent landing rings share corners and coarse vertices',()=>{
 for(let l=0;l<20;l++){
  const fine=makeRing(frame,seed,l),coarse=makeRing(frame,seed,l+1);
  for(let j=-8;j<=8;j+=2){
    assert.deepEqual(at(fine,-8,j),at(coarse,-4,j/2));
    assert.deepEqual(at(fine,8,j),at(coarse,4,j/2));
    assert.deepEqual(at(fine,j,-8),at(coarse,j/2,-4));
    assert.deepEqual(at(fine,j,8),at(coarse,j/2,4));
  }
 }
});
test('odd fine ring edge samples are snapped to neighboring coarse line segments',()=>{
 for(let l=0;l<20;l++){
  const fine=makeRing(frame,seed,l),coarse=makeRing(frame,seed,l+1);
  for(let j=-7;j<=7;j+=2){
    const a=at(coarse,4,(j-1)/2),b=at(coarse,4,(j+1)/2),p=at(fine,8,j);
    for(let k=0;k<RING_STRIDE;k++) assert.ok(Math.abs((a[k]+b[k])/2-p[k])<.001+Math.abs(p[k])*1e-7);
  }
 }
});

test('ring triangulation joins the coarse edge without T-junction vertices',()=>{
 const patch=makeRing(frame,seed,2);
 for(let t=-7;t<=7;t+=2){
  for(const [i,j] of [[-8,t],[8,t],[t,-8],[t,8]]){
   const odd=(j+8)*17+i+8;
   assert.notEqual(ringIndex(i,j,2),odd);
   assert.equal(patch.indices.includes(odd),false);
  }
 }
});

test('horizon selection bounds distant terrain work conservatively',async()=>{
 const {lastVisibleRing,firstLimbRing}=await import('../src/ground.js');
 const low=lastVisibleRing([0,0,2],21);
 const high=lastVisibleRing([0,0,16000],21);
 assert.ok(low<20 && high>=low);
 assert.ok(8*2**low>450000);
 assert.ok(lastVisibleRing([12000,12000,2],21)>=low);
 assert.equal(lastVisibleRing([0,0,2],0),-1);
 assert.equal(firstLimbRing(12000,0,.06),0);
 const first=firstLimbRing(16000,0,.071);
 assert.ok(first>10&&first<high);
 assert.ok(firstLimbRing(16000,25000,.071)<first);
 assert.equal(firstLimbRing(16000,50000,.071),0);
});

test('one terrain source can build stitched rings in any order',async()=>{
 const {makeRingSource,makeRing,landingFrame}=await import('../src/landing.js');
 const {fromGeo,seedFromText}=await import('../src/world.js');
 const seed=seedFromText('Aster'),frame=landingFrame(fromGeo(.21,1.52));
 const cached=makeRingSource(frame,seed);
 for(const l of [12,8,7,9,0,1,20,19,7]){
  assert.deepEqual(cached(l),makeRing(frame,seed,l));
 }
});
