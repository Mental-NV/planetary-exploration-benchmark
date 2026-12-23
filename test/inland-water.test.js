import test from 'node:test';
import assert from 'node:assert/strict';
import {basinForSeed,basinBed,basinShape,localWaterLevel,riverCenter,riverHalfWidth,riverSurface} from '../src/inland-water.js';
import {landingFrame,localDirection,makeRing,relief} from '../src/landing.js';
import {RADIUS,fromGeo,scale,seedFromText} from '../src/world.js';
import {meshHeight} from '../src/ground.js';
import {relativeToWorld,worldToSite} from '../src/navigation.js';

const seed=seedFromText('Aster'),basin=basinForSeed(seed);
test('a seed fixes one basin and water line without altering remote land',()=>{
 assert.deepEqual(basinForSeed(seed),basin);
 assert.notDeepEqual(basinForSeed(seedFromText('Atlas')).d,basin.d);
 assert.equal(localWaterLevel(basin.d,basin),basin.level);
 assert.ok(basinBed(basin.d,basin,1200)<basin.level);
 const dry=localDirection(basin,0,basin.length*2);
 assert.equal(localWaterLevel(dry,basin),0);
 assert.equal(basinBed(dry,basin,1200),1200);
});
test('independent terrain frames reconstruct the same lake surface and dry control',()=>{
 const frames=[landingFrame(basin.d),landingFrame(localDirection(basin,7620,0))];
 for(const frame of frames){
  const datum=relief(frame.d,seed),rings=Array.from({length:15},(_,l)=>makeRing(frame,seed,l,15));
  for(const [x,y,wet] of [[4500,-500,true],[0,basin.length*1.9,false]]){
   const d=localDirection(basin,x,y);
   assert.equal(basinShape(d,basin)<1,wet);
   const [u,v]=worldToSite(frame,datum,scale(d,RADIUS+basin.level));
   assert.equal(meshHeight(rings,u,v,6)<0,wet);
   if(wet){
    const world=relativeToWorld(frame,datum,u,v,meshHeight(rings,u,v));
    assert.ok(Math.abs(Math.hypot(...world)-RADIUS-basin.level)<.35);
   }
  }
 }
});

test('the planet-fixed tributary meets the lake and drops downstream',()=>{
 for(const name of ['Aster','Atlas','Terra','Lumen','Gaia']){
  const b=basinForSeed(seedFromText(name));
  const mouth=b.length*.62,up=b.length*1.85,d=(y,offset=0)=>localDirection(b,riverCenter(b,y)+offset,y);
  assert.ok(basinShape(d(mouth),b)<1,name);
  assert.equal(localWaterLevel(d(mouth),b),b.level,name);
  assert.ok(localWaterLevel(d(up),b)>b.level+30,name);
  const mid=b.length*1.55;
  assert.ok(localWaterLevel(d(up),b)>localWaterLevel(d(mid),b),name);
  assert.ok(basinBed(d(up),b,1700)<localWaterLevel(d(up),b),name);
  assert.equal(localWaterLevel(d(up,riverHalfWidth(b,up)+120),b),0,name);
  assert.equal(localWaterLevel(d(b.length*2.52),b),0,name);
 }
});

test('the rendered tributary stays wet at a common world point after a patch change',()=>{
 const y=basin.length*1.65,x=riverCenter(basin,y),w=riverHalfWidth(basin,y);
 const level=riverSurface(basin,y);
 const offsets=[0,-w-950,w+950];
 const frames=[landingFrame(localDirection(basin,x+w+220,y)),landingFrame(localDirection(basin,x+w+7820,y))];
 const samples=frames.map(frame=>{
  const datum=relief(frame.d,seed),rings=Array.from({length:15},(_,l)=>makeRing(frame,seed,l,15));
  return offsets.map((o,i)=>{
   const d=localDirection(basin,x+o,y);
   const [u,v]=worldToSite(frame,datum,scale(d,RADIUS+level));
   assert.equal(meshHeight(rings,u,v,6)<0,i===0);
   return Math.hypot(...relativeToWorld(frame,datum,u,v,meshHeight(rings,u,v)))-RADIUS;
  });
 });
 for(const [center] of samples)assert.ok(Math.abs(center-level)<4,JSON.stringify({samples,level}));
 assert.ok(Math.abs(samples[0][0]-samples[1][0])<4,JSON.stringify(samples));
});

import {forkCenter,watershedDirection,waterlineFor,bankMoisture} from '../src/inland-water.js';
import {terrainSource} from '../src/refinement.js';

// Include the two post-freeze survey draws in future drainage regressions.
const catchmentSeeds=['Aster','Voyager','Night','123','Survey-f82229cb90','Survey-c56a77f85c'];

