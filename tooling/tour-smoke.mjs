const chromium=process.env.PLANET_CHROMIUM?null:(await import('@sparticuz/chromium')).default;
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-tour';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:process.env.PLANET_CHROMIUM??await chromium.executablePath(),args:chromium?.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:640,height:400}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.locator('#quality').evaluate(el=>{el.value='low';el.dispatchEvent(new Event('change',{bubbles:true}));});
 const checks=await page.evaluate(()=>window.planetProbe.tourSample(0).scenes);
 assert.equal(checks.length,12);
 const views=[];
 await page.keyboard.press('h');
 for(const [index,[,name,time]] of checks.entries()){
  const scene=await page.evaluate(t=>window.planetProbe.tourSample(t),time);
  assert.ok(scene.hasSea&&scene.hasMountain&&scene.hasForest);
  assert.match(await page.locator('#telemetry').textContent(),/TOUR/);
  const telemetry=await page.locator('#telemetry').textContent();
  if(name==='Forested valley')assert.match(telemetry,/forest/i);
  if(name==='Cloud passage')assert.ok(scene.worldAlt>2500&&scene.worldAlt<5300,JSON.stringify(scene));
  if(name==='Low over the sea')assert.ok(scene.waterline<0&&Math.abs(scene.worldAlt-7)<1,JSON.stringify(scene));
  if(name==='Ground sunset'){
   assert.ok(scene.waterline>0&&scene.surface>0&&scene.alt<2.001);
   assert.ok(Math.abs(scene.sunElevation-.05)<.003);
  }
  const file=String(index+1).padStart(2,'0')+'.png';
  await page.screenshot({path:dir+'/'+file,timeout:45000});
  views.push({name,time,file,telemetry,...scene});
  console.log(name,scene.worldAlt.toFixed(2),scene.sunElevation.toFixed(3));
 }
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(const t of [39,53,62,72,84.5,94,101,110,116]){
  const pose=await page.evaluate(t=>window.planetProbe.tourSample(t),t);
  await page.keyboard.press('Escape');
  assert.doesNotMatch(await page.locator('#telemetry').textContent(),/TOUR/);
  const after=await page.evaluate(()=>window.planetProbe.view());
  assert.ok(distance(pose.view.eye,after.eye)*6371000<.01,'eye at '+t);
  for(const axis of ['forward','right','up'])assert.ok(distance(pose.view[axis],after[axis])<1e-6,axis+' at '+t);
 }
 await writeFile(dir+'/poses.json',JSON.stringify(views,null,2));
 await page.keyboard.press('h');
 await page.keyboard.press('r');
 await page.getByRole('button',{name:'Cinematic tour'}).click();
 await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('TOUR'),null,{timeout:10000});
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Cinematic tour'}).waitFor();
 assert.doesNotMatch(await page.locator('#telemetry').textContent(),/TOUR/);
 if(process.env.PLANET_REAL_TOUR==='1'){
  await page.keyboard.press('r');
  await page.getByRole('button',{name:'Cinematic tour'}).click();
  await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('Low over the sea'),null,{timeout:110000});
  await page.getByRole('button',{name:'Cinematic tour'}).waitFor({timeout:60000});
  assert.match(await page.locator('#telemetry').textContent(),/ORBIT · 50,000 km/);
 }
 for(const seed of ['Voyager','Night','123']){
  await page.locator('#seed').fill(seed);
  await page.locator('#regenerate').click();
  const pass=await page.evaluate(()=>window.planetProbe.tourSample(94));
  assert.equal(pass.phase,'Low over the sea',seed);
  assert.ok(pass.waterline<0&&Math.abs(pass.worldAlt-7)<1,seed);
  assert.match(await page.locator('#telemetry').textContent(),/Ocean/,seed);
  const sunset=await page.evaluate(()=>window.planetProbe.tourSample(101));
  assert.equal(sunset.phase,'Ground sunset',seed);
  assert.ok(sunset.waterline>0&&Math.abs(sunset.sunElevation-.05)<.003,seed);
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({scenes:checks.length,interruptionSamples:9,realTour:process.env.PLANET_REAL_TOUR==='1',errors}));
} finally { await browser.close(); }
