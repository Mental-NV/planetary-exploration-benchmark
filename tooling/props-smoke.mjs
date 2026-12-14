import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-props';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:960,height:600}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 const at=alt=>page.evaluate(alt=>{window.planetProbe.sample(alt);return window.planetProbe.stats();},alt);
 const orbit=await at(50_000_000);
 assert.equal(orbit.props.draws,0);
 const air=await at(70);
 assert.ok(air.props.draws>=3&&air.props.instances>100);
 await page.screenshot({path:dir+'/low-flight.png'});
 const near=await at(2);
 assert.ok(near.props.draws>=3&&near.props.triangles>1000);
 const on=await page.screenshot({path:dir+'/surface.png'});
 const statsOff=await page.evaluate(()=>{
  const el=document.querySelector('#vegetation');el.checked=false;
  el.dispatchEvent(new Event('change'));
  return window.planetProbe.stats();
 });
 assert.equal(statsOff.props.draws,0);
 const off=await page.screenshot({path:dir+'/surface-without-props.png'});
 assert.notDeepEqual(on,off);
 await page.keyboard.press('r');
 await page.locator('summary').filter({hasText:'Environment & telemetry'}).click();
 await page.locator('#destination').selectOption('Temperate forest');
 assert.match(await page.locator('#status').textContent(),/Temperate forest landing site/);
 await page.locator('summary').filter({hasText:'Environment & telemetry'}).click();
 await page.evaluate(()=>{const el=document.querySelector('#vegetation');el.checked=true;el.dispatchEvent(new Event('change'));});
 for(const [name,file] of [['Temperate forest','forest'],['Desert','desert'],['Coastal','coast']]){
   const site=await page.evaluate(name=>window.planetProbe.biomeScene(2,name),name);
   assert.equal(site.label,name);
   assert.match(await page.locator('#telemetry').textContent(),new RegExp(name,'i'));
   await page.screenshot({path:dir+'/'+file+'.png'});
 }
 await page.keyboard.press('r');
 await page.evaluate(()=>window.planetProbe.walkTo(780,0));
 await page.waitForFunction(()=>window.planetProbe.propsAnchors().grass[0]>=700&&window.planetProbe.propsAnchors().forest[0]>=400);
 await page.evaluate(()=>window.planetProbe.walkTo(780,0));
 const streamed=await page.evaluate(()=>window.planetProbe.stats());
 assert.ok(streamed.props.instances>100);
 await page.screenshot({path:dir+'/streamed-landing-region.png'});
 const low=await page.evaluate(()=>{
  const el=document.querySelector('#quality');el.value='low';el.dispatchEvent(new Event('change'));
  return window.planetProbe.stats();
 });
 assert.ok(low.props.instances>50&&low.props.instances<streamed.props.instances*.65);

 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({orbit,air,near,controlChangesOutput:true,streamedProps:true,lowerPresetSubmitsFewerInstances:true,errors}));
} finally { await browser.close(); }