test('outlets and forks stay within one channel depth of at least one valley side',()=>{
 for(const name of catchmentSeeds){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   for(const fork of [true,false]){
    const start=fork?b.junction:b.mouth,end=fork?-24000:-1.3*b.length;
    for(let y=start;y<=end;y+=100){
     const x=fork?forkCenter(b,y):riverCenter(b,y),w=fork?b.fork:riverHalfWidth(b,y);
     const side=sign=>{
      const d=watershedDirection(b,x+sign*3.5*w,y);
      return Math.max(relief(d,seed,primary),localWaterLevel(d,primary));
     };
     const above=riverSurface(b,y)-Math.max(side(-1),side(1));
     assert.ok(above<=24,JSON.stringify({name,id:b.id,fork,y,above}));
    }
   }
  }
 }
});

test('outlet reaches retain their surveyed elevations and join without a change of slope',()=>{
 for(const name of catchmentSeeds){
  const primary=basinForSeed(seedFromText(name));
  for(const b of [primary,primary.secondary]){
   const span=(-1.3*b.length-b.mouth)/8;
   let previous=0;
   for(let i=0;i<=8;i++){
    const y=b.mouth+i*span,h=riverSurface(b,y),step=.01;
    assert.ok(Math.abs(h-b.stages[i])<1e-8);
    const left=(h-riverSurface(b,y-step))/step,right=(riverSurface(b,y+step)-h)/step;
    assert.ok(Math.abs(left-right)<1e-5,JSON.stringify({name,id:b.id,i,left,right}));
    if(i===8)break;
    for(let j=1;j<=64;j++){
     const level=riverSurface(b,y+span*j/64);
     assert.ok(level>=previous-1e-8&&level<=b.stages[i+1]+1e-8);
     previous=level;
    }
   }
  }
 }
});

test('steep reaches and shallow estuary edges stay wet at the same height across ring replacements',()=>{
 for(const [name,id,grade,dy,f] of [
  ['Voyager','Vale',8,-16,0],['Survey-f82229cb90','Vale',0,-2,1.12],['Survey-c56a77f85c','Reed',0,-2,-1.12]
 ]){
  const seed=seedFromText(name),primary=basinForSeed(seed),b=id==='Reed'?primary:primary.secondary;
  const y=grade===8?-1.3*b.length:b.mouth;
  const d=watershedDirection(b,riverCenter(b,y+dy)+f*riverHalfWidth(b,y+dy),y+dy);
  const level=localWaterLevel(d,primary);
  assert.ok(waterlineFor(d,primary,relief(d,seed,primary))<-.05);
  for(const quality of ['low','high']){
   const heights=[[-512,0],[1536,37]].map(([east,north])=>{
    const frame=landingFrame(watershedDirection(b,riverCenter(b,y)+east,y+north));
    const datum=relief(frame.d,seed,primary),source=terrainSource(frame,seed,21,quality);
    const [u,v]=worldToSite(frame,datum,scale(d,RADIUS+level)),rings=new Array(21);
    const l=Math.ceil(Math.log2(Math.max(Math.abs(u),Math.abs(v))/8));
    for(const i of [l-1,l,l+1])rings[i]=source(i);
    assert.ok(meshHeight(rings,u,v,6)<0);
    return Math.hypot(...relativeToWorld(frame,datum,u,v,meshHeight(rings,u,v)))-RADIUS;
   });
   assert.ok(Math.max(level,...heights)-Math.min(level,...heights)<=.05,JSON.stringify({name,id,quality,heights,level}));
  }
 }
});

test('lake beds stay below the water right up to a single inlet and spillway',()=>{
 for(const name of catchmentSeeds){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   let previous=false,inlets=0,outlets=0;
   for(let i=0;i<1440;i++){
    const angle=i*Math.PI/720,x=b.width*Math.cos(angle),y=b.length*Math.sin(angle);
    const at=r=>watershedDirection(b,x*r,y*r);
    let lo=.5,hi=1.5;
    for(let k=0;k<32;k++){
     const mid=(lo+hi)/2;
     if(basinShape(at(mid),b)<1)lo=mid;else hi=mid;
    }
    for(const step of [.0001,.01,.05]){
     const inside=at(lo-step),bed=relief(inside,seed,primary);
     assert.equal(localWaterLevel(inside,primary),b.level);
     assert.ok(bed<b.level&&waterlineFor(inside,primary,bed)<0,
      JSON.stringify({name,id:b.id,i,step,bed,level:b.level}));
    }
    const outside=at(hi+.0001),bank=relief(outside,seed,primary);
    const open=localWaterLevel(outside,primary)>0;
    if(open&&!previous){if(y>0)inlets++;else outlets++;}
    previous=open;
    assert.equal(waterlineFor(outside,primary,bank)<0,open);
    assert.equal(bank<b.level,open);
   }
   assert.equal(inlets,1);assert.equal(outlets,1);
  }
 }
});

