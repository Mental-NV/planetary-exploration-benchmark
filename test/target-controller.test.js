import test from 'node:test';
import assert from 'node:assert/strict';
import {controller} from '../tooling/controller-fixture.mjs';
import {RADIUS,fromGeo,toGeo,unit,dot,seedFromText} from '../src/world.js';
import {landingPoint} from '../src/landing.js';
import {basinForSeed,watershedDirection} from '../src/inland-water.js';
import {solarViewHours,sunAtHour} from '../src/tour.js';

test('local light distinguishes polar conditions from short days at the selected site',async()=>{
 const {el,probe}=await controller();
 const light=el('local-light');
 const select=lat=>{el('coordinates').value=lat+', 0';el('locate').click();};
 const choose=value=>{light.value=value;light.change();return probe.environment().solarHours;};
 for(const [lat,label] of [[90,'Polar day'],[-90,'Polar night'],[43,'Polar day']]){
  select(lat);
  const status=el('status').textContent,initial=probe.environment().solarHours;
  assert.equal(el('light-label').textContent,label);
  assert.equal(el('sunrise').disabled,true);
  assert.equal(el('sunset').disabled,true);
  assert.equal(choose('dawn'),initial);
  assert.equal(choose('dusk'),initial);
  assert.equal(el('status').textContent,status);
  assert.equal(choose('noon'),solarViewHours(probe.target()).noon);
 }
 for(const [lat,height] of [[-41,0],[0,.045]]){
  select(lat);
  assert.equal(el('light-label').textContent,'Set local light…');
  assert.equal(el('sunrise').disabled,false);
  assert.equal(el('sunset').disabled,false);
  const sun=t=>dot(probe.target(),sunAtHour(t));
  const dawn=choose('dawn'),dusk=choose('dusk');
  assert.ok(Math.abs(sun(dawn)-height)<1e-10);
  assert.ok(Math.abs(sun(dusk)-height)<1e-10);
  assert.ok(sun(dawn+.01)>sun(dawn-.01));
  assert.ok(sun(dusk+.01)<sun(dusk-.01));
 }
});

test('explicit ocean click hovers over the hit, sky clears it, coordinates restore it',async()=>{
 const {step,el,probe}=await controller();
 const click=(x,y)=>el('sky').dblclick({clientX:x,clientY:y});
 const error=d=>Math.hypot(...d.map((a,i)=>a-fromGeo(.31,.53)[i]))*RADIUS;
 click(640,360);
 assert.ok(error(probe.target())<.001);
 assert.match(el('status').textContent,/Ocean/);
 assert.equal(el('marker').hidden,false);
 const saved=el('coordinates').value;
 click(5,5);assert.equal(probe.target(),null);
 el('coordinates').value=saved;el('locate').click();
 assert.ok(error(probe.target())<.1);
 el('flight').click();step(1);step(26999);
 assert.equal(probe.nav().grounded,false);
 assert.ok(Math.abs(probe.eyeClearance()-2)<.01);
 assert.ok(Math.abs((Math.hypot(...probe.view().eye)-1)*RADIUS-2)<.01);
 assert.ok(error(unit(probe.view().eye))<.1);
});

test('a flooded lake rim is confirmed as water and approached in hover mode',async()=>{
 const {step,el,probe}=await controller();
 const b=basinForSeed(seedFromText('Aster')),d=watershedDirection(b,7097,9866);
 el('coordinates').value=toGeo(d).map(a=>(a*180/Math.PI).toFixed(6)).join(', ');
 el('locate').click();
 assert.match(el('status').textContent,/Inland water/);
 el('flight').click();step(1);step(26999);
 assert.equal(probe.nav().grounded,false);
 assert.match(el('telemetry').textContent,/Inland water/);
 assert.ok(Math.abs((Math.hypot(...probe.view().eye)-1)*RADIUS-b.level-2)<.01);
});

