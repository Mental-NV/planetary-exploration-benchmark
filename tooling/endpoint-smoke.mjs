// The last flight draw and first manual draw share one animation callback.
// An observer running on the following requestAnimationFrame misses the first.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser,demoURL} from './headless-browser.mjs';
import {RADIUS} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/endpoints';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],pairs=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/src/main.js',async route=>{
  const response=await route.fetch(),source=await response.text();
  const body=source.replace('    settled=launch;',`
    const lastFlight={view:lastView,environment:lastEnvironment};
    settled=launch;`).replace(/(lastDirection=null;stop\(\);render\([^;]*\);)\n   }/, `$1
    window.endpoints.push({launch,before:lastFlight,after:{view:lastView,environment:lastEnvironment},
     nav:planetProbe.nav(),clearance:planetProbe.eyeClearance(),error:gl.getError(),stats:planetProbe.stats()});
   }`);
  assert.ok(body.includes('const lastFlight=')&&body.includes('window.endpoints.push'));
  await route.fulfill({response,body});
 });
 for(const [site,weather] of [['','0'],['Ocean','1']]){
  await page.goto(demoURL+'?qa&fixed1080=1');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
  await page.evaluate(()=>{window.endpoints=[];});
  const panel=page.getByText('Environment & telemetry',{exact:true});
  await panel.click();
  await page.locator('#weather').selectOption(weather);
  await page.locator('#solar-rate').selectOption('900');
  await page.locator('#adapt').check();
  if(site){
   await page.locator('#coordinates').fill('17.762, 30.367');
   await page.locator('#locate').click();
   assert.match(await page.locator('#status').textContent(),/Ocean/);
  }
  await panel.click();
  for(const launch of [true,false]){
   await page.locator('#flight').click();
   await page.waitForFunction(n=>window.endpoints.length===n,launch?1:2,{timeout:60000});
   const pair=await page.evaluate(()=>window.endpoints.at(-1));
   assert.equal(pair.launch,launch);
   const {before,after,nav,stats}=pair;
   const delta=k=>Math.hypot(...before.view[k].map((x,i)=>x-after.view[k][i]));
   const metres=RADIUS*delta('eye');
   const angle=Math.max(...['forward','right','up'].map(k=>2*Math.asin(delta(k)/2)))*180/Math.PI;
   const fov=2*Math.abs(Math.atan(before.view.lens/2)-Math.atan(after.view.lens/2))*180/Math.PI;
   const dt=after.environment.seconds-before.environment.seconds;
   pairs.push({site,weather,metres,angle,fov,dt,...pair});
   console.log(site||'Automatic',launch?'touchdown':'orbit',metres,angle,fov,dt);
   assert.equal(pair.error,0);assert.equal(nav.phase,'idle');
   assert.equal(stats.quality,'high');assert.deepEqual(stats.resolution,[1920,1080]);
   assert.ok(metres<=.01&&angle<=.05&&fov<=.05);
   if(launch){
    assert.equal(nav.grounded,!site);
    assert.ok(Math.abs(pair.clearance-2)<.01);
   }else assert.ok(nav.alt>=49_999_999);
  }
 }
 assert.deepEqual(errors,[]);
 if(process.env.PLANET_RECORD!=='1')for(const {before,after} of pairs)assert.deepEqual(after.environment,before.environment);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),pairs,errors},null,2));
 await browser.close();
}
