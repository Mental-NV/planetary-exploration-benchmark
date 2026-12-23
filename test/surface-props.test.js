import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo,RADIUS,seedFromText} from '../src/world.js';
import {landingFrame,landingPoint,localDirection,relief} from '../src/landing.js';
import {scatterSurface,makePropCellCache,makePropMesh,shapes} from '../src/surface-props.js';
import {trees} from '../src/tree-mesh.js';
import {BIOMES} from '../src/biomes.js';
import {findDestination} from '../src/destinations.js';
import {sunAtHour} from '../src/tour.js';
import {basinForSeed,localWaterLevel,watershedDirection,riverCenter,riverHalfWidth,waterlineFor} from '../src/inland-water.js';
import {selectWakes} from '../src/props-renderer.js';

test('each tree adds deterministic root and twig geometry to a persistent trunk and crown',()=>{
 const meshes=new Set();
 for(const kind of trees){
  const base=makePropMesh(kind),detail=makePropMesh(kind,true);
  assert.deepEqual(detail,makePropMesh(kind,true));
  assert.ok(base.length/27<300&&detail.length/27<1100);
  for(const vertices of [base,detail]){
   assert.ok(vertices.every(Number.isFinite));
   const z=vertices.filter((_,i)=>i%9===2);
   assert.ok(Math.min(...z)<0&&Math.max(...z)>.78,kind);
   for(let i=3;i<vertices.length;i+=9)assert.ok(Math.abs(Math.hypot(...vertices.slice(i,i+3))-1)<1e-6);
  }
  meshes.add(Buffer.from(base.buffer).toString('base64'));
 }
 assert.equal(meshes.size,trees.length);
});

test('procedural detail meshes contain finite interleaved vertices and outward unit normals',()=>{
 for(const k of shapes){
  const vertices=makePropMesh(k);
  assert.ok(vertices.length>=27);
  assert.equal(vertices.length%27,0);
  assert.ok(vertices.every(Number.isFinite));
  for(let i=3;i<vertices.length;i+=9)assert.ok(Math.abs(Math.hypot(...vertices.slice(i,i+3))-1)<1e-6);
 }
});
test('seeded details are deterministic, use mesh clearance, and exclude sea',()=>{
 const seed=seedFromText('Aster'),d=fromGeo(.31,.53);
 const site=landingFrame(landingPoint(d,seed));
 const height=(x,y)=>(x+y)*.006;
 const props=scatterSurface(site,seed,height),again=scatterSurface(site,seed,height);
 assert.deepEqual(props,again);
 assert.ok(props.grass.length>60);
 assert.ok(props.stone.length>12);
 for(const values of Object.values(props))for(let i=0;i<values.length;i+=6){
  const [x,y,z]=values.slice(i,i+3);
  assert.ok(Math.hypot(x,y)<2040);
  assert.ok(Math.abs(z-(height(x,y)-.03))<1e-4);
 }
 const wet=scatterSurface(landingFrame(landingPoint(d,seed,'sea')),seed,height);
 assert.equal(Object.values(wet).reduce((n,v)=>n+v.length,0),0);
});

test('emergent rocks keep their riverbed depth and seeded identity across frames',()=>{
 const seed=seedFromText('Aster'),b=basinForSeed(seed),y=-38000;
 const center=watershedDirection(b,riverCenter(b,y)+riverHalfWidth(b,y)-16,y);
 const frame=landingFrame(center),next=landingFrame(localDirection(frame,113,35));
 const scatter=f=>scatterSurface(f,seed,()=>0,[0,0],['stone']).riverRock;
 const rocks=scatter(frame),other=scatter(next);
 // Instance x/y are orthographic metres at the bed radius.
 const project=(f,x,y)=>{
  const scale=RADIUS/(RADIUS+relief(watershedDirection(f,x,y),seed,b));
  return watershedDirection(f,x*scale,y*scale);
 };
 let count=0;
 for(let i=0;i<rocks.length;i+=6){
  const [x,y,z,size,,variation]=rocks.slice(i,i+6);
  if(Math.hypot(x,y)>150)continue;
  count++;
  const dir=project(frame,x,y),water=localWaterLevel(dir,b);
  const bed=relief(dir,seed,b);
  assert.ok(water>=5&&bed<water);
  assert.ok(Math.abs((water-bed)+z+.03)<.002);
  assert.ok(size*.68+z>0);
  const j=other.findIndex((v,index)=>index%6===5&&v===variation)-5;
  assert.ok(j>=0);
  assert.equal(size,other[j+3]);
  assert.equal(z,other[j+2]);
  const moved=project(next,other[j],other[j+1]);
  assert.ok(RADIUS*Math.hypot(...dir.map((v,k)=>v-moved[k]))<.01);
 }
 assert.ok(count>=2);
 assert.equal(scatter(landingFrame(b.d)).length,0);
});

