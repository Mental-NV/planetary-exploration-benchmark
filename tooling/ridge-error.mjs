import assert from 'node:assert/strict';
import {RADIUS as R,seedFromText,unit} from '../src/world.js';
import {landingFrame,relief} from '../src/landing.js';
import {terrainSource} from '../src/refinement.js';
import {meshHeight} from '../src/ground.js';
import {relativeToWorld} from '../src/navigation.js';

const sites=[
 ['Aster',[.04760704866271393,.2109375,.9763395618386955]],
 ['Voyager',[-.03020525476504119,.2131696428571429,.9765481790207471]],
 ['Night',[.866985314701873,.4921875,.07802518141628599]],
 ['123',[.553632451997954,.6595982142857143,.5083515553294098]]
];
const step=Number(process.env.PLANET_PROFILE_STEP??5),quality=process.env.PLANET_QUALITY??'high';
assert.ok([5,2.5].includes(step));
assert.ok(['low','medium','high','ultra'].includes(quality));
const p95=a=>a.sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1];
const focal=1080/1.17;
for(const [name,direction] of sites){
  const seed=seedFromText(name),site={direction,h:relief(direction,seed)};
  const frame=landingFrame(site.direction),build=terrainSource(frame,seed,21,quality,{forward:[0,-1,0],eye:240,focal,diagonal:Math.hypot(1,960/focal,540/focal)});
  const rings=Array.from({length:21},(_,l)=>build(l));
  const errors=[],sky=[];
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
    if(Math.max(Math.abs(mesh),Math.abs(dense))>=540) throw Error('outside view');
    sky.push(Math.abs(mesh-dense));
  }
  const p95Pixels=p95(sky);
  console.log(JSON.stringify({name,quality,step,p95Metres:p95(errors),maxMetres:Math.max(...errors),
    p95Pixels,maxPixels:Math.max(...sky),triangles:rings.reduce((n,r)=>n+r.indices.length/3,0)}));
  if(quality==='high'&&p95Pixels>2)process.exitCode=1;
}
