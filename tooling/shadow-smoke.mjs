import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-shadows';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:960,height:600}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 await page.keyboard.press('h');
 const settings=await page.evaluate(()=>{
  const el=document.querySelector('#solar');
  const weather=document.querySelector('#weather');weather.value='0';weather.dispatchEvent(new Event('input',{bubbles:true}));
  el.value='6';el.dispatchEvent(new Event('input',{bubbles:true}));
  const site=window.planetProbe.biomeScene(9,'Temperate forest');
  return {site,casters:window.planetProbe.shadows(true)};
 });
 assert.ok(settings.casters>0,JSON.stringify(settings));
 const on=await page.screenshot({path:dir+'/forest-shadows.png'});
 assert.equal(await page.evaluate(()=>window.planetProbe.shadows(false)),0);
 const off=await page.screenshot({path:dir+'/forest-no-shadows.png'});
 assert.notDeepEqual(on,off);
 assert.ok(await page.evaluate(()=>window.planetProbe.shadows(true))>0);
 assert.deepEqual(await page.screenshot(),on);
 const disabled=await page.evaluate(lon=>{
  window.planetProbe.sample(150);
  const high=window.planetProbe.shadows(true);
  window.planetProbe.sample(9);
  const el=document.querySelector('#solar');el.value=String(((Math.atan2(.617,.271)-lon)*12/Math.PI+24)%24);el.dispatchEvent(new Event('input',{bubbles:true}));
  const night=window.planetProbe.shadows(true);
  return {high,night,glError:document.querySelector('canvas').getContext('webgl2').getError()};
 },settings.site.lon);
 assert.deepEqual(disabled,{high:0,night:0,glError:0});
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({settings,disabled,shadowsChangeOutput:true,errors}));
} finally { await browser.close(); }
