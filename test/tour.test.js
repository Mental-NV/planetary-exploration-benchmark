import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo, seedFromText,ORBIT_ALTITUDE,dot} from '../src/world.js';
import {landingFrame,localDirection,relief} from '../src/landing.js';
import {basinForSeed,localWaterLevel,waterlineFor} from '../src/inland-water.js';
import {findDestination} from '../src/destinations.js';
import {BIOMES} from '../src/biomes.js';
import {TOUR_DURATION,localSurveyElapsed,surveyTransect,tourDirection,sunAtHour,solarViewHours,
 cinematicPlan,cinematicElapsed,CINEMATIC_DURATION} from '../src/tour.js';
test('the 104-second tour stays continuous across all camera knots',()=>{
 const tr={ridge:[120,230],sea:[800,-200],hasSea:true};
 assert.ok(Math.abs(localSurveyElapsed(0,tr).alt-ORBIT_ALTITUDE)<1e-4);
 assert.ok(Math.abs(localSurveyElapsed(TOUR_DURATION,tr).alt-ORBIT_ALTITUDE)<1e-4);
 assert.equal(localSurveyElapsed(70,tr).alt.toFixed(1),'7.0');
 for(const edge of [10,21,31,43,53,61,70,76,84,94]){
  const a=localSurveyElapsed(edge-.0001,tr),b=localSurveyElapsed(edge+.0001,tr);
  for(const key of ['alt','x','y','sunHours','yaw'])assert.ok(Math.abs(a[key]-b[key])<.3);
 }
});
test('the default seed gives a coastal route with a real water waypoint',()=>{
 const seed=seedFromText('Aster'),d=fromGeo(.31,.53);
 const site=findDestination(d,[.271,.739,.617],seed,BIOMES.coast);
 const tr=surveyTransect(landingFrame(site.direction),seed);
 assert.ok(tr.hasSea);
 assert.ok(Math.abs(dot(site.direction,sunAtHour(tr.sunset))-.05)<.035);
 assert.deepEqual(tourDirection(d,site.direction,24),tourDirection(d,site.direction,50));
});

test('solar horizon controls solve elevation and distinguish rising from setting',()=>{
 for(const d of [fromGeo(.28,.2),fromGeo(-.32,2.4),fromGeo(.15,-2.8)]){
  const sun=t=>dot(d,sunAtHour(t));
  const {dawn,dusk,noon}=solarViewHours(d);
  assert.ok(Math.abs(sun(dawn)-.045)<1e-10);
  assert.ok(Math.abs(sun(dusk)-.045)<1e-10);
  assert.ok(sun(dawn+.01)>sun(dawn-.01));
  assert.ok(sun(dusk+.01)<sun(dusk-.01));
  assert.ok(sun(noon)>sun(dawn));
 }
 assert.equal(solarViewHours([0,1,0]).dawn,null);
});

// Survey 2's first coast has continuous daylight. Survey 42 has no
// coastal candidate on the initial sampling grid.
for(const name of ['Aster','Voyager','Night','123','Survey 2','Survey 42']){
 test('tour skims open sea and reaches a real sunset on '+name,()=>{
  const seed=seedFromText(name),basin=basinForSeed(seed);
  const plan=cinematicPlan(fromGeo(.31,.53),seed);
  const pass=cinematicElapsed(94,plan),sunset=cinematicElapsed(101,plan);
  const sea=localDirection(landingFrame(pass.direction),pass.x,pass.y);
  const bed=relief(sea,seed);
  assert.equal(pass.phase,'Low over the sea');
  assert.ok(Math.abs(pass.alt-7)<1e-8);
  assert.ok(bed<0&&waterlineFor(sea,basin,bed)<0);
  assert.equal(localWaterLevel(sea,basin),0);
  assert.equal(sunset.phase,'Ground sunset');
  assert.ok(relief(sunset.direction,seed)>localWaterLevel(sunset.direction,basin));
  const light=delta=>dot(sunset.direction,sunAtHour(sunset.sunHours+delta));
  assert.ok(Math.abs(light(0)-.05)<1e-8);
  assert.ok(light(.01)<light(-.01));
  const midnight=solarViewHours(sunset.direction).noon+12;
  assert.ok(dot(sunset.direction,sunAtHour(midnight))<0);
 });
}

