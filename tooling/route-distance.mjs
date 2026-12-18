// Accelerated controller check. Uses the real mesh builder and button/key
// handlers with a fixed clock. Uploads are no-ops and workers absent.
import assert from 'node:assert/strict';
import {controller} from './controller-fixture.mjs';
import {unit,RADIUS} from '../src/world.js';
const {step,el,probe}=await controller();
el('quality').value=process.env.PLANET_QUALITY??'low';
el('seed').value=process.env.PLANET_SEED??'Aster';
el('regenerate').click();
el('destination').value=process.env.PLANET_SITE??'Temperate forest';
el('destination').change();
assert.ok(probe.target());
el('flight').click();step(16);step(26984);
const down=key=>el('window').keydown({key,preventDefault(){}});
const up=key=>el('window').keyup({key});
const dist=(a,b)=>2*RADIUS*Math.asin(.5*Math.hypot(...unit(a).map((v,i)=>v-unit(b)[i])));
el('sky').wheel({deltaY:-1400,preventDefault(){}});
down('shift');
function leg(key,metres,walk){
 let last=probe.view().eye,path=0,maxLocal=0,swaps=0,ticks=0,lastSwap=probe.lastSwap(),maxJump=0;
 down(key);
 while(path<metres){
  assert.ok(++ticks<5000,'stalled');
  const next=step(50).eye,n=probe.nav(),swap=probe.lastSwap();
  path+=dist(last,next);last=next;
  assert.equal(n.grounded,walk);
  const clearance=probe.eyeClearance();
  assert.ok(walk?Math.abs(clearance-2)<.01:clearance>=1.99999);
  maxLocal=Math.max(maxLocal,Math.hypot(n.x,n.y));
  if(lastSwap!==swap){
   lastSwap=swap;swaps++;
   const jump=RADIUS*Math.hypot(...swap.priorView.eye.map((v,i)=>v-swap.nextView.eye[i]));
   maxJump=Math.max(maxJump,jump);
   assert.ok(jump<=(walk?.12:.01));
  }
 }
 up(key);
 console.log(JSON.stringify({key,walk,path,ticks,swaps,maxLocal,maxJump}));
 assert.ok(swaps>0);
}
leg('w',1000,true);
down(' ');
for(let i=0;probe.nav().alt<100;i++){assert.ok(i<500);step(50);}
up(' ');
const start=probe.view().eye;
leg('w',50000,false);leg('s',50000,false);
console.log(JSON.stringify({returnDistance:dist(start,probe.view().eye)}));
