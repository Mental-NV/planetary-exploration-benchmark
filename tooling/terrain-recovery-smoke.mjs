import {launchBrowser} from './headless-browser.mjs';
import assert from 'node:assert/strict';
const browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:640,height:400}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:35000});
 const pose=await page.evaluate(()=>{
  document.querySelector('#quality').value='low';
  document.querySelector('#weather').value='0';
  window.planetProbe.mountainScene(8);
  window.planetProbe.streamTrace(true);
  const old=window.planetProbe.shiftTo(2394.8817064058426,7370.68800128744,8);
  return {old,nav:window.planetProbe.nav()};
 });
 await page.waitForFunction(()=>window.planetProbe.streamTrace().refusals.length,null,{timeout:20000});
 const refused=await page.evaluate(()=>({record:window.planetProbe.streamTrace().refusals[0],nav:window.planetProbe.nav(),swap:window.planetProbe.lastSwap()}));
 assert.ok(refused.record.projected<2);assert.equal(refused.swap,null);
 assert.deepEqual(refused.nav.geo,pose.nav.geo);
 await page.keyboard.down('Shift');await page.keyboard.down('Space');
 await page.waitForFunction(()=>window.planetProbe.lastSwap(),null,{timeout:20000});
 await page.keyboard.up('Space');await page.keyboard.up('Shift');
 await page.waitForFunction(()=>{
  const t=window.planetProbe.streamTrace().frames;
  const first=t.find((x,i)=>i>0&&String(x.site)!==String(t[i-1].site));
  return first&&t.at(-1).now-first.now>=2200;
 },null,{timeout:15000});
 const recovered=await page.evaluate(()=>({records:window.planetProbe.streamTrace().refusals,trace:window.planetProbe.streamTrace().frames,swap:window.planetProbe.lastSwap()}));
 const errorM=Math.hypot(...recovered.swap.priorView.eye.map((v,k)=>v-recovered.swap.nextView.eye[k]))*6371000;
 assert.ok(errorM<.05);assert.ok(recovered.trace.every(f=>f.clearance>=2));assert.deepEqual(errors,[]);
 const i=recovered.trace.findIndex((f,j,t)=>j>0&&String(f.site)!==String(t[j-1].site));
 assert.ok(i>0);
 const after=recovered.trace.slice(i);
 const settledDistance=Math.abs(after.at(-1).bias-after[0].bias);
 const simSeconds=after.slice(1).reduce((total,f)=>total+f.dt,0);
 assert.ok(recovered.records.length<=2,JSON.stringify(recovered.records));
 assert.ok(after[0].bias<-10,JSON.stringify(after[0]));
 assert.ok(settledDistance>0&&settledDistance<=2*simSeconds+.001,settledDistance);
 await page.keyboard.down('Control');
 await page.keyboard.down('Shift');
 await page.waitForFunction(()=>window.planetProbe.nav().grounded,null,{timeout:30000});
 await page.keyboard.up('Shift'); await page.keyboard.up('Control');
 const landing=await page.evaluate(()=>window.planetProbe.eyeClearance());
 assert.ok(Math.abs(landing-2)<.001,landing);
 console.log(JSON.stringify({pose,refused,recovered,errorM,landing,settledDistance,simSeconds,errors}));
}finally{await browser.close();}
