import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-mountain';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:960,height:600}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 await page.getByText('Environment & telemetry',{exact:true}).click();
 await page.locator('#destination').selectOption('Mountain range');
 assert.match(await page.locator('#status').textContent(),/Mountain range landing site/);
 await page.locator('#weather').selectOption('0');
 const first=await page.evaluate(()=>window.planetProbe.mountainScene(420));
 assert.ok(first.site.h>=2000&&first.site.maxRise>290&&first.site.peaks>=2);
 const capture=async (key)=>{
  await page.locator('#local-light').selectOption(key);
  const target=await page.locator('#solar').inputValue();
  const camera=await page.evaluate(()=>window.planetProbe.camera());
  await page.keyboard.press('h');
  const pixels=await page.screenshot({path:dir+'/'+key+'.png'});
  await page.keyboard.press('h');
  assert.ok(Math.abs(Number(target)-first.hours[key])<=.026,[target,first.hours[key]]);
  return {pixels,camera};
 };
 const noon=await capture('noon'),dawn=await capture('dawn'),dusk=await capture('dusk');
 assert.deepEqual(noon.camera,dawn.camera);assert.deepEqual(dawn.camera,dusk.camera);
 assert.notDeepEqual(noon.pixels,dawn.pixels);assert.notDeepEqual(dawn.pixels,dusk.pixels);
 let actualLanding=null;
 if(process.env.PLANET_REAL_MOUNTAIN==='1'){
  await page.keyboard.press('r');
  await page.locator('#quality').selectOption('low');
  await page.locator('#solar').evaluate(el=>{el.value='12';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('#destination').selectOption('Mountain range');
  await page.getByRole('button',{name:'Descend to selected site'}).click();
  await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('GROUND · 2.0 m'),null,{timeout:45000});
  actualLanding=await page.evaluate(()=>({nav:window.planetProbe.nav(),clearance:window.planetProbe.eyeClearance()}));
  assert.ok(Math.abs(actualLanding.clearance-2)<.001);
  assert.ok(Math.hypot(...actualLanding.nav.geo.map((p,i)=>p-[first.lat,first.lon][i]))<1e-6);
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({first,actualLanding,noonAndTwilightDiffer:true,errors}));
} finally { await browser.close(); }
