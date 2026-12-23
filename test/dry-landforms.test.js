import test from 'node:test';
import assert from 'node:assert/strict';
import {dryTerrain,elevation,fromGeo,seedFromText} from '../src/world.js';
import {landingFrame,localDirection,relief} from '../src/landing.js';
import {scatterSurface} from '../src/surface-props.js';

const section=(lat,lon)=>landingFrame(fromGeo(lat*Math.PI/180,lon*Math.PI/180));
const sites=[['Aster',-3.5,104.5],['Voyager',-8.25,135.25],['Night',-10,-148],['123',-7.25,-129.5]];

test('desert sections have a high rim, steep walls and asymmetric dunes on the floor',()=>{
 for(const [name,lat,lon] of sites){
  const seed=seedFromText(name),frame=section(lat,lon);
  const dry=dryTerrain(frame.d,seed,elevation(frame.d,seed));
  assert.ok(dry.strength>.85&&dry.sand>.8,name);
  const h=y=>relief(localDirection(frame,0,y),seed);
  for(const sign of [-1,1]){
   assert.ok(h(sign*4000)>h(0)+350,name);
   let rise=0;
   for(let y=1000;y<4000;y+=5)rise=Math.max(rise,h(sign*(y+5))-h(sign*y));
   assert.ok(rise>5,name+' cliff');
  }
  const slope=[];
  for(let y=-500;y<500;y+=5)slope.push((h(y+5)-h(y))/5);
  assert.ok(Math.max(...slope)>.10&&Math.min(...slope)<-1.4*Math.max(...slope),name+' slip face');
 }
});

test('coasts and cold or rainy slopes stay outside the dry profile',()=>{
 for(const [name,lat,lon] of sites){
  const seed=seedFromText(name),frame=section(lat,lon);
  for(const height of [-140,0,350,460,2450,3000])assert.equal(dryTerrain(frame.d,seed,height),null);
  assert.equal(dryTerrain(fromGeo(1,0),seed,1050),null);
 }
 assert.equal(dryTerrain(fromGeo(0,1),seedFromText('Aster'),1050),null);
});

test('the Aster apron accumulates large blocks and the sand supports sparse scrub',()=>{
 const seed=seedFromText('Aster'),frame=section(-3.5,104.5);
 function count(y){
  const site=landingFrame(localDirection(frame,0,y));
  const props=scatterSurface(site,seed,()=>0,[0,0],['stone','grass']);
  const sizes=kind=>{
   const data=props[kind],result=[];
   for(let i=0;i<data.length;i+=6)if(Math.hypot(data[i],data[i+1])<=80)result.push(data[i+3]);
   return result;
  };
  return {stones:sizes('stone'),shrubs:sizes('shrub')};
 }
 const apron=count(-1510),sand=count(-40);
 assert.ok(apron.stones.length>60&&Math.max(...apron.stones)>4);
 assert.ok(sand.stones.length<10&&sand.stones.every(size=>size<1));
 assert.ok(sand.shrubs.length>0&&sand.shrubs.length<apron.shrubs.length);
});