for(const name of catchmentSeeds){
 test(name+' has two independent, continuously wet catchments with downhill outlets',()=>{
  const seed=seedFromText(name),primary=basinForSeed(seed);
  assert.ok(primary?.secondary);
  for(const b of [primary,primary.secondary]){
   const prefix=b.id+'/';
   const junction=b.graph.filter(e=>e.next===prefix+'junction');
   assert.equal(junction.length,2);
   assert.equal(b.graph.find(e=>e.id===prefix+'junction').flow,junction.reduce((s,e)=>s+e.flow,0));
   for(const [i,node] of b.graph.entries()){
    if(node.next)assert.ok(b.graph.findIndex(e=>e.id===node.next)>i);
   }
   const check=(y,x)=>{
    const d=watershedDirection(b,x,y),level=localWaterLevel(d,primary),bed=relief(d,seed);
    assert.ok(Math.abs(level-riverSurface(b,y))<.05,JSON.stringify({name,id:b.id,y,x,level}));
    assert.ok(bed<level&&waterlineFor(d,primary,bed)<0,JSON.stringify({name,id:b.id,y,x,level,bed}));
    return level;
   };
   let prior=Infinity;
   const head=b.length*2.4+b.glaciation*b.terminus;
   for(let y=Math.floor((head-1)/100)*100;y>=-85000;y-=100){
    const x=y<0?riverCenter(b,y):riverCenter(b,y)*Math.min(1,y/(.62*b.length));
    const level=check(y,x);
    assert.ok(level<=prior+.05);
    prior=level;
   }
   assert.equal(prior,0);
   for(let y=-24000;y>=b.junction;y-=50)check(y,forkCenter(b,y));
   assert.equal(forkCenter(b,b.junction),riverCenter(b,b.junction));
   const y=b.mouth+6500,x=riverCenter(b,y)+riverHalfWidth(b,y)+145;
   const bank=watershedDirection(b,x,y);
   assert.ok(relief(bank,seed)>riverSurface(b,y));
   assert.ok(bankMoisture(bank,seed)>.1);
  }
 });
}

test('lake, confluence, fork and outlet agree within 5 cm after High terrain replacement',()=>{
 for(const y of [0,-42000,-31000,basin.mouth+4000]){
  const x=y===0?0:y===-31000?forkCenter(basin,y):riverCenter(basin,y);
  const d=watershedDirection(basin,x,y),level=riverSurface(basin,y);
  const heights=[-350,1120].map(offset=>{
   const frame=landingFrame(watershedDirection(basin,x+offset,y));
   const datum=relief(frame.d,seed);
   const [u,v]=worldToSite(frame,datum,scale(d,RADIUS+level));
   const source=terrainSource(frame,seed,21,'high'),rings=[];
   for(let i=9;i>=0;i--)rings[i]=source(i);
   assert.ok(meshHeight(rings,u,v,6)<0);
   return Math.hypot(...relativeToWorld(frame,datum,u,v,meshHeight(rings,u,v)))-RADIUS;
  });
  assert.ok(Math.abs(heights[0]-heights[1])<.05,JSON.stringify({heights,level}));
  for(const h of heights)assert.ok(Math.abs(h-level)<.05);
 }
});

test('Voyager meltwater survives a terrain replacement and remains wet across the feeder',()=>{
 const seed=seedFromText('Voyager'),b=basinForSeed(seed),head=2.4*b.length+b.terminus;
 const y0=head-900,x=riverCenter(b,y0);
 for(const quality of ['low','medium','high','ultra']){
  for(const offset of [5700,13400]){
   const frame=landingFrame(watershedDirection(b,x+offset,y0)),datum=relief(frame.d,seed);
   const source=terrainSource(frame,seed,21,quality),rings=[];
   for(let i=11;i>=9;i--)rings[i]=source(i);
   for(let y=head-50;y>head-2000;y-=10){
    const d=watershedDirection(b,riverCenter(b,y),y),level=riverSurface(b,y);
    const [u,v]=worldToSite(frame,datum,scale(d,RADIUS+level));
    const height=Math.hypot(...relativeToWorld(frame,datum,u,v,meshHeight(rings,u,v)))-RADIUS;
    const label=JSON.stringify({quality,offset,y,height,level});
    assert.ok(meshHeight(rings,u,v,6)<0,label);
    // Both frames within half the tolerance bound the replacement by 5 cm.
    assert.ok(Math.abs(height-level)<.025,label);
   }
  }
 }
});

