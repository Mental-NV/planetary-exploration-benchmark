import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo, seedFromText,ORBIT_ALTITUDE,dot} from '../src/world.js';
import {landingFrame} from '../src/landing.js';
import {findDestination} from '../src/destinations.js';
import {BIOMES} from '../src/biomes.js';
import {TOUR_DURATION,localSurveyElapsed,surveyTransect,tourDirection,sunAtHour} from '../src/tour.js';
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
