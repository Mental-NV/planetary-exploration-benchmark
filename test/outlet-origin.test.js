import test from 'node:test';
import assert from 'node:assert/strict';
import {RADIUS,continentalHeight,dot,elevation,fbm,naturalRelief,noise,scale,seedFromText} from '../src/world.js';
import {basinForSeed,riverCenter,watershedDirection} from '../src/inland-water.js';
import {outletOrigin} from '../src/outlet-origin.js';

test('the shader bed floor cannot hide a deeper coastal inlet',()=>{
 // Keep the conservative bound in planet-material.glsl valid if the
 // generator changes its valley, foothill or grain amplitudes.
 assert.ok(.85>(.48*740+.47*123)/490);
 assert.ok(.62>.47*1.3);
 let skipped=0,inlets=0;
 for(const name of ['Aster','Voyager','Night','123','Survey-f82229cb90','Survey-c56a77f85c']){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   for(let dy=-1500;dy<=1500;dy+=100)for(let i=-16;i<=16;i++){
    const y=b.mouth+dy,offset=i/12;
    const d=watershedDirection(b,riverCenter(b,y)+offset*b.estuary,y);
    const base=elevation(d,seed);
    if(base< -30||base>200)continue;
    const beach=(fbm(d,8400,5,seed^317)-.48)*55;
    const lower=base-.85*Math.max(0,base)+beach-.62;
    const channel=24*(Math.abs(offset)-1),bed=naturalRelief(d,seed);
    assert.ok(lower<=bed);
    if(channel<=lower){
     skipped++;
     assert.equal(Math.min(bed,channel),channel);
    }
    if(channel>0&&bed<0)inlets++;
   }
  }
 }
 assert.ok(skipped>0&&inlets>0);
});

test('close estuary samples retain the planetary noise phase across twelve outlets',()=>{
 for(const name of ['Aster','Voyager','Night','123','Survey-f82229cb90','Survey-c56a77f85c']){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   const y=b.mouth+500,x=riverCenter(b,y)-b.estuary;
   const d=watershedDirection(b,x,y),camera=scale(d,1+100/RADIUS);
   const {station,gradient,cells,phase,east,north}=outletOrigin(camera,seed);
   assert.deepEqual(station.slice(2),[b.estuary,1]);
   assert.deepEqual(east,b.east);assert.deepEqual(north,b.north);
   assert.ok(Math.abs(station[0]-x*(1+100/RADIUS))<1e-6);
   assert.ok(Math.abs(station[1]-y*(1+100/RADIUS))<1e-6);
   for(const [dx,dy] of [[0,0],[4,-22],[0,200],[-200,0],[120,150]]){
    const target=watershedDirection(b,x+dx,y+dy);
    const v=target.map((n,k)=>(n-d[k])*RADIUS);
    assert.ok(Math.abs(gradient[3]+dot(v,gradient)-continentalHeight(target,seed))<.05);
    let i=0;
    for(const [start,count,salt] of [[720,5,468],[3900,5,572],[8400,5,317],[290000,4,201]]){
     let f=start;
     for(let j=0;j<count;j++,i++){
      const p=v.map((value,k)=>cells[3*i+k]+phase[4*i+k]+Math.fround(value*phase[4*i+3]));
      assert.ok(Math.abs(noise(p,seed^salt)-noise(scale(target,f),seed^salt))<.00002);
      f*=2.035;
     }
    }
   }
   const at=distance=>outletOrigin(watershedDirection(b,0,b.mouth+distance),seed);
   assert.ok(Math.abs(at(5000).station[3]-.5)<1e-8);
   assert.equal(at(6100),null);
  }
 }
});