test('wake selection respects the preset prefix, density, range and last-slot fade',()=>{
 const rocks=new Float32Array([
  10,0,0,2,0,.1, 21,0,0,3,0,.2, 0,25,0,1,0,.3, 0,82,0,2,0,.1, 5,0,0,2,0,.8
 ]);
 const out=new Float32Array(8),camera=[0,0,0];
 assert.equal(selectWakes(rocks,4,camera,1,out),2);
 assert.deepEqual([...out.slice(0,3)],[10,0,2]);
 assert.ok(Math.abs(out[7]-4/18)<1e-6);
 assert.equal(selectWakes(rocks,5,camera,.15,out),1);
 assert.equal(out[3],1);
 assert.equal(selectWakes(rocks,5,camera,1,out),2);
 assert.equal(out[0],5);
 assert.equal(selectWakes(rocks,5,[0,0,100],1,out),0);
});

test('adjacent streamed windows reuse identical instance transforms',()=>{
 const seed=seedFromText('Aster'),d=fromGeo(.31,.53);
 const site=landingFrame(landingPoint(d,seed));
 const h=(x,y)=>(x+y)*.006;
 const a=scatterSurface(site,seed,h,[0,0],['grass']).grass;
 const b=scatterSurface(site,seed,h,[96,0],['grass']).grass;
 const points=new Map();
 for(let k=0;k<a.length;k+=6)points.set(a[k]+':'+a[k+1],a.slice(k,k+6));
 let overlap=0;
 for(let k=0;k<b.length;k+=6){
  const prior=points.get(b[k]+':'+b[k+1]);
  if(prior){overlap++;assert.deepEqual(prior,b.slice(k,k+6));}
 }
 assert.ok(overlap>300);
});

test('understory follows climate and reeds stay on the dry side of the bank',()=>{
 const seed=seedFromText('Aster'),basin=basinForSeed(seed),y=basin.mouth+6500;
 const scatter=d=>scatterSurface(landingFrame(d),seed,()=>0,[0,0],['grove','grass']);
 const at=type=>scatter(findDestination(fromGeo(.31,.53),sunAtHour(12),seed,BIOMES[type]).direction);
 const forest=at('temperate'),warm=at('tropical');
 for(const key of ['youngFir','youngBroadleaf','deadfall','grass','shrub'])assert.ok(forest[key].length>0,key);
 assert.ok(warm.youngBroadleaf.length>0&&warm.youngFir.length===0);
 assert.ok(at('alpine').flower.length>0);
 for(const dry of [at('desert'),at('tundra')]){
  assert.ok(dry.grass.length<forest.grass.length/2);
  assert.equal(dry.youngFir.length+dry.youngBroadleaf.length,0);
 }
 assert.ok(Object.values(at('ice')).every(a=>a.length===0));
 const point=watershedDirection(basin,riverCenter(basin,y)+riverHalfWidth(basin,y),y);
 const bank=landingFrame(point),{reed}=scatter(point);
 assert.ok(reed.length>0);
 for(let i=0;i<reed.length;i+=6){
  const d=watershedDirection(bank,reed[i],reed[i+1]);
  const k=RADIUS/(RADIUS+relief(d,seed,basin));
  const root=watershedDirection(bank,reed[i]*k,reed[i+1]*k);
  const line=waterlineFor(root,basin,relief(root,seed,basin));
  assert.ok(line>.149&&line<2.801);
 }
});

test('cached cell facts preserve exact transforms through rebases, band refresh and reseeding',()=>{
 const seed=seedFromText('Aster'),other=seedFromText('Atlas'),d=fromGeo(.31,.53);
 const site=landingFrame(landingPoint(d,seed)),cache=makePropCellCache();
 const next=landingFrame(localDirection(site,37,12));
 const scenarios=[
  [site,seed,(x,y)=>x-y,[0,0],undefined],
  [next,seed,(x,y)=>y-x,[1,2],undefined],
  [next,seed,(x,y)=>x*.1,[65,-18],['grass']],
  [next,other,(x,y)=>y*.1,[2,3],undefined],
  [site,seed,()=>3,[0,0],undefined],
 ];
 for(const args of scenarios)assert.deepEqual(scatterSurface(...args,cache),scatterSurface(...args));
});
