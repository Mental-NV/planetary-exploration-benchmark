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
const pairs=['valley','lake','junction','bend'];
const levels=[];
for(const run of [a,b]){
 const {log,stops}=run;
 assert.deepEqual(run.errors,[]);
 assert.ok(!log.contact&&!log.penetration);
 const maxJump=Math.max(...log.swaps.map(w=>w.jump));
 assert.ok(log.swaps.length>0&&maxJump<=.12);
 const walk=distance(eye(run,'walk'),eye(run,'bank'));
 assert.ok(walk>=1000);
 assert.ok(point(run,'ice').miss<5&&point(run,'ice-again').miss<5);
 assert.ok(point(run,'finish').nav.alt>49999999);
 for(const s of stops){
  assert.equal(s.stats.quality,run.quality);
  assert.equal(s.stats.worldVersion,a.stops[0].stats.worldVersion);
  assert.deepEqual(s.stats.resolution,[1920,1080]);
  assert.equal(s.env.weatherAmount,0);
  assert.equal(s.env.solarHours,a.stops[0].env.solarHours);
  if(s.support)assert.ok(s.miss<25);
 }
 for(const name of ['bank','walk','coast','forest','return-forest','ice','ice-again']){
  assert.ok(point(run,name).support.waterline>0,name+' should be dry');
 }
 levels.push(...pairs.map(name=>{
  const first=point(run,name).support,back=point(run,'return-'+name).support;
  assert.ok(first.waterline<0&&back.waterline<0);
  return {name,error:Math.abs(first.metres-back.metres)};
 }));
 console.log({quality:run.quality,frames:log.frames,walk,swaps:log.swaps.length,maxJump,
  maxGap:log.maxGap,returnMiss:point(run,'ice-again').miss});
}
for(const leg of ['','return-'])for(const name of pairs){
 const height=run=>point(run,leg+name).support.metres;
 levels.push({name:'across runs '+leg+name,error:Math.abs(height(a)-height(b))});
}
for(const {name,error} of levels)assert.ok(error<=.05,name+' differed by '+error+' m');
const roots=point(a,'forest').roots;
assert.ok(roots.length);
let maxDrift=0;
for(const run of [a,b])for(const name of ['forest','return-forest']){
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