test('the sunset approach crosses one shore with the sea still in view',()=>{
 for(const name of ['Aster','Voyager','Night','123','Survey-f82229cb90','Survey-c56a77f85c','Survey 2','Survey 42']){
  const seed=seedFromText(name),plan=cinematicPlan(fromGeo(.31,.53),seed);
  const frame=landingFrame(plan.sites.coast),basin=basinForSeed(seed);
  let prior,crossings=0;
  for(let i=0;i<=420;i++){
   const shot=cinematicElapsed(94+i/60,plan);
   const d=localDirection(frame,shot.x,shot.y),bed=relief(d,seed,basin);
   const wet=waterlineFor(d,basin,bed)<0;
   assert.equal(localWaterLevel(d,basin),0);
   if(prior){
    if(wet!==prior.wet)crossings++;
    const speed=60*Math.hypot(shot.x-prior.x,shot.y-prior.y);
    assert.ok(speed<42,name+' speed '+speed);
   }else assert.ok(wet&&bed< -2,name);
   prior={wet,x:shot.x,y:shot.y,yaw:shot.yaw};
  }
  assert.equal(crossings,1,name);
  assert.equal(prior.wet,false);
  for(const distance of [120,240,480]){
   const d=localDirection(frame,distance*Math.sin(prior.yaw),distance*Math.cos(prior.yaw));
   assert.ok(relief(d,seed,basin)<0&&localWaterLevel(d,basin)===0,name);
  }
 }
});

test('the cloud shot descends into the layer above mountains of different heights',()=>{
 for(const name of ['Aster','Voyager','Night','123','Survey-f82229cb90','Survey-c56a77f85c']){
  const seed=seedFromText(name),plan=cinematicPlan(fromGeo(.31,.53),seed);
  const shot=cinematicElapsed(45,plan);
  const d=localDirection(landingFrame(shot.direction),shot.x,shot.y);
  const height=shot.alt+relief(d,seed);
  assert.equal(shot.phase,'Cloud passage');
  assert.ok(shot.weather>.38&&height>2500&&height<5300,JSON.stringify({name,height}));
  assert.ok(cinematicElapsed(44.99,plan).alt>shot.alt);
  assert.ok(cinematicElapsed(45.01,plan).alt<shot.alt);
 }
});

test('expanded route visits three seeded sites and swaps only in analytic space',()=>{
 const p=cinematicPlan(fromGeo(.31,.53),seedFromText('Aster'));
 assert.equal(p.scenes.length,12);
 assert.ok(p.hasSea&&p.hasMountain&&p.hasForest);
 assert.equal(CINEMATIC_DURATION,116);
 for(const sec of [62,84.5]){
  const a=cinematicElapsed(sec-1e-4,p),b=cinematicElapsed(sec+1e-4,p);
  assert.notEqual(a.region,b.region);
  assert.ok(a.alt>16000&&b.alt>16000);
  assert.equal(a.x,0);assert.equal(a.y,0);
  assert.ok(dot(a.direction,b.direction)>.99999999);
 }
 for(const [t,before,after] of [[59,'mountain','forest'],[82,'forest','coast']]){
  assert.equal(cinematicElapsed(t-.01,p).prepareRegion,before);
  const transfer=cinematicElapsed(t,p);
  assert.equal(transfer.prepareRegion,after);
  assert.equal(transfer.region,before);
  assert.ok(transfer.alt>=155000);
 }
 for(let t=0;t<=116;t+=.1){
  const shot=cinematicElapsed(t,p);
  if(shot.alt<30000)assert.equal(shot.region,shot.prepareRegion);
 }
 const cloud=cinematicElapsed(45,p),end=cinematicElapsed(116,p);
 assert.ok(cloud.weather>.38);
 assert.ok(Math.abs(end.alt-ORBIT_ALTITUDE)<1e-4);
 assert.ok(Math.abs(cinematicElapsed(101,p).alt-2)<1e-9);
 const sample=(t)=>cinematicElapsed(t,p);
 for(const [t,,height] of p.knots.slice(1,-1)){
  const a=sample(t-.0001),b=sample(t+.0001);
  assert.ok(dot(a.direction,b.direction)>.99999999);
  assert.ok(Math.abs(sample(t).alt-height)<1e-6);
  // The two one-sided log-altitude velocities agree even at high speed.
  const left=Math.log(height/a.alt)/.0001,right=Math.log(b.alt/height)/.0001;
  assert.ok(Math.abs(left-right)<.0003);
  if([9,17,24,31,39,45,77,94,107,113].includes(t))assert.ok(Math.abs(left)>.01);
  assert.ok(Math.abs(Math.cos(a.yaw)-Math.cos(b.yaw))<1e-7);
  assert.ok(Math.abs(Math.sin(a.sunHours*Math.PI/12)-Math.sin(b.sunHours*Math.PI/12))<1e-7);
 }
});
