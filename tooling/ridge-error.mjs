import assert from 'node:assert/strict';
import {RADIUS as R,seedFromText,unit} from '../src/world.js';
import {landingFrame,relief} from '../src/landing.js';
import {terrainSource} from '../src/refinement.js';
import {meshHeight} from '../src/ground.js';
import {relativeToWorld} from '../src/navigation.js';

import {reference,sites} from './ridge-sites.mjs';
const step=Number(process.env.PLANET_PROFILE_STEP??5),quality=process.env.PLANET_QUALITY??'high';
assert.ok([5,2.5].includes(step));
assert.ok(['low','medium','high','ultra'].includes(quality));
const p95=a=>a.sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1];
const focal=1080/1.17;
for(const [name,direction] of sites){
  const seed=seedFromText(name),site={direction,h:relief(direction,seed)};
  const frame=landingFrame(site.direction),build=terrainSource(frame,seed,21,quality,{forward:[0,-1,0],eye:240,focal,diagonal:Math.hypot(1,960/focal,540/focal)});
  const rings=Array.from({length:21},(_,l)=>build(l));
  const errors=[],sky=[],visible=[],offscreen=[];
  for(let x=-4000;x<=4000;x+=50) for(let y=-8000;y<=-1000;y+=50){
    const p=relativeToWorld(frame,site.h,x,y,meshHeight(rings,x,y));
    errors.push(Math.abs(Math.hypot(...p)-R-relief(unit(p),seed)));
  }
  for(let column=-900;column<=900;column+=30){
    let mesh=-Infinity, dense=-Infinity;
    for(let r=1000;r<=12000;r+=step){
      const x=-column*r/focal, y=-r;
      const z=meshHeight(rings,x,y);
      let ref=0;
      for(let i=0;i<3;i++){
        const d=unit(relativeToWorld(frame,site.h,x,y,ref));
        ref=Math.sqrt((R+relief(d,seed))**2-x*x-y*y)-R-site.h;
      }
      mesh=Math.max(mesh,focal*(z-240)/r);
      dense=Math.max(dense,focal*(ref-240)/r);
    }
    // Keep the unbounded errors for all 61 columns. A peak that passes
    // the frame edge in both projections is not a visible silhouette.
    if(Math.max(Math.abs(mesh),Math.abs(dense))>=540){
      offscreen.push({column,mesh,dense});
      if(reference.some(([seedName])=>name===seedName)||
       Math.min(Math.abs(mesh),Math.abs(dense))<540||mesh*dense<0)process.exitCode=1;
    }else visible.push(Math.abs(mesh-dense));
    sky.push(Math.abs(mesh-dense));
  }
  assert.ok(visible.length,'no visible crest on '+name);
  const p95Pixels=p95(sky),visibleP95=p95(visible);
  console.log(JSON.stringify({name,quality,step,p95Metres:p95(errors),maxMetres:Math.max(...errors),
    p95Pixels,maxPixels:Math.max(...sky),visibleP95,offscreen,triangles:rings.reduce((n,r)=>n+r.indices.length/3,0)}));
  if(quality==='high'&&Math.max(p95Pixels,visibleP95)>2)process.exitCode=1;
}