test('off-center picks survive zoom, odd-sized buffers, reseeding and return',async()=>{
 const {step,el,probe}=await controller();
 const sky=el('sky');
 sky.clientWidth=853;sky.clientHeight=491;
 sky.getBoundingClientRect=()=>({left:0,top:0,width:853,height:491});
 el('quality').value='low';
 for(const seed of ['Voyager','Night','123','Aster']){
  el('seed').value=seed;el('regenerate').click();
  sky.wheel({preventDefault(){},deltaY:-3500});
  sky.dblclick({clientX:574,clientY:281});
  const hit=probe.target();
  const summary=el('status').textContent;
  assert.ok(hit);
  assert.ok(Math.abs(parseFloat(el('marker').style.left)-574)<.01);
  assert.ok(Math.abs(parseFloat(el('marker').style.top)-281)<.01);
  el('flight').click();step(1);step(26999);
  assert.ok(Math.hypot(...unit(probe.view().eye).map((x,i)=>x-hit[i]))*RADIUS<.01);
  el('flight').click();step(23000);
  assert.deepEqual(probe.target(),hit);
  assert.equal(el('status').textContent,summary);
  assert.equal(el('flight').textContent,'Descend to selected site');
 }
});

test('invalid coordinates and an unavailable coast clear the previous destination before launch',async()=>{
 const {step,el,probe}=await controller();
 el('quality').value='low';
 el('seed').value='Survey 42';el('regenerate').click();
 const choose=value=>{el('destination').value=value;el('destination').change();};
 for(const invalid of ['coordinates','Coastal']){
  choose('Reed river mouth');
  const prior=probe.target();
  assert.ok(prior);
  if(invalid==='coordinates'){
   el('coordinates').value='91, 23';el('locate').click();
   assert.match(el('status').textContent,/Enter latitude/);
  }else{
   choose(invalid);
   assert.match(el('status').textContent,/No coastal landing site/);
  }
  assert.equal(probe.target(),null);
  assert.equal(el('marker').hidden,true);
  assert.equal(el('destination').value,'');
  assert.equal(el('flight').textContent,'Descend');
 }
 const automatic=landingPoint(fromGeo(.31,.53),seedFromText('Survey 42'));
 el('flight').click();step(1);step(26999);
 assert.ok(Math.hypot(...unit(probe.view().eye).map((v,i)=>v-automatic[i]))*RADIUS<.01);
});

test('returning to orbit restores the confirmed bank until the pilot clears it',async()=>{
 const {step,el,probe}=await controller();
 el('quality').value='low';
 const choose=value=>{el('destination').value=value;el('destination').change();};
 choose('Reed river mouth');
 const point=probe.target(),summary=el('status').textContent;
 assert.match(summary,/Reed river mouth bank/);
 for(let trip=0;trip<2;trip++){
  el('flight').click();step(1);step(26999);
  assert.ok(Math.hypot(...unit(probe.view().eye).map((v,i)=>v-point[i]))*RADIUS<.01);
  assert.equal(el('flight').textContent,'Return to orbit');
  assert.equal(el('status').textContent,'');
  el('flight').click();step(23000);
  assert.equal(el('flight').textContent,'Descend to selected site');
  assert.equal(el('status').textContent,summary);
  assert.equal(el('marker').hidden,false);
 }
 choose('');
 el('flight').click();step(1);step(26999);
 el('flight').click();step(23000);
 assert.equal(probe.target(),null);
 assert.equal(el('flight').textContent,'Descend');
 assert.equal(el('status').textContent,'');
 assert.equal(el('marker').hidden,true);
});

test('a tour hides the coordinate confirmation until manual return to orbit',async()=>{
 const {el,probe}=await controller();
 el('quality').value='low';
 el('coordinates').value='7.642950, 108.116422';
 el('locate').click();
 const summary=el('status').textContent,point=probe.target();
 probe.tourSample(62);
 assert.equal(el('status').textContent,'');
 el('window').keydown({key:'Escape'});
 assert.equal(el('flight').textContent,'Return to orbit');
 el('window').keydown({key:'o'});
 assert.equal(el('flight').textContent,'Descend to selected site');
 assert.equal(el('status').textContent,summary);
 assert.deepEqual(probe.target(),point);
 el('window').keydown({key:'r'});
 assert.equal(el('status').textContent,'');
 assert.equal(el('flight').textContent,'Descend');
 assert.equal(probe.target(),null);
});
