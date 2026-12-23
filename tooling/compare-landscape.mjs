import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {RADIUS,unit} from '../src/world.js';

const [a,b]=await Promise.all(process.argv.slice(2,4).map(async file=>JSON.parse(await readFile(file,'utf8'))));
assert.ok(a&&b,'Pass two route.json files');
assert.equal(a.seed,b.seed);assert.deepEqual(a.route,b.route);
assert.deepEqual(a.walk,b.walk);
const distance=(v,w)=>RADIUS*Math.hypot(...unit(v).map((x,i)=>x-unit(w)[i]));
const point=(run,name)=>run.stops.find(s=>s.name===name);
const eye=(run,name)=>point(run,name).view.eye;
const checks={
 cold:{dry:['bank','coast'],pairs:['valley','lake','junction','bend'],stand:'forest',from:'bank',minimum:1000},
 dry:{dry:['sand','return-sand','gorge','rim'],pairs:[],stand:'apron',from:'sand',minimum:300},
 tropical:{dry:['beach','return-beach'],pairs:['bay'],stand:'grove',from:'beach',minimum:1600},
 alpine:{dry:['glacier','margin'],pairs:['inlet','cove','open','spill'],stand:'shore',from:'shore',minimum:500}
};
const course=a.course??'cold';
assert.equal(course,b.course??'cold');
assert.deepEqual([a.quality,b.quality].sort(),['high','low']);
const {dry,pairs,stand,from,minimum}=checks[course];
const start=a.route[0][0],finish=start+'-again';
const levels=[];
for(const run of [a,b]){
 const {log,stops}=run;
 assert.deepEqual(run.errors,[]);
 assert.ok(!log.contact&&!log.penetration);
 const maxJump=Math.max(...log.swaps.map(w=>w.jump));
 assert.ok(log.swaps.length>0&&maxJump<=.12);
 for(const {priorView,nextView} of log.swaps){
  for(const key of ['forward','right','up']){
   assert.ok(Math.hypot(...priorView[key].map((x,i)=>x-nextView[key][i]))<.05*Math.PI/180);
  }
  assert.equal(priorView.lens,nextView.lens);
 }
 for(const alt of [2,100,1000,400000])assert.ok(stops.some(s=>Math.abs(s.nav.alt-alt)<alt*.1),'missing altitude '+alt);
 const walk=distance(eye(run,'walk'),eye(run,from));
 assert.ok(walk>=minimum);
 assert.ok(point(run,from).nav.grounded&&point(run,'walk').nav.grounded);
 assert.ok(point(run,start).miss<5&&point(run,finish).miss<5);
 assert.ok(point(run,'finish').nav.alt>49999999);
 for(const s of stops){
  assert.equal(s.stats.quality,run.quality);
  assert.equal(s.stats.worldVersion,a.stops[0].stats.worldVersion);
  assert.deepEqual(s.stats.resolution,[1920,1080]);
  assert.equal(s.env.weatherAmount,0);
  assert.equal(s.env.solarHours,a.stops[0].env.solarHours);
  if(s.support)assert.ok(s.miss<25);
 }
 for(const name of [...dry,'walk',stand,'return-'+stand,start,finish]){
  assert.ok(point(run,name).support.waterline>0,name+' should be dry');
 }
 if(course==='tropical'){
  assert.match(point(run,'beach').label,/Coastal/);
  assert.match(point(run,'grove').label,/Tropical forest/);
  for(const kind of ['palm','broadleaf','youngBroadleaf']){
   assert.ok(point(run,stand).roots.some(([,p])=>p.kind===kind),kind);
  }
 }
 if(course==='dry'){
  assert.match(point(run,'walk').label,/Desert/);
  assert.ok(point(run,stand).roots.some(([,p])=>p.kind==='stone'&&p.size>3));
 }
 if(course==='alpine')assert.match(point(run,'margin').label,/Snow & ice/);
 levels.push(...pairs.map(name=>{
  const first=point(run,name).support,back=point(run,'return-'+name).support;
  assert.ok(first.waterline<0&&back.waterline<0);
  return {name,error:Math.abs(first.metres-back.metres)};
 }));
 console.log({quality:run.quality,frames:log.frames,walk,swaps:log.swaps.length,maxJump,
  maxGap:log.maxGap,returnMiss:point(run,finish).miss});
}
for(const leg of ['','return-'])for(const name of pairs){
 const height=run=>point(run,leg+name).support.metres;
 levels.push({name:'across runs '+leg+name,error:Math.abs(height(a)-height(b))});
}
for(const {name,error} of levels)assert.ok(error<=.05,name+' differed by '+error+' m');
const roots=point(a,stand).roots;
assert.ok(roots.length);
let maxDrift=0;
for(const run of [a,b])for(const name of [stand,'return-'+stand]){
 const next=new Map(point(run,name).roots);
 assert.equal(next.size,roots.length);
 for(const [id,{kind,size,variation,d}] of roots){
  const tree=next.get(id);
  assert.ok(tree,id);
  assert.deepEqual([tree.kind,tree.size,tree.variation],[kind,size,variation]);
  maxDrift=Math.max(maxDrift,distance(d,tree.d));
 }
}
assert.ok(maxDrift<.05);
console.log({levels,roots:roots.length,maxDrift});
