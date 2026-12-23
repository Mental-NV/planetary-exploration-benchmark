import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {terrainSource} from '../src/refinement.js';
import {landingFrame} from '../src/landing.js';
import {meshHeight} from '../src/ground.js';
import {fromGeo,seedFromText} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/collision';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],steps=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 const site=await page.evaluate(()=>{
  document.querySelector('#seed').value='123';document.querySelector('#regenerate').click();
  document.querySelector('#weather').value='0';
  const site=planetProbe.galleryPose({site:'mountain',eastOffset:-9800,northOffset:-1800,yaw:0,altitude:2});
  planetProbe.manualAt(2);
  document.querySelector('#sky').dispatchEvent(new WheelEvent('wheel',{deltaY:-1400}));
  return site;
 });
 await page.keyboard.press('h');await page.keyboard.press('p');
 await page.keyboard.down('Shift');await page.keyboard.down('d');
 for(let i=0;i<20;i++)await page.clock.fastForward(50);
 await page.evaluate(()=>planetProbe.shiftTo(-14.415,46,2));
 for(let i=0;i<4;i++){
  if(i)await page.clock.fastForward(50);
  const state=await page.evaluate(()=>({nav:planetProbe.nav(),clearance:planetProbe.eyeClearance(),
   view:planetProbe.view(),stats:planetProbe.stats(),error:document.querySelector('#sky').getContext('webgl2').getError()}));
  steps.push(state);
  assert.equal(state.error,0);assert.equal(state.nav.speedScale,6);
  assert.ok(Math.abs(state.clearance-2)<.01);
  assert.deepEqual(state.stats.resolution,[1920,1080]);
  await page.screenshot({path:dir+'/step-'+i+'.png'});
 }
 await page.keyboard.up('d');await page.keyboard.up('Shift');
 // Independent dense check against the rendered near triangles. These
 // eight rings include the whole stride and use the same local datum.
 const source=terrainSource(landingFrame(fromGeo(site.lat,site.lon)),seedFromText('123'),21,'high');
 const rings=Array.from({length:8},(_,level)=>source(level));
 const h=x=>meshHeight(rings,x,46);
 let min=Infinity;
 for(let i=1;i<steps.length;i++){
  const a=steps[i-1].nav,b=steps[i].nav;
  assert.ok(Math.abs(a.terrain-h(a.x))<.001&&Math.abs(b.terrain-h(b.x))<.001);
  assert.ok(b.x>a.x&&Math.abs(b.y-46)<1e-6);
  for(let n=0;n<=1000;n++){
   const t=n/1000;
   min=Math.min(min,2+a.terrain+t*(b.terrain-a.terrain)-h(a.x+t*(b.x-a.x)));
  }
 }
 const unguarded=2+.5*(h(-14.415)+h(-9.585))-h(-12);
 console.log({unguarded,min,x:steps.map(s=>s.nav.x),errors});
 assert.ok(unguarded<-.5,'fixture must cross a steep crest');
 assert.ok(min>=.009,'camera crossed the rendered ground');
 assert.ok(steps.at(-1).nav.x> -9.585,'camera did not cross the crest');
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),steps,errors},null,2));
 await browser.close();
}