test('Low keeps the tropical bay at sea level when approaching from the cape and the beach',()=>{
 const seed=seedFromText('Night');
 const shore=landingFrame(fromGeo(3.972892*Math.PI/180,-4.1244085*Math.PI/180));
 const bay=localDirection(shore,1500*.810064,-1500*.586341);
 // Landing frames recorded on the outbound and return legs of the tropical route.
 for(const [lat,lon] of [[.06988288970020505,-.07270860830244578],[.0692718458323933,-.07207895690490278]]){
  const frame=landingFrame(fromGeo(lat,lon)),origin=relief(frame.d,seed);
  const [u,v]=worldToSite(frame,origin,scale(bay,RADIUS));
  const make=terrainSource(frame,seed,21,'low'),rings=[];
  for(let l=10;l>=6;l--)rings[l]=make(l);
  const level=Math.hypot(...relativeToWorld(frame,origin,u,v,meshHeight(rings,u,v)))-RADIUS;
  assert.ok(meshHeight(rings,u,v,6)<0);
  assert.ok(Math.abs(level)<.025,'Low bay height '+level);
 }
});

test('Low preserves the Voyager spillway and dry beach across the recorded terrain frames',()=>{
 const seed=seedFromText('Voyager'),b=basinForSeed(seed);
 function probe(lat,lon,x,y){
  const frame=landingFrame(fromGeo(lat,lon)),origin=relief(frame.d,seed);
  const d=watershedDirection(b,x,y),level=Math.max(relief(d,seed),localWaterLevel(d,b));
  const [u,v]=worldToSite(frame,origin,scale(d,RADIUS+level));
  const make=terrainSource(frame,seed,21,'low'),rings=[];
  for(let l=11;l>=7;l--)rings[l]=make(l);
  return {line:meshHeight(rings,u,v,6),
   height:Math.hypot(...relativeToWorld(frame,origin,u,v,meshHeight(rings,u,v)))-RADIUS};
 }
 const x=riverCenter(b,-17000);
 const out=probe(.766736189273968,.8491802770531802,x,-17000);
 const back=probe(.7650918833168361,.8509128563745915,x,-17000);
 for(const p of [out,back]){
  assert.ok(p.line<0);
  assert.ok(Math.abs(p.height-b.level)<.05,JSON.stringify(p));
 }
 assert.ok(Math.abs(out.height-back.height)<.05);
 const y=b.mouth+150;
 const beach=probe(.7610893039193293,.8564699489798288,riverCenter(b,y)-riverHalfWidth(b,y)-48,y);
 assert.ok(beach.line>0,JSON.stringify(beach));
});

test('outlets follow the unshaped coast and never carry raised channels across open sea',()=>{
 for(const name of catchmentSeeds){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   for(let s=0;s<=20000;s+=100){
    const y=b.mouth+s,x=riverCenter(b,y);
    const original=across=>relief(watershedDirection(b,x+across,y),seed,null);
    const context=name+' '+b.id+' '+s+' m upstream';
    const d=watershedDirection(b,x,y),level=localWaterLevel(d,primary);
    if(s===0){
     const w=riverHalfWidth(b,y);
     assert.ok(Math.min(original(-w),original(0),original(w))<=0,context);
     assert.ok(level<.05,context);
    }else{
     assert.ok(level>0,context);
     assert.ok(original(-4500)>0||original(4500)>0,context);
    }
    if(s===6500)assert.ok(original(0)>0,context);
    assert.ok(relief(d,seed,primary)<=original(0)+.001,context);
   }
  }
 }
});

test('estuary outlets do not raise the ocean floor seaward of the mouth',()=>{
 for(const name of catchmentSeeds){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   let seawardSamples=0;
   for(let y=b.mouth;y>=b.mouth-12000;y-=100){
    for(const across of [-2,-1.6,-1.3,-1.1,1.1,1.3,1.6,2]){
     const d=watershedDirection(b,riverCenter(b,y)+across*riverHalfWidth(b,y),y);
     const uncut=relief(d,seed,null);
     if(uncut>=-2)continue;
     seawardSamples++;
     const bed=relief(d,seed,primary);
     assert.ok(bed<=uncut+.0001,JSON.stringify({name,catchment:b.id,y,across,uncut,bed}));
     assert.ok(waterlineFor(d,primary,bed)<0,JSON.stringify({name,catchment:b.id,y,across,bed}));
    }
   }
   assert.ok(seawardSamples>400,JSON.stringify({name,catchment:b.id,seawardSamples}));
  }
 }
});
